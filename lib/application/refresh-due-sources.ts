import type { PublisherFeed } from '../contracts/publisher-feed';
import type { RefreshSubscriptionDependencies } from './feed-ingestion';
import { refreshSubscription } from './feed-ingestion.ts';

export type RefreshScope = { type: 'all' } | { type: 'feed' | 'folder'; id: string };

export type RefreshCandidate = {
  id: string;
  url: string;
  last_refreshed_at: string | Date | null;
  refresh_failed_at?: string | Date | null;
  channel_metadata: unknown;
};

export type ScheduledRefreshStore = {
  withAccountRefreshLock<T>(
    userId: string,
    work: () => Promise<T>,
  ): Promise<{ acquired: false } | { acquired: true; value: T }>;
  listSubscriptionsForRefresh(userId: string, scope: RefreshScope): Promise<RefreshCandidate[]>;
  persistRefresh(
    userId: string,
    subscriptionId: string,
    feed: PublisherFeed,
    refreshedAt: string,
  ): Promise<void>;
  recordFailure(
    userId: string,
    subscriptionId: string,
    error: unknown,
    startedAt: Date,
  ): Promise<void>;
};

export type RefreshDueOptions = {
  scope?: RefreshScope;
  now?: Date;
  failedAt?: Map<string, number>;
  respectPersistedFailures?: boolean;
  fetchSource(url: string): Promise<PublisherFeed>;
};

export type RefreshDueResult = { skipped: boolean; refreshed: number; failed: number };

const retryDelayMs = 30 * 60 * 1000;
const refreshConcurrency = 2;

function channelMetadata(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value))
    return value as Record<string, unknown>;
  return {};
}

function valuesAt(value: unknown, key: string): string[] {
  if (!value || typeof value !== 'object') return [];
  const list = Reflect.get(value, key);
  if (!Array.isArray(list)) return [];
  return list.map(String);
}

function recentFailure(value: string | Date | null | undefined, now: Date): boolean {
  if (!value) return false;
  const failedAt = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(failedAt) && now.getTime() - failedAt < retryDelayMs;
}

/** Publisher refresh policy: honor RSS TTL/skip hints, with a one-hour default and 15-minute floor. */
export function isRefreshDue(
  source: Pick<RefreshCandidate, 'last_refreshed_at' | 'channel_metadata'>,
  now = new Date(),
): boolean {
  const metadata = channelMetadata(source.channel_metadata);
  const utcHour = String(now.getUTCHours());
  const utcDay = now.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const skipHours = valuesAt(metadata['skipHours'], 'hour');
  const skipDays = valuesAt(metadata['skipDays'], 'day');
  if (
    skipHours.some((hour) => /^\d+$/.test(hour) && Number(hour) === Number(utcHour)) ||
    skipDays.some((day) => day.toLowerCase() === utcDay.toLowerCase())
  )
    return false;

  const rawTtl = Number(metadata['ttl']);
  const ttlMinutes = Number.isFinite(rawTtl) && rawTtl > 0 ? Math.max(15, rawTtl) : 60;
  if (!source.last_refreshed_at) return true;
  const refreshedAt =
    source.last_refreshed_at instanceof Date
      ? source.last_refreshed_at.getTime()
      : Date.parse(source.last_refreshed_at);
  return !Number.isFinite(refreshedAt) || now.getTime() - refreshedAt >= ttlMinutes * 60_000;
}

/** Checks only sources relevant to the active view and refreshes due ones without blocking readers. */
export async function refreshDueSources(
  store: ScheduledRefreshStore,
  userId: string,
  options: RefreshDueOptions,
): Promise<RefreshDueResult> {
  const now = options.now ?? new Date();
  const scope = options.scope ?? { type: 'all' as const };
  const locked = await store.withAccountRefreshLock(userId, async () => {
    const sources = await store.listSubscriptionsForRefresh(userId, scope);
    const due = sources.filter((source) => {
      if (!isRefreshDue(source, now)) return false;
      const memoryFailure = options.failedAt?.get(source.id);
      if (memoryFailure !== undefined && now.getTime() - memoryFailure < retryDelayMs) return false;
      if (options.respectPersistedFailures && recentFailure(source.refresh_failed_at, now))
        return false;
      return true;
    });

    let next = 0;
    let refreshed = 0;
    let failed = 0;
    const worker = async () => {
      while (next < due.length) {
        const source = due[next++];
        if (!source) continue;
        const startedAt = new Date();
        const dependencies: RefreshSubscriptionDependencies = {
          fetchFeed: options.fetchSource,
          persistRefresh: (id, feed, refreshedAt) =>
            store.persistRefresh(userId, id, feed, refreshedAt),
          now: () => startedAt,
        };
        try {
          await refreshSubscription({ id: source.id, url: source.url }, dependencies);
          refreshed++;
          options.failedAt?.delete(source.id);
        } catch (error) {
          failed++;
          options.failedAt?.set(source.id, startedAt.getTime());
          try {
            await store.recordFailure(userId, source.id, error, startedAt);
          } catch {
            // A source failure should not stop other due sources from refreshing.
          }
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(refreshConcurrency, due.length) }, worker));
    return { skipped: false, refreshed, failed };
  });

  return locked.acquired ? locked.value : { skipped: true, refreshed: 0, failed: 0 };
}
