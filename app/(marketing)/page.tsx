import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { homepageContent, siteUrl } from '@/lib/marketing/site-copy';

export const metadata: Metadata = {
  title: 'Folio — a personal RSS, Atom & JSON Feed reader',
  description:
    'Folio brings your RSS, Atom, and JSON Feed subscriptions into one calm personal reader. Follow trusted sources, organize articles, and read at your own pace.',
  keywords: [
    'Folio',
    'personal RSS reader',
    'RSS reader',
    'Atom feed reader',
    'JSON Feed reader',
    'feed reader',
  ],
  alternates: { canonical: '/' },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${siteUrl}/#organization`,
      name: 'Folio',
      description: 'Folio is a personal project that provides an RSS, Atom, and JSON Feed reader.',
      url: siteUrl,
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${siteUrl}/#application`,
      name: 'Folio',
      description:
        'A personal RSS, Atom, and JSON Feed reader for following chosen sources, organizing subscriptions, and saving articles to read later.',
      url: siteUrl,
      applicationCategory: 'NewsApplication',
      operatingSystem: 'Web browser',
      browserRequirements: 'Requires a modern web browser and Google sign-in.',
      keywords: ['RSS reader', 'Atom reader', 'JSON Feed reader', 'personal feed reader'],
      knowsAbout: [
        'RSS feeds',
        'Atom feeds',
        'JSON Feed',
        'personal news readers',
        'OPML subscription import and export',
      ],
      featureList: [
        'Read RSS, Atom, and JSON Feed subscriptions',
        'Organize subscriptions into folders',
        'Save articles for later and collect them on boards',
        'Import and export subscriptions with OPML',
      ],
      publisher: { '@id': `${siteUrl}/#organization` },
    },
  ],
};

const previewStories = [
  {
    source: 'Daily Edit',
    readingTime: '8 min read',
    title: 'Small ideas for a more curious day',
    note: 'A story from a source you follow',
    accent: 'clay',
  },
  {
    source: 'Studio Notes',
    readingTime: '5 min read',
    title: 'Notes on making room to think',
    note: 'Saved to your reading desk',
    accent: 'indigo',
  },
] as const;

export default async function HomePage() {
  const nonce = (await headers()).get('x-nonce');

  return (
    <main className="promo-page">
      <script
        type="application/ld+json"
        nonce={nonce ?? undefined}
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
      />
      <section aria-labelledby="promo-title" className="promo-hero">
        <div className="promo-copy">
          <p className="marketing-eyebrow">{homepageContent.eyebrow}</p>
          <h1 id="promo-title">{homepageContent.title}</h1>
          <p className="promo-introduction">{homepageContent.introduction}</p>
          <div className="promo-actions">
            <Link className="promo-primary-action" href="/reader">
              Open your reader <span aria-hidden="true">↗</span>
            </Link>
            <Link className="promo-secondary-action" href="#how-it-works">
              See how it works <span aria-hidden="true">↓</span>
            </Link>
          </div>
          <ul aria-label="Supported feed formats" className="format-list">
            {homepageContent.formats.map((format) => (
              <li key={format}>{format}</li>
            ))}
          </ul>
        </div>

        <aside aria-label="Example of a Folio reading list" className="reader-preview">
          <div className="reader-preview-topline">
            <div className="reader-preview-brand">
              <span className="preview-mark">f.</span>
              <span>SAMPLE READING LIST</span>
            </div>
            <span className="preview-status">
              <i /> SAMPLE FEEDS
            </span>
          </div>
          <div className="reader-preview-heading">
            <div>
              <p className="preview-label">A LITTLE ROOM TO CATCH UP</p>
              <h2>Today, at your pace</h2>
            </div>
            <span className="preview-count">
              <span aria-hidden="true">{String(previewStories.length).padStart(2, '0')}</span>
              <span className="preview-count-label">stories</span>
            </span>
          </div>
          {previewStories.map((story) => (
            <div className="preview-story" key={story.source}>
              <span
                aria-hidden="true"
                className={`preview-source-icon preview-source-${story.accent}`}
              >
                {story.source.charAt(0).toUpperCase()}
              </span>
              <div>
                <p>
                  {story.source} <span>· {story.readingTime}</span>
                </p>
                <h3>{story.title}</h3>
                <span className="preview-story-note">{story.note}</span>
              </div>
              <span aria-hidden="true" className="preview-bookmark">
                ⌑
              </span>
            </div>
          ))}
          <div className="reader-preview-footer">
            <span>
              <i /> Stories from the sources you choose
            </span>
          </div>
          <span aria-hidden="true" className="preview-orbit preview-orbit-one" />
          <span aria-hidden="true" className="preview-orbit preview-orbit-two" />
        </aside>
      </section>

      <section aria-labelledby="features-title" className="promo-features" id="how-it-works">
        <div className="features-heading">
          <p className="marketing-eyebrow">A READER THAT FOLLOWS YOUR LEAD</p>
          <h2 id="features-title">Your sources. Your way of reading.</h2>
          <p>
            Folio keeps the useful parts of following the open web together: a place for your
            sources, a little order for the stories, and room to read.
          </p>
        </div>
        <div className="feature-grid">
          {homepageContent.features.map((feature) => (
            <article className="feature-card" key={feature.number}>
              <span className="feature-number">{feature.number}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="closing-title" className="promo-closing">
        <p className="marketing-eyebrow">MAKE THE WEB YOURS AGAIN</p>
        <h2 id="closing-title">{homepageContent.closing}</h2>
        <Link className="promo-primary-action promo-closing-action" href="/reader">
          Open Folio <span aria-hidden="true">↗</span>
        </Link>
      </section>
    </main>
  );
}
