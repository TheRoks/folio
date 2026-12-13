import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { Pool, PoolClient } from 'pg';
import { isRefreshDue, type RefreshCandidate } from '@/lib/application/refresh-due-sources';
import { fetchFeed } from '@/lib/infrastructure/publisher-feeds';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { persistFeedRefresh } from '@/lib/infrastructure/postgres/persistence/feed-refresh';
import { recordRefreshFailure } from '@/lib/infrastructure/postgres/refresh-failure-store.mjs';

export const maxDuration = 60;

const leaseDurationMs = 90_000;
const runBudgetMs = 45_000;
const sourceConcurrency = 4;
const accountConcurrency = 2;

type DueSource = { id: string; url: string; lease_token: string };
type Subscriber = RefreshCandidate & { user_id: string };

function authorized(request: Request) {
  const secret = process.env['CRON_SECRET'];
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
}

async function withAccount<T>(
  pool: Pool,
  userId: string,
  work: (client: PoolClient) => Promise<T>,
) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE authenticated');
    await client.query("SELECT set_config('feeds.user_id', $1, true)", [userId]);
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function claimDueSources(pool: Pool, limit: number): Promise<DueSource[]> {
  const token = randomUUID();
  const result = await pool.query<DueSource>(
    `WITH due AS (
       SELECT id FROM public.feed_sources
       WHERE next_check_at <= now()
         AND (lease_expires_at IS NULL OR lease_expires_at <= now())
         AND EXISTS (SELECT 1 FROM public.feeds f WHERE f.source_id = feed_sources.id)
       ORDER BY next_check_at, id
       FOR UPDATE SKIP LOCKED
       LIMIT $1
     )
     UPDATE public.feed_sources s
     SET lease_token = $2,
         lease_expires_at = now() + ($3::int * interval '1 millisecond')
     FROM due
     WHERE s.id = due.id
     RETURNING s.id, s.url, s.lease_token`,
    [limit, token, leaseDurationMs],
  );
  return result.rows;
}

async function releaseSource(pool: Pool, source: DueSource, delayMs: number, checked: boolean) {
  await pool.query(
    `UPDATE public.feed_sources
     SET next_check_at = now() + ($1::int * interval '1 millisecond'),
         last_checked_at = CASE WHEN $4 THEN now() ELSE last_checked_at END,
         lease_token = NULL, lease_expires_at = NULL, updated_at = now()
     WHERE id = $2 AND lease_token = $3`,
    [delayMs, source.id, source.lease_token, checked],
  );
}

async function subscribersFor(pool: Pool, sourceId: string) {
  const result = await pool.query<Subscriber>(
    `SELECT f.id, f.user_id, f.url, f.last_refreshed_at, f.refresh_failed_at, f.channel_metadata
     FROM public.feeds f WHERE f.source_id = $1 ORDER BY f.user_id, f.id`,
    [sourceId],
  );
  return result.rows;
}

async function deliver(
  pool: Pool,
  subscribers: Subscriber[],
  feed: Awaited<ReturnType<typeof fetchFeed>>,
  checkedAt: string,
) {
  let next = 0;
  let delivered = 0;
  let failed = 0;
  const worker = async () => {
    while (next < subscribers.length) {
      const subscriber = subscribers[next++];
      if (!subscriber) continue;
      try {
        await withAccount(pool, subscriber.user_id, (client) =>
          persistFeedRefresh(client, subscriber.user_id, subscriber.id, feed, checkedAt),
        );
        delivered++;
      } catch (error) {
        failed++;
        await recordRefreshFailure(
          pool,
          subscriber.user_id,
          subscriber.id,
          error,
          new Date(),
        ).catch(() => {});
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(accountConcurrency, subscribers.length) }, worker),
  );
  return { delivered, failed };
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  if (process.env['VERCEL_ENV'] && process.env['VERCEL_ENV'] !== 'production')
    return NextResponse.json({ ok: true, skipped: true });

  const pool = postgresPool();
  const startedAt = Date.now();
  let sources: DueSource[];
  try {
    sources = await claimDueSources(pool, sourceConcurrency);
  } catch {
    return NextResponse.json({ error: 'Could not claim due sources.' }, { status: 500 });
  }

  let next = 0;
  let checked = 0;
  let delivered = 0;
  let failed = 0;
  const worker = async () => {
    while (next < sources.length && Date.now() - startedAt < runBudgetMs) {
      const source = sources[next++];
      if (!source) continue;
      const dueSubscribers = (await subscribersFor(pool, source.id)).filter((subscriber) =>
        isRefreshDue(subscriber),
      );
      if (!dueSubscribers.length) {
        await releaseSource(pool, source, 15 * 60_000, false);
        continue;
      }
      try {
        const feed = await fetchFeed(source.url);
        const result = await deliver(pool, dueSubscribers, feed, new Date().toISOString());
        checked++;
        delivered += result.delivered;
        failed += result.failed;
        await releaseSource(pool, source, result.failed ? 30 * 60_000 : 60 * 60_000, true);
      } catch (error) {
        failed += dueSubscribers.length;
        await Promise.all(
          dueSubscribers.map((subscriber) =>
            recordRefreshFailure(pool, subscriber.user_id, subscriber.id, error, new Date()).catch(
              () => {},
            ),
          ),
        );
        await releaseSource(pool, source, 30 * 60_000, true);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(sourceConcurrency, sources.length) }, worker));
  console.info(`[feed-refresh] checked=${checked} delivered=${delivered} failed=${failed}`);
  return NextResponse.json({ ok: true, claimed: sources.length, checked, delivered, failed });
}
