import { isPreferenceValue, parsePreferences, type Preferences } from '../domain/preferences';

export class PreferenceInputError extends Error {}

export interface ReaderPreferencesStore {
  importIfAbsent(userId: string, preferences: Preferences): Promise<Preferences>;
  update(userId: string, key: keyof Preferences, value: unknown): Promise<Preferences>;
}

/** Validates preference commands and delegates account-specific persistence. */
export async function manageReaderPreferences(
  userId: string,
  input: unknown,
  store: ReaderPreferencesStore,
): Promise<Preferences> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new PreferenceInputError('Invalid request.');

  const data = input as Record<string, unknown>;
  if (data['mode'] === 'import') {
    if (
      !data['settings'] ||
      typeof data['settings'] !== 'object' ||
      Array.isArray(data['settings'])
    )
      throw new PreferenceInputError('Invalid preferences.');
    return store.importIfAbsent(userId, parsePreferences(data['settings']));
  }

  if (data['mode'] !== 'update' || !isPreferenceValue(data['key'], data['value']))
    throw new PreferenceInputError('Invalid preference.');
  return store.update(userId, data['key'], data['value']);
}
