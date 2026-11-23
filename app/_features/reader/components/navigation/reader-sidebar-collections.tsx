'use client';

import { memo, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Folder, FolderPlus, ListFilter, Plus, Search, X } from 'lucide-react';
import type { Data, ReaderView, SubscriptionSummary } from '@/lib/contracts/reader';
import type { ReaderSidebarProps } from './reader-sidebar-types';
import { ReaderSidebarNavItem } from './reader-sidebar-nav-item';
import { ReaderSidebarFeedIcon } from './reader-sidebar-feed-icon';
import { ReaderSidebarFeedMenu } from './reader-sidebar-feed-menu';
import { readerViewPath } from '../../state/reader-routing';

type CollectionProps = Pick<
  ReaderSidebarProps,
  | 'initial'
  | 'view'
  | 'listing'
  | 'preferences'
  | 'busy'
  | 'expandedFolders'
  | 'onToggleFolder'
  | 'onOpenFolder'
  | 'onRouteLink'
  | 'onMarkRead'
  | 'onAction'
  | 'onRefreshFeed'
  | 'onUnfollowSource'
  | 'onAddSource'
  | 'onCreate'
  | 'onOpenOrganizer'
>;

export const ReaderSidebarCollections = memo(function ReaderSidebarCollections({
  initial,
  view,
  listing,
  preferences,
  busy,
  expandedFolders,
  onToggleFolder,
  onOpenFolder,
  onRouteLink,
  onMarkRead,
  onAction,
  onRefreshFeed,
  onUnfollowSource,
  onAddSource,
  onCreate,
  onOpenOrganizer,
}: CollectionProps) {
  const [sourceQuery, setSourceQuery] = useState('');
  const { feeds, folders, boards } = initial;
  const sourceSearch = sourceQuery.trim().toLocaleLowerCase();
  const { unfiledFeeds, visibleFolders, feedsByFolder, unreadByFeed } = useMemo(() => {
    const unreadByFeed = new Map(
      (listing?.counts ?? []).map(({ feed_id, count }) => [feed_id, count]),
    );
    const feedsByFolder = new Map<string, SubscriptionSummary[]>();
    for (const feed of feeds) {
      if (!feed.folder_id) continue;
      const group = feedsByFolder.get(feed.folder_id) ?? [];
      group.push(feed);
      feedsByFolder.set(feed.folder_id, group);
    }

    const countFor = (feed: SubscriptionSummary) => unreadByFeed.get(feed.id) ?? 0;
    const matchesSource = (feed: SubscriptionSummary) =>
      (!sourceSearch || feed.title.toLocaleLowerCase().includes(sourceSearch)) &&
      (!preferences.hideEmptyFeeds ||
        !listing ||
        countFor(feed) > 0 ||
        (view.type === 'feed' && view.id === feed.id));
    const visibleFolders = folders.filter((folder) => {
      const folderMatches = folder.name.toLocaleLowerCase().includes(sourceSearch);
      const folderFeeds = feedsByFolder.get(folder.id) ?? [];
      const visibleSources = folderFeeds.filter((feed) =>
        folderMatches
          ? !preferences.hideEmptyFeeds ||
            !listing ||
            countFor(feed) > 0 ||
            (view.type === 'feed' && view.id === feed.id)
          : matchesSource(feed),
      );
      const matchesSearch =
        !sourceSearch || folderMatches || folderFeeds.some((feed) => matchesSource(feed));
      return (
        matchesSearch && (!preferences.hideEmptyFeeds || !listing || visibleSources.length > 0)
      );
    });

    return {
      unfiledFeeds: feeds.filter((feed) => !feed.folder_id && matchesSource(feed)),
      visibleFolders,
      feedsByFolder,
      unreadByFeed,
    };
  }, [feeds, folders, listing, preferences.hideEmptyFeeds, sourceSearch, view]);

  const countFor = (feed: SubscriptionSummary) => unreadByFeed.get(feed.id) ?? 0;
  const matchesSource = (feed: SubscriptionSummary) =>
    (!sourceSearch || feed.title.toLocaleLowerCase().includes(sourceSearch)) &&
    (!preferences.hideEmptyFeeds ||
      !listing ||
      countFor(feed) > 0 ||
      (view.type === 'feed' && view.id === feed.id));

  return (
    <>
      <label className="source-search">
        <Search size={15} aria-hidden="true" />
        <input
          value={sourceQuery}
          onChange={(event) => setSourceQuery(event.target.value)}
          placeholder="Find a source or folder"
          aria-label="Find a source or folder"
        />
        {sourceQuery && (
          <button type="button" onClick={() => setSourceQuery('')} aria-label="Clear source search">
            <X size={15} />
          </button>
        )}
      </label>
      <div className="side-heading">
        <span>FOLDERS</span>
        <div className="side-heading-actions">
          <button
            className="mini side-organize"
            title="Organize sources"
            aria-label="Organize sources"
            onClick={onOpenOrganizer}
          >
            <ListFilter size={13} /> <span>Organize</span>
          </button>
          <button
            className="mini"
            title="Create folder"
            aria-label="Create folder"
            onClick={() => onCreate('Folder')}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      {visibleFolders.map((folder) => {
        const folderMatches = folder.name.toLocaleLowerCase().includes(sourceSearch);
        const folderFeeds = feedsByFolder.get(folder.id) ?? [];
        const sources = folderFeeds.filter((feed) =>
          folderMatches
            ? !preferences.hideEmptyFeeds ||
              !listing ||
              countFor(feed) > 0 ||
              (view.type === 'feed' && view.id === feed.id)
            : matchesSource(feed),
        );
        const expanded = expandedFolders.has(folder.id) || Boolean(sourceSearch);
        const selectedChild = view.type === 'feed' && sources.some((feed) => feed.id === view.id);
        const selectedFolder = view.type === 'folder' && view.id === folder.id;
        const folderUnread = folderFeeds.reduce((total, feed) => total + countFor(feed), 0);
        const groupId = `folder-sources-${folder.id}`;
        return (
          <div className={`folder-group ${selectedChild ? 'contains-active' : ''}`} key={folder.id}>
            <div
              className={`folder-row ${selectedFolder ? 'active' : ''} ${selectedChild && !expanded ? 'contains-active' : ''}`}
            >
              <button
                className="folder-toggle"
                onClick={() => onToggleFolder(folder.id)}
                disabled={Boolean(sourceSearch)}
                title={sourceSearch ? 'Clear search to change folder expansion' : undefined}
                aria-expanded={expanded}
                aria-controls={groupId}
                aria-label={`${expanded ? 'Collapse' : 'Expand'} ${folder.name}`}
              >
                <ChevronDown
                  size={15}
                  className={expanded ? 'chevron-expanded' : 'chevron-collapsed'}
                  aria-hidden="true"
                />
              </button>
              <Link
                href={readerViewPath({ type: 'folder', id: folder.id }, initial)}
                className="folder-link"
                aria-current={selectedFolder ? 'page' : undefined}
                onClick={() => {
                  onOpenFolder(folder.id);
                  onRouteLink();
                }}
              >
                <Folder size={16} aria-hidden="true" />
                <span>{folder.name}</span>
                <small>
                  {sources.length} {sources.length === 1 ? 'source' : 'sources'}
                </small>
              </Link>
              {preferences.markReadNav && folderUnread > 0 && (
                <button
                  className="folder-unread-count"
                  type="button"
                  disabled={busy}
                  aria-label={`Mark ${folder.name} as read, ${folderUnread} unread`}
                  title={`Mark ${folder.name} as read`}
                  onClick={() => onMarkRead({ type: 'folder', id: folder.id })}
                >
                  {folderUnread}
                </button>
              )}
            </div>
            <div id={groupId} className="folder-sources" hidden={!expanded}>
              {sources.length ? (
                sources.map((feed) => (
                  <div key={feed.id}>
                    <FeedNavItem
                      feed={feed}
                      view={view}
                      unread={countFor(feed)}
                      folders={folders}
                      href={readerViewPath({ type: 'feed', id: feed.id }, initial)}
                      busy={busy}
                      markReadNav={preferences.markReadNav}
                      onRouteLink={onRouteLink}
                      onMarkRead={onMarkRead}
                      onAction={onAction}
                      onRefreshFeed={onRefreshFeed}
                      onUnfollowSource={onUnfollowSource}
                    />
                  </div>
                ))
              ) : (
                <p className="folder-empty">No sources yet</p>
              )}
            </div>
          </div>
        );
      })}
      {!visibleFolders.length && (
        <p className="side-hint">
          {sourceSearch
            ? 'No matching folders.'
            : preferences.hideEmptyFeeds && listing && folders.length
              ? 'No folders have unread sources.'
              : 'No folders yet.'}
        </p>
      )}
      <div className="side-heading">
        <span>UNFILED SOURCES</span>
        <button className="mini" aria-label="Add source" onClick={onAddSource}>
          <Plus size={16} />
        </button>
      </div>
      {unfiledFeeds.map((feed) => (
        <div key={feed.id}>
          <FeedNavItem
            feed={feed}
            view={view}
            unread={countFor(feed)}
            folders={folders}
            href={readerViewPath({ type: 'feed', id: feed.id }, initial)}
            busy={busy}
            markReadNav={preferences.markReadNav}
            onRouteLink={onRouteLink}
            onMarkRead={onMarkRead}
            onAction={onAction}
            onRefreshFeed={onRefreshFeed}
            onUnfollowSource={onUnfollowSource}
          />
        </div>
      ))}
      {!unfiledFeeds.length && (
        <p className="side-hint">
          {sourceSearch
            ? 'No matching unfiled sources.'
            : preferences.hideEmptyFeeds && listing && feeds.some((feed) => !feed.folder_id)
              ? 'No unread unfiled sources.'
              : feeds.length
                ? 'All sources are in folders.'
                : 'Your favorite sources will appear here.'}
        </p>
      )}
      <div className="side-heading">
        <span>BOARDS</span>
        <button className="mini" aria-label="Create board" onClick={() => onCreate('Board')}>
          <Plus size={16} />
        </button>
      </div>
      {boards.map((board) => (
        <div key={board.id}>
          <ReaderSidebarNavItem
            target={{ type: 'board', id: board.id }}
            href={readerViewPath({ type: 'board', id: board.id }, initial)}
            label={board.name}
            icon={<FolderPlus size={16} />}
            active={view.type === 'board' && view.id === board.id}
            busy={busy}
            markReadNav={false}
            onRouteLink={onRouteLink}
            onMarkRead={onMarkRead}
          />
        </div>
      ))}
      {!boards.length && !preferences.hideEmptyBoards && (
        <p className="side-hint">Your boards will appear here.</p>
      )}
    </>
  );
});

