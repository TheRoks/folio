type ReaderDateOptions = {
  includeYear?: boolean;
  timeZone?: string;
};

/** Stable date output for server rendering and browser hydration. */
export function formatReaderDate(value: string, options: ReaderDateOptions = {}): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unknown';

  const format: Intl.DateTimeFormatOptions = {
    month: 'short',
    day: 'numeric',
    timeZone: options.timeZone ?? 'UTC',
  };
  if (options.includeYear) {
    const yearFormatter = new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      timeZone: format.timeZone,
    });
    if (yearFormatter.format(date) !== yearFormatter.format(new Date())) format.year = 'numeric';
  }

  return new Intl.DateTimeFormat('en-GB', format).format(date);
}
