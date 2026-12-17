'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type {
  Article,
  ArticleListFilters,
  ReaderView,
  SubscriptionSummary,
} from '@/lib/contracts/reader';
import type { ListingState } from './use-article-listing';

type UseReaderActionsOptions = {
  articles: Article[];
  filtered: Article[];
  setListing: Dispatch<SetStateAction<ListingState | null>>;
  selectedSnapshot: Article | null;
  setSelectedSnapshot: Dispatch<SetStateAction<Article | null>>;
  query: string;
  category: string;
  status: ArticleListFilters['status'];
  onMutation(): void;
  refresh(): void;
};

export function useReaderActions({
  articles,
  filtered,
  setListing,
  selectedSnapshot,
  setSelectedSnapshot,
  query,
  category,
  status,
  onMutation,
  refresh,
}: UseReaderActionsOptions) {
  const [pendingRequests, setPendingRequests] = useState(0);
  const [error, setError] = useState('');
  const [refreshingFeed, setRefreshingFeed] = useState<string | null>(null);
  const [failedRefresh, setFailedRefresh] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const pendingArticleFields = useRef(new Set<string>());
  const autoReadSeen = useRef(new Set<string>());
  const articlesRef = useRef(articles);
  const selectedSnapshotRef = useRef(selectedSnapshot);

  useEffect(() => {
    articlesRef.current = articles;
    selectedSnapshotRef.current = selectedSnapshot;
  }, [articles, selectedSnapshot]);

  const call = useCallback(
    async (endpoint: string, body: object) => {
      setError('');
      setFailedRefresh(null);
      setPendingRequests((count) => count + 1);
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await response.json().catch(() => null);
        if (!response.ok)
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : `Request failed (HTTP ${response.status}).`,
          );
        if (!data) throw new Error('The server returned an unexpected response.');
        onMutation();
        refresh();
        return true;
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Something went wrong.');
        return false;
      } finally {
        setPendingRequests((count) => count - 1);
      }
    },
    [onMutation, refresh],
  );

  const action = useCallback(
    async (body: object) => {
      const update = body as {
        action?: string;
        id?: string;
        field?: string;
        value?: boolean;
      };
      if (
        update.action !== 'article' ||
        !update.id ||
        (update.field !== 'is_read' && update.field !== 'is_saved') ||
        typeof update.value !== 'boolean'
      )
        return call('/api/actions', body);

      const id = update.id;
      const field = update.field;
      const value = update.value;
      const key = `${id}:${field}`;
      if (field === 'is_read' && !value) autoReadSeen.current.delete(id);
      if (pendingArticleFields.current.has(key)) return false;
      pendingArticleFields.current.add(key);
      const previous =
        articlesRef.current.find((item) => item.id === id)?.[field] ??
        selectedSnapshotRef.current?.[field];
      setListing((current) => {
        if (!current) return current;
        let savedUnreadDelta = 0;
        const updatedArticles = current.articles.map((item) => {
          if (item.id !== id) return item;
          const updated = { ...item, [field]: value };
          savedUnreadDelta =
            Number(updated.is_saved && !updated.is_read) - Number(item.is_saved && !item.is_read);
          return updated;
        });
        return {
          ...current,
          savedUnreadTotal: Math.max(0, current.savedUnreadTotal + savedUnreadDelta),
          articles: updatedArticles,
        };
      });
      setSelectedSnapshot((current) =>
        current?.id === id ? { ...current, [field]: value } : current,
      );

      const ok = await call('/api/actions', body);
      if (!ok && previous !== undefined) {
        setListing((current) =>
          current
            ? {
                ...current,
                articles: current.articles.map((item) =>
                  item.id === id ? { ...item, [field]: previous } : item,
                ),
              }
            : current,
        );
        setSelectedSnapshot((current) =>
          current?.id === id ? { ...current, [field]: previous } : current,
        );
      }
      pendingArticleFields.current.delete(key);
      return ok;
    },
    [call, setListing, setSelectedSnapshot],
  );

  const markScope = useCallback(
    async (target: ReaderView, olderDays?: number, applyFilters = false) => {
      const body: Record<string, unknown> = { view: target.type };
      if (target.id) body['id'] = target.id;
      if (target.type === 'today') {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        body['since'] = today.toISOString();
      }
      if (olderDays) body['olderDays'] = olderDays;
      if (applyFilters) {
        body['query'] = query;
        body['category'] = category;
        body['status'] = status;
      }
      await call('/api/mark-read', body);
    },
    [call, category, query, status],
  );

  const markLoaded = useCallback(async () => {
    const ids = filtered.filter((item) => !item.is_read).map((item) => item.id);
    if (!ids.length) return;
    setPendingRequests((count) => count + 1);
    setError('');
    try {
      for (let index = 0; index < ids.length; index += 100) {
        const response = await fetch('/api/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ view: 'ids', ids: ids.slice(index, index + 100) }),
        });
        if (!response.ok)
          throw new Error('Could not mark every loaded article as read. Please try again.');
      }
      onMutation();
      refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not mark articles as read.');
      onMutation();
      refresh();
    } finally {
      setPendingRequests((count) => count - 1);
    }
  }, [filtered, onMutation, refresh]);

  const refreshFeed = useCallback(
    async (feed: SubscriptionSummary) => {
      setNotice('');
      setFailedRefresh(null);
      setRefreshingFeed(feed.id);
      const ok = await call('/api/feeds', { feedId: feed.id });
      setRefreshingFeed(null);
      if (ok) setNotice(`Refreshed ${feed.title}.`);
      else {
        setFailedRefresh(feed.id);
        refresh();
      }
    },
    [call, refresh],
  );

  const clearError = useCallback(() => {
    setError('');
    setFailedRefresh(null);
  }, []);

  return {
    action,
    busy: pendingRequests > 0,
    call,
    clearError,
    error,
    failedRefresh,
    markLoaded,
    markScope,
    notice,
    pendingArticleFields,
    autoReadSeen,
    refreshFeed,
    refreshingFeed,
    setError,
    setNotice,
  };
}
