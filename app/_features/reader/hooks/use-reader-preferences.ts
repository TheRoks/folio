'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  defaultPreferences,
  parsePreferences,
  type ArticleLayout,
  type Preferences,
} from '@/lib/domain/preferences';

export function useReaderPreferences({
  email,
  initialPreferences,
  onLoaded,
}: {
  email: string;
  initialPreferences: Preferences | null;
  onLoaded(preferences: Preferences): void;
}) {
  const preferencesKey = `folio:preferences:v1:${email}`;
  const layoutStorageKey = `folio:article-layout:v1:${email}`;
  const [preferences, setPreferences] = useState<Preferences>(
    initialPreferences ?? defaultPreferences,
  );
  const [articleLayout, setArticleLayout] = useState<ArticleLayout>(
    initialPreferences?.layout ?? 'magazine',
  );
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [error, setError] = useState('');
  const preferencesLoaded = useRef('');
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pendingImport = useRef<Preferences | null>(null);
  const unsaved = useRef<Partial<Preferences>>({});

  useEffect(() => {
    if (preferencesLoaded.current === preferencesKey) return;
    preferencesLoaded.current = preferencesKey;
    let loaded = initialPreferences;
    let legacy = false;
    if (!loaded) {
      try {
        const stored = localStorage.getItem(preferencesKey);
        const legacyLayout = localStorage.getItem(layoutStorageKey);
        const legacyTheme = localStorage.getItem('folio:theme');
        legacy = Boolean(stored || legacyLayout || legacyTheme);
        loaded = stored
          ? parsePreferences(JSON.parse(stored))
          : parsePreferences({ layout: legacyLayout, theme: legacyTheme });
      } catch {
        loaded = defaultPreferences;
      }
    }

    const restored = loaded;
    setPreferences(restored);
    setArticleLayout(restored.layout);
    onLoaded(restored);
    if (legacy && !initialPreferences) {
      pendingImport.current = restored;
      queue.current = queue.current.then(async () => {
        try {
          const response = await fetch('/api/preferences', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: 'import', settings: restored }),
          });
          if (!response.ok) throw new Error();
          const data = await response.json();
          pendingImport.current = null;
          if (Object.keys(unsaved.current).length === 0) {
            const account = parsePreferences(data.settings);
            setPreferences(account);
            setArticleLayout(account.layout);
            onLoaded(account);
          }
          setError('');
        } catch {
          setError('Could not save your preferences to your account.');
        }
      });
    }
  }, [initialPreferences, layoutStorageKey, onLoaded, preferencesKey]);

  const queuePreference = useCallback(
    <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
      Object.assign(unsaved.current, { [key]: value });
      queue.current = queue.current.then(async () => {
        if (pendingImport.current) return;
        try {
          const response = await fetch('/api/preferences', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: 'update', key, value }),
          });
          if (!response.ok) throw new Error();
          if (unsaved.current[key] === value) delete unsaved.current[key];
          if (Object.keys(unsaved.current).length === 0) setError('');
        } catch {
          setError('Could not save your preferences to your account.');
        }
      });
    },
    [],
  );

  const updatePreference = useCallback(
    <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
      setPreferences((current) => ({ ...current, [key]: value }));
      queuePreference(key, value);
      if (key === 'layout') setArticleLayout(value as ArticleLayout);
    },
    [queuePreference],
  );

  const retry = useCallback(() => {
    queue.current = queue.current.then(async () => {
      if (pendingImport.current) {
        try {
          const response = await fetch('/api/preferences', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: 'import', settings: pendingImport.current }),
          });
          if (!response.ok) throw new Error();
          const data = await response.json();
          pendingImport.current = null;
          if (Object.keys(unsaved.current).length === 0) {
            const account = parsePreferences(data.settings);
            setPreferences(account);
            setArticleLayout(account.layout);
            onLoaded(account);
          }
          setError('');
        } catch {
          setError('Could not save your preferences to your account.');
          return;
        }
      }
      for (const [key, value] of Object.entries(unsaved.current)) {
        try {
          const response = await fetch('/api/preferences', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mode: 'update', key, value }),
          });
          if (!response.ok) throw new Error();
          if (unsaved.current[key as keyof Preferences] === value)
            delete unsaved.current[key as keyof Preferences];
        } catch {
          setError('Could not save your preferences to your account.');
          return;
        }
      }
      if (Object.keys(unsaved.current).length === 0) setError('');
    });
  }, [onLoaded]);

  useEffect(() => {
    const themePreference = preferences.theme;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const next =
        themePreference === 'system' ? (media.matches ? 'dark' : 'light') : themePreference;
      setTheme(next);
      document.documentElement.dataset['theme'] = next;
      try {
        if (themePreference === 'system') localStorage.removeItem('folio:theme');
        else localStorage.setItem('folio:theme', themePreference);
      } catch {}
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preferences.theme]);

  return { preferences, articleLayout, theme, error, updatePreference, retry };
}
