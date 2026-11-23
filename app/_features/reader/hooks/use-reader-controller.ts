'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ComponentProps,
} from 'react';
import { useRouter } from 'next/navigation';
import type { Preferences } from '@/lib/domain/preferences';
import type { Article, ReaderView } from '@/lib/contracts/reader';
import { useArticleListing } from './use-article-listing';
import { useActiveSourceRefresh } from './use-active-source-refresh';
import { useReaderArticle } from './use-reader-article';
import { useReaderNavigation } from './use-reader-navigation';
import { useReaderPreferences } from './use-reader-preferences';
import { useReaderActions } from './use-reader-actions';
import { setBrowserStorageValue, useBrowserStorageValue } from './use-browser-storage';
import type { ReaderSidebar } from '../components/navigation/reader-sidebar';
import type { ReaderListPanel } from '../components/list/reader-list-panel';
import type { ReaderTopbar } from '../components/shell/reader-topbar';
import type { ReaderArticleOverlay } from '../components/article/reader-article-overlay';
import type { ReaderDialogLayer } from '../components/dialogs/reader-dialog-layer';
import type { ReaderSourceOrganizer } from '../components/organize/reader-source-organizer';
import type { ReaderProps } from '../reader-types';

type ReaderContentModel =
  | { kind: 'organizer'; props: ComponentProps<typeof ReaderSourceOrganizer> }
  | { kind: 'list'; props: ComponentProps<typeof ReaderListPanel> };

export type ReaderControllerModel = {
  appearance: Pick<Preferences, 'font' | 'size' | 'density'>;
  sidebar: ComponentProps<typeof ReaderSidebar>;
  topbar: ComponentProps<typeof ReaderTopbar>;
  content: ReaderContentModel;
  articleOverlay: ComponentProps<typeof ReaderArticleOverlay> | null;
  dialogs: ComponentProps<typeof ReaderDialogLayer>;
};

