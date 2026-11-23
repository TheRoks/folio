'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  FolderPlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { FolderType, SubscriptionSummary } from '@/lib/contracts/reader';
import { ReaderSidebarFeedIcon } from '../navigation/reader-sidebar-feed-icon';

type ActivityFilter = 'any' | 'high-volume' | 'low-volume' | 'inactive' | 'unreachable';
const unfiledValue = '__unfiled__';

function displayDate(value: string | null | undefined) {
  if (!value) return 'No stories yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function siteLabel(feed: SubscriptionSummary) {
  try {
    return new URL(feed.site_url || feed.url).hostname.replace(/^www\./, '');
  } catch {
    return feed.url;
  }
}

export function ReaderSourceOrganizer({
  feeds,
  folders,
  busy,
  refreshingFeed,
  onAction,
  onAddSource,
  onRefreshFeed,
  onClose,
}: {
  feeds: SubscriptionSummary[];
  folders: FolderType[];
  busy: boolean;
  refreshingFeed: string | null;
  onAction(action: object): Promise<boolean>;
  onAddSource(): void;
  onRefreshFeed(feed: SubscriptionSummary): void;
  onClose(): void;
}) {
  const [query, setQuery] = useState('');
  const [folderFilter, setFolderFilter] = useState('all');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('any');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editing, setEditing] = useState<{
    type: 'feed' | 'folder';
    id: string;
    name: string;
  } | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [unfollowIds, setUnfollowIds] = useState<string[] | null>(null);
  const [deleteFolderId, setDeleteFolderId] = useState<string | null>(null);

  const filteredFeeds = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return feeds.filter((feed) => {
      const textMatches =
        !search ||
        feed.title.toLocaleLowerCase().includes(search) ||
        feed.url.toLocaleLowerCase().includes(search) ||
        siteLabel(feed).toLocaleLowerCase().includes(search);
      const folderMatches =
        folderFilter === 'all' ||
        (folderFilter === unfiledValue ? !feed.folder_id : feed.folder_id === folderFilter);
      const storyCount = feed.stories_last_30_days ?? 0;
      const inactive = feed.inactive_for_90_days ?? !feed.latest_article_at;
      const activityMatches =
        activityFilter === 'any' ||
        (activityFilter === 'high-volume' && storyCount >= 100) ||
        (activityFilter === 'low-volume' && storyCount < 100) ||
        (activityFilter === 'inactive' && inactive) ||
        (activityFilter === 'unreachable' && Boolean(feed.refresh_error_code));
      return textMatches && folderMatches && activityMatches;
    });
  }, [activityFilter, feeds, folderFilter, query]);

  const selectedFeeds = feeds.filter((feed) => selectedIds.includes(feed.id));
  const selectedAll =
    filteredFeeds.length > 0 && filteredFeeds.every((feed) => selectedIds.includes(feed.id));
  const unavailableCount = feeds.filter((feed) => feed.refresh_error_code).length;

  const toggleSelected = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const toggleAll = () => {
    setSelectedIds((current) => {
      if (selectedAll) return current.filter((id) => !filteredFeeds.some((feed) => feed.id === id));
      return [...new Set([...current, ...filteredFeeds.map((feed) => feed.id)])];
    });
  };

  const beginRename = (type: 'feed' | 'folder', id: string, name: string) => {
    setEditing({ type, id, name });
  };

  const saveRename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing || !editing.name.trim()) return;
    const action =
      editing.type === 'feed'
        ? { action: 'renameFeed', id: editing.id, name: editing.name.trim() }
        : { action: 'renameFolder', id: editing.id, name: editing.name.trim() };
    if (await onAction(action)) setEditing(null);
  };

  const createFolder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newFolderName.trim()) return;
    if (await onAction({ action: 'createFolder', name: newFolderName.trim() })) {
      setNewFolderName('');
      setNewFolderOpen(false);
    }
  };

  const moveSelected = async (value: string) => {
    if (!selectedIds.length) return;
    const folderId = value === unfiledValue ? null : value;
    if (await onAction({ action: 'moveFeeds', ids: selectedIds, folderId })) setSelectedIds([]);
  };

  const confirmUnfollow = async () => {
    if (!unfollowIds?.length) return;
    if (await onAction({ action: 'deleteFeeds', ids: unfollowIds })) {
      setSelectedIds((current) => current.filter((id) => !unfollowIds.includes(id)));
      setUnfollowIds(null);
    }
  };

  return (
    <section className="source-organizer" aria-labelledby="organizer-title">
      <header className="organizer-header">
        <div>
          <div className="organizer-eyebrow">
            YOUR LIBRARY <span>/</span> ORGANIZATION
          </div>
          <h1 id="organizer-title">Organize sources</h1>
          <p>
            {feeds.length} {feeds.length === 1 ? 'source' : 'sources'} in {folders.length}{' '}
            {folders.length === 1 ? 'folder' : 'folders'}
            {unavailableCount > 0 && <> · {unavailableCount} need attention</>}
          </p>
        </div>
        <div className="organizer-header-actions">
          <button className="organizer-secondary" type="button" onClick={onAddSource}>
            <Plus size={16} /> Add source
          </button>
          <button className="organizer-back" type="button" onClick={onClose}>
            Back to reading
          </button>
        </div>
      </header>

      <div className="organizer-filters" aria-label="Filter sources">
        <label className="organizer-search">
          <span>Source name</span>
          <span className="organizer-search-input">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter sources…"
              aria-label="Filter sources by name or website"
            />
            {query && (
              <button type="button" aria-label="Clear source filter" onClick={() => setQuery('')}>
                <X size={15} />
              </button>
            )}
          </span>
        </label>
        <label>
          <span>Folder</span>
          <span className="organizer-select-wrap">
            <select value={folderFilter} onChange={(event) => setFolderFilter(event.target.value)}>
              <option value="all">All folders</option>
              <option value={unfiledValue}>Unfiled sources</option>
              {folders.map((folder) => (
                <option value={folder.id} key={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
        </label>
        <label>
          <span>Activity</span>
          <span className="organizer-select-wrap">
            <select
              value={activityFilter}
              onChange={(event) => setActivityFilter(event.target.value as ActivityFilter)}
            >
              <option value="any">Any activity</option>
              <option value="high-volume">100+ stories in 30 days</option>
              <option value="low-volume">Fewer than 100 stories</option>
              <option value="inactive">No story in 3+ months</option>
              <option value="unreachable">Unreachable</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
        </label>
      </div>

      {selectedIds.length > 0 && (
        <div className="organizer-bulk-bar" aria-live="polite">
          <span className="organizer-selection">
            <Check size={16} /> {selectedIds.length} selected
          </span>
          <button
            type="button"
            className="organizer-action"
            disabled={busy || selectedFeeds.length !== 1}
            onClick={() => {
              const feed = selectedFeeds[0];
              if (feed) beginRename('feed', feed.id, feed.title);
            }}
          >
            <Pencil size={15} /> Rename
          </button>
          <label className="organizer-action organizer-move-action">
            <FolderPlus size={15} />
            <span>Move to</span>
            <select
              aria-label="Move selected sources to folder"
              value=""
              disabled={busy}
              onChange={(event) => void moveSelected(event.target.value)}
            >
              <option value="" disabled>
                Choose folder
              </option>
              <option value={unfiledValue}>Unfiled sources</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="organizer-action is-destructive"
            disabled={busy}
            onClick={() => setUnfollowIds(selectedIds)}
          >
            <Trash2 size={15} /> Unfollow
          </button>
        </div>
      )}

      {unfollowIds && (
        <div className="organizer-confirm" role="group" aria-label="Confirm unfollow">
          <div>
            <strong>
              Unfollow {unfollowIds.length} {unfollowIds.length === 1 ? 'source' : 'sources'}?
            </strong>
            <p>Their articles will be removed from your library.</p>
          </div>
          <div className="organizer-confirm-actions">
            <button
              type="button"
              className="organizer-secondary"
              onClick={() => setUnfollowIds(null)}
              disabled={busy}
            >
              Keep sources
            </button>
            <button
              type="button"
              className="organizer-danger-button"
              onClick={() => void confirmUnfollow()}
              disabled={busy}
            >
              Unfollow
            </button>
          </div>
        </div>
      )}

      <div className="organizer-table-meta">
        <span>
          {filteredFeeds.length} {filteredFeeds.length === 1 ? 'source' : 'sources'} shown
        </span>
        <span>Stories published in the last 30 days</span>
      </div>
      <div className="organizer-table-wrap">
        <table
          className="organizer-table"
          aria-label="Sources with folders, recent activity, latest story, and actions"
        >
          <thead>
            <tr>
              <th className="organizer-check-cell">
                <input
                  type="checkbox"
                  checked={selectedAll}
                  onChange={toggleAll}
                  aria-label={
                    selectedAll ? 'Clear visible source selection' : 'Select visible sources'
                  }
                />
              </th>
              <th scope="col">Source</th>
              <th className="organizer-mobile-hidden" scope="col">
                Folder
              </th>
              <th className="organizer-mobile-hidden" scope="col">
                Stories / 30 days
              </th>
              <th className="organizer-mobile-hidden" scope="col">
                Latest story
              </th>
              <th className="organizer-row-actions" scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredFeeds.map((feed) => {
              const rowEdit = editing?.type === 'feed' && editing.id === feed.id ? editing : null;
              const folderName =
                folders.find((folder) => folder.id === feed.folder_id)?.name ?? 'Unfiled';
              const storyCount = feed.stories_last_30_days ?? 0;
              const latestStory = displayDate(feed.latest_article_at);
              return (
                <tr key={feed.id}>
                  <td className="organizer-check-cell">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(feed.id)}
                      onChange={() => toggleSelected(feed.id)}
                      aria-label={`Select ${feed.title}`}
                    />
                  </td>
                  <td>
                    <div className="organizer-source-cell">
                      <ReaderSidebarFeedIcon feed={feed} />
                      <div className="organizer-source-copy">
                        {rowEdit ? (
                          <form className="organizer-inline-edit" onSubmit={saveRename}>
                            <input
                              autoFocus
                              maxLength={100}
                              value={rowEdit.name}
                              onChange={(event) =>
                                setEditing({ ...rowEdit, name: event.target.value })
                              }
                              aria-label={`Rename ${feed.title}`}
                            />
                            <button
                              type="submit"
                              disabled={busy || !rowEdit.name.trim()}
                              aria-label="Save source name"
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setEditing(null)}
                              aria-label="Cancel rename"
                            >
                              <X size={15} />
                            </button>
                          </form>
                        ) : (
                          <strong title={feed.title}>{feed.title}</strong>
                        )}
                        <span title={feed.url}>{siteLabel(feed)}</span>
                        {feed.refresh_error_code ? (
                          <div className="organizer-health">
                            <em
                              className="organizer-status"
                              title={
                                feed.refresh_failed_at
                                  ? `Last failed: ${displayDate(feed.refresh_failed_at)}`
                                  : 'The latest refresh failed.'
                              }
                            >
                              Refresh failed
                            </em>
                            <button
                              className="organizer-retry"
                              type="button"
                              disabled={busy || refreshingFeed === feed.id}
                              onClick={() => onRefreshFeed(feed)}
                            >
                              <RefreshCw
                                size={14}
                                className={refreshingFeed === feed.id ? 'is-spinning' : undefined}
                                aria-hidden="true"
                              />
                              {refreshingFeed === feed.id ? 'Retrying…' : 'Try again'}
                            </button>
                          </div>
                        ) : feed.inactive_for_90_days ? (
                          <em className="organizer-status is-inactive">No stories in 90+ days</em>
                        ) : null}
                        <div className="organizer-mobile-details">
                          <span>
                            <strong>Folder</strong> {folderName}
                          </span>
                          <span>
                            <strong>Stories · 30 days</strong> {storyCount}
                          </span>
                          <span>
                            <strong>Latest story</strong> {latestStory}
                          </span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="organizer-mobile-hidden">
                    <span className="organizer-folder-label">{folderName}</span>
                  </td>
                  <td className="organizer-mobile-hidden">
                    <strong className="organizer-story-count">{storyCount}</strong>
                  </td>
                  <td className="organizer-mobile-hidden organizer-latest-story">{latestStory}</td>
                  <td className="organizer-row-actions">
                    <button
                      type="button"
                      className="organizer-icon-action"
                      title={`Rename ${feed.title}`}
                      aria-label={`Rename ${feed.title}`}
                      disabled={busy}
                      onClick={() => beginRename('feed', feed.id, feed.title)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="organizer-icon-action is-destructive"
                      title={`Unfollow ${feed.title}`}
                      aria-label={`Unfollow ${feed.title}`}
                      disabled={busy}
                      onClick={() => setUnfollowIds([feed.id])}
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!filteredFeeds.length && (
          <div className="organizer-empty">
            <span className="organizer-empty-icon">
              <Search size={18} />
            </span>
            <strong>
              {feeds.length ? 'No sources match these filters' : 'Your source library is ready'}
            </strong>
            <p>
              {feeds.length
                ? 'Try changing the folder, activity, or source name filter.'
                : 'Add a source to start building your reading library.'}
            </p>
            {!feeds.length && (
              <button type="button" className="organizer-primary" onClick={onAddSource}>
                <Plus size={16} /> Add your first source
              </button>
            )}
          </div>
        )}
      </div>

      <section className="organizer-folders" aria-labelledby="organizer-folders-title">
        <div className="organizer-folders-heading">
          <div>
            <span className="organizer-section-label">YOUR ORGANIZATION</span>
            <h2 id="organizer-folders-title">Folders</h2>
          </div>
          <button
            type="button"
            className="organizer-secondary"
            onClick={() => setNewFolderOpen((value) => !value)}
            disabled={busy}
          >
            <FolderPlus size={16} /> New folder
          </button>
        </div>
        {newFolderOpen && (
          <form className="organizer-new-folder" onSubmit={createFolder}>
            <input
              autoFocus
              maxLength={100}
              value={newFolderName}
              onChange={(event) => setNewFolderName(event.target.value)}
              placeholder="Name this folder"
              aria-label="New folder name"
            />
            <button
              type="submit"
              className="organizer-primary"
              disabled={busy || !newFolderName.trim()}
            >
              <Plus size={15} /> Create folder
            </button>
            <button
              type="button"
              className="organizer-icon-action"
              onClick={() => {
                setNewFolderOpen(false);
                setNewFolderName('');
              }}
              aria-label="Cancel folder creation"
            >
              <X size={16} />
            </button>
          </form>
        )}
        {folders.length ? (
          <div className="organizer-folder-list">
            {folders.map((folder) => {
              const count = feeds.filter((feed) => feed.folder_id === folder.id).length;
              const rowEdit =
                editing?.type === 'folder' && editing.id === folder.id ? editing : null;
              return (
                <div className="organizer-folder-row" key={folder.id}>
                  <FolderPlus size={17} aria-hidden="true" />
                  {rowEdit ? (
                    <form className="organizer-inline-edit" onSubmit={saveRename}>
                      <input
                        autoFocus
                        maxLength={100}
                        value={rowEdit.name}
                        onChange={(event) => setEditing({ ...rowEdit, name: event.target.value })}
                        aria-label={`Rename ${folder.name}`}
                      />
                      <button
                        type="submit"
                        disabled={busy || !rowEdit.name.trim()}
                        aria-label="Save folder name"
                      >
                        <Check size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setEditing(null)}
                        aria-label="Cancel rename"
                      >
                        <X size={15} />
                      </button>
                    </form>
                  ) : (
                    <strong>{folder.name}</strong>
                  )}
                  <span>
                    {count} {count === 1 ? 'source' : 'sources'}
                  </span>
                  <button
                    type="button"
                    className="organizer-icon-action"
                    title={`Rename ${folder.name}`}
                    aria-label={`Rename ${folder.name}`}
                    disabled={busy}
                    onClick={() => beginRename('folder', folder.id, folder.name)}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="organizer-icon-action is-destructive"
                    title={`Delete ${folder.name}`}
                    aria-label={`Delete ${folder.name}`}
                    disabled={busy}
                    onClick={() => setDeleteFolderId(folder.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="organizer-folder-empty">
            Create folders to group related sources. Sources stay in your library if you delete a
            folder.
          </p>
        )}
        {deleteFolderId && (
          <div
            className="organizer-confirm organizer-folder-confirm"
            role="group"
            aria-label="Confirm folder deletion"
          >
            <div>
              <strong>
                Delete{' '}
                {folders.find((folder) => folder.id === deleteFolderId)?.name ?? 'this folder'}?
              </strong>
              <p>Its sources will stay in your library as unfiled sources.</p>
            </div>
            <div className="organizer-confirm-actions">
              <button
                type="button"
                className="organizer-secondary"
                onClick={() => setDeleteFolderId(null)}
                disabled={busy}
              >
                Keep folder
              </button>
              <button
                type="button"
                className="organizer-danger-button"
                disabled={busy}
                onClick={async () => {
                  const folderId = deleteFolderId;
                  if (folderId && (await onAction({ action: 'deleteFolder', id: folderId })))
                    setDeleteFolderId(null);
                }}
              >
                Delete folder
              </button>
            </div>
          </div>
        )}
      </section>
    </section>
  );
}
