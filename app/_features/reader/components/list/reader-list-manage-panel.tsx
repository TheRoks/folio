'use client';

import type { Data, ReaderView, SubscriptionSummary } from '@/lib/contracts/reader';
import { RefreshCw } from 'lucide-react';

export function ReaderListManagePanel({
  view,
  selectedFeed,
  selectedFolder,
  folders,
  busy,
  refreshingFeed,
  refreshFeed,
  action,
  navigate,
}: {
  view: ReaderView;
  selectedFeed?: SubscriptionSummary | undefined;
  selectedFolder?: Data['folders'][number] | undefined;
  folders: Data['folders'];
  busy: boolean;
  refreshingFeed: string | null;
  refreshFeed(feed: SubscriptionSummary): void;
  action(body: object): Promise<boolean>;
  navigate(view: ReaderView): void;
}) {
  return (
    <div className="manage-panel">
      {view.type === 'feed' && selectedFeed && (
        <>
          <button
            disabled={refreshingFeed === selectedFeed.id}
            onClick={() => refreshFeed(selectedFeed)}
          >
            <RefreshCw size={15} />{' '}
            {refreshingFeed === selectedFeed.id ? 'Refreshing…' : 'Refresh source'}
          </button>
          <label>
            Move to{' '}
            <select
              value={selectedFeed.folder_id || ''}
              onChange={(event) =>
                void action({
                  action: 'moveFeed',
                  id: selectedFeed.id,
                  folderId: event.target.value,
                })
              }
            >
              <option value="">No folder</option>
              {folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          <button
            disabled={busy}
            onClick={async () => {
              if (!confirm('Unfollow this source and delete its articles?')) return;
              if (await action({ action: 'deleteFeed', id: selectedFeed.id })) {
                navigate({ type: 'all' });
              }
            }}
          >
            Unfollow source
          </button>
        </>
      )}
      {view.type === 'folder' && selectedFolder && (
        <>
          <button
            onClick={() => {
              const name = prompt('Rename folder', selectedFolder.name);
              if (name?.trim())
                void action({ action: 'renameFolder', id: selectedFolder.id, name });
            }}
          >
            Rename folder
          </button>
          <button
            onClick={() => {
              if (confirm('Delete this folder? Sources will be kept.')) {
                void action({ action: 'deleteFolder', id: selectedFolder.id });
                navigate({ type: 'all' });
              }
            }}
          >
            Delete folder
          </button>
        </>
      )}
    </div>
  );
}
