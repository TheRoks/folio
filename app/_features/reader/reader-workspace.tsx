'use client';

import type { ReactNode } from 'react';
import { ReaderSidebar } from './components/navigation/reader-sidebar';
import { ReaderTopbar } from './components/shell/reader-topbar';
import { ReaderArticleOverlay } from './components/article/reader-article-overlay';
import { ReaderDialogLayer } from './components/dialogs/reader-dialog-layer';
import { ReaderListPanel } from './components/list/reader-list-panel';
import { ReaderSourceOrganizer } from './components/organize/reader-source-organizer';
import type { ReaderControllerModel } from './hooks/use-reader-controller';

export function ReaderWorkspace({
  model,
  children,
}: {
  model: ReaderControllerModel;
  children?: ReactNode;
}) {
  return (
    <div
      className="app-shell"
      data-reading-font={model.appearance.font}
      data-reading-size={model.appearance.size}
      data-density={model.appearance.density}
    >
      <ReaderSidebar {...model.sidebar} />
      <main className="main">
        <ReaderTopbar {...model.topbar} />
        {model.content.kind === 'organizer' ? (
          <ReaderSourceOrganizer {...model.content.props} />
        ) : (
          <ReaderListPanel {...model.content.props} />
        )}
      </main>
      {children}
      {model.articleOverlay && <ReaderArticleOverlay {...model.articleOverlay} />}
      <ReaderDialogLayer {...model.dialogs} />
    </div>
  );
}
