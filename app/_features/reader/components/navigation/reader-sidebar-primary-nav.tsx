'use client';

import { memo } from 'react';
import { Archive, Bookmark, Inbox } from 'lucide-react';
import type { ReaderView } from '@/lib/contracts/reader';
import type { ListingState } from '../../hooks/use-article-listing';
import { ReaderSidebarNavItem } from './reader-sidebar-nav-item';

export const ReaderSidebarPrimaryNav = memo(function ReaderSidebarPrimaryNav({
  view,
  listing,
  busy,
  markReadNav,
  onNavigate,
  onMarkRead,
}: {
  view: ReaderView;
  listing: ListingState | null;
  busy: boolean;
  markReadNav: boolean;
  onNavigate(view: ReaderView): void;
  onMarkRead(view: ReaderView): void;
}) {
  const totalUnread = listing?.counts.reduce((total, item) => total + item.count, 0) ?? 0;

  return (
    <>
      <div className="side-label">YOUR READING</div>
      <ReaderSidebarNavItem
        target={{ type: 'today' }}
        label="Today"
        icon={<Inbox size={17} />}
        unread={listing?.todayUnreadTotal ?? 0}
        active={view.type === 'today'}
        busy={busy}
        markReadNav={markReadNav}
        onNavigate={onNavigate}
        onMarkRead={onMarkRead}
      />
      <ReaderSidebarNavItem
        target={{ type: 'all' }}
        label="All articles"
        icon={<Archive size={17} />}
        unread={totalUnread}
        active={view.type === 'all'}
        busy={busy}
        markReadNav={markReadNav}
        onNavigate={onNavigate}
        onMarkRead={onMarkRead}
      />
      <ReaderSidebarNavItem
        target={{ type: 'saved' }}
        label="Read later"
        icon={<Bookmark size={17} />}
        unread={listing?.savedUnreadTotal ?? 0}
        active={view.type === 'saved'}
        busy={busy}
        markReadNav={markReadNav}
        onNavigate={onNavigate}
        onMarkRead={onMarkRead}
      />
    </>
  );
});
