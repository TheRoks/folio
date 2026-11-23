import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { postgresPool } from '@/lib/infrastructure/postgres/database';
import { getReaderArticleDetail } from '@/lib/infrastructure/postgres/queries/reader-article-detail';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await userDatabase();
  if (!context)
    return Response.json(
      { error: 'Please sign in.' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );

  const { id } = await params;
  try {
    const article = await getReaderArticleDetail(context.user.id, id, postgresPool());
    if (!article)
      return Response.json(
        { error: 'Article not found.' },
        { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
      );

    return Response.json(article, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return Response.json(
      { error: 'Could not load this article.' },
      { status: 500, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
}
