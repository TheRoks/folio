'use client';

import { useEffect, useRef } from 'react';

export function ArticleRichContent({ html }: { html: string }) {
  const content = useRef<HTMLDivElement>(null);
  const hasScrollableContent = /<(?:table|pre)\b/i.test(html);

  useEffect(() => {
    content.current?.querySelectorAll<HTMLElement>('table, pre').forEach((element) => {
      element.tabIndex = 0;
      element.setAttribute(
        'aria-label',
        element.tagName === 'TABLE'
          ? 'Article table. Scroll horizontally to view all columns.'
          : 'Code block. Scroll horizontally to view the full code.',
      );
    });
  }, [html]);

  return (
    <>
      {hasScrollableContent && (
        <p className="article-overflow-hint" role="note">
          Wide tables and code blocks can be scrolled horizontally.
        </p>
      )}
      <div
        ref={content}
        className="article-rich-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </>
  );
}
