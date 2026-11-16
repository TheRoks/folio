'use client';

import { useEffect, useRef, useState } from 'react';
import { ArticleBodyLoading } from '../list/loading-placeholders';

export function InlineArticleBody({ id }: { id: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [result, setResult] = useState<{
    content: string | null;
    content_html: string | null;
  } | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      const timer = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    fetch(`/api/articles/${encodeURIComponent(id)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        setResult(data);
        setError(false);
      })
      .catch((reason: unknown) => {
        if (!(reason instanceof Error) || reason.name !== 'AbortError') setError(true);
      });
    return () => controller.abort();
  }, [id, visible, attempt]);

  return (
    <div ref={root} className="inline-article-body">
      {error ? (
        <p className="inline-article-error">
          Couldn’t load this article.{' '}
          <button
            type="button"
            onClick={() => {
              setError(false);
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </button>
        </p>
      ) : result ? (
        result.content_html ? (
          <div
            className="article-rich-content"
            dangerouslySetInnerHTML={{ __html: result.content_html }}
          />
        ) : (
          <p className="reading-text">
            {result.content || 'This source did not include article text in its feed.'}
          </p>
        )
      ) : visible ? (
        <ArticleBodyLoading />
      ) : (
        <span className="inline-body-spacer" aria-hidden="true" />
      )}
    </div>
  );
}
