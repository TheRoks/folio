'use client';

import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import { formatReaderDate } from './date-format';

const ReaderTimeZoneContext = createContext('UTC');
const subscribeToTimeZone = () => () => {};
const getBrowserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const getServerTimeZone = () => 'UTC';

export function ReaderDateProvider({
  initialTimeZone,
  children,
}: {
  initialTimeZone: string | null;
  children: React.ReactNode;
}) {
  const browserTimeZone = useSyncExternalStore(
    subscribeToTimeZone,
    getBrowserTimeZone,
    getServerTimeZone,
  );
  const timeZone = initialTimeZone ?? browserTimeZone;

  return (
    <ReaderTimeZoneContext.Provider value={timeZone}>{children}</ReaderTimeZoneContext.Provider>
  );
}

export function useReaderDateFormatter() {
  const timeZone = useContext(ReaderTimeZoneContext);
  return useCallback(
    (value: string, options?: { includeYear?: boolean }) =>
      formatReaderDate(value, { ...options, timeZone }),
    [timeZone],
  );
}
