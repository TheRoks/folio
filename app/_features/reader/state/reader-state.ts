import { defaultPreferences, type Preferences } from '@/lib/domain/preferences';
import type { FolderType, ReaderView } from '@/lib/contracts/reader';

export function getInitialReaderView(
  preferences: Preferences | null | undefined,
  folders: FolderType[],
): ReaderView {
  const current = preferences ?? defaultPreferences;
  const firstFolder = folders[0];
  if (current.startPage === 'folder' && firstFolder) return { type: 'folder', id: firstFolder.id };
  return current.startPage === 'all' ? { type: 'all' } : { type: 'today' };
}

export function articleListKey(
  view: ReaderView,
  query: string,
  category: string,
  status: string,
  sort: string,
) {
  return JSON.stringify({
    view: view.type,
    id: view.id || '',
    q: query,
    category,
    status,
    sort,
  });
}
