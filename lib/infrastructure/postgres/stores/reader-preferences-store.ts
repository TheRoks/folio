import 'server-only';
import type { ReaderPreferencesStore } from '@/lib/application/manage-preferences';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { withUserTransaction } from '@/lib/infrastructure/postgres/transaction';
import { parsePreferences } from '@/lib/domain/preferences';

export function createPostgresReaderPreferencesStore(): ReaderPreferencesStore {
  return {
    async importIfAbsent(userId, preferences) {
      return withUserTransaction(postgresPool(), userId, async (client) => {
        await client.query(
          'INSERT INTO public.reader_preferences(user_id,settings) VALUES($1,$2::jsonb) ON CONFLICT(user_id) DO NOTHING',
          [userId, JSON.stringify(preferences)],
        );
        const result = await client.query<{ settings: unknown }>(
          'SELECT settings FROM public.reader_preferences WHERE user_id=$1',
          [userId],
        );
        return parsePreferences(result.rows[0]?.settings);
      });
    },
    async update(userId, key, value) {
      return withUserTransaction(postgresPool(), userId, async (client) => {
        const result = await client.query<{ settings: unknown }>(
          `INSERT INTO public.reader_preferences(user_id,settings)
           VALUES($1,jsonb_build_object($2::text,$3::jsonb))
           ON CONFLICT(user_id) DO UPDATE
           SET settings=reader_preferences.settings || EXCLUDED.settings,updated_at=now()
           RETURNING settings`,
          [userId, key, JSON.stringify(value)],
        );
        return parsePreferences(result.rows[0]?.settings);
      });
    },
  };
}
