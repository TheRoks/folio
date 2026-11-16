import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import {
  PreferenceInputError,
  manageReaderPreferences,
} from '@/lib/application/manage-preferences';
import { createPostgresReaderPreferencesStore } from '@/lib/infrastructure/postgres/stores/reader-preferences-store';

const headers = { 'Cache-Control': 'private, no-store' };
export async function POST(request: Request) {
  const context = await userDatabase();
  if (!context) return Response.json({ error: 'Please sign in.' }, { status: 401, headers });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400, headers });
  }
  try {
    const settings = await manageReaderPreferences(
      context.user.id,
      body,
      createPostgresReaderPreferencesStore(),
    );
    return Response.json({ settings }, { headers });
  } catch (error) {
    if (error instanceof PreferenceInputError)
      return Response.json({ error: error.message }, { status: 400, headers });
    return Response.json({ error: 'Could not save preferences.' }, { status: 500, headers });
  }
}
