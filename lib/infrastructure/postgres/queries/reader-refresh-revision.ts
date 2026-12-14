import 'server-only';
import { createHash } from 'node:crypto';
import { postgresPool } from '../database';
import { withUserTransaction } from '../transaction';

export type FeedRefreshRevision = { id: string; refresh_revision: string };

export function readerRefreshRevision(feeds: FeedRefreshRevision[]): string {
  const revisions = feeds.map((feed) => `${feed.id}:${feed.refresh_revision}`).sort();
  return createHash('sha256').update(revisions.join(',')).digest('hex');
}

export async function getReaderRefreshRevision(userId: string): Promise<string> {
  return withUserTransaction(postgresPool(), userId, async (client) => {
    const result = await client.query<FeedRefreshRevision>(
      'SELECT id, refresh_revision FROM public.feeds WHERE user_id = $1',
      [userId],
    );
    return readerRefreshRevision(result.rows);
  });
}
