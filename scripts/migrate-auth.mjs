import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { createPostgresPool } from '../lib/infrastructure/postgres/pool.mjs';
import { loadProjectEnv } from './load-env.mjs';

loadProjectEnv();
if (
  !process.env.BETTER_AUTH_SECRET ||
  !process.env.BETTER_AUTH_URL ||
  !process.env.GOOGLE_CLIENT_ID ||
  !process.env.GOOGLE_CLIENT_SECRET
)
  throw new Error('Missing Better Auth or Google configuration.');
const pool = createPostgresPool();
try {
  const auth = betterAuth({
    database: pool,
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      },
    },
  });
  const migrations = await getMigrations(auth.options);
  await migrations.runMigrations();
  console.log('Better Auth database schema is up to date.');
} finally {
  await pool.end();
}
