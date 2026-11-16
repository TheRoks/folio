import { userDatabase } from '@/lib/infrastructure/auth/user-database';
import { decodeHtmlEntities } from '@/lib/infrastructure/content/html-entities';
import { sanitizeArticleHtml } from '@/lib/infrastructure/content/rich-content';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await userDatabase();
  if (!context)
    return Response.json(
      { error: 'Please sign in.' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    return Response.json(
      { error: 'Article not found.' },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
    );
  const { db, user } = context;
  const result = await db
    .from('articles')
    .select(
      'content,content_html,url,feed_id,author,categories,comments_url,source_name,source_url,enclosure_url,enclosure_type,enclosure_length',
    )
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (result.error || !result.data)
    return Response.json(
      { error: 'Article not found.' },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
    );
  const article = result.data as {
    content: string | null;
    content_html: string | null;
    url: string | null;
    feed_id: string;
    author: string | null;
    categories: { name: string; domain: string | null }[];
    comments_url: string | null;
    source_name: string | null;
    source_url: string | null;
    enclosure_url: string | null;
    enclosure_type: string | null;
    enclosure_length: number | null;
  };
  const feed = await db
    .from('feeds')
    .select('url,site_url')
    .eq('id', article.feed_id)
    .eq('user_id', user.id)
    .single();
  const source = feed.data as { url: string; site_url: string | null } | null;
  return Response.json(
    {
      author: article.author,
      categories: article.categories,
      comments_url: article.comments_url,
      source_name: article.source_name,
      source_url: article.source_url,
      enclosure_url: article.enclosure_url,
      enclosure_type: article.enclosure_type,
      enclosure_length: article.enclosure_length,
      content: article.content ? decodeHtmlEntities(article.content) : article.content,
      content_html: article.content_html
        ? sanitizeArticleHtml(
            article.content_html,
            article.url || source?.site_url || source?.url || '',
          )
        : null,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
