'use client';

import type { ReactNode } from 'react';
import { memo } from 'react';
import type { ReaderView } from '@/lib/contracts/reader';

export const ReaderSidebarNavItem = memo(function ReaderSidebarNavItem({
  target,
  label,
  icon,
  unread,
  count,
  active,
  busy,
  markReadNav,
  onNavigate,
  onMarkRead,
  menu,
}: {
  target: ReaderView;
  label: string;
  icon: ReactNode;
  unread?: number;
  count?: number;
  active: boolean;
  busy: boolean;
  markReadNav: boolean;
  onNavigate(target: ReaderView): void;
  onMarkRead(target: ReaderView): void;
  menu?: ReactNode;
}) {
  const badgeCount = count ?? unread;
  const badgeLabel =
    count !== undefined
      ? `${count} ${count === 1 ? 'article' : 'articles'}`
      : `${unread ?? 0} unread`;
  const canMarkRead =
    unread !== undefined && markReadNav && (target.type === 'feed' || target.type === 'all');

  return (
    <div className={`nav-row ${menu ? 'has-source-menu' : ''} ${badgeCount ? 'has-unread' : ''}`}>
      <button
        className={`nav-item ${active ? 'active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={() => onNavigate(target)}
      >
        {icon}
        <span>{label}</span>
      </button>
      {badgeCount !== undefined &&
        (count !== undefined || badgeCount > 0) &&
        (canMarkRead ? (
          <button
            className="nav-unread-count"
            type="button"
            disabled={busy}
            aria-label={`Mark ${label} as read, ${badgeCount} unread`}
            title={`Mark ${label} as read`}
            onClick={() => onMarkRead(target)}
          >
            {badgeCount}
          </button>
        ) : (
          <span className="nav-unread-count nav-unread-static" aria-label={badgeLabel}>
            {badgeCount}
          </span>
        ))}
      {menu}
    </div>
  );
});
