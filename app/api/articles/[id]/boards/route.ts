import { userDatabase } from '@/lib/infrastructure/auth/user-database';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await userDatabase();
  if (!context) return Response.json({ error: 'Please sign in.' }, { status: 401, headers });

  const { id } = await params;
  if (!uuid.test(id))
    return Response.json({ error: 'Article not found.' }, { status: 404, headers });

  const result = await context.db
    .from('board_articles')
    .select('board_id')
    .eq('article_id', id)
    .eq('user_id', context.user.id);
  if (result.error)
    return Response.json({ error: 'Could not load saved boards.' }, { status: 500, headers });

  const boardIds = ((result.data || []) as { board_id: string }[]).map(
    (membership) => membership.board_id,
  );
  return Response.json({ boardIds }, { headers });
}
