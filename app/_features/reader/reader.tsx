'use client';

import { useReaderController } from './hooks/use-reader-controller';
import { ReaderWorkspace } from './reader-workspace';
import type { ReaderProps } from './reader-types';

export default function Reader({ children, ...props }: ReaderProps) {
  const model = useReaderController(props);
  return <ReaderWorkspace model={model}>{children}</ReaderWorkspace>;
}
