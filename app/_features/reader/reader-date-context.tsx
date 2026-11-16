'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { formatReaderDate } from './date-format';

const ReaderTimeZoneContext = createContext('UTC');

export function ReaderDateProvider({
  initialTimeZone,
  children,
}: {
  initialTimeZone: string | null;
  children: React.ReactNode;
}) {
  const [timeZone, setTimeZone] = useState(initialTimeZone ?? 'UTC');

  useEffect(() => {
    if (initialTimeZone) return;
    const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (browserTimeZone) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimeZone(browserTimeZone);
    }
  }, [initialTimeZone]);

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
