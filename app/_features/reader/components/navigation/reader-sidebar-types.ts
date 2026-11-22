import type { Preferences } from '@/lib/domain/preferences';
import type { Data, ReaderView } from '@/lib/contracts/reader';
import type { ListingState } from '../../hooks/use-article-listing';

export type ReaderSidebarProps = {
  initial: Data;
  email: string;
  local: boolean;
  mobileNav: boolean;
  setMobileNav(value: boolean): void;
  view: ReaderView;
  listing: ListingState | null;
  preferences: Pick<Preferences, 'hideEmptyFeeds' | 'hideEmptyBoards' | 'markReadNav'>;
  busy: boolean;
  expandedFolders: Set<string>;
  onToggleFolder(id: string): void;
  onOpenFolder(id: string): void;
  onNavigate(view: ReaderView): void;
  onMarkRead(view: ReaderView): void;
  onAction(action: object): Promise<boolean>;
  onRefreshFeed(feed: Data['feeds'][number]): void;
  onUnfollowSource(feedId: string): Promise<boolean>;
  onAddSource(): void;
  onImportOpml(): void;
  onOpenPreferences(): void;
  onCreate(kind: 'Folder' | 'Board'): void;
  onOpenOrganizer(): void;
};
