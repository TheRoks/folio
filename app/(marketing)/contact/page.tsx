import type { Metadata } from 'next';
import Link from 'next/link';
import { trustPages } from '@/lib/marketing/site-copy';

const page = trustPages.contact;

export const metadata: Metadata = {
  title: 'Contact Folio',
  description: page.description,
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <main className="marketing-document">
      <p className="marketing-eyebrow">GETTING IN TOUCH</p>
      <h1>{page.title}</h1>
      <p className="document-introduction">
        Folio is a personal project. This page explains the current support and contact options.
      </p>
      {page.sections.map((section) => (
        <section key={section.heading}>
          <h2>{section.heading}</h2>
          <p>{section.body}</p>
        </section>
      ))}
      <Link className="document-action" href="/privacy">
        Read the privacy information <span aria-hidden="true">↗</span>
      </Link>
    </main>
  );
}
