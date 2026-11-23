'use client';

import {
  addTransitionType,
  startTransition as startViewTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Data, ReaderView } from '@/lib/contracts/reader';
import {
  articlePath,
  getReaderLocation,
  readerReturnPath,
  readerViewPath,
} from '../state/reader-routing';

export function useReaderNavigation({
  data,
  defaultView,
}: {
  data: Data;
  defaultView: ReaderView;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const returnPath = readerReturnPath(searchParams.get('from'), data, defaultView);
  const location = useMemo(
    () => getReaderLocation(pathname, data, defaultView, returnPath),
    [data, defaultView, pathname, returnPath],
  );
  const articleReturnPath = useRef<string | null>(null);
  const organizerReturnPath = useRef<string | null>(null);
  const canonicalPath = readerViewPath(location.view, data);

  useEffect(() => {
    if (!location.organizerOpen && !location.articleId && pathname !== canonicalPath)
      router.replace(canonicalPath);
  }, [canonicalPath, location.articleId, location.organizerOpen, pathname, router]);

  useEffect(() => {
    if (!location.articleId) articleReturnPath.current = null;
    if (!location.organizerOpen) organizerReturnPath.current = null;
  }, [location.articleId, location.organizerOpen]);

  const navigate = useCallback(
    (view: ReaderView) => {
      const href = readerViewPath(view, data);
      if (href === pathname && !location.organizerOpen && !location.articleId) return;
      articleReturnPath.current = null;
      organizerReturnPath.current = null;
      startViewTransition(() => {
        addTransitionType('reader-navigation');
        router.push(href);
      });
    },
    [data, location.articleId, location.organizerOpen, pathname, router],
  );

  const openArticle = useCallback(
    (id: string, title: string, animate = false) => {
      if (!articleReturnPath.current && !pathname.startsWith('/articles/'))
        articleReturnPath.current = pathname;
      const readerReturnPath =
        articleReturnPath.current ??
        (pathname.startsWith('/articles/')
          ? (returnPath ?? readerViewPath(location.view, data))
          : pathname);
      const from = new URLSearchParams({ from: readerReturnPath });
      const href = `${articlePath(id, title)}?${from}`;
      const pushArticle = () => router.push(href);

      if (animate) {
        startViewTransition(() => {
          addTransitionType('article-navigation');
          pushArticle();
        });
      } else {
        pushArticle();
      }
    },
    [data, location.view, pathname, returnPath, router],
  );

  const closeArticle = useCallback(() => {
    const href = articleReturnPath.current ?? returnPath ?? readerViewPath(location.view, data);
    if (articleReturnPath.current) {
      articleReturnPath.current = null;
      router.back();
    } else {
      router.replace(href);
    }
  }, [data, location.view, returnPath, router]);

  const openOrganizer = useCallback(() => {
    if (location.organizerOpen) return;
    organizerReturnPath.current = pathname;
    const from = new URLSearchParams({ from: pathname });
    router.push(`/sources/manage?${from}`);
    articleReturnPath.current = null;
  }, [location.organizerOpen, pathname, router]);

  const closeOrganizer = useCallback(() => {
    const href = organizerReturnPath.current ?? returnPath ?? readerViewPath(location.view, data);
    if (organizerReturnPath.current) {
      organizerReturnPath.current = null;
      router.back();
    } else {
      router.replace(href);
    }
  }, [data, location.view, returnPath, router]);

  return {
    view: location.view,
    organizerOpen: location.organizerOpen,
    selectedArticleId: location.articleId,
    navigate,
    openArticle,
    closeArticle,
    openOrganizer,
    closeOrganizer,
  };
}
