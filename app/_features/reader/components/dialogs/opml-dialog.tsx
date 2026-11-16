'use client';

import { FileUp, X } from 'lucide-react';
import Modal from './modal';
import {
  useOpmlImport,
  type OpmlImportSummary,
  type OpmlPreview,
} from '../../hooks/use-opml-import';

export default function OpmlDialog({ onClose }: { onClose: () => void }) {
  const { file, preview, summary, error, busy, progress, choose, importFeeds, abortRefresh } =
    useOpmlImport();
  const newCount = preview ? preview.items.length - preview.existing : 0;

  return (
    <Modal labelledBy="opml-title" onClose={onClose} canClose={!busy}>
      <div className="modal opml-modal">
        <button
          className="icon-button modal-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
        >
          <X size={20} />
        </button>
        <div className="overline">YOUR SOURCES, TOGETHER</div>
        <h2 id="opml-title">Import subscriptions.</h2>
        <p>
          Bring your RSS, Atom, and JSON Feed subscriptions from Feedly or another reader. Existing
          sources stay as they are.
        </p>
        {!summary && (
          <>
            <OpmlFilePicker
              {...(file ? { fileName: file.name } : {})}
              busy={busy}
              onChoose={choose}
            />
            {preview && (
              <OpmlPreviewPanel
                preview={preview}
                newCount={newCount}
                busy={busy}
                progress={progress}
                onImport={importFeeds}
                onStop={abortRefresh}
              />
            )}
          </>
        )}
        {summary && <OpmlSummaryPanel summary={summary} onClose={onClose} />}
        {error && (
          <p className="error opml-error" role="alert">
            {error}
          </p>
        )}
        {busy && !preview && <p role="status">Reading file…</p>}
      </div>
    </Modal>
  );
}

function OpmlFilePicker({
  fileName,
  busy,
  onChoose,
}: {
  fileName?: string;
  busy: boolean;
  onChoose(file: File | undefined): void;
}) {
  return (
    <label
      className="opml-drop"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onChoose(event.dataTransfer.files[0]);
      }}
    >
      <FileUp size={22} />
      <span>{fileName || 'Choose an OPML file or drop it here'}</span>
      <small>OPML or XML · up to 2 MB</small>
      <input
        type="file"
        accept=".opml,.xml,text/xml,application/xml,text/x-opml"
        aria-label="Choose OPML file"
        disabled={busy}
        onChange={(event) => {
          const selected = event.target.files?.[0];
          event.target.value = '';
          onChoose(selected);
        }}
      />
    </label>
  );
}

function OpmlPreviewPanel({
  preview,
  newCount,
  busy,
  progress,
  onImport,
  onStop,
}: {
  preview: OpmlPreview;
  newCount: number;
  busy: boolean;
  progress: { done: number; total: number };
  onImport(): void;
  onStop(): void;
}) {
  return (
    <div className="opml-preview" aria-live="polite">
      <strong>
        {newCount} new {newCount === 1 ? 'source' : 'sources'}
      </strong>
      <p>
        {preview.existing + preview.duplicates} already followed or repeated · {preview.invalid}{' '}
        invalid
      </p>
      <p>
        Nested folders use the innermost folder. Articles, boards and read status are not included.
      </p>
      <ul>
        {preview.items.slice(0, 100).map((item) => (
          <li key={item.url}>
            <span>
              {item.title}
              <small>{item.folder || 'No folder'}</small>
            </span>
            <em>{item.exists ? 'Already following' : 'New'}</em>
          </li>
        ))}
      </ul>
      {preview.items.length > 100 && (
        <p>Showing the first 100 of {preview.items.length} sources.</p>
      )}
      <button className="primary" disabled={busy || newCount === 0} onClick={onImport}>
        {busy
          ? progress.total
            ? `Refreshing ${progress.done} of ${progress.total}…`
            : 'Importing…'
          : `Import ${newCount} ${newCount === 1 ? 'source' : 'sources'}`}
      </button>
      {busy && progress.total > 0 && (
        <div className="opml-progress">
          <progress
            value={progress.done}
            max={progress.total}
            aria-label="Source refresh progress"
          />
          <span>
            {progress.done} of {progress.total} refreshed
          </span>
          <button type="button" className="opml-stop" onClick={onStop}>
            Stop refreshing
          </button>
        </div>
      )}
    </div>
  );
}

function OpmlSummaryPanel({ summary, onClose }: { summary: OpmlImportSummary; onClose(): void }) {
  return (
    <div className="opml-summary" role="status">
      <strong>
        {summary.added} {summary.added === 1 ? 'source' : 'sources'} imported
      </strong>
      <p>
        {summary.skipped} already followed or repeated · {summary.invalid} invalid
      </p>
      {summary.failed.length ? (
        <>
          <p>
            {summary.failed.length} sources were not confirmed as refreshed. They remain in your
            library; you can retry from each source’s menu.
          </p>
          <ul>
            {summary.failed.map((name, index) => (
              <li key={`${name}-${index}`}>{name}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          {summary.added
            ? 'All imported sources were refreshed.'
            : 'No new sources needed to be imported.'}
        </p>
      )}
      <button className="primary" onClick={onClose}>
        Done
      </button>
    </div>
  );
}
