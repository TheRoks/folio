import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { getArticleList } from '@/lib/infrastructure/postgres/queries/articles';
import type { ArticleListFilters } from '@/lib/contracts/reader';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const context = await userDatabase();
  if (!context) return Response.json({ error: 'Please sign in.' }, { status: 401, headers });
  const p = new URL(request.url).searchParams;
  const view = p.get('view') || 'today';
  const id = p.get('id');
  const cursor = p.get('cursor');
  const status = p.get('status') || 'all';
  const sort = p.get('sort') || 'newest';
  const query = (p.get('q') || '').trim().slice(0, 200);
  const category = (p.get('category') || '').trim().slice(0, 200);
  const since = p.get('since');
  const todaySince = p.get('todaySince');
  if (
    !['today', 'all', 'saved', 'feed', 'folder', 'board'].includes(view) ||
    !['all', 'read', 'unread'].includes(status) ||
    !['newest', 'oldest'].includes(sort) ||
    (['feed', 'folder', 'board'].includes(view) && (!id || !uuid.test(id))) ||
    (cursor && !uuid.test(cursor)) ||
    (view === 'today' && (!since || Number.isNaN(Date.parse(since)))) ||
    (todaySince && Number.isNaN(Date.parse(todaySince)))
  )
    return Response.json({ error: 'Invalid filter.' }, { status: 400, headers });
  try {
    const filters: ArticleListFilters = {
      view: view as ArticleListFilters['view'],
      status: status as ArticleListFilters['status'],
      sort: sort as ArticleListFilters['sort'],
      ...(id ? { id } : {}),
      ...(query ? { query } : {}),
      ...(category ? { category } : {}),
      ...(since ? { since } : {}),
      ...(todaySince ? { todaySince } : {}),
      ...(cursor ? { cursor } : {}),
    };
    return Response.json(await getArticleList(context.user.id, filters, postgresPool()), {
      headers,
    });
  } catch {
    return Response.json({ error: 'Could not load articles.' }, { status: 500, headers });
  }
}
