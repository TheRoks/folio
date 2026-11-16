'use client';

import dynamic from 'next/dynamic';
import type { Preferences } from '@/lib/domain/preferences';

const PreferencesDialog = dynamic(() =>
  import('./preferences-dialog').then((module) => module.PreferencesDialog),
);
const OpmlDialog = dynamic(() => import('./opml-dialog'));
const AddSourceDialog = dynamic(() =>
  import('./add-source-dialog').then((module) => module.AddSourceDialog),
);

export function ReaderDialogLayer({
  preferencesOpen,
  preferences,
  preferencesTab,
  setPreferencesTab,
  onChangePreference,
  onClosePreferences,
  opmlOpen,
  onCloseOpml,
  addOpen,
  busy,
  error,
  onAddSource,
  onCloseAddSource,
  onSourceAdded,
}: {
  preferencesOpen: boolean;
  preferences: Preferences;
  preferencesTab: 'general' | 'appearance' | 'read';
  setPreferencesTab(tab: 'general' | 'appearance' | 'read'): void;
  onChangePreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  onClosePreferences(): void;
  opmlOpen: boolean;
  onCloseOpml(): void;
  addOpen: boolean;
  busy: boolean;
  error: string;
  onAddSource(url: string): Promise<boolean>;
  onCloseAddSource(): void;
  onSourceAdded(): void;
}) {
  return (
    <>
      {preferencesOpen && (
        <PreferencesDialog
          value={preferences}
          tab={preferencesTab}
          setTab={setPreferencesTab}
          onChange={onChangePreference}
          onClose={onClosePreferences}
        />
      )}
      {opmlOpen && <OpmlDialog onClose={onCloseOpml} />}
      {addOpen && (
        <AddSourceDialog
          busy={busy}
          error={error}
          onAdd={onAddSource}
          onClose={onCloseAddSource}
          onAdded={onSourceAdded}
        />
      )}
    </>
  );
}
