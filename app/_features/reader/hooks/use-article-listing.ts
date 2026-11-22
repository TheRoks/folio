'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { articleListKey } from '../state/reader-state';
import type { ArticleList, ArticleListFilters, ReaderView } from '@/lib/contracts/reader';

export type ListingState = ArticleList & { key: string };

export function useArticleListing({
  initialListing,
  initialListingKey,
  initialTimeZone,
  view,
  query,
  category,
  status,
  sort,
  revision,
}: {
  initialListing: ArticleList | null;
  initialListingKey: string;
  initialTimeZone: string | null;
  view: ReaderView;
  query: string;
  category: string;
  status: ArticleListFilters['status'];
  sort: ArticleListFilters['sort'];
  revision: number;
}) {
  const key = articleListKey(view, query, category, status, sort);
  const [listing, setListing] = useState<ListingState | null>(() =>
    initialListing ? { ...initialListing, key: initialListingKey } : null,
  );
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const initialListingRef = useRef(initialListing);
  const latestList = useRef('');

  const urlFor = useCallback(
    (cursor?: string) => {
      const params = new URLSearchParams({ view: view.type, status, sort, q: query });
      if (category.trim()) params.set('category', category.trim());
      if (view.id) params.set('id', view.id);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todaySince = today.toISOString();
      params.set('todaySince', todaySince);
      if (view.type === 'today') {
        params.set('since', todaySince);
      }
      if (cursor) params.set('cursor', cursor);
      return `/api/articles?${params}`;
    },
    [category, query, sort, status, view.id, view.type],
  );

  useEffect(() => {
    latestList.current = key;
    const changedServerListing = initialListingRef.current !== initialListing;
    initialListingRef.current = initialListing;
    const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    const timezoneMatches =
      (initialTimeZone ?? 'UTC') === browserTimeZone &&
      initialListing?.todayUnreadTotal !== undefined;
    if (initialListing && initialListingKey === key && revision === 0 && timezoneMatches) {
      if (changedServerListing) setListing({ ...initialListing, key });
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(
      () => {
        fetch(urlFor(), { signal: controller.signal, cache: 'no-store' })
          .then(async (response) => {
            if (!response.ok) throw new Error('Could not load articles.');
            return response.json();
          })
          .then((data: ArticleList) => {
            if (latestList.current === key) {
              setListing({ ...data, key });
              setError('');
            }
          })
          .catch((reason: unknown) => {
            if (
              reason instanceof Error &&
              reason.name !== 'AbortError' &&
              latestList.current === key
            )
              setError('Could not load articles. Please try again.');
          });
      },
      query ? 250 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [initialListing, initialListingKey, initialTimeZone, key, query, revision, view.type, urlFor]);

  const filtered = useMemo(() => (listing?.key === key ? listing.articles : []), [listing, key]);

  async function loadMore() {
    if (!listing?.nextCursor || loadingMore || listing.key !== key) return;
    const requestKey = key;
    setLoadingMore(true);
    try {
      const response = await fetch(urlFor(listing.nextCursor), { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as ArticleList;
      if (latestList.current === requestKey)
        setListing((previous) =>
          previous?.key === requestKey
            ? { ...data, key: requestKey, articles: [...previous.articles, ...data.articles] }
            : previous,
        );
    } catch {
      if (latestList.current === requestKey)
        setError('Could not load more articles. Please try again.');
    } finally {
      setLoadingMore(false);
    }
  }

  return { listing, setListing, error, setError, loadingMore, latestList, key, filtered, loadMore };
}
