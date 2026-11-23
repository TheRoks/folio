'use client';

import { ViewTransition, useEffect, useRef } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { ArticleBodyLoading } from '../list/loading-placeholders';
import { ArticleActions } from './article-actions';
import { ArticleRichContent } from './article-rich-content';
import type { Article, FolderType } from '@/lib/contracts/reader';
import { useReaderDateFormatter } from '../../reader-date-context';

type ArticleOverlayProps = {
  article: Article;
  source: string;
  boards: FolderType[];
  error: string;
  action: (body: object) => Promise<boolean>;
  createBoard: () => void;
  onClose: () => void;
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  onKeyboardNavigate?: (direction: -1 | 1) => void;
  loading?: boolean;
  bodyError?: string;
};
export function ArticleOverlay({
  article,
  source,
  boards,
  error,
  action,
  createBoard,
  onClose,
  onPrevious,
  onNext,
  onKeyboardNavigate,
  loading = false,
  bodyError,
}: ArticleOverlayProps) {
  const formatDate = useReaderDateFormatter();
  const dialog = useRef<HTMLDialogElement>(null);
  const scrolling = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    return () => {
      if (element.open) element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);
  useEffect(() => {
    scrolling.current?.scrollTo({ top: 0 });
  }, [article.id]);
  return (
    <dialog
      ref={dialog}
      className="article-overlay"
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        if (
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
        )
          return;
        if (event.key.toLowerCase() === 'n' || event.key.toLowerCase() === 'p') {
          event.preventDefault();
          onKeyboardNavigate?.(event.key.toLowerCase() === 'n' ? 1 : -1);
        }
      }}
      aria-modal="true"
      aria-labelledby="overlay-article-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            onClose();
        }
      }}
    >
      <div className="overlay-shell">
        <header className="reading-toolbar overlay-toolbar">
          <button
            className="icon-button overlay-close"
            type="button"
            onClick={onClose}
            aria-label="Close article"
            autoFocus
          >
            <X size={22} />
          </button>
          <div className="toolbar-actions">
            <button
              className="icon-button"
              type="button"
              title="Previous article"
              aria-label="Previous article"
              disabled={!onPrevious}
              onClick={onPrevious}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              className="icon-button"
              type="button"
              title="Next article"
              aria-label="Next article"
              disabled={!onNext}
              onClick={onNext}
            >
              <ChevronRight size={20} />
            </button>
            <span className="toolbar-divider" aria-hidden="true" />
            <ArticleActions
              key={article.id}
              article={article}
              boards={boards}
              action={action}
              createBoard={createBoard}
            />
          </div>
        </header>
        <div className="overlay-scroll" ref={scrolling}>
          {error && (
            <div className="overlay-error" role="alert">
              {error}
            </div>
          )}
          <ViewTransition update={{ 'article-navigation': 'article-content', default: 'none' }}>
            <article className="reading-body overlay-body">
              <div className="overline">
                THE READING ROOM <span>✳</span>
              </div>
              <div className="reading-source" title={source}>
                <span className="source-mark">{source.slice(0, 1).toUpperCase()}</span>
                <span className="reading-source-name">{source}</span>
                <span>·</span>
                <time dateTime={article.published_at}>
                  {article.publisher_published_at === null ? 'Added ' : ''}
                  {formatDate(article.published_at, { includeYear: true })}
                </time>
              </div>
              <h1 id="overlay-article-title">{article.title}</h1>
              {article.author && (
                <p className="article-byline">
                  {article.author.match(/\(([^)]+)\)/)?.[1] ||
                    (!article.author.includes('@')
                      ? article.author
                      : 'Author available from publisher')}
                </p>
              )}
              <div className="reading-divider" />
              {bodyError ? (
                <p className="error" role="alert">
                  {bodyError}
                </p>
              ) : loading ? (
                <ArticleBodyLoading />
              ) : article.content_html ? (
                <ArticleRichContent html={article.content_html} />
              ) : (
                <p className="reading-text">
                  {article.content ||
                    article.excerpt ||
                    'This source did not include article text in its feed.'}
                </p>
              )}
              {article.enclosure_url && (
                <div className="article-attachment">
                  <strong>Attachment</strong>
                  {article.enclosure_type?.startsWith('audio/') && (
                    <audio
                      controls
                      preload="none"
                      src={article.enclosure_url}
                      aria-label="Audio attachment"
                    />
                  )}
                  {article.enclosure_type?.startsWith('video/') && (
                    <video
                      controls
                      preload="none"
                      src={article.enclosure_url}
                      aria-label="Video attachment"
                    >
                      <track kind="captions" />
                    </video>
                  )}
                  <a href={article.enclosure_url} target="_blank" rel="noopener noreferrer">
                    Open {article.enclosure_type || 'attachment'} <ArrowUpRight size={15} />
                  </a>
                  {article.enclosure_length !== null && article.enclosure_length !== undefined && (
                    <small>{(Number(article.enclosure_length) / 1024 / 1024).toFixed(1)} MB</small>
                  )}
                </div>
              )}
              {!!article.categories?.length && (
                <p className="article-categories">
                  {article.categories.map((category, index) => (
                    <span key={`${category.name}-${index}`}>{category.name}</span>
                  ))}
                </p>
              )}
              {article.source_name && (
                <p className="article-attribution">
                  Originally from{' '}
                  {article.source_url ? (
                    <a href={article.source_url} target="_blank" rel="noopener noreferrer">
                      {article.source_name}
                    </a>
                  ) : (
                    article.source_name
                  )}
                </p>
              )}
              {article.comments_url && (
                <p className="article-attribution">
                  <a href={article.comments_url} target="_blank" rel="noopener noreferrer">
                    View comments
                  </a>
                </p>
              )}
              {article.url && (
                <a
                  className="original-link"
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Read original article <ArrowUpRight size={16} />
                </a>
              )}
            </article>
          </ViewTransition>
        </div>
      </div>
    </dialog>
  );
}
