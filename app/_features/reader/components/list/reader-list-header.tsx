'use client';

import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Preferences, ArticleLayout } from '@/lib/domain/preferences';
import type {
  ArticleListFilters,
  Data,
  ReaderView,
  SubscriptionSummary,
} from '@/lib/contracts/reader';
import type { ListingState } from '../../hooks/use-article-listing';
import { ReaderListControls } from './reader-list-controls';
import { ReaderListSourceDetails } from './reader-list-source-details';

const ReaderListManagePanel = dynamic(() =>
  import('./reader-list-manage-panel').then((module) => module.ReaderListManagePanel),
);

type ReaderListHeaderProps = {
  folders: Data['folders'];
  view: ReaderView;
  title: string;
  selectedFeed?: SubscriptionSummary | undefined;
  selectedFolder?: Data['folders'][number] | undefined;
  preferences: Pick<Preferences, 'markReadAgeMenu'>;
  busy: boolean;
  refreshingFeed: string | null;
  refreshFeed(feed: SubscriptionSummary): void;
  action(body: object): Promise<boolean>;
  navigate(view: ReaderView): void;
  markScope(target: ReaderView, olderDays?: number, applyFilters?: boolean): Promise<void>;
  articleLayout: ArticleLayout;
  onChangeLayout(layout: ArticleLayout): void;
  query: string;
  setQuery(value: string): void;
  category: string;
  setCategory(value: string): void;
  status: ArticleListFilters['status'];
  setStatus(value: ArticleListFilters['status']): void;
  sort: Preferences['sort'];
  setSort(value: Preferences['sort']): void;
  listing: ListingState | null;
  listKey: string;
  filteredCount: number;
};

export function ReaderListHeader({
  folders,
  view,
  title,
  selectedFeed,
  selectedFolder,
  preferences,
  busy,
  refreshingFeed,
  refreshFeed,
  action,
  navigate,
  markScope,
  articleLayout,
  onChangeLayout,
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
  filteredCount,
}: ReaderListHeaderProps) {
  const [manage, setManage] = useState(false);
  const toggleManage = useCallback(() => setManage((current) => !current), []);

  return (
    <div className="list-header">
      <ReaderListSourceDetails
        view={view}
        title={title}
        selectedFeed={selectedFeed}
        manage={manage}
        refreshingFeed={refreshingFeed}
        onToggleManage={toggleManage}
        onRefreshFeed={refreshFeed}
      />
      {manage && (
        <ReaderListManagePanel
          view={view}
          selectedFeed={selectedFeed}
          selectedFolder={selectedFolder}
          folders={folders}
          busy={busy}
          refreshingFeed={refreshingFeed}
          refreshFeed={refreshFeed}
          action={action}
          navigate={navigate}
        />
      )}
      <ReaderListControls
        view={view}
        markReadAgeMenu={preferences.markReadAgeMenu}
        busy={busy}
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
        filteredCount={filteredCount}
      />
    </div>
  );
}
