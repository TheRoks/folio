import { configured } from '@/lib/infrastructure/auth/server';
import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import {
  loadReaderCollections,
  type ReaderCollections,
} from '@/lib/infrastructure/postgres/queries/reader-collections';
import { getArticleList } from '@/lib/infrastructure/postgres/queries/articles';
import { isValidTimeZone, startOfDayInTimeZone } from '@/lib/domain/time-zone';
import { cookies } from 'next/headers';
import { defaultPreferences, parsePreferences } from '@/lib/domain/preferences';
import { articleListKey, getInitialReaderView } from './_features/reader/state/reader-state';
import { Suspense } from 'react';
import { SignInLoader } from './_features/auth/sign-in-loader';
import { ReaderLoading } from './_features/reader/components/list/loading-placeholders';
import Reader from './_features/reader/reader';
import type { ArticleList, ArticleListFilters } from '@/lib/contracts/reader';
import { Rss } from 'lucide-react';
export default function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <Suspense fallback={<ReaderLoading />}>
      <ReaderPage searchParams={searchParams} />
    </Suspense>
  );
}
async function ReaderPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  if (!configured()) return <Welcome missing error={params.error} />;
  const context = await userDatabase();
  if (!context) return <Welcome error={params.error} />;
  const { user } = context;
  let collections: ReaderCollections;
  try {
    collections = await loadReaderCollections(user.id);
  } catch (failure) {
    return (
      <main className="setup">
        <h1>Couldn’t load your reader</h1>
        <p>{failure instanceof Error ? failure.message : 'Database error.'}</p>
        <p>Check that the database migration has been applied, then reload.</p>
        <form action="/auth/logout" method="post">
          <button>Sign out</button>
        </form>
      </main>
    );
  }
  const initialPreferences = collections.savedPreferenceSettings
    ? parsePreferences(collections.savedPreferenceSettings)
    : null;
  const preferencesForStart = initialPreferences ?? defaultPreferences;
  const initialView = getInitialReaderView(preferencesForStart, collections.folders);
  const status = preferencesForStart.hideRead ? 'unread' : 'all';
  const timezone = (await cookies()).get('folio_timezone')?.value;
  const initialTimeZone = isValidTimeZone(timezone) ? timezone : null;
  const initialFilters: ArticleListFilters = {
    view: initialView.type,
    status,
    sort: preferencesForStart.sort,
    ...(initialView.id ? { id: initialView.id } : {}),
    ...(initialView.type === 'today' ? { since: startOfDayInTimeZone(new Date(), timezone) } : {}),
  };
  let initialListing: ArticleList | null = null;
  if (initialView.type !== 'today' || initialTimeZone) {
    try {
      initialListing = await getArticleList(user.id, initialFilters, postgresPool());
    } catch {
      // The client request path remains available if the initial list query fails.
      console.error('[folio] Could not render the initial article list.');
    }
  }
  const initialListingKey = articleListKey(initialView, '', '', status, preferencesForStart.sort);
  return (
    <Reader
      initial={{
        feeds: collections.feeds,
        folders: collections.folders,
        boards: collections.boards,
      }}
      email={user.email || ''}
      initialPreferences={initialPreferences}
      initialListing={initialListing}
      initialListingKey={initialListingKey}
      initialTimeZone={initialTimeZone}
    />
  );
}
function Welcome({ missing, error }: { missing?: boolean; error?: string | undefined }) {
  return (
    <main className="welcome">
      <div className="welcome-brand">
        <span className="brand-icon">
          <Rss size={19} />
        </span>{' '}
        folio<span className="brand-dot">.</span>
      </div>
      <div className="welcome-main">
        <div className="eyebrow">A LITTLE MORE SIGNAL, A LITTLE LESS NOISE</div>
        <h1>
          Make space for
          <br />
          <em>better reading.</em>
        </h1>
        <p>
          All the sources you care about, gathered in one thoughtful place. Read at your own pace.
        </p>
        {missing ? (
          <div className="notice">
            Configure Google sign-in and DATABASE_URL as described in the README.
          </div>
        ) : (
          <SignInLoader />
        )}
        {error && (
          <p className="error">
            Sign-in couldn’t be completed. Check your Google configuration and try again.
          </p>
        )}
        <div className="welcome-note">YOUR OWN CORNER OF THE INTERNET</div>
      </div>
      <div className="welcome-art">
        <div className="art-card">
          <div className="art-top">
            THE DAILY EDIT <span>✳</span>
          </div>
          <div className="art-line" />
          <p>
            Thoughtful stories,
            <br />
            <i>without the noise.</i>
          </p>
          <div className="art-lines">
            A quieter way to stay curious.
            <br />
            Collected from the places you trust.
          </div>
          <div className="art-bottom">
            A READER FOR THE CURIOUS <span>01 / 03</span>
          </div>
        </div>
      </div>
    </main>
  );
}
