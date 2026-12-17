import type { PoolClient } from 'pg';
import type { PublisherFeed } from '@/lib/contracts/publisher-feed';

export async function persistFeedRefresh(
  client: PoolClient,
  userId: string,
  subscriptionId: string,
  feed: PublisherFeed,
  refreshedAt: string,
) {
  const existing = await client.query<{ last_refreshed_at: Date | null }>(
    'SELECT last_refreshed_at FROM public.feeds WHERE id=$1 AND user_id=$2 FOR UPDATE',
    [subscriptionId, userId],
  );
  if (!existing.rowCount) throw new Error('Source no longer exists.');
  const lastRefreshedAt = existing.rows[0]?.last_refreshed_at;
  if (lastRefreshedAt && lastRefreshedAt.getTime() > Date.parse(refreshedAt)) return;

  const uniqueItems = new Map(feed.items.map((item) => [item.external_id, item]));
  let articlesChanged = false;
  if (uniqueItems.size) {
    const result = await client.query(
      `INSERT INTO public.articles
      (user_id,feed_id,external_id,title,url,content,content_html,excerpt,image_url,published_at,publisher_published_at,author,categories,comments_url,source_name,source_url,enclosure_url,enclosure_type,enclosure_length)
      SELECT $1,$2,external_id,title,url,content,content_html,excerpt,image_url,published_at,
             publisher_published_at,author,COALESCE(categories, '[]')::jsonb,comments_url,source_name,source_url,
             enclosure_url,enclosure_type,enclosure_length
      FROM jsonb_to_recordset($3::jsonb) AS item(
        external_id text,title text,url text,content text,content_html text,excerpt text,image_url text,
        published_at timestamptz,publisher_published_at timestamptz,author text,categories text,
        comments_url text,source_name text,source_url text,enclosure_url text,enclosure_type text,
        enclosure_length bigint
      )
      ORDER BY external_id
      ON CONFLICT (feed_id,external_id) DO UPDATE
      SET title=EXCLUDED.title,url=EXCLUDED.url,content=EXCLUDED.content,content_html=EXCLUDED.content_html,excerpt=EXCLUDED.excerpt,image_url=EXCLUDED.image_url,publisher_published_at=EXCLUDED.publisher_published_at,published_at=COALESCE(EXCLUDED.publisher_published_at,articles.first_seen_at),author=EXCLUDED.author,categories=EXCLUDED.categories,comments_url=EXCLUDED.comments_url,source_name=EXCLUDED.source_name,source_url=EXCLUDED.source_url,enclosure_url=EXCLUDED.enclosure_url,enclosure_type=EXCLUDED.enclosure_type,enclosure_length=EXCLUDED.enclosure_length
      WHERE ROW(articles.title, articles.url, articles.content, articles.content_html,
                articles.excerpt, articles.image_url, articles.publisher_published_at,
                articles.published_at, articles.author, articles.categories, articles.comments_url,
                articles.source_name, articles.source_url, articles.enclosure_url,
                articles.enclosure_type, articles.enclosure_length)
         IS DISTINCT FROM
            ROW(EXCLUDED.title, EXCLUDED.url, EXCLUDED.content, EXCLUDED.content_html,
                EXCLUDED.excerpt, EXCLUDED.image_url, EXCLUDED.publisher_published_at,
                COALESCE(EXCLUDED.publisher_published_at, articles.first_seen_at),
                EXCLUDED.author, EXCLUDED.categories, EXCLUDED.comments_url,
                EXCLUDED.source_name, EXCLUDED.source_url, EXCLUDED.enclosure_url,
                EXCLUDED.enclosure_type, EXCLUDED.enclosure_length)`,
      [userId, subscriptionId, JSON.stringify([...uniqueItems.values()])],
    );
    articlesChanged = Boolean(result.rowCount);
  }

  await client.query(
    `UPDATE public.feeds
     SET refresh_revision=CASE
           WHEN $9 OR last_refreshed_at IS NULL OR refresh_error_code IS NOT NULL
             OR ROW(title,site_url,description,channel_metadata,items_truncated)
                IS DISTINCT FROM ROW($1::text,$2::text,$3::text,$4::jsonb,$5::boolean)
           THEN gen_random_uuid() ELSE refresh_revision END,
         title=$1,site_url=$2,description=$3,channel_metadata=$4,items_truncated=$5,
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
      articlesChanged,
    ],
  );
}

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
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (user_id,url) DO NOTHING RETURNING id`,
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
  if (!subscription) throw new Error('You already follow this source.');
  await persistFeedRefresh(client, userId, subscription.id, feed, refreshedAt);
  return subscription.id;
}
