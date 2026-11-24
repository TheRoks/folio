'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  Folder,
  FolderPlus,
  GripVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { FolderType, SubscriptionSummary } from '@/lib/contracts/reader';
import { ReaderSidebarFeedIcon } from '../navigation/reader-sidebar-feed-icon';

type ActivityFilter = 'any' | 'high-volume' | 'low-volume' | 'inactive' | 'unreachable';
const unfiledValue = '__unfiled__';

type OrganizerConfirmation =
  { type: 'unfollow'; ids: string[] } | { type: 'deleteFolder'; id: string } | null;

function displayDate(value: string | null | undefined) {
  if (!value) return 'No stories yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(date);
}

function siteLabel(feed: SubscriptionSummary) {
  try {
    return new URL(feed.site_url || feed.url).hostname.replace(/^www\./, '');
  } catch {
    return feed.url;
  }
}

function OrganizerConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  busy,
  onDismiss,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy: boolean;
  onDismiss(): void;
  onConfirm(): void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="organizer-confirm-dialog"
      aria-labelledby="organizer-confirm-title"
      aria-describedby="organizer-confirm-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onDismiss();
      }}
      onClose={() => {
        if (open) onDismiss();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onDismiss();
      }}
    >
      <div className="organizer-confirm-dialog-content">
        <span className="organizer-confirm-icon" aria-hidden="true">
          <ShieldAlert size={20} />
        </span>
        <h2 id="organizer-confirm-title">{title}</h2>
        <p id="organizer-confirm-description">{description}</p>
        <div className="organizer-confirm-actions">
          <button
            type="button"
            className="organizer-secondary"
            onClick={onDismiss}
            disabled={busy}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className="organizer-danger-button"
            onClick={onConfirm}
            disabled={busy}
          >
            <Trash2 size={15} /> {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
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
  const [confirmation, setConfirmation] = useState<OrganizerConfirmation>(null);
  const [arranging, setArranging] = useState(false);
  const [draggedFeedId, setDraggedFeedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [moveStatus, setMoveStatus] = useState('');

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

  const confirmDestructiveAction = async () => {
    if (!confirmation) return;
    if (confirmation.type === 'unfollow') {
      const ids = confirmation.ids;
      if (await onAction({ action: 'deleteFeeds', ids })) {
        setSelectedIds((current) => current.filter((id) => !ids.includes(id)));
        setConfirmation(null);
      }
      return;
    }

    if (await onAction({ action: 'deleteFolder', id: confirmation.id })) {
      if (folderFilter === confirmation.id) setFolderFilter('all');
      setConfirmation(null);
    }
  };

  const moveFeedToFolder = async (feedId: string, folderId: string | null) => {
    const feed = feeds.find((item) => item.id === feedId);
    if (!feed || busy) return;
    const destination = folderId
      ? (folders.find((folder) => folder.id === folderId)?.name ?? 'folder')
      : 'Unfiled sources';
    if (feed.folder_id === folderId) {
      setMoveStatus(`${feed.title} is already in ${destination}.`);
      return;
    }
    if (await onAction({ action: 'moveFeeds', ids: [feedId], folderId })) {
      setMoveStatus(`${feed.title} moved to ${destination}.`);
    }
  };

  const beginFeedDrag = (event: DragEvent<HTMLElement>, feed: SubscriptionSummary) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', feed.id);
    setDraggedFeedId(feed.id);
    setMoveStatus(`Moving ${feed.title}. Drop it on a folder.`);
  };

  const allowFolderDrop = (event: DragEvent<HTMLElement>, targetId: string) => {
    if (!arranging || busy) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDropTarget(targetId);
  };

  const dropOnFolder = (event: DragEvent<HTMLElement>, targetId: string) => {
    if (!arranging || busy) return;
    event.preventDefault();
    const feedId = event.dataTransfer.getData('text/plain') || draggedFeedId;
    setDropTarget(null);
    if (feedId) void moveFeedToFolder(feedId, targetId === unfiledValue ? null : targetId);
  };

  const cancelArrange = () => {
    setArranging(false);
    setDraggedFeedId(null);
    setDropTarget(null);
  };

  const confirmationSourceNames =
    confirmation?.type === 'unfollow'
      ? feeds.filter((feed) => confirmation.ids.includes(feed.id))
      : [];
  const confirmationFolder =
    confirmation?.type === 'deleteFolder'
      ? folders.find((folder) => folder.id === confirmation.id)
      : null;
  const confirmationTitle =
    confirmation?.type === 'unfollow'
      ? confirmationSourceNames.length === 1
        ? `Unfollow “${confirmationSourceNames[0]?.title ?? 'this source'}”?`
        : `Unfollow ${confirmation.ids.length} sources?`
      : confirmation?.type === 'deleteFolder'
        ? `Delete “${confirmationFolder?.name ?? 'this folder'}”?`
        : '';
  const confirmationDescription =
    confirmation?.type === 'unfollow'
      ? confirmationSourceNames.length === 1
        ? 'The source and its articles will be removed from your library.'
        : 'These sources and their articles will be removed from your library.'
      : 'Its sources will stay in your library as unfiled sources.';
  const confirmationLabel = confirmation?.type === 'unfollow' ? 'Unfollow' : 'Delete folder';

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
            onClick={() => setConfirmation({ type: 'unfollow', ids: selectedIds })}
          >
            <Trash2 size={15} /> Unfollow
          </button>
        </div>
      )}

      <div className="organizer-table-meta">
        <span>
          {filteredFeeds.length} {filteredFeeds.length === 1 ? 'source' : 'sources'} shown
        </span>
        <span>
          <span className="organizer-meta-desktop">Stories published in the last 30 days</span>
          <span className="organizer-meta-mobile">Activity · last 30 days</span>
        </span>
      </div>
      <div className="organizer-table-wrap">
        <table
          className={`organizer-table ${editing?.type === 'feed' ? 'has-row-edit' : ''}`}
          aria-label="Sources with folders, recent activity, latest story, and actions"
        >
          <thead>
            <tr>
              <th className="organizer-check-cell">
                <label className="organizer-check-target">
                  <input
                    type="checkbox"
                    checked={selectedAll}
                    onChange={toggleAll}
                    aria-label={
                      selectedAll ? 'Clear visible source selection' : 'Select visible sources'
                    }
                  />
                </label>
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
                <tr key={feed.id} className={rowEdit ? 'is-editing' : undefined}>
                  <td className="organizer-check-cell">
                    <label className="organizer-check-target">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(feed.id)}
                        onChange={() => toggleSelected(feed.id)}
                        aria-label={`Select ${feed.title}`}
                      />
                    </label>
                  </td>
                  <td>
                    <div className={`organizer-source-cell ${rowEdit ? 'is-editing' : ''}`}>
                      {arranging && (
                        <span
                          className="organizer-drag-handle"
                          draggable={!busy}
                          aria-hidden="true"
                          onDragStart={(event) => beginFeedDrag(event, feed)}
                          onDragEnd={() => {
                            setDraggedFeedId(null);
                            setDropTarget(null);
                            setMoveStatus((current) =>
                              current.startsWith('Moving ') ? 'Move cancelled.' : current,
                            );
                          }}
                        >
                          <GripVertical size={17} aria-hidden="true" />
                        </span>
                      )}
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
                          <span className="organizer-mobile-summary">
                            <span
                              className="organizer-mobile-folder"
                              title={`Folder: ${folderName}`}
                              aria-label={`Folder: ${folderName}`}
                            >
                              <Folder size={12} aria-hidden="true" /> {folderName}
                            </span>
                            <span>
                              {storyCount} {storyCount === 1 ? 'story' : 'stories'} · 30 days
                            </span>
                          </span>
                          <span className="organizer-mobile-latest">Latest · {latestStory}</span>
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
                    {!rowEdit && (
                      <>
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
                          onClick={() => setConfirmation({ type: 'unfollow', ids: [feed.id] })}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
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
          <div className="organizer-folder-heading-actions">
            <button
              type="button"
              className={`organizer-secondary ${arranging ? 'is-active' : ''}`}
              onClick={() => (arranging ? cancelArrange() : setArranging(true))}
              disabled={busy}
              aria-pressed={arranging}
            >
              {arranging ? <Check size={16} /> : <GripVertical size={16} />}
              {arranging ? 'Done' : 'Arrange sources'}
            </button>
            <button
              type="button"
              className="organizer-secondary"
              onClick={() => setNewFolderOpen((value) => !value)}
              disabled={busy}
            >
              <FolderPlus size={16} /> New folder
            </button>
          </div>
        </div>
        {arranging && (
          <p className="organizer-arrange-help" id="organizer-arrange-help">
            Drag a source onto a folder to move it. On a touch screen, select sources above and use
            <strong> Move to</strong>.
          </p>
        )}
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
                <div
                  className={`organizer-folder-row ${arranging ? 'is-arrange-target' : ''} ${dropTarget === folder.id ? 'is-drop-target' : ''} ${rowEdit ? 'is-editing' : ''}`}
                  key={folder.id}
                  onDragOver={(event) => allowFolderDrop(event, folder.id)}
                  onDragLeave={(event) => {
                    if (
                      !(event.relatedTarget instanceof Node) ||
                      !event.currentTarget.contains(event.relatedTarget)
                    ) {
                      setDropTarget(null);
                    }
                  }}
                  onDrop={(event) => dropOnFolder(event, folder.id)}
                >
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
                  {!rowEdit && (
                    <>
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
                        onClick={() => setConfirmation({ type: 'deleteFolder', id: folder.id })}
                      >
                        <Trash2 size={15} />
                      </button>
                    </>
                  )}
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
        {arranging && feeds.length > 0 && (
          <div
            className={`organizer-folder-row organizer-unfiled-drop is-arrange-target ${dropTarget === unfiledValue ? 'is-drop-target' : ''}`}
            onDragOver={(event) => allowFolderDrop(event, unfiledValue)}
            onDragLeave={(event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              ) {
                setDropTarget(null);
              }
            }}
            onDrop={(event) => dropOnFolder(event, unfiledValue)}
          >
            <Folder size={17} aria-hidden="true" />
            <strong>Unfiled sources</strong>
            <span>{feeds.filter((feed) => !feed.folder_id).length} sources</span>
          </div>
        )}
      </section>

      {arranging && draggedFeedId && (
        <div className="organizer-drop-rail" aria-hidden="true">
          <span>Move {feeds.find((feed) => feed.id === draggedFeedId)?.title} to</span>
          <div className="organizer-drop-rail-targets">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className={`organizer-drop-target ${dropTarget === folder.id ? 'is-drop-target' : ''}`}
                onDragOver={(event) => allowFolderDrop(event, folder.id)}
                onDragLeave={(event) => {
                  if (
                    !(event.relatedTarget instanceof Node) ||
                    !event.currentTarget.contains(event.relatedTarget)
                  ) {
                    setDropTarget(null);
                  }
                }}
                onDrop={(event) => dropOnFolder(event, folder.id)}
              >
                <FolderPlus size={14} /> <span>{folder.name}</span>
              </div>
            ))}
            <div
              className={`organizer-drop-target ${dropTarget === unfiledValue ? 'is-drop-target' : ''}`}
              onDragOver={(event) => allowFolderDrop(event, unfiledValue)}
              onDragLeave={(event) => {
                if (
                  !(event.relatedTarget instanceof Node) ||
                  !event.currentTarget.contains(event.relatedTarget)
                ) {
                  setDropTarget(null);
                }
              }}
              onDrop={(event) => dropOnFolder(event, unfiledValue)}
            >
              <Folder size={14} /> <span>Unfiled</span>
            </div>
          </div>
        </div>
      )}
      <p className="visually-hidden" role="status" aria-live="polite">
        {moveStatus}
      </p>
      <OrganizerConfirmDialog
        open={confirmation !== null}
        title={confirmationTitle}
        description={confirmationDescription}
        confirmLabel={confirmationLabel}
        busy={busy}
        onDismiss={() => setConfirmation(null)}
        onConfirm={() => void confirmDestructiveAction()}
      />
    </section>
  );
}
