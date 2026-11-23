'use client';

import {
  memo,
  useCallback,
  useMemo,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { ViewTransition } from 'react';
import type { Article, Data, ReaderView, SubscriptionSummary } from '@/lib/contracts/reader';
import type { Preferences, ArticleLayout } from '@/lib/domain/preferences';
import { ReaderListHeader } from './reader-list-header';
import { ReaderArticleList } from './reader-article-list';
import type { ListingState } from '../../hooks/use-article-listing';

type ReaderListPanelProps = {
  initial: Data;
  view: ReaderView;
  title: string;
  preferences: Preferences;
  preferencesOpen: boolean;
  processingSources: boolean;
  articleLayout: ArticleLayout;
  onChangeLayout(layout: ArticleLayout): void;
  busy: boolean;
  refreshingFeed: string | null;
  refreshFeed(feed: SubscriptionSummary): void;
  action(body: object): Promise<boolean>;
  navigate(view: ReaderView): void;
  markScope(target: ReaderView, olderDays?: number, applyFilters?: boolean): Promise<void>;
  query: string;
  setQuery(value: string): void;
  category: string;
  setCategory(value: string): void;
  status: 'all' | 'unread' | 'read';
  setStatus(value: 'all' | 'unread' | 'read'): void;
  sort: Preferences['sort'];
  setSort(value: Preferences['sort']): void;
  listing: ListingState | null;
  listKey: string;
  filtered: Article[];
  listError: string;
  loadingMore: boolean;
  loadMore(): Promise<void>;
  setListing: Dispatch<SetStateAction<ListingState | null>>;
  setError: Dispatch<SetStateAction<string>>;
  selected: string | null;
  pendingArticleFields: RefObject<Set<string>>;
  autoReadSeen: RefObject<Set<string>>;
  onOpen(article: Article): void;
  onCreateBoard(): void;
  onAddSource(): void;
  onMarkLoaded(): void;
};

export const ReaderListPanel = memo(function ReaderListPanel({
  initial,
  view,
  title,
  preferences,
  preferencesOpen,
  processingSources,
  articleLayout,
  onChangeLayout,
  busy,
  refreshingFeed,
  refreshFeed,
  action,
  navigate,
  markScope,
  query,
  setQuery,
  category,
  setCategory,
  status,
  setStatus,
  sort,
  setSort,
  listing,
  listKey,
  filtered,
  listError,
  loadingMore,
  loadMore,
  setListing,
  setError,
  selected,
  pendingArticleFields,
  autoReadSeen,
  onOpen,
  onCreateBoard,
  onAddSource,
  onMarkLoaded,
}: ReaderListPanelProps) {
  const listElement = useRef<HTMLDivElement>(null);
  const suppressAutoScroll = useRef(false);
  const feeds = initial.feeds;
  const selectedFeed = useMemo(() => feeds.find((feed) => feed.id === view.id), [feeds, view.id]);
  const selectedFolder = useMemo(
    () => initial.folders.find((folder) => folder.id === view.id),
    [initial.folders, view.id],
  );
  const refreshCurrentFeed = useCallback(() => {
    if (selectedFeed) refreshFeed(selectedFeed);
  }, [refreshFeed, selectedFeed]);

  const handleKeyboardNavigation = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      const target = event.target as HTMLElement;
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
        target.closest('details[open]')
      )
        return;
      const key = event.key.toLowerCase();
      if (key !== 'n' && key !== 'p') return;
      const buttons = Array.from(
        listElement.current?.querySelectorAll<HTMLButtonElement>('.article-row .article-open') ||
          [],
      );
      if (!buttons.length) return;
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        current < 0 ? (key === 'n' ? 0 : buttons.length - 1) : current + (key === 'n' ? 1 : -1);
      if (next < 0 || next >= buttons.length) return;
      const nextButton = buttons[next];
      if (!nextButton) return;
      event.preventDefault();
      suppressAutoScroll.current = true;
      nextButton.focus({ preventScroll: true });
      nextButton.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      window.setTimeout(() => {
        suppressAutoScroll.current = false;
      }, 250);
      const item = filtered[next];
      if (preferences.autoMarkKeyboard && item && !item.is_read)
        void action({ action: 'setArticleRead', id: item.id, read: true });
    },
    [action, filtered, preferences.autoMarkKeyboard],
  );

  return (
    <div className="content">
      <ViewTransition update={{ 'reader-navigation': 'reader-view', default: 'none' }}>
        <section className="list-panel" onKeyDown={handleKeyboardNavigation}>
          <ReaderListHeader
            key={`${view.type}:${view.id ?? ''}`}
            folders={initial.folders}
            view={view}
            title={title}
            selectedFeed={selectedFeed}
            selectedFolder={selectedFolder}
            preferences={{ markReadAgeMenu: preferences.markReadAgeMenu }}
            busy={busy}
            refreshingFeed={refreshingFeed}
            refreshFeed={refreshFeed}
            action={action}
            navigate={navigate}
            markScope={markScope}
            articleLayout={articleLayout}
            onChangeLayout={onChangeLayout}
            query={query}
            setQuery={setQuery}
            category={category}
            setCategory={setCategory}
            status={status}
            setStatus={setStatus}
            sort={sort}
            setSort={setSort}
            listing={listing}
            listKey={listKey}
            filteredCount={filtered.length}
          />
          <ReaderArticleList
            initial={initial}
            view={view}
            hasSelectedFeed={Boolean(selectedFeed)}
            selectedFeedNotRefreshed={Boolean(selectedFeed && !selectedFeed.last_refreshed_at)}
            hasSearchFilters={Boolean(query.trim() || category.trim())}
            status={status}
            articleLayout={articleLayout}
            selected={selected}
            listing={listing}
            listingKey={listKey}
            filtered={filtered}
            listError={listError}
            processingSources={processingSources}
            loadingMore={loadingMore}
            loadMore={loadMore}
            busy={busy}
            preferences={preferences}
            preferencesOpen={preferencesOpen}
            action={action}
            setListing={setListing}
            setError={setError}
            pendingArticleFields={pendingArticleFields}
            autoReadSeen={autoReadSeen}
            listElement={listElement}
            suppressAutoScroll={suppressAutoScroll}
            onOpen={onOpen}
            onCreateBoard={onCreateBoard}
            onRefreshFeed={refreshCurrentFeed}
            refreshingFeed={refreshingFeed === selectedFeed?.id}
            onAddSource={onAddSource}
            setQuery={setQuery}
            setCategory={setCategory}
            setStatus={setStatus}
            onMarkLoaded={onMarkLoaded}
          />
        </section>
      </ViewTransition>
    </div>
  );
});
