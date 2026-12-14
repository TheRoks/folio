'use client';

import { ArrowUpRight, MoreHorizontal, RefreshCw } from 'lucide-react';
import type { ReaderView, SubscriptionSummary } from '@/lib/contracts/reader';
import { refreshErrorMessages } from '@/lib/application/refresh-errors.mjs';
import { useReaderDateFormatter } from '../../reader-date-context';

export function ReaderListSourceDetails({
  view,
  title,
  selectedFeed,
  manage,
  refreshingFeed,
  onToggleManage,
  onRefreshFeed,
}: {
  view: ReaderView;
  title: string;
  selectedFeed?: SubscriptionSummary | undefined;
  manage: boolean;
  refreshingFeed: string | null;
  onToggleManage(): void;
  onRefreshFeed(feed: SubscriptionSummary): void;
}) {
  const formatDate = useReaderDateFormatter();
  return (
    <>
      <div className="title-row">
        <div>
          <h1>{title}</h1>
          <p>
            {view.type === 'today'
              ? 'New stories from your sources.'
              : view.type === 'saved'
                ? 'Articles you saved for later.'
                : view.type === 'board'
                  ? 'Articles collected on this board.'
                  : view.type === 'feed' && selectedFeed?.last_refreshed_at
                    ? `Last checked ${formatDate(selectedFeed.last_refreshed_at, { includeYear: true })}`
                    : 'Articles from your followed sources.'}
          </p>
        </div>
        {(view.type === 'feed' || view.type === 'folder') && (
          <div className="reader-list-title-actions">
            <button
              className="icon-button"
              aria-label="Manage current view"
              aria-expanded={manage}
              onClick={onToggleManage}
            >
              <MoreHorizontal size={22} />
            </button>
          </div>
        )}
      </div>
      {view.type === 'feed' && selectedFeed?.refresh_error_code && (
        <div className="source-refresh-issue" role="status">
          <strong>Couldn’t refresh this source</strong>
          <p>{statusMessage(selectedFeed.refresh_error_code)}</p>
          {selectedFeed.refresh_failed_at && (
            <p>
              Last attempt: {formatDate(selectedFeed.refresh_failed_at, { includeYear: true })}
              {selectedFeed.last_refreshed_at
                ? ` · Last successful refresh: ${formatDate(selectedFeed.last_refreshed_at, { includeYear: true })}`
                : ''}
            </p>
          )}
          <button
            type="button"
            disabled={refreshingFeed === selectedFeed.id}
            onClick={() => onRefreshFeed(selectedFeed)}
          >
            <RefreshCw size={14} />{' '}
            {refreshingFeed === selectedFeed.id ? 'Refreshing…' : 'Try again'}
          </button>
        </div>
      )}
      {view.type === 'feed' && selectedFeed && hasSourceDetails(selectedFeed) && (
        <div className="source-details">
          {selectedFeed.channel_metadata?.image && (
            <span
              className="source-image"
              role="img"
              aria-label={`${selectedFeed.title} source image`}
              style={{
                backgroundImage: `url(${JSON.stringify(`/api/article-image?url=${encodeURIComponent(selectedFeed.channel_metadata.image)}`)})`,
              }}
            />
          )}
          {selectedFeed.items_truncated && (
            <p role="status">
              This source contains more than 500 items. Only the first 500 were imported.
            </p>
          )}
          {selectedFeed.description && <p>{selectedFeed.description}</p>}
          {selectedFeed.site_url && (
            <a href={selectedFeed.site_url} target="_blank" rel="noopener noreferrer">
              Visit source <ArrowUpRight size={14} />
            </a>
          )}
          {selectedFeed.channel_metadata?.language && (
            <span>Language: {selectedFeed.channel_metadata.language}</span>
          )}
          {selectedFeed.channel_metadata?.copyright && (
            <span>{selectedFeed.channel_metadata.copyright}</span>
          )}
        </div>
      )}
    </>
  );
}

function hasSourceDetails(feed: SubscriptionSummary) {
  return Boolean(
    feed.description ||
    feed.site_url ||
    feed.channel_metadata?.language ||
    feed.channel_metadata?.copyright ||
    feed.channel_metadata?.image ||
    feed.items_truncated,
  );
}

function statusMessage(code: string) {
  return (refreshErrorMessages as Record<string, string>)[code] || refreshErrorMessages.other;
}
