'use client';

import { Menu, Moon, Plus, Sun, X } from 'lucide-react';

export function ReaderTopbar({
  title,
  theme,
  busy,
  pending,
  refreshingSources,
  preferencesError,
  error,
  failedRefresh,
  notice,
  onOpenNavigation,
  onChangeTheme,
  onAddSource,
  onRetryPreferences,
  onRetryRefresh,
  onClearError,
  onDismissNotice,
}: {
  title: string;
  theme: 'light' | 'dark';
  busy: boolean;
  pending: boolean;
  refreshingSources: boolean;
  preferencesError: string;
  error: string;
  failedRefresh: boolean;
  notice: string;
  onOpenNavigation(): void;
  onChangeTheme(): void;
  onAddSource(): void;
  onRetryPreferences(): void;
  onRetryRefresh(): void;
  onClearError(): void;
  onDismissNotice(): void;
}) {
  return (
    <>
      <header className="topbar">
        <button
          className="icon-button mobile-only"
          onClick={onOpenNavigation}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
        <div className="breadcrumb">
          YOUR LIBRARY <span>/</span> <strong>{title}</strong>
        </div>
        <div className="top-right">
          <button
            className="icon-button theme-toggle"
            type="button"
            onClick={onChangeTheme}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
          </button>
          {(busy || pending) && (
            <span className="sync-label" role="status">
              Saving changes…
            </span>
          )}
          {refreshingSources && (
            <span className="source-sync-status" role="status">
              <span className="source-sync-glyph" aria-hidden="true">
                <span />
              </span>
              <span>Checking sources</span>
            </span>
          )}
          <button
            className="icon-button"
            title="Add source"
            aria-label="Add source"
            onClick={onAddSource}
          >
            <Plus size={20} />
          </button>
        </div>
      </header>
      {preferencesError && (
        <div className="error-banner" role="alert">
          <span>{preferencesError}</span>
          <button className="retry-button" onClick={onRetryPreferences}>
            Retry saving
          </button>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <div>
            {failedRefresh && (
              <button className="retry-button" onClick={onRetryRefresh}>
                Retry refresh
              </button>
            )}
            <button onClick={onClearError} aria-label="Dismiss error">
              <X size={16} />
            </button>
          </div>
        </div>
      )}
      {notice && (
        <div className="success-banner" role="status">
          {notice}
          <button onClick={onDismissNotice} aria-label="Dismiss notification">
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
