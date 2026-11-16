import pg from 'pg';

export function createPostgresPool(options = {}) {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('Set DATABASE_URL in .env.local or in the application environment.');
  }

  let connectionUrl;
  try {
    connectionUrl = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(connectionUrl.protocol)) {
    throw new Error('DATABASE_URL must use the postgres:// or postgresql:// protocol.');
  }

  const configuredMax = process.env.DATABASE_POOL_MAX;
  const max = configuredMax === undefined ? 5 : Number(configuredMax);
  if (!Number.isSafeInteger(max) || max < 1 || max > 100) {
    throw new Error('DATABASE_POOL_MAX must be a whole number between 1 and 100.');
  }

  return new pg.Pool({
    ...options,
    connectionString: databaseUrl,
    max,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  });
}
