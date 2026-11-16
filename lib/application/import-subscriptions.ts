import type { OpmlDocument, OpmlFeed } from '../contracts/opml';
import { normalizeSubscriptionUrl } from '../domain/subscription.ts';

export interface SubscriptionImportTransaction {
  listSubscriptionUrls(): Promise<string[]>;
  listFolders(): Promise<{ id: string; name: string }[]>;
  createFolder(name: string): Promise<string>;
  createSubscription(feed: OpmlFeed, folderId: string | null): Promise<string | null>;
}

export interface SubscriptionImportStore {
  withImportTransaction<T>(
    work: (transaction: SubscriptionImportTransaction) => Promise<T>,
  ): Promise<T>;
}

export type SubscriptionImportResult = {
  added: { id: string; title: string }[];
  skipped: number;
  invalid: number;
};

/** Applies OPML import rules without coupling them to HTTP or PostgreSQL. */
export async function importSubscriptions(
  document: OpmlDocument,
  store: SubscriptionImportStore,
): Promise<SubscriptionImportResult> {
  return store.withImportTransaction(async (transaction) => {
    const existingUrls = await transaction.listSubscriptionUrls();
    const urls = new Set(
      existingUrls.map((value) => {
        try {
          return normalizeSubscriptionUrl(value);
        } catch {
          return value;
        }
      }),
    );
    const folders = new Map<string, string>();
    for (const folder of await transaction.listFolders()) {
      if (!folders.has(folder.name)) folders.set(folder.name, folder.id);
    }

    const added: SubscriptionImportResult['added'] = [];
    let skipped = document.duplicates;
    for (const feed of document.feeds) {
      const url = normalizeSubscriptionUrl(feed.url);
      if (urls.has(url)) {
        skipped++;
        continue;
      }

      let folderId: string | null = null;
      if (feed.folder) {
        folderId = folders.get(feed.folder) ?? null;
        if (!folderId) {
          folderId = await transaction.createFolder(feed.folder);
          folders.set(feed.folder, folderId);
        }
      }

      const id = await transaction.createSubscription({ ...feed, url }, folderId);
      if (!id) {
        skipped++;
        continue;
      }
      added.push({ id, title: feed.title });
      urls.add(url);
    }

    return { added, skipped, invalid: document.invalid };
  });
}
