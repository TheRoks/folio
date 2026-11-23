import { Suspense, type ReactNode } from 'react';
import { ReaderLoading } from '../_features/reader/components/list/loading-placeholders';
import { ReaderLayoutContent } from '../_features/reader/reader-layout-content';

export default function ReaderLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ReaderLoading />}>
      <ReaderLayoutContent>{children}</ReaderLayoutContent>
    </Suspense>
  );
}
