'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReaderView } from '@/lib/contracts/reader';

export function useActiveSourceRefresh({
  view,
  markMutation,
  refresh,
}: {
  view: ReaderView;
  markMutation(): void;
  refresh(): void;
}) {
  const pendingScope = useRef<ReaderView | null>(null);
  const refreshing = useRef(false);
  const [refreshingScope, setRefreshingScope] = useState<ReaderView | null>(null);

  const refreshActiveSources = useCallback(
    async (target: ReaderView) => {
      if (target.type === 'saved' || target.type === 'board') {
        pendingScope.current = null;
        return;
      }

      pendingScope.current = target;
      if (refreshing.current) return;
      refreshing.current = true;
      try {
        while (pendingScope.current) {
          const scope = pendingScope.current;
          pendingScope.current = null;
          setRefreshingScope(scope);
          try {
            const response = await fetch('/api/feeds/refresh-due', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ view: scope.type, ...(scope.id ? { id: scope.id } : {}) }),
            });
            if (!response.ok) continue;
            const result = (await response.json()) as { refreshed?: number; failed?: number };
            if (result.refreshed || result.failed) {
              markMutation();
              refresh();
            }
          } catch {}
        }
      } finally {
        refreshing.current = false;
        setRefreshingScope(null);
      }
    },
    [markMutation, refresh],
  );

  useEffect(() => {
    void refreshActiveSources(view);
  }, [refreshActiveSources, view]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState !== 'visible') return;
      markMutation();
      void refreshActiveSources(view);
    };
    const timer = window.setInterval(refreshWhenVisible, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [markMutation, refreshActiveSources, view]);

  return { refreshingScope };
}
