'use client';

import type { ReactNode } from 'react';
import { memo } from 'react';
import type { ReaderView } from '@/lib/contracts/reader';

export const ReaderSidebarNavItem = memo(function ReaderSidebarNavItem({
  target,
  label,
  icon,
  unread,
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
  active: boolean;
  busy: boolean;
  markReadNav: boolean;
  onNavigate(target: ReaderView): void;
  onMarkRead(target: ReaderView): void;
  menu?: ReactNode;
}) {
  return (
    <div className={`nav-row ${menu ? 'has-source-menu' : ''} ${unread ? 'has-unread' : ''}`}>
      <button
        className={`nav-item ${active ? 'active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={() => onNavigate(target)}
      >
        {icon}
        <span>{label}</span>
      </button>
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
