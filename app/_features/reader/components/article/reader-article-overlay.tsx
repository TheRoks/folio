'use client';

import dynamic from 'next/dynamic';
import type { Article, FolderType } from '@/lib/contracts/reader';

const ArticleOverlay = dynamic(() =>
  import('./article-overlay').then((module) => module.ArticleOverlay),
);

export function ReaderArticleOverlay({
  article,
  articles,
  readingOrder,
  source,
  boards,
  error,
  bodyError,
  loading,
  autoMarkKeyboard,
  action,
  createBoard,
  onOpenArticle,
  onClose,
}: {
  article: Article;
  articles: Article[];
  readingOrder: string[];
  source: string;
  boards: FolderType[];
  error: string;
  bodyError: string;
  loading: boolean;
  autoMarkKeyboard: boolean;
  action(body: object): Promise<boolean>;
  createBoard(): void;
  onOpenArticle(article: Article, keepOrder?: boolean, markOnOpen?: boolean): Promise<void>;
  onClose(): void;
}) {
  const index = readingOrder.indexOf(article.id);
  const previous = index > 0 ? findArticle(articles, readingOrder[index - 1]) : undefined;
  const next =
    index >= 0 && index < readingOrder.length - 1
      ? findArticle(articles, readingOrder[index + 1])
      : undefined;

  return (
    <ArticleOverlay
      loading={loading}
      bodyError={bodyError}
      article={article}
      source={source}
      boards={boards}
      error={error}
      action={action}
      createBoard={createBoard}
      onClose={onClose}
      onKeyboardNavigate={(direction) => {
        const target = findArticle(articles, readingOrder[index + direction]);
        if (index >= 0 && target) void onOpenArticle(target, true, autoMarkKeyboard);
      }}
      onPrevious={previous ? () => void onOpenArticle(previous, true) : undefined}
      onNext={next ? () => void onOpenArticle(next, true) : undefined}
    />
  );
}

function findArticle(articles: Article[], id: string | undefined) {
  return id ? articles.find((item) => item.id === id) : undefined;
}
