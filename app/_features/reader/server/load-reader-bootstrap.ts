import 'server-only';

import { startOfDayInTimeZone } from '@/lib/domain/time-zone';
import { defaultPreferences, parsePreferences, type Preferences } from '@/lib/domain/preferences';
import type { ArticleList, ArticleListFilters, Data, ReaderView } from '@/lib/contracts/reader';
import { configured } from '@/lib/infrastructure/auth/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { loadReaderCollections } from '@/lib/infrastructure/postgres/queries/reader-collections';
import { getArticleList } from '@/lib/infrastructure/postgres/queries/articles';
import { getInitialReaderView } from '../state/reader-state';
import { articleListKey } from '../state/reader-state';
import { getReaderTimeZone } from './reader-time-zone';

export type ReaderBootstrapResult =
  | { kind: 'welcome'; missingConfiguration: boolean }
  | { kind: 'setup-error'; message: string }
  | {
      kind: 'reader';
      data: Data;
      email: string;
      preferences: Preferences | null;
      listing: ArticleList | null;
      listingKey: string;
      refreshRevision: string;
      timeZone: string | null;
      defaultView: ReaderView;
    };

export async function loadReaderBootstrap(): Promise<ReaderBootstrapResult> {
  if (!configured()) return { kind: 'welcome', missingConfiguration: true };

  const context = await userDatabase();
  if (!context) return { kind: 'welcome', missingConfiguration: false };

  const { user } = context;
  try {
    const collections = await loadReaderCollections(user.id);
    const preferences = collections.savedPreferenceSettings
      ? parsePreferences(collections.savedPreferenceSettings)
      : null;
    const defaultView = getInitialReaderView(
      preferences ?? defaultPreferences,
      collections.folders,
    );
    const preferencesForStart = preferences ?? defaultPreferences;
    const data: Data = {
      feeds: collections.feeds,
      folders: collections.folders,
      boards: collections.boards,
    };
    const timeZone = await getReaderTimeZone();
    const status = preferencesForStart.hideRead ? 'unread' : 'all';
    const filters: ArticleListFilters = {
      view: defaultView.type,
      status,
      sort: preferencesForStart.sort,
      todaySince: startOfDayInTimeZone(new Date(), timeZone ?? undefined),
      ...(defaultView.id ? { id: defaultView.id } : {}),
      ...(defaultView.type === 'today'
        ? { since: startOfDayInTimeZone(new Date(), timeZone ?? undefined) }
        : {}),
    };
    let listing: ArticleList | null = null;
    if (defaultView.type !== 'today' || timeZone) {
      try {
        listing = await getArticleList(user.id, filters, postgresPool());
      } catch {
        console.error('[folio] Could not render the initial article list.');
      }
    }

    return {
      kind: 'reader',
      data,
      email: user.email || '',
      preferences,
      listing,
      listingKey: articleListKey(defaultView, '', '', status, preferencesForStart.sort),
      refreshRevision: collections.refreshRevision,
      timeZone,
      defaultView,
    };
  } catch (failure) {
    return {
      kind: 'setup-error',
      message: failure instanceof Error ? failure.message : 'Database error.',
    };
  }
}
