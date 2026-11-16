function partsAt(formatter: Intl.DateTimeFormat, date: Date) {
  return Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== 'literal')
      .map(({ type, value }) => [type, Number(value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
}

export function isValidTimeZone(timeZone?: string | null): timeZone is string {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}

/** Returns midnight for the date containing `now` in the requested IANA time zone. */
export function startOfDayInTimeZone(now: Date, requestedTimeZone?: string | null) {
  const timeZone = isValidTimeZone(requestedTimeZone) ? requestedTimeZone : 'UTC';

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const date = partsAt(formatter, now);
  const localMidnightAsUtc = Date.UTC(date.year, date.month - 1, date.day);
  let result = localMidnightAsUtc;

  // Resolve the zone offset from the formatted wall time. A second pass handles
  // the offset change at daylight-saving boundaries without a timezone library.
  for (let attempt = 0; attempt < 3; attempt++) {
    const local = partsAt(formatter, new Date(result));
    const representedAsUtc = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second,
    );
    const correction = localMidnightAsUtc - representedAsUtc;
    result += correction;
    if (correction === 0) break;
  }

  return new Date(result).toISOString();
}
