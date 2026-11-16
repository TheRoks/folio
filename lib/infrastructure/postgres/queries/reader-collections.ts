import 'server-only';
import { decodeHtmlEntities } from '@/lib/infrastructure/content/html-entities';
import { postgresDatabase } from '@/lib/infrastructure/postgres/database';
import type { Data } from '@/lib/contracts/reader';

export type ReaderCollections = Data & { savedPreferenceSettings: unknown | null };

/** Loads persisted reader collections while keeping SQL at the data boundary. */
export async function loadReaderCollections(userId: string): Promise<ReaderCollections> {
  const db = postgresDatabase(userId);
  const [feeds, folders, boards, preferences] = await Promise.all([
    db
      .from('feeds')
      .select(
        'id,title,url,folder_id,last_refreshed_at,refresh_error_code,refresh_failed_at,items_truncated,site_url,description,channel_metadata',
      )
      .order('title'),
    db.from('folders').select('id,name').order('name'),
    db.from('boards').select('id,name').order('name'),
    db.from('reader_preferences').select('settings').eq('user_id', userId),
  ]);
  const failure = [feeds, folders, boards, preferences].find((result) => result.error)?.error;
  if (failure) throw failure;

  const savedPreferences = (preferences.data as { settings: unknown }[] | null)?.[0];
  return {
    feeds: ((feeds.data || []) as Data['feeds']).map((feed) => ({
      ...feed,
      title: decodeHtmlEntities(feed.title),
      ...(feed.description === undefined
        ? {}
        : {
            description: feed.description ? decodeHtmlEntities(feed.description) : feed.description,
          }),
    })),
    folders: (folders.data || []) as Data['folders'],
    boards: (boards.data || []) as Data['boards'],
    savedPreferenceSettings: savedPreferences?.settings ?? null,
  };
}