const FeedNavItem = memo(function FeedNavItem({
  feed,
  view,
  unread,
  folders,
  href,
  busy,
  markReadNav,
  onRouteLink,
  onMarkRead,
  onAction,
  onRefreshFeed,
  onUnfollowSource,
}: {
  feed: SubscriptionSummary;
  view: ReaderView;
  unread: number;
  folders: Data['folders'];
  href: string;
  busy: boolean;
  markReadNav: boolean;
  onRouteLink(): void;
  onMarkRead(view: ReaderView): void;
  onAction(action: object): Promise<boolean>;
  onRefreshFeed(feed: SubscriptionSummary): void;
  onUnfollowSource(feedId: string): Promise<boolean>;
}) {
  return (
    <ReaderSidebarNavItem
      target={{ type: 'feed', id: feed.id }}
      href={href}
      label={feed.title}
      icon={
        <ReaderSidebarFeedIcon
          key={`${feed.id}:${feed.site_url ?? ''}:${feed.channel_metadata?.favicon ?? ''}`}
          feed={feed}
        />
      }
      unread={unread}
      active={view.type === 'feed' && view.id === feed.id}
      busy={busy}
      markReadNav={markReadNav}
      onRouteLink={onRouteLink}
      onMarkRead={onMarkRead}
      menu={
        <ReaderSidebarFeedMenu
          feed={feed}
          folders={folders}
          unread={unread}
          busy={busy}
          onAction={onAction}
          onRefresh={onRefreshFeed}
          onUnfollow={onUnfollowSource}
        />
      }
    />
  );
});
