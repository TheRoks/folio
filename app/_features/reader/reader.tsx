'use client';

import {
  addTransitionType,
  startTransition as startViewTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import { useRouter } from 'next/navigation';
import type { Preferences } from '@/lib/domain/preferences';
import type { Article, ArticleList, Data, ReaderView } from '@/lib/contracts/reader';
import { getInitialReaderView } from './state/reader-state';
import { useArticleListing } from './hooks/use-article-listing';
import { useReaderPreferences } from './hooks/use-reader-preferences';
import { useReaderActions } from './hooks/use-reader-actions';
import { setBrowserStorageValue, useBrowserStorageValue } from './hooks/use-browser-storage';
import { ReaderDateProvider } from './reader-date-context';
import { ReaderSidebar } from './components/navigation/reader-sidebar';
import { ReaderListPanel } from './components/list/reader-list-panel';
import { ReaderTopbar } from './components/shell/reader-topbar';
import { ReaderArticleOverlay } from './components/article/reader-article-overlay';
import { ReaderDialogLayer } from './components/dialogs/reader-dialog-layer';
import { ReaderSourceOrganizer } from './components/organize/reader-source-organizer';

type ReaderProps = {
  initial: Data;
  email: string;
  local?: boolean;
  initialPreferences?: Preferences | null;
  initialListing?: ArticleList | null;
  initialListingKey: string;
  initialTimeZone: string | null;
};

export default function Reader({
  initial,
  email,
  local = false,
  initialPreferences = null,
  initialListing = null,
  initialListingKey,
  initialTimeZone,
}: ReaderProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [view, setView] = useState<ReaderView>(() =>
    getInitialReaderView(initialPreferences, initial.folders),
  );
  const [selected, setSelected] = useState<string | null>(null);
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
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const [preferencesTab, setPreferencesTab] = useState<'general' | 'appearance' | 'read'>(
    'general',
  );
  const [articleBody, setArticleBody] = useState<{
    id: string;
    content: string | null;
    content_html: string | null;
  } | null>(null);
  const [bodyError, setBodyError] = useState('');
  const [revision, setRevision] = useState(0);
  const pendingRefreshScope = useRef<ReaderView | null>(null);
  const refreshingSources = useRef(false);
  const [refreshingScope, setRefreshingScope] = useState<ReaderView | null>(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState<Article | null>(null);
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

  const applyLoadedPreferences = useCallback(
    (loaded: Preferences) => {
      setSort(loaded.sort);
      setStatus(loaded.hideRead ? 'unread' : 'all');
      setView(getInitialReaderView(loaded, initial.folders));
    },
    [initial.folders],
  );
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
  const refreshActiveSources = useCallback(
    async (target: ReaderView) => {
      if (target.type === 'saved' || target.type === 'board') {
        pendingRefreshScope.current = null;
        return;
      }

      pendingRefreshScope.current = target;
      if (refreshingSources.current) return;
      refreshingSources.current = true;
      try {
        while (pendingRefreshScope.current) {
          const scope = pendingRefreshScope.current;
          pendingRefreshScope.current = null;
          setRefreshingScope(scope);
          try {
            const response = await fetch('/api/feeds/refresh-due', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ view: scope.type, ...(scope.id ? { id: scope.id } : {}) }),
            });
            if (!response.ok) continue;
            const result = (await response.json()) as { refreshed?: number; failed?: number };
            if (result.refreshed || result.failed) {
              markMutation();
              refresh();
            }
          } catch {}
        }
      } finally {
        refreshingSources.current = false;
        setRefreshingScope(null);
      }
    },
    [markMutation, refresh],
  );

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
    void refreshActiveSources(view);
  }, [refreshActiveSources, view]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState !== 'visible') return;
      markMutation();
      void refreshActiveSources(view);
    };
    const timer = window.setInterval(refreshWhenVisible, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [markMutation, refreshActiveSources, view]);

  useEffect(() => {
    if (!mobileNav) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNav(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [mobileNav]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    fetch(`/api/articles/${encodeURIComponent(selected)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load this article.');
        return response.json();
      })
      .then((body) => {
        setArticleBody({ id: selected, ...body });
        setBodyError('');
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError')
          setBodyError('Could not load this article. Close it and try again.');
      });
    return () => controller.abort();
  }, [selected]);

  const selectedSummary =
    articles.find((article) => article.id === selected) ||
    (selectedSnapshot?.id === selected ? selectedSnapshot : undefined);
  const article =
    selectedSummary && articleBody?.id === selected
      ? { ...selectedSummary, ...articleBody }
      : selectedSummary;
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

  const navigate = useCallback((nextView: ReaderView) => {
    setSelected(null);
    setMobileNav(false);
    startViewTransition(() => {
      addTransitionType('reader-navigation');
      setView(nextView);
    });
  }, []);
  const promptCreate = useCallback(
    (kind: 'Folder' | 'Board') => {
      const name = window.prompt(`Name your ${kind.toLowerCase()}`);
      if (name?.trim()) void performAction({ action: `create${kind}`, name });
    },
    [performAction],
  );
  const openArticle = useCallback(
    async (item: Article, keepOrder = false, markOnOpen = true) => {
      setBodyError('');
      setArticleBody(null);
      setSelectedSnapshot(item);
      if (!keepOrder) {
        setReadingOrder(listingState.filtered.map((article) => article.id));
        setSelected(item.id);
      } else {
        startViewTransition(() => {
          addTransitionType('article-navigation');
          setSelected(item.id);
        });
      }
      if (markOnOpen && !item.is_read)
        await performAction({ action: 'setArticleRead', read: true, id: item.id });
    },
    [listingState.filtered, performAction],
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
  const closeArticle = useCallback(() => setSelected(null), []);
  const openOrganizer = useCallback(() => {
    setSelected(null);
    setMobileNav(false);
    setOrganizerOpen(true);
  }, []);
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
      navigate({ type: 'folder', id });
    },
    [expandedFolders, navigate, storeFolders],
  );
  const retryFailedRefresh = useCallback(() => {
    const feed = initial.feeds.find((item) => item.id === failedRefresh);
    if (feed) void refreshFeed(feed);
  }, [failedRefresh, initial.feeds, refreshFeed]);

  return (
    <ReaderDateProvider initialTimeZone={initialTimeZone}>
      <div
        className="app-shell"
        data-reading-font={preferences.font}
        data-reading-size={preferences.size}
        data-density={preferences.density}
      >
        <ReaderSidebar
          initial={initial}
          email={email}
          local={local}
          mobileNav={mobileNav}
          setMobileNav={setMobileNav}
          view={view}
          listing={listingState.listing}
          preferences={sidebarPreferences}
          busy={readerActions.busy}
          expandedFolders={expandedFolders}
          onToggleFolder={toggleFolder}
          onOpenFolder={openFolder}
          onNavigate={navigate}
          onMarkRead={markSidebarRead}
          onAction={performAction}
          onRefreshFeed={readerActions.refreshFeed}
          onUnfollowSource={unfollowSource}
          onAddSource={openAddSource}
          onImportOpml={openOpmlImport}
          onOpenPreferences={openPreferences}
          onCreate={promptCreate}
          onOpenOrganizer={openOrganizer}
        />
        <main className="main">
          <ReaderTopbar
            title={organizerOpen ? 'Organize sources' : title}
            theme={theme}
            busy={readerActions.busy}
            pending={pending}
            refreshingSources={Boolean(refreshingScope)}
            preferencesError={preferencesError}
            error={readerActions.error}
            failedRefresh={Boolean(readerActions.failedRefresh)}
            notice={readerActions.notice}
            onOpenNavigation={() => setMobileNav(true)}
            onChangeTheme={changeTheme}
            onAddSource={openAddSource}
            onRetryPreferences={retryPreferences}
            onRetryRefresh={retryFailedRefresh}
            onClearError={readerActions.clearError}
            onDismissNotice={() => readerActions.setNotice('')}
          />
          {organizerOpen ? (
            <ReaderSourceOrganizer
              feeds={initial.feeds}
              folders={initial.folders}
              busy={readerActions.busy}
              onAction={performAction}
              onAddSource={openAddSource}
              onClose={() => setOrganizerOpen(false)}
            />
          ) : (
            <ReaderListPanel
              initial={initial}
              view={view}
              title={title}
              preferences={preferences}
              preferencesOpen={preferencesOpen}
              processingSources={processingRelevantSources}
              articleLayout={articleLayout}
              onChangeLayout={changeLayout}
              busy={readerActions.busy}
              refreshingFeed={readerActions.refreshingFeed}
              refreshFeed={readerActions.refreshFeed}
              action={readerActions.action}
              navigate={navigate}
              markScope={readerActions.markScope}
              query={query}
              setQuery={setQuery}
              category={category}
              setCategory={setCategory}
              status={status}
              setStatus={setStatus}
              sort={sort}
              setSort={setSort}
              listing={listingState.listing}
              listKey={listingState.key}
              filtered={listingState.filtered}
              listError={listingState.error}
              loadingMore={listingState.loadingMore}
              loadMore={listingState.loadMore}
              setListing={listingState.setListing}
              setError={readerActions.setError}
              selected={selected}
              pendingArticleFields={readerActions.pendingArticleFields}
              autoReadSeen={readerActions.autoReadSeen}
              onOpen={openArticle}
              onCreateBoard={createBoard}
              onAddSource={openAddSource}
              onMarkLoaded={readerActions.markLoaded}
            />
          )}
        </main>
        {article && (
          <ReaderArticleOverlay
            loading={!articleBody || articleBody.id !== article.id}
            bodyError={bodyError}
            article={article}
            articles={articles}
            readingOrder={readingOrder}
            source={initial.feeds.find((feed) => feed.id === article.feed_id)?.title || 'Source'}
            boards={initial.boards}
            error={readerActions.error}
            autoMarkKeyboard={preferences.autoMarkKeyboard}
            action={readerActions.action}
            createBoard={createBoard}
            onOpenArticle={openArticle}
            onClose={closeArticle}
          />
        )}
        <ReaderDialogLayer
          preferencesOpen={preferencesOpen}
          preferences={preferences}
          preferencesTab={preferencesTab}
          setPreferencesTab={setPreferencesTab}
          onChangePreference={updatePreference}
          onClosePreferences={closePreferences}
          opmlOpen={opmlOpen}
          onCloseOpml={closeOpmlImport}
          addOpen={addOpen}
          busy={readerActions.busy}
          error={readerActions.error}
          onAddSource={addSource}
          onCloseAddSource={closeAddSource}
          onSourceAdded={onSourceAdded}
        />
      </div>
    </ReaderDateProvider>
  );
}
