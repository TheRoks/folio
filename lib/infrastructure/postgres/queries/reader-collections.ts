import 'server-only';
import { decodeHtmlEntities } from '@/lib/infrastructure/content/html-entities';
import { postgresDatabase, postgresPool } from '@/lib/infrastructure/postgres/database';
import { withUserTransaction } from '@/lib/infrastructure/postgres/transaction';
import type { Data } from '@/lib/contracts/reader';
import { readerRefreshRevision, type FeedRefreshRevision } from './reader-refresh-revision';

export type ReaderCollections = Data & {
  savedPreferenceSettings: unknown | null;
  refreshRevision: string;
};

export async function loadReaderCollections(userId: string): Promise<ReaderCollections> {
  const db = postgresDatabase(userId);
  const [feeds, folders, boards, preferences, activity] = await Promise.all([
    db
      .from('feeds')
      .select(
        'id,title,custom_title,url,folder_id,last_refreshed_at,refresh_error_code,refresh_failed_at,items_truncated,site_url,description,channel_metadata,refresh_revision',
      )
      .order('title'),
    db.from('folders').select('id,name').order('name'),
    db.from('boards').select('id,name').order('name'),
    db.from('reader_preferences').select('settings').eq('user_id', userId),
    withUserTransaction(postgresPool(), userId, async (client) => {
      const result = await client.query<{
        feed_id: string;
        stories_last_30_days: number;
        latest_article_at: Date | string | null;
        inactive_for_90_days: boolean;
      }>(
        `SELECT f.id AS feed_id,
                COUNT(a.id) FILTER (WHERE a.published_at >= now() - interval '30 days')::int AS stories_last_30_days,
                MAX(a.published_at) AS latest_article_at,
                COALESCE(MAX(a.published_at) < now() - interval '90 days', true) AS inactive_for_90_days
         FROM public.feeds f
         LEFT JOIN public.articles a ON a.feed_id = f.id AND a.user_id = f.user_id
         WHERE f.user_id = $1
         GROUP BY f.id`,
        [userId],
      );
      return result.rows;
    }),
  ]);
  const failure = [feeds, folders, boards, preferences].find((result) => result.error)?.error;
  if (failure) throw failure;

  const savedPreferences = (preferences.data as { settings: unknown }[] | null)?.[0];
  const activityByFeed = new Map(activity.map((item) => [item.feed_id, item]));
  const subscriptions = (feeds.data || []) as (Data['feeds'][number] &
    FeedRefreshRevision & { custom_title?: string | null })[];
  const revisions: FeedRefreshRevision[] = [];
  const summaries = subscriptions
    .map((feed) => {
      const sourceActivity = activityByFeed.get(feed.id);
      const { custom_title, refresh_revision, ...subscription } = feed;
      revisions.push({ id: feed.id, refresh_revision });
      return {
        ...subscription,
        title: decodeHtmlEntities(custom_title || feed.title),
        stories_last_30_days: Number(sourceActivity?.stories_last_30_days ?? 0),
        latest_article_at: sourceActivity?.latest_article_at
          ? new Date(sourceActivity.latest_article_at).toISOString()
          : null,
        inactive_for_90_days: sourceActivity?.inactive_for_90_days ?? true,
        ...(feed.description === undefined
          ? {}
          : {
              description: feed.description
                ? decodeHtmlEntities(feed.description)
                : feed.description,
            }),
      };
    })
    .sort((left, right) => left.title.localeCompare(right.title));
  return {
    refreshRevision: readerRefreshRevision(revisions),
    feeds: summaries,
    folders: (folders.data || []) as Data['folders'],
    boards: (boards.data || []) as Data['boards'],
    savedPreferenceSettings: savedPreferences?.settings ?? null,
  };
}
