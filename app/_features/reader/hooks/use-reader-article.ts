'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { Article, ReaderArticleDetail } from '@/lib/contracts/reader';

type ArticleBody = Pick<ReaderArticleDetail, 'id' | 'content' | 'content_html'>;

const toArticleBody = (article: ReaderArticleDetail): ArticleBody => ({
  id: article.id,
  content: article.content,
  content_html: article.content_html,
});

export function useReaderArticle({
  selectedId,
  articles,
}: {
  selectedId: string | null;
  articles: Article[];
}) {
  const [selectedSnapshotState, setSelectedSnapshotState] = useState<Article | null>(null);
  const [articleBodyState, setArticleBodyState] = useState<ArticleBody | null>(null);
  const [bodyError, setBodyError] = useState('');
  const selectedSnapshot = selectedSnapshotState?.id === selectedId ? selectedSnapshotState : null;
  const articleBody = articleBodyState?.id === selectedId ? articleBodyState : null;

  const setSelectedSnapshot = useCallback<Dispatch<SetStateAction<Article | null>>>(
    (update) => {
      setSelectedSnapshotState((current) => {
        const currentForRoute = current?.id === selectedId ? current : null;
        return typeof update === 'function' ? update(currentForRoute) : update;
      });
    },
    [selectedId],
  );

  const prepareArticle = useCallback(
    (article: Article) => {
      setBodyError('');
      setArticleBodyState(null);
      setSelectedSnapshot(article);
    },
    [setSelectedSnapshot],
  );

  useEffect(() => {
    if (!selectedId) return;

    const controller = new AbortController();
    fetch(`/api/articles/${encodeURIComponent(selectedId)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load this article.');
        return response.json();
      })
      .then((body: ReaderArticleDetail) => {
        setSelectedSnapshot(body);
        setArticleBodyState(toArticleBody(body));
        setBodyError('');
      })
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError')
          setBodyError('Could not load this article. Close it and try again.');
      });
    return () => controller.abort();
  }, [selectedId, setSelectedSnapshot]);

  const article = useMemo(() => {
    const summary =
      articles.find((item) => item.id === selectedId) ??
      (selectedSnapshot?.id === selectedId ? selectedSnapshot : undefined);
    return summary && articleBody?.id === selectedId ? { ...summary, ...articleBody } : summary;
  }, [articleBody, articles, selectedId, selectedSnapshot]);

  return {
    article,
    articleBody,
    bodyError,
    selectedSnapshot,
    setSelectedSnapshot,
    prepareArticle,
  };
}
