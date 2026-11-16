import type { Pool, PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import type {
  RefreshCandidate,
  ScheduledRefreshStore,
} from '@/lib/application/refresh-due-sources';
import type { PublisherFeed } from '@/lib/contracts/publisher-feed';
import { persistFeedRefresh } from '../persistence/feed-refresh.ts';
import { recordRefreshFailure } from '../refresh-failure-store.mjs';

const lockDurationMs = 15 * 60 * 1000;
const lockRenewalMs = 2 * 60 * 1000;

async function withUserTransaction<T>(
  pool: Pool,
  userId: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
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

/** PostgreSQL adapter for due refreshes, shared by the route and scheduled worker. */
export function createPostgresScheduledRefreshStore(pool: Pool): ScheduledRefreshStore {
  return {
    async withAccountRefreshLock(userId, work) {
      const lockToken = randomUUID();
      const acquired = await withUserTransaction(pool, userId, async (client) => {
        const result = await client.query(
          `INSERT INTO public.refresh_locks(user_id,lock_token,expires_at)
           VALUES($1,$2,now()+($3::int * interval '1 millisecond'))
           ON CONFLICT(user_id) DO UPDATE
           SET lock_token=EXCLUDED.lock_token,expires_at=EXCLUDED.expires_at
           WHERE public.refresh_locks.expires_at <= now()
           RETURNING user_id`,
          [userId, lockToken, lockDurationMs],
        );
        return result.rowCount === 1;
      });
      if (!acquired) return { acquired: false };

      const renew = () => {
        void withUserTransaction(pool, userId, (client) =>
          client.query(
            `UPDATE public.refresh_locks
             SET expires_at=now()+($1::int * interval '1 millisecond')
             WHERE user_id=$2 AND lock_token=$3`,
            [lockDurationMs, userId, lockToken],
          ),
        ).catch(() => console.error('[refresh] Could not renew the account refresh lock.'));
      };
      const timer = setInterval(renew, lockRenewalMs);
      timer.unref?.();
      try {
        return { acquired: true, value: await work() };
      } finally {
        clearInterval(timer);
        await withUserTransaction(pool, userId, (client) =>
          client.query('DELETE FROM public.refresh_locks WHERE user_id=$1 AND lock_token=$2', [
            userId,
            lockToken,
          ]),
        ).catch(() => {});
      }
    },

    async listSubscriptionsForRefresh(userId, scope) {
      const filter =
        scope.type === 'feed' ? ' AND id=$2' : scope.type === 'folder' ? ' AND folder_id=$2' : '';
      const values = scope.type === 'all' ? [userId] : [userId, scope.id];
      return withUserTransaction(pool, userId, async (client) => {
        const result = await client.query<RefreshCandidate>(
          `SELECT id,url,last_refreshed_at,refresh_failed_at,channel_metadata
           FROM public.feeds WHERE user_id=$1${filter} ORDER BY title`,
          values,
        );
        return result.rows;
      });
    },

    async persistRefresh(userId, subscriptionId, feed: PublisherFeed, refreshedAt) {
      await withUserTransaction(pool, userId, (client) =>
        persistFeedRefresh(client, userId, subscriptionId, feed, refreshedAt),
      );
    },

    async recordFailure(userId, subscriptionId, error, startedAt) {
      await recordRefreshFailure(pool, userId, subscriptionId, error, startedAt);
    },
  };
}
