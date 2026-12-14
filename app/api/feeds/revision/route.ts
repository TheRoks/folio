import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { getReaderRefreshRevision } from '@/lib/infrastructure/postgres/queries/reader-refresh-revision';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const context = await userDatabase();
  if (!context) return Response.json({ error: 'Please sign in.' }, { status: 401, headers });

  try {
    const revision = await getReaderRefreshRevision(context.user.id);
    return Response.json({ revision }, { headers });
  } catch {
    return Response.json(
      { error: 'Could not check for source updates.' },
      { status: 500, headers },
    );
  }
}
