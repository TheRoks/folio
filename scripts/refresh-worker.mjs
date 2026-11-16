import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createPostgresPool } from '../lib/infrastructure/postgres/pool.mjs';
import { refreshDueSources as refreshDue } from '../lib/application/refresh-due-sources.ts';
import { fetchFeed } from '../lib/infrastructure/publisher-feeds/index.ts';
import { createPostgresScheduledRefreshStore } from '../lib/infrastructure/postgres/stores/scheduled-refresh-store.ts';
import { loadProjectEnv } from './load-env.mjs';

export { isRefreshDue } from '../lib/application/refresh-due-sources.ts';
const intervalMs = 5 * 60 * 1000;

export function refreshDueSources(pool, userId, options = {}) {
  return refreshDue(createPostgresScheduledRefreshStore(pool), userId, {
    ...options,
    fetchSource: options.fetchSource ?? fetchFeed,
  });
}

async function main() {
  loadProjectEnv();
  const email = process.argv[2]?.trim();
  if (!email) throw new Error('Provide the email address of the account to refresh.');
  const pool = createPostgresPool();
  try {
    const users = await pool.query('SELECT id FROM public."user" WHERE lower(email)=lower($1)', [
      email,
    ]);
    if (users.rowCount !== 1)
      throw new Error('Could not identify exactly one account for that email address.');
    const failedAt = new Map();
    let stopped = false;
    process.once('SIGINT', () => {
      stopped = true;
    });
    process.once('SIGTERM', () => {
      stopped = true;
    });
    console.log('Automatic refresh started. Press Ctrl+C to stop.');
    while (!stopped) {
      try {
        const result = await refreshDueSources(pool, users.rows[0].id, {
          failedAt,
          respectPersistedFailures: true,
        });
        if (result.refreshed || result.failed)
          console.log(`Automatic refresh: ${result.refreshed} refreshed, ${result.failed} failed.`);
      } catch (error) {
        console.error(
          `Automatic refresh error: ${error instanceof Error ? error.message : 'unknown error'}`,
        );
      }
      if (!stopped)
        await new Promise((resolve) => {
          const finish = () => {
            clearTimeout(timer);
            process.off('SIGINT', finish);
            process.off('SIGTERM', finish);
            resolve();
          };
          const timer = setTimeout(finish, intervalMs);
          process.once('SIGINT', finish);
          process.once('SIGTERM', finish);
        });
    }
  } finally {
    await pool.end();
  }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
