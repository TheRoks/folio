'use client';

import { Check, Settings2, Sun, X } from 'lucide-react';
import Modal from './modal';
import type { Preferences } from '@/lib/domain/preferences';

type PreferencesDialogProps = {
  value: Preferences;
  tab: 'general' | 'appearance' | 'read';
  setTab: (tab: 'general' | 'appearance' | 'read') => void;
  onChange: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  onClose: () => void;
};
function PreferenceGroup<K extends keyof Preferences>({
  title,
  description,
  name,
  value,
  options,
  onChange,
}: {
  title: string;
  description: string;
  name: K;
  value: Preferences[K];
  options: { value: Preferences[K]; label: string }[];
  onChange: <T extends keyof Preferences>(key: T, value: Preferences[T]) => void;
}) {
  return (
    <fieldset className="preference-group">
      <legend>{title}</legend>
      <p>{description}</p>
      <div className="preference-choices">
        {options.map((option) => (
          <label key={String(option.value)}>
            <input
              type="radio"
              name={`preference-${name}`}
              checked={value === option.value}
              onChange={() => onChange(name, option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function PreferencesDialog({
  value,
  tab,
  setTab,
  onChange,
  onClose,
}: PreferencesDialogProps) {
  const visibility = [
    { value: false, label: 'Show' },
    { value: true, label: 'Hide' },
  ];
  return (
    <Modal labelledBy="preferences-title" onClose={onClose} className="preferences-dialog">
      <div className="preferences-panel">
        <header className="preferences-header">
          <div>
            <span className="overline">MAKE IT YOURS</span>
            <h2 id="preferences-title">Preferences</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Close preferences"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <div className="preferences-content">
          <nav className="preferences-nav" aria-label="Preference sections">
            <button
              type="button"
              aria-current={tab === 'general' ? 'page' : undefined}
              onClick={() => setTab('general')}
            >
              <Settings2 size={18} /> General
            </button>
            <button
              type="button"
              aria-current={tab === 'appearance' ? 'page' : undefined}
              onClick={() => setTab('appearance')}
            >
              <Sun size={18} /> Appearance
            </button>
            <button
              type="button"
              aria-current={tab === 'read' ? 'page' : undefined}
              onClick={() => setTab('read')}
            >
              <Check size={18} /> Mark as read
            </button>
          </nav>
          <div className="preferences-settings">
            {tab === 'general' ? (
              <>
                <PreferenceGroup
                  name="startPage"
                  title="Start page"
                  description="Choose what opens when you return to Folio. If you have no folders, Today opens instead."
                  value={value.startPage}
                  options={[
                    { value: 'today', label: 'Today' },
                    { value: 'folder', label: 'First folder' },
                    { value: 'all', label: 'All articles' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="layout"
                  title="Default presentation"
                  description="Choose how articles appear across your reader."
                  value={value.layout}
                  options={[
                    { value: 'titles', label: 'Title-only' },
                    { value: 'magazine', label: 'Magazine' },
                    { value: 'cards', label: 'Cards' },
                    { value: 'article', label: 'Article view' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="sort"
                  title="Default sort"
                  description="Choose the order articles appear in."
                  value={value.sort}
                  options={[
                    { value: 'newest', label: 'Newest first' },
                    { value: 'oldest', label: 'Oldest first' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="hideRead"
                  title="Read articles"
                  description="Choose whether read articles are shown by default. You can change the filter while browsing."
                  value={value.hideRead}
                  options={visibility}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="hideEmptyFeeds"
                  title="Feeds without unread articles"
                  description="Choose whether to show these feeds in the navigation."
                  value={value.hideEmptyFeeds}
                  options={visibility}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="hideEmptyBoards"
                  title="Empty boards placeholder"
                  description="Choose whether to show the placeholder when you have no boards."
                  value={value.hideEmptyBoards}
                  options={visibility}
                  onChange={onChange}
                />
              </>
            ) : tab === 'read' ? (
              <>
                <PreferenceGroup
                  name="giantMarkRead"
                  title="Mark loaded articles as read"
                  description="Show a large button at the end of the list for articles you have loaded."
                  value={value.giantMarkRead}
                  options={[
                    { value: true, label: 'Show' },
                    { value: false, label: 'Hide' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="autoMarkScroll"
                  title="Automatically mark as read on scroll"
                  description="Mark an article after you scroll past it. Articles remain visible until the list refreshes."
                  value={value.autoMarkScroll}
                  options={[
                    { value: 'article', label: 'Article view only' },
                    { value: 'all', label: 'All views' },
                    { value: 'off', label: 'Off' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="autoMarkKeyboard"
                  title="Mark as read with keyboard shortcuts"
                  description="When navigating the article list or an open article with N and P, mark the selected article as read."
                  value={value.autoMarkKeyboard}
                  options={[
                    { value: true, label: 'On' },
                    { value: false, label: 'Off' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="markReadNav"
                  title="Unread counts in navigation"
                  description="Let the unread count mark that source or section as read."
                  value={value.markReadNav}
                  options={[
                    { value: true, label: 'On' },
                    { value: false, label: 'Off' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="markReadAgeMenu"
                  title="Mark all as read options"
                  description="Show options to mark only older articles as read."
                  value={value.markReadAgeMenu}
                  options={[
                    { value: true, label: 'Show options' },
                    { value: false, label: 'Mark all immediately' },
                  ]}
                  onChange={onChange}
                />
              </>
            ) : (
              <>
                <PreferenceGroup
                  name="theme"
                  title="Theme"
                  description="Choose the appearance of your reading space."
                  value={value.theme}
                  options={[
                    { value: 'system', label: 'System preference' },
                    { value: 'light', label: 'Light' },
                    { value: 'dark', label: 'Dark' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="font"
                  title="Article font"
                  description="Choose the typeface used for article text."
                  value={value.font}
                  options={[
                    { value: 'serif', label: 'Georgia · Serif' },
                    { value: 'merriweather', label: 'Merriweather' },
                    { value: 'inter', label: 'Inter' },
                    { value: 'noto-sans', label: 'Noto Sans' },
                    { value: 'dm-sans', label: 'DM Sans' },
                    { value: 'system', label: 'System sans serif' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="size"
                  title="Article text size"
                  description="Adjust the size of article text."
                  value={value.size}
                  options={[
                    { value: 'small', label: 'Small' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'large', label: 'Large' },
                    { value: 'extra-large', label: 'Extra large' },
                  ]}
                  onChange={onChange}
                />
                <PreferenceGroup
                  name="density"
                  title="Title-only density"
                  description="Adjust spacing in title-only view."
                  value={value.density}
                  options={[
                    { value: 'compact', label: 'Compact' },
                    { value: 'cozy', label: 'Cozy' },
                    { value: 'comfortable', label: 'Comfortable' },
                  ]}
                  onChange={onChange}
                />
              </>
            )}
            <p className="preferences-note">Preferences are saved to your account.</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
