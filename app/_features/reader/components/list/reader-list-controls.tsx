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
  SlidersHorizontal,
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
  const filtersMenu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (layoutMenu.current && !layoutMenu.current.contains(event.target as Node))
        layoutMenu.current.open = false;
      if (filtersMenu.current && !filtersMenu.current.contains(event.target as Node))
        filtersMenu.current.open = false;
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
  const activeFilterCount =
    Number(Boolean(category.trim())) + Number(status !== 'all') + Number(sort !== 'newest');

  return (
    <>
      <div className="view-options">
        <MarkAllControl
          showAge={markReadAgeMenu}
          disabled={busy}
          onMark={(days) => void markScope(view, days, true)}
        />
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
        </label>
        <div className="reader-control-menus">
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
            <summary
              aria-label="Change article view"
              title="Change article view"
              onClick={() => {
                if (filtersMenu.current?.open) filtersMenu.current.open = false;
              }}
            >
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
          <details
            ref={filtersMenu}
            className="reader-filters"
            onKeyDown={(event) => {
              if (event.key === 'Escape' && filtersMenu.current?.open) {
                filtersMenu.current.open = false;
                filtersMenu.current.querySelector('summary')?.focus();
              }
            }}
          >
            <summary
              aria-label={activeFilterCount ? `Filters, ${activeFilterCount} active` : 'Filters'}
              onClick={() => {
                if (layoutMenu.current?.open) layoutMenu.current.open = false;
              }}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="reader-filter-count" aria-hidden="true">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className="reader-filter-menu">
              <label className="reader-filter-field">
                <span>Category</span>
                <input
                  type="search"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  placeholder="Any category"
                />
              </label>
              <label className="reader-filter-field">
                <span>Read status</span>
                <select
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as ArticleListFilters['status'])
                  }
                >
                  <option value="all">All articles</option>
                  <option value="unread">Unread</option>
                  <option value="read">Read</option>
                </select>
              </label>
              <label className="reader-filter-field">
                <span>Sort</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as Preferences['sort'])}
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </label>
              {activeFilterCount > 0 && (
                <button
                  className="reader-filter-clear"
                  type="button"
                  onClick={() => {
                    setCategory('');
                    setStatus('all');
                    setSort('newest');
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          </details>
        </div>
      </div>
      <div className="list-meta" aria-live="polite">
        <span>
          {count} {count === 1 ? 'story' : 'stories'}
        </span>
        <span>{listing?.key !== listKey ? 'Updating…' : 'Your subscriptions'}</span>
      </div>
    </>
  );
}
