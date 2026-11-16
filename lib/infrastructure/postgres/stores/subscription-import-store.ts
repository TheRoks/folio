import 'server-only';
import type { SubscriptionImportStore } from '@/lib/application/import-subscriptions';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { withUserTransaction } from '@/lib/infrastructure/postgres/transaction';

export function createPostgresSubscriptionImportStore(userId: string): SubscriptionImportStore {
  return {
    withImportTransaction(work) {
      return withUserTransaction(postgresPool(), userId, async (client) => {
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [userId]);
        const transaction = {
          async listSubscriptionUrls() {
            const result = await client.query<{ url: string }>('SELECT url FROM public.feeds');
            return result.rows.map((row) => row.url);
          },
          async listFolders() {
            const result = await client.query<{ id: string; name: string }>(
              'SELECT id,name FROM public.folders ORDER BY id',
            );
            return result.rows;
          },
          async createFolder(name: string) {
            const result = await client.query<{ id: string }>(
              'INSERT INTO public.folders(user_id,name) VALUES($1,$2) RETURNING id',
              [userId, name],
            );
            const folder = result.rows[0];
            if (!folder) throw new Error('Could not create folder.');
            return folder.id;
          },
          async createSubscription(
            feed: { url: string; title: string; siteUrl: string | null },
            folderId: string | null,
          ) {
            const result = await client.query<{ id: string }>(
              `INSERT INTO public.feeds(user_id,folder_id,url,title,site_url)
               VALUES($1,$2,$3,$4,$5) ON CONFLICT(user_id,url) DO NOTHING RETURNING id`,
              [userId, folderId, feed.url, feed.title, feed.siteUrl],
            );
            return result.rows[0]?.id ?? null;
          },
        };
        return work(transaction);
      });
    },
  };
}
