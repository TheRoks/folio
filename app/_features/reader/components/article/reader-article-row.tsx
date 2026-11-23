'use client';

import Image from 'next/image';
import dynamic from 'next/dynamic';
import { memo } from 'react';
import { Bookmark, Check, Circle } from 'lucide-react';
import type { Article, FolderType } from '@/lib/contracts/reader';
import type { ArticleLayout } from '@/lib/domain/preferences';
import { useReaderDateFormatter } from '../../reader-date-context';
import { ArticleBodyLoading } from '../list/loading-placeholders';

const ArticleActions = dynamic(() =>
  import('./article-actions').then((module) => module.ArticleActions),
);
const InlineArticleBody = dynamic(
  () => import('./inline-article-body').then((module) => module.InlineArticleBody),
  { loading: () => <ArticleBodyLoading /> },
);

export const ReaderArticleRow = memo(function ReaderArticleRow({
  article,
  sourceTitle,
  layout,
  selected,
  boards,
  busy,
  onOpen,
  onAction,
  onCreateBoard,
}: {
  article: Article;
  sourceTitle: string;
  layout: ArticleLayout;
  selected: boolean;
  boards: FolderType[];
  busy: boolean;
  onOpen(article: Article): void;
  onAction(body: object): Promise<boolean>;
  onCreateBoard(): void;
}) {
  const formatDate = useReaderDateFormatter();
  return (
    <article
      className={`article-row ${article.is_read ? 'is-read' : 'is-unread'} ${selected ? 'selected' : ''}`}
    >
      {layout === 'article' && (
        <div className="inline-reading-toolbar">
          <ArticleActions
            article={article}
            boards={boards}
            action={onAction}
            createBoard={onCreateBoard}
          />
        </div>
      )}
      <button className="article-open" onClick={() => onOpen(article)}>
        <div className="article-copy">
          <div className="article-meta">
            <span className="source-mark">{sourceTitle.slice(0, 1).toUpperCase()}</span>
            <strong title={sourceTitle}>{sourceTitle}</strong>
            <span aria-hidden="true">·</span>
            <time dateTime={article.published_at}>
              {article.publisher_published_at === null ? 'Added ' : ''}
              {formatDate(article.published_at, { includeYear: true })}
            </time>
            {!article.is_read && <span className="unread-label">Unread</span>}
          </div>
          <h2>{article.title}</h2>
          {article.excerpt && <p>{article.excerpt}</p>}
        </div>
        {layout !== 'article' && article.image_url ? (
          <div className="thumb" aria-hidden="true">
            <Image
              src={`/api/article-image?url=${encodeURIComponent(article.image_url)}`}
              alt=""
              fill
              sizes="(max-width: 600px) 96px, 112px"
              unoptimized
            />
          </div>
        ) : layout === 'cards' ? (
          <div className="thumb thumb-placeholder" aria-hidden="true">
            <span>{sourceTitle.trim().slice(0, 1).toUpperCase()}</span>
          </div>
        ) : null}
      </button>
      {layout === 'article' && <InlineArticleBody id={article.id} />}
      {layout !== 'article' && (
        <div className="article-actions">
          <button
            className="icon-button"
            type="button"
            disabled={busy}
            title={article.is_read ? 'Mark unread' : 'Mark read'}
            aria-label={`${article.is_read ? 'Mark unread' : 'Mark read'}: ${article.title}`}
            onClick={() =>
              void onAction({
                action: 'setArticleRead',
                id: article.id,
                read: !article.is_read,
              })
            }
          >
            {article.is_read ? <Circle size={17} /> : <Check size={17} />}
          </button>
          <button
            className={`icon-button ${article.is_saved ? 'is-saved' : ''}`}
            type="button"
            disabled={busy}
            title={article.is_saved ? 'Remove from read later' : 'Save for later'}
            aria-label={`${article.is_saved ? 'Remove from read later' : 'Save for later'}: ${article.title}`}
            onClick={() =>
              void onAction({
                action: 'setArticleSaved',
                id: article.id,
                saved: !article.is_saved,
              })
            }
          >
            <Bookmark size={17} fill={article.is_saved ? 'currentColor' : 'none'} />
          </button>
        </div>
      )}
      <span className="read-sentinel" data-article-id={article.id} aria-hidden="true" />
    </article>
  );
});
