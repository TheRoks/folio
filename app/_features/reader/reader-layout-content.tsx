import type { ReactNode } from 'react';
import { loadReaderBootstrap } from './server/load-reader-bootstrap';
import { ReaderDateProvider } from './reader-date-context';
import Reader from './reader';
import { WelcomePage } from '../auth/welcome-page';

export async function ReaderLayoutContent({ children }: { children: ReactNode }) {
  const bootstrap = await loadReaderBootstrap();

  if (bootstrap.kind === 'welcome') return <WelcomePage missing={bootstrap.missingConfiguration} />;

  if (bootstrap.kind === 'setup-error')
    return (
      <main className="setup">
        <h1>Couldn’t load your reader</h1>
        <p>{bootstrap.message}</p>
        <p>Check that the database migration has been applied, then reload.</p>
        <form action="/auth/logout" method="post">
          <button>Sign out</button>
        </form>
      </main>
    );

  return (
    <ReaderDateProvider initialTimeZone={bootstrap.timeZone}>
      <Reader
        initial={bootstrap.data}
        email={bootstrap.email}
        initialPreferences={bootstrap.preferences}
        initialListing={bootstrap.listing}
        initialListingKey={bootstrap.listingKey}
        refreshRevision={bootstrap.refreshRevision}
        initialTimeZone={bootstrap.timeZone}
        defaultView={bootstrap.defaultView}
      >
        {children}
      </Reader>
    </ReaderDateProvider>
  );
}
