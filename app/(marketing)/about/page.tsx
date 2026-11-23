import type { Metadata } from 'next';
import Link from 'next/link';
import { trustPages } from '@/lib/marketing/site-copy';

const page = trustPages.about;

export const metadata: Metadata = {
  title: 'About Folio',
  description: page.description,
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <main className="marketing-document">
      <p className="marketing-eyebrow">A PERSONAL READING PROJECT</p>
      <h1>{page.title}</h1>
      <p className="document-introduction">
        Folio brings the sources you choose into one calm place to read, save, and organize stories.
      </p>
      {page.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          <p>{section.body}</p>
        </section>
      ))}
      <Link className="document-action" href="/reader">
        Open Folio <span aria-hidden="true">↗</span>
      </Link>
    </main>
  );
}
