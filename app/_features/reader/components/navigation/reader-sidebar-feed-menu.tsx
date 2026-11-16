'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Ellipsis,
  FolderInput,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { FolderType, SubscriptionSummary } from '@/lib/contracts/reader';

type MenuPage = 'actions' | 'organize' | 'unfollow';
type MenuPosition = { left: number; top: number };

export function ReaderSidebarFeedMenu({
  feed,
  folders,
  unread,
  busy,
  onAction,
  onRefresh,
  onUnfollow,
}: {
  feed: SubscriptionSummary;
  folders: FolderType[];
  unread: number;
  busy: boolean;
  onAction(action: object): Promise<boolean>;
  onRefresh(feed: SubscriptionSummary): void;
  onUnfollow(feedId: string): Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<MenuPage>('actions');
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const placeMenu = (targetPage: MenuPage): MenuPosition => {
    const anchor = triggerRef.current?.getBoundingClientRect();
    if (!anchor) return { left: 12, top: 12 };

    const margin = 12;
    const width = Math.min(264, window.innerWidth - margin * 2);
    const estimatedHeight =
      targetPage === 'organize'
        ? Math.min(window.innerHeight - margin * 2, 108 + 38 * folders.length)
        : targetPage === 'unfollow'
          ? 210
          : 208;
    const left = Math.max(
      margin,
      Math.min(anchor.right - width, window.innerWidth - width - margin),
    );
    const below = anchor.bottom + 8;
    const top =
      below + estimatedHeight <= window.innerHeight - margin
        ? below
        : Math.max(margin, anchor.top - estimatedHeight - 8);
    return { left, top };
  };

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPage('actions');
    setPosition(null);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    if (!menu) return;
    menu.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [open, page]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        !menuRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        close();
      }
    };
    const onWindowChange = () => close();
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onWindowChange);
    window.addEventListener('scroll', onWindowChange, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onWindowChange);
      window.removeEventListener('scroll', onWindowChange, true);
    };
  }, [close, open]);

  const runAction = async (action: object) => {
    if (await onAction(action)) close(true);
  };

  const showPage = (nextPage: MenuPage) => {
    setPosition(placeMenu(nextPage));
    setPage(nextPage);
  };

  const moveTo = async (folderId: string | null) => {
    if (
      await onAction({
        action: 'moveFeed',
        id: feed.id,
        folderId,
      })
    ) {
      close(true);
    }
  };

  const unfollow = async () => {
    if (await onUnfollow(feed.id)) close();
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(
        '[role^="menuitem"]:not(:disabled):not([aria-disabled="true"])',
      ) ?? [],
    );
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);

    if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = (currentIndex + offset + items.length) % items.length;
      items[nextIndex]?.focus();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      (event.key === 'Home' ? items[0] : items.at(-1))?.focus();
      return;
    }
    if (event.key === 'ArrowLeft' && page !== 'actions') {
      event.preventDefault();
      showPage('actions');
    } else if (event.key === 'ArrowRight' && page === 'actions') {
      const active = document.activeElement;
      if (active?.getAttribute('data-opens-organize') === 'true') {
        event.preventDefault();
        showPage('organize');
      }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        className={`source-menu-trigger ${open ? 'is-open' : ''}`}
        type="button"
        aria-label={`More options for ${feed.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title={`More options for ${feed.title}`}
        onClick={() => {
          if (open) close();
          else {
            setPage('actions');
            setPosition(placeMenu('actions'));
            setOpen(true);
          }
        }}
      >
        <Ellipsis size={17} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            className="source-context-menu"
            role="menu"
            aria-label={`${feed.title} options`}
            data-page={page}
            style={{
              left: position?.left ?? 0,
              top: position?.top ?? 0,
              visibility: position ? 'visible' : 'hidden',
            }}
            onKeyDown={onMenuKeyDown}
          >
            {page === 'actions' && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy || unread === 0}
                  onClick={() => void runAction({ action: 'markRead', feedId: feed.id })}
                >
                  <Check size={18} aria-hidden="true" />
                  <span>Mark as read</span>
                  {unread > 0 && <small>{unread}</small>}
                </button>
                <div className="source-menu-separator" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="menu"
                  data-opens-organize="true"
                  disabled={busy}
                  onClick={() => showPage('organize')}
                >
                  <FolderInput size={18} aria-hidden="true" />
                  <span>Reorganize feed</span>
                  <ChevronRight className="source-menu-chevron" size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => {
                    close();
                    onRefresh(feed);
                  }}
                >
                  <RefreshCw size={18} aria-hidden="true" />
                  <span>Refresh source</span>
                </button>
                <div className="source-menu-separator" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  className="is-destructive"
                  disabled={busy}
                  onClick={() => showPage('unfollow')}
                >
                  <Trash2 size={18} aria-hidden="true" />
                  <span>Unfollow</span>
                </button>
              </>
            )}
            {page === 'organize' && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className="source-menu-back"
                  onClick={() => showPage('actions')}
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  <span>Reorganize feed</span>
                </button>
                <div className="source-menu-separator" role="separator" />
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={!feed.folder_id}
                  disabled={busy}
                  onClick={() => {
                    if (!feed.folder_id) close(true);
                    else void moveTo(null);
                  }}
                >
                  <span className="source-menu-check">
                    {!feed.folder_id && <Check size={16} aria-hidden="true" />}
                  </span>
                  <span>Unfiled sources</span>
                </button>
                {folders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={feed.folder_id === folder.id}
                    disabled={busy}
                    onClick={() => {
                      if (feed.folder_id === folder.id) close(true);
                      else void moveTo(folder.id);
                    }}
                  >
                    <span className="source-menu-check">
                      {feed.folder_id === folder.id && <Check size={16} aria-hidden="true" />}
                    </span>
                    <span>{folder.name}</span>
                  </button>
                ))}
                {!folders.length && feed.folder_id === null && (
                  <p className="source-menu-note">Create a folder to organize this source.</p>
                )}
              </>
            )}
            {page === 'unfollow' && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className="source-menu-back"
                  onClick={() => showPage('actions')}
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                  <span>Source options</span>
                </button>
                <div className="source-menu-separator" role="separator" />
                <div className="source-menu-confirmation">
                  <strong>Unfollow this source?</strong>
                  <p>Its articles will be removed from your library.</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className="is-destructive"
                  disabled={busy}
                  onClick={() => void unfollow()}
                >
                  <Trash2 size={18} aria-hidden="true" />
                  <span>Unfollow {feed.title}</span>
                </button>
              </>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