export function useReaderController({
  initial,
  email,
  local = false,
  initialPreferences = null,
  initialListing = null,
  initialListingKey,
  initialTimeZone,
  defaultView,
}: ReaderProps): ReaderControllerModel {
  const router = useRouter();
  const navigation = useReaderNavigation({ data: initial, defaultView });
  const {
    view,
    organizerOpen,
    selectedArticleId: selected,
    navigate: navigateLocation,
    openArticle: navigateToArticle,
    closeArticle,
    openOrganizer: navigateToOrganizer,
    closeOrganizer,
  } = navigation;
  const [pending, startTransition] = useTransition();
  const [readingOrder, setReadingOrder] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<'all' | 'unread' | 'read'>(
    initialPreferences?.hideRead ? 'unread' : 'all',
  );
  const [sort, setSort] = useState(initialPreferences?.sort ?? 'newest');
  const [addOpen, setAddOpen] = useState(false);
  const [opmlOpen, setOpmlOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [preferencesTab, setPreferencesTab] = useState<'general' | 'appearance' | 'read'>(
    'general',
  );
  const [revision, setRevision] = useState(0);
  const folderStorageKey = `folio:folders:v1:${email}`;
  const storedExpandedFolders = useBrowserStorageValue(folderStorageKey);

  const expandedFolders = useMemo(() => {
    try {
      const ids: unknown = JSON.parse(storedExpandedFolders ?? '[]');
      return new Set(
        Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [],
      );
    } catch {
      return new Set<string>();
    }
  }, [storedExpandedFolders]);

  const applyLoadedPreferences = useCallback((loaded: Preferences) => {
    setSort(loaded.sort);
    setStatus(loaded.hideRead ? 'unread' : 'all');
  }, []);
  const {
    preferences,
    articleLayout,
    theme,
    error: preferencesError,
    updatePreference: savePreference,
    retry: retryPreferences,
  } = useReaderPreferences({ email, initialPreferences, onLoaded: applyLoadedPreferences });

  const refresh = useCallback(() => {
    startTransition(() => router.refresh());
  }, [router, startTransition]);
  const markMutation = useCallback(() => setRevision((value) => value + 1), []);
  const { refreshingScope } = useActiveSourceRefresh({ view, markMutation, refresh });

  const listingState = useArticleListing({
    initialListing,
    initialListingKey,
    initialTimeZone,
    view,
    query,
    category,
    status,
    sort,
    revision,
  });
  const articles = useMemo(() => listingState.listing?.articles ?? [], [listingState.listing]);
  const { article, articleBody, bodyError, selectedSnapshot, setSelectedSnapshot, prepareArticle } =
    useReaderArticle({ selectedId: selected, articles });
  const readerActions = useReaderActions({
    articles,
    filtered: listingState.filtered,
    setListing: listingState.setListing,
    selectedSnapshot,
    setSelectedSnapshot,
    query,
    category,
    status,
    onMutation: markMutation,
    refresh,
  });
  const {
    action: performAction,
    call: callAction,
    failedRefresh,
    markScope,
    refreshFeed,
  } = readerActions;

  const updatePreference = useCallback(
    <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
      savePreference(key, value);
      if (key === 'sort') setSort(value as Preferences['sort']);
      if (key === 'hideRead') setStatus(value ? 'unread' : 'all');
    },
    [savePreference],
  );
  const changeLayout = useCallback(
    (next: Preferences['layout']) => updatePreference('layout', next),
    [updatePreference],
  );
  const changeTheme = useCallback(() => {
    updatePreference('theme', theme === 'light' ? 'dark' : 'light');
  }, [theme, updatePreference]);

  useEffect(() => {
    if (!mobileNav) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNav(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [mobileNav]);

  const selectedFeed = initial.feeds.find((feed) => feed.id === view.id);
  const selectedFolder = initial.folders.find((folder) => folder.id === view.id);
  const selectedBoard = initial.boards.find((board) => board.id === view.id);
  const title =
    view.type === 'today'
      ? 'Today'
      : view.type === 'all'
        ? 'All articles'
        : view.type === 'saved'
          ? 'Read later'
          : view.type === 'feed'
            ? (selectedFeed?.title ?? 'Source')
            : view.type === 'folder'
              ? (selectedFolder?.name ?? 'Folder')
              : (selectedBoard?.name ?? 'Board');

  const navigate = useCallback(
    (nextView: ReaderView) => {
      setMobileNav(false);
      navigateLocation(nextView);
    },
    [navigateLocation],
  );
  const onRouteLink = useCallback(() => setMobileNav(false), []);
  const promptCreate = useCallback(
    (kind: 'Folder' | 'Board') => {
      const name = window.prompt(`Name your ${kind.toLowerCase()}`);
      if (name?.trim()) void performAction({ action: `create${kind}`, name });
    },
    [performAction],
  );
  const openArticle = useCallback(
    async (item: Article, keepOrder = false, markOnOpen = true) => {
      prepareArticle(item);
      if (!keepOrder) setReadingOrder(listingState.filtered.map((article) => article.id));
      navigateToArticle(item.id, item.title, keepOrder);
      if (markOnOpen && !item.is_read)
        await performAction({ action: 'setArticleRead', read: true, id: item.id });
    },
    [listingState.filtered, navigateToArticle, performAction, prepareArticle],
  );
  const createBoard = useCallback(() => promptCreate('Board'), [promptCreate]);
  const markSidebarRead = useCallback((target: ReaderView) => void markScope(target), [markScope]);
  const unfollowSource = useCallback(
    async (feedId: string) => {
      const ok = await performAction({ action: 'deleteFeed', id: feedId });
      if (ok && view.type === 'feed' && view.id === feedId) navigate({ type: 'all' });
      return ok;
    },
    [navigate, performAction, view],
  );
  const addSource = useCallback((url: string) => callAction('/api/feeds', { url }), [callAction]);
  const onSourceAdded = useCallback(() => navigate({ type: 'all' }), [navigate]);
  const openAddSource = useCallback(() => setAddOpen(true), []);
  const closeAddSource = useCallback(() => setAddOpen(false), []);
  const openOpmlImport = useCallback(() => setOpmlOpen(true), []);
  const closeOpmlImport = useCallback(() => setOpmlOpen(false), []);
  const openPreferences = useCallback(() => setPreferencesOpen(true), []);
  const closePreferences = useCallback(() => setPreferencesOpen(false), []);
  const openOrganizer = useCallback(() => {
    navigateToOrganizer();
    setMobileNav(false);
  }, [navigateToOrganizer]);
  const sidebarPreferences = useMemo(
    () => ({
      hideEmptyFeeds: preferences.hideEmptyFeeds,
      hideEmptyBoards: preferences.hideEmptyBoards,
      markReadNav: preferences.markReadNav,
    }),
    [preferences.hideEmptyBoards, preferences.hideEmptyFeeds, preferences.markReadNav],
  );
  const processingRelevantSources = Boolean(
    refreshingScope &&
    (((refreshingScope.type === 'today' || refreshingScope.type === 'all') &&
      (view.type === 'today' || view.type === 'all')) ||
      (refreshingScope.type === view.type &&
        (!('id' in refreshingScope) || refreshingScope.id === view.id))),
  );

  const storeFolders = useCallback(
    (next: Set<string>) => {
      setBrowserStorageValue(folderStorageKey, JSON.stringify([...next]));
    },
    [folderStorageKey],
  );
  const toggleFolder = useCallback(
    (id: string) => {
      const next = new Set(expandedFolders);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      storeFolders(next);
    },
    [expandedFolders, storeFolders],
  );
  const openFolder = useCallback(
    (id: string) => {
      storeFolders(new Set(expandedFolders).add(id));
    },
    [expandedFolders, storeFolders],
  );
  const retryFailedRefresh = useCallback(() => {
    const feed = initial.feeds.find((item) => item.id === failedRefresh);
    if (feed) void refreshFeed(feed);
  }, [failedRefresh, initial.feeds, refreshFeed]);

  return {
    appearance: { font: preferences.font, size: preferences.size, density: preferences.density },
    sidebar: {
      initial,
      email,
      local,
      mobileNav,
      setMobileNav,
      view,
      listing: listingState.listing,
      preferences: sidebarPreferences,
      busy: readerActions.busy,
      expandedFolders,
      onToggleFolder: toggleFolder,
      onOpenFolder: openFolder,
      onRouteLink,
      onMarkRead: markSidebarRead,
      onAction: performAction,
      onRefreshFeed: readerActions.refreshFeed,
      onUnfollowSource: unfollowSource,
      onAddSource: openAddSource,
      onImportOpml: openOpmlImport,
      onOpenPreferences: openPreferences,
      onCreate: promptCreate,
      onOpenOrganizer: openOrganizer,
    },
    topbar: {
      title: organizerOpen ? 'Organize sources' : title,
      theme,
      busy: readerActions.busy,
      pending,
      refreshingSources: Boolean(refreshingScope),
      preferencesError,
      error: readerActions.error,
      failedRefresh: Boolean(readerActions.failedRefresh),
      notice: readerActions.notice,
      onOpenNavigation: () => setMobileNav(true),
      onChangeTheme: changeTheme,
      onAddSource: openAddSource,
      onRetryPreferences: retryPreferences,
      onRetryRefresh: retryFailedRefresh,
      onClearError: readerActions.clearError,
      onDismissNotice: () => readerActions.setNotice(''),
    },
    content: organizerOpen
      ? {
          kind: 'organizer',
          props: {
            feeds: initial.feeds,
            folders: initial.folders,
            busy: readerActions.busy,
            refreshingFeed: readerActions.refreshingFeed,
            onAction: performAction,
            onAddSource: openAddSource,
            onRefreshFeed: readerActions.refreshFeed,
            onClose: closeOrganizer,
          },
        }
      : {
          kind: 'list',
          props: {
            initial,
            view,
            title,
            preferences,
            preferencesOpen,
            processingSources: processingRelevantSources,
            articleLayout,
            onChangeLayout: changeLayout,
            busy: readerActions.busy,
            refreshingFeed: readerActions.refreshingFeed,
            refreshFeed: readerActions.refreshFeed,
            action: readerActions.action,
            navigate,
            markScope: readerActions.markScope,
            query,
            setQuery,
            category,
            setCategory,
            status,
            setStatus,
            sort,
            setSort,
            listing: listingState.listing,
            listKey: listingState.key,
            filtered: listingState.filtered,
            listError: listingState.error,
            loadingMore: listingState.loadingMore,
            loadMore: listingState.loadMore,
            setListing: listingState.setListing,
            setError: readerActions.setError,
            selected,
            pendingArticleFields: readerActions.pendingArticleFields,
            autoReadSeen: readerActions.autoReadSeen,
            onOpen: openArticle,
            onCreateBoard: createBoard,
            onAddSource: openAddSource,
            onMarkLoaded: readerActions.markLoaded,
          },
        },
    articleOverlay: article
      ? {
          loading: !articleBody || articleBody.id !== article.id,
          bodyError,
          article,
          articles,
          readingOrder,
          source: initial.feeds.find((feed) => feed.id === article.feed_id)?.title || 'Source',
          boards: initial.boards,
          error: readerActions.error,
          autoMarkKeyboard: preferences.autoMarkKeyboard,
          action: readerActions.action,
          createBoard,
          onOpenArticle: openArticle,
          onClose: closeArticle,
        }
      : null,
    dialogs: {
      preferencesOpen,
      preferences,
      preferencesTab,
      setPreferencesTab,
      onChangePreference: updatePreference,
      onClosePreferences: closePreferences,
      opmlOpen,
      onCloseOpml: closeOpmlImport,
      addOpen,
      busy: readerActions.busy,
      error: readerActions.error,
      onAddSource: addSource,
      onCloseAddSource: closeAddSource,
      onSourceAdded,
    },
  };
}
