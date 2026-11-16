import 'server-only';
import type { postgresDatabase } from '@/lib/infrastructure/postgres/database';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { recordRefreshFailure } from '../refresh-failure-store.mjs';
import { withUserTransaction } from '@/lib/infrastructure/postgres/transaction';
import type { SubscriptionIngestionStore } from '@/lib/application/feed-ingestion';
import { normalizeSubscriptionUrl } from '@/lib/domain/subscription';
import {
  createSubscriptionWithInitialRefresh,
  persistFeedRefresh,
} from '@/lib/infrastructure/postgres/persistence/feed-refresh';

type UserDatabase = ReturnType<typeof postgresDatabase>;

export function createPostgresFeedIngestionStore(
  db: UserDatabase,
  userId: string,
): SubscriptionIngestionStore {
  return {
    async findSubscriptionUrl(subscriptionId) {
      const { data, error } = await db
        .from('feeds')
        .select('url')
        .eq('id', subscriptionId)
        .eq('user_id', userId)
        .single();
      if (error || !data) return null;
      return normalizeSubscriptionUrl((data as { url: string }).url);
    },
    async addSubscriptionAndRefresh(url, feed, refreshedAt) {
      try {
        return await withUserTransaction(postgresPool(), userId, (client) =>
          createSubscriptionWithInitialRefresh(client, userId, url, feed, refreshedAt),
        );
      } catch (error) {
        if (error && typeof error === 'object' && Reflect.get(error, 'code') === '23505')
          throw new Error('You already follow this source.');
        throw error;
      }
    },
    async persistRefresh(subscriptionId, feed, refreshedAt) {
      await withUserTransaction(postgresPool(), userId, (client) =>
        persistFeedRefresh(client, userId, subscriptionId, feed, refreshedAt),
      );
    },
    async recordFailure(subscriptionId, error, startedAt) {
      await recordRefreshFailure(postgresPool(), userId, subscriptionId, error, startedAt);
    },
  };
}
