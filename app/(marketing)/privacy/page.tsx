import type { Metadata } from 'next';
import Link from 'next/link';
import { trustPages } from '@/lib/marketing/site-copy';

const page = trustPages.privacy;

export const metadata: Metadata = {
  title: 'Privacy at Folio',
  description: page.description,
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <main className="marketing-document">
      <p className="marketing-eyebrow">HOW THE READER USES DATA</p>
      <h1>{page.title}</h1>
      <p className="document-introduction">
        This notice describes the information the Folio application needs to provide its reader
        features and the limits of this personal project.
      </p>
      {page.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          <p>{section.body}</p>
        </section>
      ))}
      <Link className="document-action" href="/contact">
        Contact information <span aria-hidden="true">↗</span>
      </Link>
    </main>
  );
}
