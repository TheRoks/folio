import type { PoolClient } from 'pg';
import type { PublisherFeed } from '@/lib/contracts/publisher-feed';

/** Writes publisher-owned article fields and refresh metadata in the caller's transaction. */
export async function persistFeedRefresh(
  client: PoolClient,
  userId: string,
  subscriptionId: string,
  feed: PublisherFeed,
  refreshedAt: string,
) {
  const existing = await client.query(
    'SELECT id FROM public.feeds WHERE id=$1 AND user_id=$2 FOR UPDATE',
    [subscriptionId, userId],
  );
  if (!existing.rowCount) throw new Error('Source no longer exists.');

  for (const item of feed.items) {
    await client.query(
      `INSERT INTO public.articles
      (user_id,feed_id,external_id,title,url,content,content_html,excerpt,image_url,published_at,publisher_published_at,author,categories,comments_url,source_name,source_url,enclosure_url,enclosure_type,enclosure_length)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
      ON CONFLICT (feed_id,external_id) DO UPDATE
      SET title=EXCLUDED.title,url=EXCLUDED.url,content=EXCLUDED.content,content_html=EXCLUDED.content_html,excerpt=EXCLUDED.excerpt,image_url=EXCLUDED.image_url,publisher_published_at=EXCLUDED.publisher_published_at,published_at=COALESCE(EXCLUDED.publisher_published_at,articles.first_seen_at),author=EXCLUDED.author,categories=EXCLUDED.categories,comments_url=EXCLUDED.comments_url,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,enclosure_url=EXCLUDED.enclosure_url,enclosure_type=EXCLUDED.enclosure_type,enclosure_length=EXCLUDED.enclosure_length`,
      [
        userId,
        subscriptionId,
        item.external_id,
        item.title,
        item.url,
        item.content,
        item.content_html,
        item.excerpt,
        item.image_url,
        item.published_at,
        item.publisher_published_at ?? null,
        item.author ?? null,
        item.categories ?? '[]',
        item.comments_url ?? null,
        item.source_name ?? null,
        item.source_url ?? null,
        item.enclosure_url ?? null,
        item.enclosure_type ?? null,
        item.enclosure_length ?? null,
      ],
    );
  }

  await client.query(
    `UPDATE public.feeds
     SET title=$1,site_url=$2,description=$3,channel_metadata=$4,items_truncated=$5,
         refresh_error_code=NULL,refresh_failed_at=NULL,last_refreshed_at=$6
     WHERE id=$7 AND user_id=$8`,
    [
      feed.title,
      feed.site_url,
      feed.description,
      feed.channel_metadata ?? '{}',
      feed.truncated ?? false,
      refreshedAt,
      subscriptionId,
      userId,
    ],
  );
}

/** New subscription plus first refresh is one all-or-nothing unit of work. */
export async function createSubscriptionWithInitialRefresh(
  client: PoolClient,
  userId: string,
  url: string,
  feed: PublisherFeed,
  refreshedAt: string,
): Promise<string> {
  const inserted = await client.query<{ id: string }>(
    `INSERT INTO public.feeds
     (user_id,url,title,site_url,description,channel_metadata,items_truncated)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [
      userId,
      url,
      feed.title,
      feed.site_url,
      feed.description,
      feed.channel_metadata ?? '{}',
      feed.truncated ?? false,
    ],
  );
  const subscription = inserted.rows[0];
  if (!subscription) throw new Error('Could not add this source.');
  await persistFeedRefresh(client, userId, subscription.id, feed, refreshedAt);
  return subscription.id;
}
