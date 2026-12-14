import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import type { Pool } from 'pg';
import { isRefreshDue, type RefreshCandidate } from '@/lib/application/refresh-due-sources';
import { fetchFeed } from '@/lib/infrastructure/publisher-feeds';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { persistFeedRefresh } from '@/lib/infrastructure/postgres/persistence/feed-refresh';
import { recordRefreshFailure } from '@/lib/infrastructure/postgres/refresh-failure-store.mjs';
import { withUserTransaction } from '@/lib/infrastructure/postgres/transaction';

export const maxDuration = 60;

const leaseDurationMs = 90_000;
const claimBudgetMs = 30_000;
const fetchBudgetMs = 15_000;
const sourceConcurrency = 4;
const accountConcurrency = 2;
const nextEligibilityCheckMs = 15 * 60_000;
const failureRetryMs = 30 * 60_000;

type DueSource = { id: string; url: string; lease_token: string };
type Subscriber = Pick<RefreshCandidate, 'id' | 'last_refreshed_at' | 'channel_metadata'> & {
  user_id: string;
};

function authorized(request: Request) {
  const secret = process.env['CRON_SECRET'];
  return Boolean(secret && request.headers.get('authorization') === `Bearer ${secret}`);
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
    `SELECT f.id, f.user_id, f.last_refreshed_at, f.channel_metadata
     FROM public.feeds f WHERE f.source_id = $1 ORDER BY f.user_id, f.id`,
    [sourceId],
  );
  return result.rows;
}

async function deliver(
  pool: Pool,
  subscribers: Subscriber[],
  feed: Awaited<ReturnType<typeof fetchFeed>>,
  checkStartedAt: Date,
) {
  let next = 0;
  let delivered = 0;
  let failed = 0;
  const worker = async () => {
    while (next < subscribers.length) {
      const subscriber = subscribers[next++];
      if (!subscriber) continue;
      try {
        await withUserTransaction(pool, subscriber.user_id, (client) =>
          persistFeedRefresh(
            client,
            subscriber.user_id,
            subscriber.id,
            feed,
            checkStartedAt.toISOString(),
          ),
        );
        delivered++;
      } catch (error) {
        failed++;
        await recordRefreshFailure(
          pool,
          subscriber.user_id,
          subscriber.id,
          error,
          checkStartedAt,
        ).catch(() => console.error('[feed-refresh] Could not record a delivery failure.'));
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
  let claimed = 0;
  let checked = 0;
  let notDue = 0;
  let delivered = 0;
  let failed = 0;
  const refreshSource = async (source: DueSource) => {
    const dueSubscribers = (await subscribersFor(pool, source.id)).filter((subscriber) =>
      isRefreshDue(subscriber),
    );
    if (!dueSubscribers.length) {
      notDue++;
      await releaseSource(pool, source, nextEligibilityCheckMs, false);
      return;
    }

    checked++;
    const checkStartedAt = new Date();
    let feed: Awaited<ReturnType<typeof fetchFeed>>;
    try {
      feed = await fetchFeed(source.url, checkStartedAt.getTime() + fetchBudgetMs);
    } catch (error) {
      failed += dueSubscribers.length;
      for (const subscriber of dueSubscribers) {
        await recordRefreshFailure(
          pool,
          subscriber.user_id,
          subscriber.id,
          error,
          checkStartedAt,
        ).catch(() => console.error('[feed-refresh] Could not record a publisher failure.'));
      }
      await releaseSource(pool, source, failureRetryMs, true);
      return;
    }
    const result = await deliver(pool, dueSubscribers, feed, checkStartedAt);
    delivered += result.delivered;
    failed += result.failed;
    await releaseSource(
      pool,
      source,
      result.failed ? failureRetryMs : nextEligibilityCheckMs,
      true,
    );
  };

  try {
    while (Date.now() - startedAt < claimBudgetMs) {
      const sources = await claimDueSources(pool, sourceConcurrency);
      if (!sources.length) break;
      claimed += sources.length;
      const results = await Promise.allSettled(sources.map(refreshSource));
      if (results.some((result) => result.status === 'rejected'))
        throw new Error('Could not complete the refresh batch.');
    }
  } catch {
    console.error(
      `[feed-refresh] Batch failed: claimed=${claimed} checked=${checked} notDue=${notDue} delivered=${delivered} failed=${failed} durationMs=${Date.now() - startedAt}`,
    );
    return NextResponse.json({ error: 'Could not complete scheduled refresh.' }, { status: 500 });
  }
  const durationMs = Date.now() - startedAt;
  console.info(
    `[feed-refresh] claimed=${claimed} checked=${checked} notDue=${notDue} delivered=${delivered} failed=${failed} durationMs=${durationMs}`,
  );
  return NextResponse.json({ ok: true, claimed, checked, notDue, delivered, failed, durationMs });
}
