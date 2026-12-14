'use client';

import { useEffect, useRef, useState } from 'react';

const visibleInterval = 15 * 60 * 1000;
const focusCooldown = 60 * 1000;

export function useBackgroundSourceUpdates(
  revision: string,
  canApply: boolean,
  onUpdate: () => void,
  onDayChange: () => void,
) {
  const [checked, setChecked] = useState<{ baseline: string; revision: string } | null>(null);
  const applied = useRef<typeof checked>(null);
  const lastCheck = useRef<number | null>(null);
  const currentDay = useRef<string | null>(null);

  useEffect(() => {
    let request: AbortController | null = null;
    currentDay.current ??= new Date().toDateString();
    lastCheck.current ??= Date.now();

    async function check() {
      if (document.visibilityState !== 'visible') return;

      const today = new Date().toDateString();
      if (currentDay.current !== today) {
        currentDay.current = today;
        onDayChange();
      }

      const now = Date.now();
      if (request || (lastCheck.current !== null && now - lastCheck.current < focusCooldown))
        return;
      lastCheck.current = now;
      const controller = new AbortController();
      request = controller;
      try {
        const response = await fetch('/api/feeds/revision', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) return;
        const data = (await response.json()) as { revision?: string };
        if (typeof data.revision === 'string' && !controller.signal.aborted) {
          setChecked({ baseline: revision, revision: data.revision });
        }
      } catch {
      } finally {
        request = null;
      }
    }

    const timer = window.setInterval(check, visibleInterval);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
      request?.abort();
    };
  }, [onDayChange, revision]);

  useEffect(() => {
    if (!canApply || checked?.baseline !== revision || checked.revision === revision) return;
    if (applied.current === checked) return;
    applied.current = checked;
    onUpdate();
  }, [canApply, checked, onUpdate, revision]);
}
