'use client';

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

export type OpmlPreviewItem = {
  url: string;
  title: string;
  folder: string | null;
  exists: boolean;
};

export type OpmlPreview = {
  items: OpmlPreviewItem[];
  invalid: number;
  duplicates: number;
  existing: number;
};

export type OpmlImportSummary = {
  added: number;
  skipped: number;
  invalid: number;
  failed: string[];
};

type ImportResult = {
  added: { id: string; title: string }[];
  skipped: number;
  invalid: number;
};

const MAX_BYTES = 2 * 1024 * 1024;

async function responseJson(response: Response, fallback: string): Promise<unknown> {
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      typeof result?.error === 'string' ? result.error : `${fallback} (HTTP ${response.status}).`;
    throw new Error(message);
  }
  if (!result || typeof result !== 'object') throw new Error(`${fallback}: unexpected response.`);
  return result;
}

export function useOpmlImport() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [xml, setXml] = useState('');
  const [preview, setPreview] = useState<OpmlPreview | null>(null);
  const [summary, setSummary] = useState<OpmlImportSummary | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const refreshController = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      refreshController.current?.abort();
    },
    [],
  );

  const choose = useCallback(
    async (selected: File | undefined) => {
      if (!selected || busy) return;
      setFile(selected);
      setXml('');
      setPreview(null);
      setSummary(null);
      setError('');
      if (selected.size > MAX_BYTES) {
        setError('Choose an OPML file of 2 MB or less.');
        return;
      }
      setBusy(true);
      try {
        const content = await selected.text();
        const response = await fetch('/api/opml/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'text/xml; charset=utf-8' },
          body: content,
        });
        const result = await responseJson(response, 'Could not read the OPML file');
        setXml(content);
        setPreview(result as OpmlPreview);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Could not read the OPML file.');
      } finally {
        setBusy(false);
      }
    },
    [busy],
  );

  const importFeeds = useCallback(async () => {
    if (!preview || !xml || busy) return;
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/opml/import', {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml; charset=utf-8' },
        body: xml,
      });
      const result = (await responseJson(
        response,
        'Could not import subscriptions',
      )) as ImportResult;
      const { added, skipped, invalid } = result;
      const failed: string[] = [];
      const controller = new AbortController();
      refreshController.current = controller;
      let next = 0;
      let done = 0;
      setProgress({ done: 0, total: added.length });
      startTransition(() => router.refresh());

      async function worker() {
        while (next < added.length && !controller.signal.aborted) {
          const feed = added[next++];
          if (!feed) break;
          try {
            const refresh = await fetch('/api/feeds', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ feedId: feed.id }),
              signal: controller.signal,
            });
            if (!refresh.ok) failed.push(feed.title);
          } catch {
            failed.push(feed.title);
          }
          done++;
          setProgress({ done, total: added.length });
        }
      }

      await Promise.all(Array.from({ length: Math.min(4, added.length) }, () => worker()));
      if (controller.signal.aborted) failed.push(...added.slice(next).map((feed) => feed.title));
      startTransition(() => router.refresh());
      setSummary({ added: added.length, skipped, invalid, failed });
      setPreview(null);
      setXml('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import subscriptions.');
    } finally {
      refreshController.current = null;
      setBusy(false);
      setProgress({ done: 0, total: 0 });
    }
  }, [busy, preview, router, startTransition, xml]);

  const abortRefresh = useCallback(() => refreshController.current?.abort(), []);

  return {
    file,
    preview,
    summary,
    error,
    busy,
    progress,
    choose,
    importFeeds,
    abortRefresh,
  };
}
