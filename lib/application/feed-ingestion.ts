import type { PublisherFeed } from '../contracts/publisher-feed';
import { normalizeSubscriptionUrl, type SubscriptionUrl } from '../domain/subscription.ts';

/** A user's subscription is the application concept; the feed document is publisher data. */
export interface SubscriptionIngestionStore {
  findSubscriptionUrl(subscriptionId: string): Promise<SubscriptionUrl | null>;
  addSubscriptionAndRefresh(
    url: SubscriptionUrl,
    feed: PublisherFeed,
    refreshedAt: string,
  ): Promise<string>;
  persistRefresh(subscriptionId: string, feed: PublisherFeed, refreshedAt: string): Promise<void>;
  recordFailure(subscriptionId: string, error: unknown, startedAt: Date): Promise<void>;
}

export type SubscriptionIngestionDependencies = {
  store: SubscriptionIngestionStore;
  fetchFeed(url: string): Promise<PublisherFeed>;
  now?: () => Date;
};

export type SubscriptionIngestionCommand =
  | { type: 'addSubscription'; url: string }
  | { type: 'refreshSubscription'; subscriptionId: string };

export type RefreshSubscriptionDependencies = {
  fetchFeed(url: string): Promise<PublisherFeed>;
  persistRefresh(subscriptionId: string, feed: PublisherFeed, refreshedAt: string): Promise<void>;
  now?: () => Date;
};

/** Shared refresh orchestration used by both interactive and scheduled refreshes. */
export async function refreshSubscription(
  subscription: { id: string; url: string },
  dependencies: RefreshSubscriptionDependencies,
): Promise<{ count: number; truncated: boolean }> {
  const feed = await dependencies.fetchFeed(subscription.url);
  await dependencies.persistRefresh(
    subscription.id,
    feed,
    (dependencies.now ?? (() => new Date()))().toISOString(),
  );
  return { count: feed.items.length, truncated: feed.truncated };
}

/** Adds a subscription or refreshes an existing one for a validated command. */
export async function ingestSubscription(
  command: SubscriptionIngestionCommand,
  dependencies: SubscriptionIngestionDependencies,
): Promise<{ count: number; truncated: boolean }> {
  const now = dependencies.now ?? (() => new Date());

  if (command.type === 'refreshSubscription') {
    const subscriptionId = command.subscriptionId;
    const url = await dependencies.store.findSubscriptionUrl(subscriptionId);
    if (!url) throw new Error('Source not found.');
    const startedAt = now();
    try {
      return await refreshSubscription(
        { id: subscriptionId, url },
        {
          fetchFeed: dependencies.fetchFeed,
          persistRefresh: (id, feed, refreshedAt) =>
            dependencies.store.persistRefresh(id, feed, refreshedAt),
          now,
        },
      );
    } catch (error) {
      try {
        await dependencies.store.recordFailure(subscriptionId, error, startedAt);
      } catch {
        console.error('Could not record source refresh status.');
      }
      throw error;
    }
  }

  const url = normalizeSubscriptionUrl(command.url);
  const feed = await dependencies.fetchFeed(url);
  await dependencies.store.addSubscriptionAndRefresh(url, feed, now().toISOString());
  return { count: feed.items.length, truncated: feed.truncated };
}
