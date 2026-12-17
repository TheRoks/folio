'use client';

import { useState, type FormEvent } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import Modal from './modal';

type AddSourceDialogProps = {
  busy: boolean;
  error: string;
  onAdd(url: string): Promise<boolean>;
  onClose(): void;
  onAdded(): void;
};

export function AddSourceDialog({ busy, error, onAdd, onClose, onAdded }: AddSourceDialogProps) {
  const [url, setUrl] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (await onAdd(url)) {
      setUrl('');
      onClose();
      onAdded();
    }
  }

  return (
    <Modal labelledBy="add-title" onClose={onClose} canClose={!busy}>
      <div className="modal">
        <button
          className="icon-button modal-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
        >
          <X size={20} />
        </button>
        <div className="overline">MAKE IT YOURS</div>
        <h2 id="add-title">Follow a source.</h2>
        <p>
          Bring the stories you care about into your reading space. Paste a direct RSS, Atom, or
          JSON Feed URL below.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="feed-url">FEED URL</label>
          <input
            id="feed-url"
            type="url"
            required
            placeholder="https://example.com/feed.xml"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Fetching feed…' : 'Add source'} <ArrowUpRight size={17} />
          </button>
        </form>
        <div className="modal-note">RSS, ATOM & JSON FEEDS SUPPORTED</div>
      </div>
    </Modal>
  );
}
