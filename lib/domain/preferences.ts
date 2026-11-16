export type ArticleLayout = 'magazine' | 'cards' | 'article' | 'titles';
export type Preferences = {
  startPage: 'today' | 'folder' | 'all';
  layout: ArticleLayout;
  sort: 'newest' | 'oldest';
  hideRead: boolean;
  hideEmptyFeeds: boolean;
  hideEmptyBoards: boolean;
  giantMarkRead: boolean;
  autoMarkScroll: 'off' | 'article' | 'all';
  autoMarkKeyboard: boolean;
  markReadNav: boolean;
  markReadAgeMenu: boolean;
  theme: 'system' | 'light' | 'dark';
  font: 'serif' | 'merriweather' | 'inter' | 'noto-sans' | 'dm-sans' | 'system';
  size: 'small' | 'medium' | 'large' | 'extra-large';
  density: 'compact' | 'cozy' | 'comfortable';
};

export const defaultPreferences: Preferences = {
  startPage: 'today',
  layout: 'magazine',
  sort: 'newest',
  hideRead: false,
  hideEmptyFeeds: false,
  hideEmptyBoards: false,
  giantMarkRead: false,
  autoMarkScroll: 'off',
  autoMarkKeyboard: false,
  markReadNav: false,
  markReadAgeMenu: false,
  theme: 'system',
  font: 'serif',
  size: 'medium',
  density: 'cozy',
};

const choices: Record<keyof Preferences, readonly unknown[]> = {
  startPage: ['today', 'folder', 'all'],
  layout: ['magazine', 'cards', 'article', 'titles'],
  sort: ['newest', 'oldest'],
  hideRead: [true, false],
  hideEmptyFeeds: [true, false],
  hideEmptyBoards: [true, false],
  giantMarkRead: [true, false],
  autoMarkScroll: ['off', 'article', 'all'],
  autoMarkKeyboard: [true, false],
  markReadNav: [true, false],
  markReadAgeMenu: [true, false],
  theme: ['system', 'light', 'dark'],
  font: ['serif', 'merriweather', 'inter', 'noto-sans', 'dm-sans', 'system'],
  size: ['small', 'medium', 'large', 'extra-large'],
  density: ['compact', 'cozy', 'comfortable'],
};

export function parsePreferences(value: unknown): Preferences {
  const result = { ...defaultPreferences };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  const data = value as Record<string, unknown>;
  for (const key of Object.keys(choices) as (keyof Preferences)[]) {
    if (choices[key].includes(data[key])) Object.assign(result, { [key]: data[key] });
  }
  return result;
}

export function isPreferenceValue(key: unknown, value: unknown): key is keyof Preferences {
  return (
    typeof key === 'string' &&
    Object.hasOwn(choices, key) &&
    choices[key as keyof Preferences].includes(value)
  );
}
