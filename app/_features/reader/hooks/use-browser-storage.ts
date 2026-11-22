'use client';

import { useCallback, useSyncExternalStore } from 'react';

const storageChangeEvent = 'folio:browser-storage-change';
const memoryStorage = new Map<string, string>();

function readValue(key: string) {
  const inMemoryValue = memoryStorage.get(key);
  if (inMemoryValue !== undefined) return inMemoryValue;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribeToValue(key: string, onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== key) return;
    memoryStorage.delete(key);
    onChange();
  };
  const onLocalChange = (event: Event) => {
    if ((event as CustomEvent<string>).detail === key) onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(storageChangeEvent, onLocalChange);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(storageChangeEvent, onLocalChange);
  };
}

function getServerSnapshot() {
  return null;
}

export function useBrowserStorageValue(key: string) {
  const subscribe = useCallback((onChange: () => void) => subscribeToValue(key, onChange), [key]);
  const getSnapshot = useCallback(() => readValue(key), [key]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function setBrowserStorageValue(key: string, value: string) {
  memoryStorage.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {}
  window.dispatchEvent(new CustomEvent(storageChangeEvent, { detail: key }));
}
