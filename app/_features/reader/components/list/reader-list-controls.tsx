'use client';

import { useEffect, useRef } from 'react';
import {
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Rows3,
  BookOpen,
  Search,
  Settings2,
} from 'lucide-react';
import type { Preferences, ArticleLayout } from '@/lib/domain/preferences';
import type { ArticleListFilters, ReaderView } from '@/lib/contracts/reader';
import type { ListingState } from '../../hooks/use-article-listing';
import { MarkAllControl } from './mark-all-control';

const articleLayouts: {
  value: ArticleLayout;
  label: string;
  description: string;
  icon: typeof List;
}[] = [
  { value: 'magazine', label: 'Magazine', description: 'Stories with previews', icon: Rows3 },
  { value: 'cards', label: 'Cards', description: 'A visual grid', icon: LayoutGrid },
  { value: 'article', label: 'Article view', description: 'Read in the list', icon: BookOpen },
  { value: 'titles', label: 'Title-only', description: 'A compact list', icon: List },
];

export function ReaderListControls({
  view,
  markReadAgeMenu,
  busy,
  markScope,
  articleLayout,
  onChangeLayout,
  query,
  setQuery,
  category,
  setCategory,
  status,
  setStatus,
  sort,
  setSort,
  listing,
  listKey,
  filteredCount,
}: {
  view: ReaderView;
  markReadAgeMenu: boolean;
  busy: boolean;
  markScope(target: ReaderView, olderDays?: number, applyFilters?: boolean): Promise<void>;
  articleLayout: ArticleLayout;
  onChangeLayout(layout: ArticleLayout): void;
  query: string;
  setQuery(value: string): void;
  category: string;
  setCategory(value: string): void;
  status: ArticleListFilters['status'];
  setStatus(value: ArticleListFilters['status']): void;
  sort: Preferences['sort'];
  setSort(value: Preferences['sort']): void;
  listing: ListingState | null;
  listKey: string;
  filteredCount: number;
}) {
  const layoutMenu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (layoutMenu.current && !layoutMenu.current.contains(event.target as Node))
        layoutMenu.current.open = false;
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  function changeLayout(next: ArticleLayout) {
    onChangeLayout(next);
    if (layoutMenu.current) {
      layoutMenu.current.open = false;
      layoutMenu.current.querySelector('summary')?.focus();
    }
  }

  const count = listing?.key === listKey ? listing.total : filteredCount;

  return (
    <>
      <div className="view-options">
        <MarkAllControl
          showAge={markReadAgeMenu}
          disabled={busy}
          onMark={(days) => void markScope(view, days, true)}
        />
        <details
          ref={layoutMenu}
          className="view-switcher"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && layoutMenu.current?.open) {
              layoutMenu.current.open = false;
              layoutMenu.current.querySelector('summary')?.focus();
            }
          }}
        >
          <summary aria-label="Change article view" title="Change article view">
            <Rows3 size={17} />
            <span>View</span>
            <ChevronDown size={14} />
          </summary>
          <div className="view-menu">
            <p>Change view</p>
            <fieldset>
              <legend className="visually-hidden">Article view</legend>
              {articleLayouts.map((option) => (
                <label
                  key={option.value}
                  className={`view-option ${articleLayout === option.value ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    name="article-layout"
                    value={option.value}
                    checked={articleLayout === option.value}
                    onChange={() => changeLayout(option.value)}
                  />
                  <option.icon size={18} aria-hidden="true" />
                  <span>
                    <strong>{option.label}</strong>
                    <small>{option.description}</small>
                  </span>
                  {articleLayout === option.value && <Check size={16} aria-hidden="true" />}
                </label>
              ))}
            </fieldset>
          </div>
        </details>
      </div>
      <div className="controls">
        <label className="search">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your articles"
            aria-label="Search articles"
          />
          <kbd>⌕</kbd>
        </label>
        <label className="search category-search">
          <input
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Filter category"
            aria-label="Filter by category"
          />
        </label>
        <div className="select-wrap">
          <Settings2 size={15} />
          <select
            aria-label="Filter read status"
            value={status}
            onChange={(event) => setStatus(event.target.value as ArticleListFilters['status'])}
          >
            <option value="all">All articles</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>
          <ChevronDown size={14} />
        </div>
        <div className="select-wrap">
          <select
            aria-label="Sort articles"
            value={sort}
            onChange={(event) => setSort(event.target.value as Preferences['sort'])}
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
          </select>
          <ChevronDown size={14} />
        </div>
      </div>
      <div className="list-meta" aria-live="polite">
        <span>
          {count} {count === 1 ? 'STORY' : 'STORIES'}
        </span>
        <span>{listing?.key !== listKey ? 'UPDATING…' : 'YOUR SUBSCRIPTIONS'}</span>
      </div>
    </>
  );
}
