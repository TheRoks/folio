import 'server-only';
import { betterAuth } from 'better-auth';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { join } from 'node:path';
import { postgresPool } from '@/lib/infrastructure/postgres/database';

// Authentication remains limited to local development until production auth
// and deployment settings have been reviewed separately from the DB provider.
export const localMode = () => process.env.NODE_ENV === 'development';
export const configured = () =>
  Boolean(
    localMode() &&
    process.env['DATABASE_URL'] &&
    process.env['BETTER_AUTH_URL'] &&
    process.env['BETTER_AUTH_SECRET'] &&
    process.env['GOOGLE_CLIENT_ID'] &&
    process.env['GOOGLE_CLIENT_SECRET'],
  );
function createAuth() {
  // Detect inherited environment variables silently overriding .env.local.
  // Log only the comparison result, never credential values.
  try {
    const file = parseEnv(readFileSync(join(process.cwd(), '.env.local'), 'utf8'));
    const same =
      file['GOOGLE_CLIENT_ID'] === process.env['GOOGLE_CLIENT_ID'] &&
      file['GOOGLE_CLIENT_SECRET'] === process.env['GOOGLE_CLIENT_SECRET'];
    console.info(`[auth] Running Google credentials match .env.local: ${same}`);
  } catch {
    console.info('[auth] Could not compare running credentials with .env.local');
  }
  return betterAuth({
    logger: {
      log(level, message, ...details: unknown[]) {
        if (message !== 'Failed to validate authorization code') {
          console[level === 'error' ? 'error' : 'info'](`[auth] ${message}`, ...details);
          return;
        }
        const known = new Set([
          'invalid_client',
          'invalid_grant',
          'invalid_request',
          'unauthorized_client',
          'redirect_uri_mismatch',
          'ENOTFOUND',
          'ECONNREFUSED',
          'ETIMEDOUT',
          'UND_ERR_CONNECT_TIMEOUT',
          'CERT_HAS_EXPIRED',
          'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
        ]);
        const codes = new Set<string>();
        const visited = new Set<object>();
        function scan(value: unknown, depth: number) {
          if (typeof value === 'string') {
            if (known.has(value)) codes.add(value);
            return;
          }
          if (!value || typeof value !== 'object' || visited.has(value) || depth > 4) return;
          visited.add(value);
          for (const key of ['code', 'error', 'cause', 'status', 'statusCode', 'name']) {
            const item = (value as Record<string, unknown>)[key];
            if ((key === 'status' || key === 'statusCode') && typeof item === 'number')
              codes.add(`HTTP ${item}`);
            else scan(item, depth + 1);
          }
        }
        for (const detail of details) scan(detail, 0);
        console.error(
          `[auth] Google token exchange failed: ${[...codes].join(', ') || 'cause not classified'}`,
        );
      },
    },
    database: postgresPool(),
    baseURL: process.env['BETTER_AUTH_URL']!,
    secret: process.env['BETTER_AUTH_SECRET']!,
    socialProviders: {
      google: {
        clientId: process.env['GOOGLE_CLIENT_ID']!,
        clientSecret: process.env['GOOGLE_CLIENT_SECRET']!,
      },
    },
  });
}
let instance: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
  if (!configured())
    throw new Error('Database and local Google authentication are not configured.');
  return (instance ??= createAuth());
}
