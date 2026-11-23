import { Suspense } from 'react';
import { Rss } from 'lucide-react';
import { SignInLoader } from './sign-in-loader';
import { WelcomeError } from './welcome-error';

export function WelcomePage({ missing }: { missing: boolean }) {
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
        <Suspense fallback={null}>
          <WelcomeError />
        </Suspense>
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
