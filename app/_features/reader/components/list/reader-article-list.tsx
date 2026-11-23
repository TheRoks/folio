'use client';

import { memo, useMemo, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { BookOpen, CheckCheck, Plus, RefreshCw, Rss } from 'lucide-react';
import type { Article, Data, ReaderView } from '@/lib/contracts/reader';
import type { Preferences, ArticleLayout } from '@/lib/domain/preferences';
import { ArticleListLoading } from './loading-placeholders';
import { ReaderArticleRow } from '../article/reader-article-row';
import type { ListingState } from '../../hooks/use-article-listing';
import { useAutoMarkRead } from '../../hooks/use-auto-mark-read';

type ReaderArticleListProps = {
  initial: Data;
  view: ReaderView;
  hasSelectedFeed: boolean;
  selectedFeedNotRefreshed: boolean;
  hasSearchFilters: boolean;
  status: 'all' | 'unread' | 'read';
  articleLayout: ArticleLayout;
  selected: string | null;
  listing: ListingState | null;
  listingKey: string;
  filtered: Article[];
  listError: string;
  processingSources: boolean;
  loadingMore: boolean;
  loadMore(): Promise<void>;
  busy: boolean;
  preferences: Preferences;
  preferencesOpen: boolean;
  action(body: object): Promise<boolean>;
  setListing: Dispatch<SetStateAction<ListingState | null>>;
  setError: Dispatch<SetStateAction<string>>;
  pendingArticleFields: MutableRefObject<Set<string>>;
  autoReadSeen: MutableRefObject<Set<string>>;
  listElement: MutableRefObject<HTMLDivElement | null>;
  suppressAutoScroll: MutableRefObject<boolean>;
  onOpen(article: Article): void;
  onCreateBoard(): void;
  onRefreshFeed(): void;
  refreshingFeed: boolean;
  onAddSource(): void;
  setQuery(value: string): void;
  setCategory(value: string): void;
  setStatus(value: 'all' | 'unread' | 'read'): void;
  onMarkLoaded(): void;
};

export const ReaderArticleList = memo(function ReaderArticleList({
  initial,
  view,
  hasSelectedFeed,
  selectedFeedNotRefreshed,
  hasSearchFilters,
  status,
  articleLayout,
  selected,
  listing,
  listingKey,
  filtered,
  listError,
  processingSources,
  loadingMore,
  loadMore,
  busy,
  preferences,
  preferencesOpen,
  action,
  setListing,
  setError,
  pendingArticleFields,
  autoReadSeen,
  listElement,
  suppressAutoScroll,
  onOpen,
  onCreateBoard,
  onRefreshFeed,
  refreshingFeed,
  onAddSource,
  setQuery,
  setCategory,
  setStatus,
  onMarkLoaded,
}: ReaderArticleListProps) {
  const { feeds, boards } = initial;
  const feedMap = useMemo(() => new Map(feeds.map((feed) => [feed.id, feed])), [feeds]);

  useAutoMarkRead({
    listElement,
    listing,
    setListing,
    articles: filtered,
    selected,
    preferencesOpen,
    mode: preferences.autoMarkScroll,
    articleLayout,
    pendingArticleFields,
    autoReadSeen,
    suppressAutoScroll,
    setError,
  });

  return (
    <div ref={listElement} className={`article-list article-layout-${articleLayout}`}>
      {listError && (
        <p className="error" role="alert">
          {listError}
        </p>
      )}
      {processingSources && !hasSearchFilters && filtered.length === 0 ? (
        <SourceProcessing today={view.type === 'today'} />
      ) : listing?.key !== listingKey ? (
        listError ? null : (
          <ArticleListLoading />
        )
      ) : filtered.length === 0 ? (
        <EmptyArticleList
          feedsCount={feeds.length}
          query={hasSearchFilters}
          view={view}
          hasSelectedFeed={hasSelectedFeed}
          selectedFeedNotRefreshed={selectedFeedNotRefreshed}
          onAddSource={onAddSource}
          onClearFilters={() => {
            setQuery('');
            setCategory('');
            setStatus('all');
          }}
          onShowAll={() => setStatus('all')}
          status={status}
          onRefreshFeed={onRefreshFeed}
          refreshingFeed={refreshingFeed}
        />
      ) : (
        filtered.map((article) => (
          <ReaderArticleRow
            key={article.id}
            article={article}
            sourceTitle={feedMap.get(article.feed_id)?.title || 'Source'}
            layout={articleLayout}
            selected={selected === article.id}
            boards={boards}
            busy={busy}
            onOpen={onOpen}
            onAction={action}
            onCreateBoard={onCreateBoard}
          />
        ))
      )}
      {listing?.key === listingKey && listing.nextCursor && (
        <button className="secondary-button" disabled={loadingMore} onClick={() => void loadMore()}>
          {loadingMore ? (
            <>
              <span className="loading-button-mark" aria-hidden="true" />
              Loading…
            </>
          ) : (
            'Load more'
          )}
        </button>
      )}
      {preferences.giantMarkRead && filtered.some((item) => !item.is_read) && (
        <button className="mark-loaded-button" type="button" disabled={busy} onClick={onMarkLoaded}>
          <CheckCheck size={19} /> Mark loaded articles as read
        </button>
      )}
    </div>
  );
});

function SourceProcessing({ today }: { today: boolean }) {
  return (
    <div className="source-processing" role="status" aria-live="polite">
      <div className="source-processing-art" aria-hidden="true">
        <span className="source-processing-core">
          <BookOpen size={19} />
        </span>
      </div>
      <div className="source-processing-copy">
        <h2>{today ? 'Gathering today’s stories' : 'Gathering new stories'}</h2>
        <p>Checking your sources for new articles. They’ll appear here as soon as they’re ready.</p>
        <span className="source-processing-track" aria-hidden="true">
          <span />
        </span>
      </div>
    </div>
  );
}

function EmptyArticleList({
  feedsCount,
  query,
  view,
  hasSelectedFeed,
  selectedFeedNotRefreshed,
  onAddSource,
  onClearFilters,
  onShowAll,
  status,
  onRefreshFeed,
  refreshingFeed,
}: {
  feedsCount: number;
  query: boolean;
  view: ReaderView;
  hasSelectedFeed: boolean;
  selectedFeedNotRefreshed: boolean;
  onAddSource(): void;
  onClearFilters(): void;
  onShowAll(): void;
  status: 'all' | 'unread' | 'read';
  onRefreshFeed(): void;
  refreshingFeed: boolean;
}) {
  const title = !feedsCount
    ? 'Your reading starts here'
    : query
      ? 'No matching articles'
      : view.type === 'feed' && selectedFeedNotRefreshed
        ? 'This source has not been refreshed'
        : status !== 'all'
          ? status === 'unread'
            ? 'No unread articles'
            : 'No read articles'
          : view.type === 'saved'
            ? 'Nothing saved yet'
            : view.type === 'today'
              ? 'You’re all caught up'
              : 'No articles in this view';
  const description = !feedsCount
    ? 'Add an RSS, Atom, or JSON Feed source, or import your subscriptions.'
    : query
      ? 'Try a different search or clear your filters.'
      : view.type === 'feed' && selectedFeedNotRefreshed
        ? 'Refresh this source to load its latest articles.'
        : status !== 'all'
          ? 'Show all stories to include both read and unread articles in this view.'
          : view.type === 'feed'
            ? 'There are no articles loaded for this source. You can try refreshing it.'
            : view.type === 'saved'
              ? 'Save an article to find it here later.'
              : view.type === 'today'
                ? 'There are no articles from today in your library.'
                : 'Try another view or change the read-status filter.';

  return (
    <div className="empty">
      <span className="empty-icon">
        <Rss size={23} />
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {!feedsCount ? (
        <button className="primary" onClick={onAddSource}>
          <Plus size={16} /> Add your first source
        </button>
      ) : view.type === 'feed' &&
        hasSelectedFeed &&
        !query &&
        (selectedFeedNotRefreshed || status === 'all') ? (
        <button className="primary" disabled={refreshingFeed} onClick={onRefreshFeed}>
          <RefreshCw size={16} /> {refreshingFeed ? 'Refreshing…' : 'Refresh source'}
        </button>
      ) : query ? (
        <button className="secondary-button" onClick={onClearFilters}>
          Clear filters
        </button>
      ) : status !== 'all' ? (
        <button className="primary empty-show-all" type="button" onClick={onShowAll}>
          Show all stories
        </button>
      ) : null}
    </div>
  );
}
