'use client';

import { useEffect, useState } from 'react';
import { Bookmark, Check, Circle, Link2 } from 'lucide-react';
import type { Article, FolderType } from '@/lib/contracts/reader';
import { ArticleBoardMenu } from './article-board-menu';

export function ArticleActions({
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
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  useEffect(() => {
    if (copyState === 'idle') return;
    const timer = window.setTimeout(() => setCopyState('idle'), 3000);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  async function copyLink() {
    if (!article.url) return;
    try {
      await navigator.clipboard.writeText(article.url);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  }

  return (
    <div className="article-toolbar-actions">
      <button
        className="icon-button"
        type="button"
        title={article.is_read ? 'Mark unread' : 'Mark read'}
        aria-label={article.is_read ? 'Mark unread' : 'Mark read'}
        onClick={() =>
          void action({
            action: 'setArticleRead',
            id: article.id,
            read: !article.is_read,
          })
        }
      >
        {article.is_read ? <Check size={19} /> : <Circle size={19} />}
      </button>
      <ArticleBoardMenu
        article={article}
        boards={boards}
        action={action}
        createBoard={createBoard}
      />
      <button
        className={`icon-button ${article.is_saved ? 'is-saved' : ''}`}
        type="button"
        title={article.is_saved ? 'Remove from read later' : 'Save for later'}
        aria-label={article.is_saved ? 'Remove from read later' : 'Save for later'}
        onClick={() =>
          void action({
            action: 'setArticleSaved',
            id: article.id,
            saved: !article.is_saved,
          })
        }
      >
        <Bookmark size={19} fill={article.is_saved ? 'currentColor' : 'none'} />
      </button>
      <span className="copy-link-control">
        <button
          className="icon-button"
          type="button"
          title={article.url ? 'Copy original link' : 'Original link unavailable'}
          aria-label="Copy original link"
          disabled={!article.url}
          onClick={() => void copyLink()}
        >
          {copyState === 'copied' ? <Check size={19} /> : <Link2 size={19} />}
        </button>
        {copyState !== 'idle' && (
          <span className="copy-link-feedback" role="status">
            {copyState === 'copied' ? 'Link copied' : 'Could not copy link'}
          </span>
        )}
      </span>
    </div>
  );
}
