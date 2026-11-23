'use client';

import type { ReactNode } from 'react';
import { memo } from 'react';
import Link from 'next/link';
import type { ReaderView } from '@/lib/contracts/reader';

export const ReaderSidebarNavItem = memo(function ReaderSidebarNavItem({
  target,
  href,
  label,
  icon,
  unread,
  active,
  busy,
  markReadNav,
  onRouteLink,
  onMarkRead,
  menu,
}: {
  target: ReaderView;
  href: string;
  label: string;
  icon: ReactNode;
  unread?: number;
  active: boolean;
  busy: boolean;
  markReadNav: boolean;
  onRouteLink(): void;
  onMarkRead(target: ReaderView): void;
  menu?: ReactNode;
}) {
  return (
    <div className={`nav-row ${menu ? 'has-source-menu' : ''} ${unread ? 'has-unread' : ''}`}>
      <Link
        href={href}
        className={`nav-item ${active ? 'active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={onRouteLink}
      >
        {icon}
        <span>{label}</span>
      </Link>
      {!!unread &&
        (markReadNav && (target.type === 'feed' || target.type === 'all') ? (
          <button
            className="nav-unread-count"
            type="button"
            disabled={busy}
            aria-label={`Mark ${label} as read, ${unread} unread`}
            title={`Mark ${label} as read`}
            onClick={() => onMarkRead(target)}
          >
            {unread}
          </button>
        ) : (
          <span className="nav-unread-count nav-unread-static" aria-label={`${unread} unread`}>
            {unread}
          </span>
        ))}
      {menu}
    </div>
  );
});
