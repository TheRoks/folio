'use client';

import { useEffect } from 'react';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[folio] The reader route failed to render.', error);
  }, [error]);

  return (
    <main className="fatal-error">
      <section className="fatal-error-card" aria-labelledby="fatal-error-title">
        <span className="overline">YOUR READING ROOM</span>
        <h1 id="fatal-error-title">The reader couldn’t load.</h1>
        <p>Try again. Your account and saved articles haven’t been changed.</p>
        <button className="primary" type="button" onClick={retry}>
          Try again
        </button>
      </section>
    </main>
  );
}
