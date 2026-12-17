'use client';

import { useEffect, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { Article } from '@/lib/contracts/reader';
import type { ListingState } from './use-article-listing';

export function useAutoMarkRead({
  listElement,
  listing,
  setListing,
  articles,
  selected,
  preferencesOpen,
  mode,
  articleLayout,
  pendingArticleFields,
  autoReadSeen,
  suppressAutoScroll,
  setError,
}: {
  listElement: RefObject<HTMLDivElement | null>;
  listing: ListingState | null;
  setListing: React.Dispatch<React.SetStateAction<ListingState | null>>;
  articles: Article[];
  selected: string | null;
  preferencesOpen: boolean;
  mode: 'off' | 'article' | 'all';
  articleLayout: string;
  pendingArticleFields: RefObject<Set<string>>;
  autoReadSeen: RefObject<Set<string>>;
  suppressAutoScroll: RefObject<boolean>;
  setError: Dispatch<SetStateAction<string>>;
}) {
  useEffect(() => {
    const element = listElement.current;
    if (
      !element ||
      !listing ||
      selected ||
      preferencesOpen ||
      mode === 'off' ||
      (mode === 'article' && articleLayout !== 'article') ||
      typeof IntersectionObserver === 'undefined'
    )
      return;

    const unread = new Set(articles.filter((item) => !item.is_read).map((item) => item.id));
    const pending = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let scrolled = false;
    const flush = () => {
      if (timer) clearTimeout(timer);
      timer = undefined;
      const ids = [...pending];
      pending.clear();
      for (let offset = 0; offset < ids.length; offset += 100) {
        const batch = ids.slice(offset, offset + 100);
        if (!batch.length) continue;
        void fetch('/api/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ view: 'ids', ids: batch }),
        })
          .then((response) => {
            if (!response.ok) throw new Error();
            setListing((current) => {
              if (!current) return current;
              const changed = current.articles.filter(
                (item) => batch.includes(item.id) && !item.is_read,
              );
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const changedToday = changed.filter(
                (item) => Date.parse(item.published_at) >= today.getTime(),
              ).length;
              const counts = current.counts.map((count) => ({
                ...count,
                count: Math.max(
                  0,
                  count.count - changed.filter((item) => item.feed_id === count.feed_id).length,
                ),
              }));
              const changedSaved = changed.filter((item) => item.is_saved).length;
              return {
                ...current,
                counts,
                todayUnreadTotal: Math.max(0, current.todayUnreadTotal - changedToday),
                savedUnreadTotal: Math.max(0, current.savedUnreadTotal - changedSaved),
                articles: current.articles.map((item) =>
                  batch.includes(item.id) ? { ...item, is_read: true } : item,
                ),
              };
            });
          })
          .catch(() => {
            for (const id of batch) autoReadSeen.current.delete(id);
            setError('Could not mark some articles as read. You can try again.');
          });
      }
    };
    const onScroll = () => {
      if (!suppressAutoScroll.current) scrolled = true;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    const observer = new IntersectionObserver(
      (entries) => {
        if (!scrolled || suppressAutoScroll.current) return;
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset['articleId'];
          if (
            entry.isIntersecting &&
            id &&
            unread.has(id) &&
            !autoReadSeen.current.has(id) &&
            !pendingArticleFields.current.has(`${id}:is_read`)
          ) {
            autoReadSeen.current.add(id);
            pending.add(id);
          }
        }
        if (pending.size && !timer) timer = setTimeout(flush, 500);
      },
      { rootMargin: '0px 0px -25% 0px' },
    );
    element.querySelectorAll('[data-article-id]').forEach((item) => observer.observe(item));
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
      flush();
    };
  }, [
    articleLayout,
    articles,
    autoReadSeen,
    listElement,
    listing,
    mode,
    pendingArticleFields,
    preferencesOpen,
    selected,
    setError,
    setListing,
    suppressAutoScroll,
  ]);
}
