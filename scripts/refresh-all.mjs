import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createPostgresPool } from '../lib/infrastructure/postgres/pool.mjs';
import { refreshSubscription } from '../lib/application/feed-ingestion.ts';
import { fetchFeed } from '../lib/infrastructure/publisher-feeds/index.ts';
import { createPostgresScheduledRefreshStore } from '../lib/infrastructure/postgres/stores/scheduled-refresh-store.ts';
import { recordRefreshFailure } from '../lib/infrastructure/postgres/refresh-failure-store.mjs';
import { loadProjectEnv } from './load-env.mjs';

export async function refreshSource(pool, userId, source, fetchSource = fetchFeed) {
  const store = createPostgresScheduledRefreshStore(pool);
  const result = await refreshSubscription(source, {
    fetchFeed: fetchSource,
    persistRefresh: (subscriptionId, feed, refreshedAt) =>
      store.persistRefresh(userId, subscriptionId, feed, refreshedAt),
  });
  return result.count;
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
    const userId = users.rows[0].id;
    const client = await pool.connect();
    let sources;
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL ROLE authenticated');
      await client.query("SELECT set_config('feeds.user_id', $1, true)", [userId]);
      sources = (
        await client.query(
          'SELECT id, title, url FROM public.feeds WHERE user_id=$1 ORDER BY title',
          [userId],
        )
      ).rows;
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
    if (!sources.length) {
      console.log('No sources to refresh.');
      return;
    }
    console.log(`Refreshing ${sources.length} sources, up to four at a time.`);
    let next = 0,
      completed = 0,
      succeeded = 0;
    const failed = [];
    async function worker() {
      while (next < sources.length) {
        const source = sources[next++];
        const startedAt = new Date();
        try {
          await refreshSource(pool, userId, source);
          succeeded++;
        } catch (error) {
          try {
            await recordRefreshFailure(pool, userId, source.id, error, startedAt);
          } catch {
            console.error('Could not record source refresh status.');
          }
          failed.push({
            title: source.title,
            reason: error instanceof Error ? error.message : 'Unknown error',
          });
        }
        completed++;
        console.log(`Progress: ${completed}/${sources.length}`);
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, sources.length) }, () => worker()));
    console.log(`Finished: ${succeeded} refreshed, ${failed.length} failed.`);
    if (failed.length) {
      console.log('Sources that could not be refreshed:');
      for (const failure of failed) console.log(`- ${failure.title}: ${failure.reason}`);
      process.exitCode = 1;
    }
  } finally {
    await pool.end();
  }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => {
    console.error(`Refresh failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exitCode = 1;
  });
}
