import type { ReactNode } from 'react';
import Link from 'next/link';

function BrandMark() {
  return (
    <svg aria-hidden="true" className="marketing-mark" viewBox="0 0 32 32" fill="none">
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <path
        d="M8.2 12.1c4.6-4.3 11.9-3.6 15.1 1.8M8.1 18.1c3.1-2.9 7.9-2.4 10.1 1.2M8.1 24c1.7-1.6 4.1-1.3 5.2.6"
        stroke="white"
        strokeLinecap="round"
        strokeWidth="2.1"
      />
      <circle cx="22.2" cy="23.5" r="2.1" fill="#E8A08A" />
    </svg>
  );
}

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="marketing-shell">
      <header className="marketing-header">
        <Link aria-label="Folio home" className="marketing-brand" href="/">
          <BrandMark />
          <span>
            folio<span className="marketing-brand-dot">.</span>
          </span>
        </Link>
        <nav aria-label="Main navigation" className="marketing-nav">
          <Link className="marketing-nav-link marketing-desktop-link" href="/#how-it-works">
            How it works
          </Link>
          <Link className="marketing-nav-link marketing-desktop-link" href="/about">
            About
          </Link>
          <Link className="marketing-nav-action" href="/reader">
            Open Folio <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>
      {children}
      <footer className="marketing-footer">
        <Link aria-label="Folio home" className="marketing-footer-brand" href="/">
          Folio<span className="marketing-brand-dot">.</span>
        </Link>
        <p>A personal reader for the sources you choose.</p>
        <nav aria-label="Footer navigation">
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link>
          <a href="/llms.txt">For agents</a>
        </nav>
        <small>© 2026 Folio</small>
      </footer>
    </div>
  );
}
