import 'server-only';

import { cookies } from 'next/headers';
import { isValidTimeZone } from '@/lib/domain/time-zone';

export async function getReaderTimeZone() {
  const timezone = (await cookies()).get('folio_timezone')?.value;
  return isValidTimeZone(timezone) ? timezone : null;
}
