'use client';

import { useEffect } from 'react';

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[folio] The application failed to render.', error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          color: '#252b27',
          background: '#f7f8f5',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <main style={{ maxWidth: 440, textAlign: 'center' }}>
          <p style={{ fontSize: 12, letterSpacing: '0.12em' }}>FOLIO</p>
          <h1 style={{ fontFamily: 'Georgia, serif', fontWeight: 500 }}>Something went wrong.</h1>
          <p>The application couldn’t finish loading. Please try again.</p>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
