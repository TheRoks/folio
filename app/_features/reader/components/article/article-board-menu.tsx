'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, FolderPlus, Plus } from 'lucide-react';
import type { Article, FolderType } from '@/lib/contracts/reader';

export function ArticleBoardMenu({
  article,
  boards,
  action,
  createBoard,
}: {
  article: Article;
  boards: FolderType[];
  action(body: object): Promise<boolean>;
  createBoard(): void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const [pending, setPending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [boardIds, setBoardIds] = useState<string[]>([]);
  const [membershipsLoaded, setMembershipsLoaded] = useState(false);
  const [membershipsError, setMembershipsError] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const controller = new AbortController();
    fetch(`/api/articles/${encodeURIComponent(article.id)}/boards`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load board memberships.');
        return response.json();
      })
      .then((data: { boardIds?: unknown }) => {
        setBoardIds(
          Array.isArray(data.boardIds)
            ? data.boardIds.filter((id): id is string => typeof id === 'string')
            : [],
        );
        setMembershipsLoaded(true);
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name === 'AbortError') return;
        setMembershipsError(true);
        setMembershipsLoaded(true);
      });
    return () => controller.abort();
  }, [article.id, menuOpen]);

  return (
    <details
      className="article-board-menu"
      ref={menu}
      onToggle={(event) => {
        const open = event.currentTarget.open;
        setMenuOpen(open);
        if (open) {
          setMembershipsLoaded(false);
          setMembershipsError(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menu.current?.open) {
          event.preventDefault();
          event.stopPropagation();
          menu.current.open = false;
          menu.current.querySelector('summary')?.focus();
        }
      }}
    >
      <summary className="icon-button" aria-label="Add to board" title="Add to board">
        <FolderPlus size={19} />
      </summary>
      <div className="article-board-panel">
        <strong>Save to a board</strong>
        {membershipsError ? (
          <p role="alert">Couldn’t load saved boards. Close and reopen this menu to retry.</p>
        ) : !membershipsLoaded ? (
          <p role="status">Loading boards…</p>
        ) : boards.length ? (
          boards.map((board) => {
            const added = boardIds.includes(board.id);
            return (
              <button
                key={board.id}
                type="button"
                disabled={pending}
                aria-pressed={added}
                onClick={async () => {
                  setPending(true);
                  try {
                    const saved = await action({
                      action: 'boardArticle',
                      boardId: board.id,
                      articleId: article.id,
                      add: !added,
                    });
                    if (saved) {
                      setBoardIds((current) =>
                        added
                          ? current.filter((boardId) => boardId !== board.id)
                          : [...current, board.id],
                      );
                      if (menu.current) menu.current.open = false;
                    }
                  } finally {
                    setPending(false);
                  }
                }}
              >
                <span>{board.name}</span>
                {added && <Check size={16} aria-hidden="true" />}
              </button>
            );
          })
        ) : (
          <p>No boards yet.</p>
        )}
        <button
          type="button"
          className="article-board-create"
          onClick={() => {
            if (menu.current) menu.current.open = false;
            createBoard();
          }}
        >
          <Plus size={16} /> Create board
        </button>
      </div>
    </details>
  );
}
