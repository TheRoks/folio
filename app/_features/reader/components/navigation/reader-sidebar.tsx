'use client';

import { memo, useMemo } from 'react';
import Link from 'next/link';
import { Plus, Rss, X } from 'lucide-react';
import type { ReaderSidebarProps } from './reader-sidebar-types';
import { ReaderSidebarPrimaryNav } from './reader-sidebar-primary-nav';
import { ReaderSidebarCollections } from './reader-sidebar-collections';
import { ReaderSidebarAccount } from './reader-sidebar-account';
import { readerViewPath } from '../../state/reader-routing';

export const ReaderSidebar = memo(function ReaderSidebar({
  initial,
  email,
  local,
  mobileNav,
  setMobileNav,
  view,
  listing,
  preferences,
  busy,
  expandedFolders,
  onToggleFolder,
  onOpenFolder,
  onRouteLink,
  onMarkRead,
  onAction,
  onRefreshFeed,
  onUnfollowSource,
  onAddSource,
  onImportOpml,
  onOpenPreferences,
  onCreate,
  onOpenOrganizer,
}: ReaderSidebarProps) {
  const problemFeeds = useMemo(
    () => initial.feeds.filter((feed) => feed.refresh_error_code),
    [initial.feeds],
  );

  return (
    <>
      {mobileNav && (
        <button
          className="mobile-nav-backdrop mobile-only"
          aria-label="Close navigation"
          onClick={() => setMobileNav(false)}
        />
      )}
      <aside
        aria-label="Reader navigation"
        className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}
      >
        <div className="side-top">
          <div className="logo">
            <span className="brand-icon">
              <Rss size={17} />
            </span>{' '}
            folio<span className="brand-dot">.</span>
          </div>
          <button
            className="icon-button mobile-only"
            onClick={() => setMobileNav(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>
        <button
          className="add-source"
          onClick={() => {
            onAddSource();
            setMobileNav(false);
          }}
        >
          <Plus size={17} /> Add source
        </button>
        <div className="sidebar-scroll">
          <div className="opml-actions">
            <button
              onClick={() => {
                onImportOpml();
                setMobileNav(false);
              }}
            >
              Import OPML
            </button>
            <a href="/api/opml/export" download>
              Export OPML
            </a>
          </div>
          {problemFeeds.length > 0 && (
            <details className="source-issues">
              <summary>
                Refresh issues <span>{problemFeeds.length}</span>
              </summary>
              <p>These sources could not be refreshed. Select one for details.</p>
              <ul>
                {problemFeeds.map((feed) => (
                  <li key={feed.id}>
                    <Link
                      href={readerViewPath({ type: 'feed', id: feed.id }, initial)}
                      onClick={onRouteLink}
                    >
                      {feed.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <ReaderSidebarPrimaryNav
            view={view}
            listing={listing}
            busy={busy}
            markReadNav={preferences.markReadNav}
            onRouteLink={onRouteLink}
            onMarkRead={onMarkRead}
          />
          <ReaderSidebarCollections
            initial={initial}
            view={view}
            listing={listing}
            preferences={preferences}
            busy={busy}
            expandedFolders={expandedFolders}
            onToggleFolder={onToggleFolder}
            onOpenFolder={onOpenFolder}
            onRouteLink={onRouteLink}
            onMarkRead={onMarkRead}
            onAction={onAction}
            onRefreshFeed={onRefreshFeed}
            onUnfollowSource={onUnfollowSource}
            onAddSource={onAddSource}
            onCreate={onCreate}
            onOpenOrganizer={onOpenOrganizer}
          />
        </div>
        <ReaderSidebarAccount
          email={email}
          local={local}
          setMobileNav={setMobileNav}
          onOpenPreferences={onOpenPreferences}
        />
      </aside>
    </>
  );
});
