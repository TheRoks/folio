import type { Preferences } from '@/lib/domain/preferences';
import type { ReactNode } from 'react';
import type { ArticleList, Data, ReaderView } from '@/lib/contracts/reader';

export type ReaderProps = {
  initial: Data;
  email: string;
  local?: boolean;
  initialPreferences?: Preferences | null;
  initialListing?: ArticleList | null;
  initialListingKey: string;
  refreshRevision: string;
  initialTimeZone: string | null;
  defaultView: ReaderView;
  children?: ReactNode;
};
