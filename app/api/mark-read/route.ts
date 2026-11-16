import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { markArticlesRead } from '@/lib/infrastructure/postgres/commands/mark-articles-read';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import type { ArticleSelectionView } from '@/lib/infrastructure/postgres/queries/article-selection';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const views = ['all', 'today', 'saved', 'feed', 'folder', 'board', 'ids'];
export async function POST(request: Request) {
  const context = await userDatabase();
  if (!context) return Response.json({ error: 'Please sign in.' }, { status: 401 });
  let input: Record<string, unknown>;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  }
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    typeof input['view'] !== 'string' ||
    !views.includes(input['view'])
  )
    return Response.json({ error: 'Invalid selection.' }, { status: 400 });
  const view = input['view'];
  const id = input['id'];
  const ids = input['ids'];
  const days = input['olderDays'];
  if (
    (['feed', 'folder', 'board'].includes(view) && (typeof id !== 'string' || !uuid.test(id))) ||
    (view === 'ids' &&
      (!Array.isArray(ids) ||
        !ids.length ||
        ids.length > 100 ||
        ids.some((item) => typeof item !== 'string' || !uuid.test(item)))) ||
    (days !== undefined && ![1, 7, 30].includes(days as number)) ||
    (view === 'today' &&
      (typeof input['since'] !== 'string' || Number.isNaN(Date.parse(input['since'])))) ||
    (input['query'] !== undefined && typeof input['query'] !== 'string') ||
    (input['category'] !== undefined && typeof input['category'] !== 'string') ||
    (input['status'] !== undefined && !['all', 'read', 'unread'].includes(String(input['status'])))
  )
    return Response.json({ error: 'Invalid selection.' }, { status: 400 });
  try {
    const result = await markArticlesRead(
      context.user.id,
      {
        view: view as ArticleSelectionView,
        ...(typeof id === 'string' ? { id } : {}),
        ...(Array.isArray(ids) ? { ids: ids as string[] } : {}),
        ...(typeof input['since'] === 'string' ? { since: input['since'] } : {}),
        ...(typeof input['query'] === 'string' ? { query: input['query'] } : {}),
        ...(typeof input['category'] === 'string' ? { category: input['category'] } : {}),
        ...(days === 1 || days === 7 || days === 30 ? { olderDays: days } : {}),
        ...(input['status'] === 'read' || input['status'] === 'unread'
          ? { status: input['status'] }
          : {}),
      },
      postgresPool(),
    );
    return Response.json(
      { ok: true, count: result.count },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return Response.json({ error: 'Could not mark articles as read.' }, { status: 500 });
  }
}
