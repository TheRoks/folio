'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { SubscriptionSummary } from '@/lib/contracts/reader';

export function ReaderSidebarFeedIcon({ feed }: { feed: SubscriptionSummary }) {
  const declaredFaviconUrl = getDeclaredFaviconUrl(feed.channel_metadata?.favicon);
  const siteFaviconUrl = getSiteFaviconUrl(feed.site_url);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [useSiteFavicon, setUseSiteFavicon] = useState(false);
  const faviconUrl = declaredFaviconUrl && !useSiteFavicon ? declaredFaviconUrl : siteFaviconUrl;

  return (
    <span className="source-dot source-icon" aria-hidden="true">
      <span className={loaded ? 'source-fallback is-hidden' : 'source-fallback'}>
        {feed.title.trim().slice(0, 1).toUpperCase() || '•'}
      </span>
      {faviconUrl && !failed && (
        <Image
          className="source-favicon"
          src={faviconUrl}
          alt=""
          width={64}
          height={64}
          unoptimized
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (declaredFaviconUrl && !useSiteFavicon && siteFaviconUrl) setUseSiteFavicon(true);
            else setFailed(true);
          }}
        />
      )}
    </span>
  );
}

function getDeclaredFaviconUrl(declaredFavicon: string | null | undefined) {
  const declaredUrl = safeHttpUrl(declaredFavicon);
  return declaredUrl ? `/api/article-image?url=${encodeURIComponent(declaredUrl)}` : null;
}

function getSiteFaviconUrl(siteUrl: string | null | undefined) {
  if (!siteUrl) return null;

  try {
    const url = new URL(siteUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;

    const siteOrigin = url.origin;
    const faviconUrl = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(siteOrigin)}&sz=64`;
    return `/api/article-image?url=${encodeURIComponent(faviconUrl)}`;
  } catch {
    return null;
  }
}

function safeHttpUrl(value: string | null | undefined) {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
