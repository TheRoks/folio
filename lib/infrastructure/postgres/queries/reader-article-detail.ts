import 'server-only';
import type { Pool } from 'pg';
import type { ReaderArticleDetail } from '@/lib/contracts/reader';
import { decodeHtmlEntities } from '@/lib/infrastructure/content/html-entities';
import { sanitizeArticleHtml } from '@/lib/infrastructure/content/rich-content';
import { withUserTransaction } from '../transaction';

const articleIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isReaderArticleId(value: string) {
  return articleIdPattern.test(value);
}

type ArticleDetailRow = Omit<ReaderArticleDetail, 'published_at' | 'publisher_published_at'> & {
  published_at: Date | string;
  publisher_published_at: Date | string | null;
  feed_url: string;
  feed_site_url: string | null;
};

export async function getReaderArticleDetail(
  userId: string,
  articleId: string,
  pool: Pool,
): Promise<ReaderArticleDetail | null> {
  if (!isReaderArticleId(articleId)) return null;

  return withUserTransaction(pool, userId, async (client) => {
    const result = await client.query<ArticleDetailRow>(
      `SELECT a.id,a.feed_id,a.title,a.url,a.excerpt,a.image_url,a.published_at,a.publisher_published_at,a.is_read,a.is_saved,a.content,a.content_html,a.author,a.categories,a.comments_url,a.source_name,a.source_url,a.enclosure_url,a.enclosure_type,a.enclosure_length,f.url AS feed_url,f.site_url AS feed_site_url
       FROM articles a
       JOIN feeds f ON f.id=a.feed_id AND f.user_id=a.user_id
       WHERE a.id=$1::uuid AND a.user_id=$2
       LIMIT 1`,
      [articleId, userId],
    );
    const row = result.rows[0];
    if (!row) return null;

    const baseUrl = row.url || row.feed_site_url || row.feed_url;
    return {
      id: row.id,
      feed_id: row.feed_id,
      title: decodeHtmlEntities(row.title),
      url: row.url,
      excerpt: decodeHtmlEntities(row.excerpt),
      content: row.content ? decodeHtmlEntities(row.content) : row.content,
      content_html: row.content_html ? sanitizeArticleHtml(row.content_html, baseUrl) : null,
      author: row.author,
      categories: row.categories,
      comments_url: row.comments_url,
      source_name: row.source_name,
      source_url: row.source_url,
      enclosure_url: row.enclosure_url,
      enclosure_type: row.enclosure_type,
      enclosure_length: row.enclosure_length,
      image_url: row.image_url,
      published_at: new Date(row.published_at).toISOString(),
      publisher_published_at: row.publisher_published_at
        ? new Date(row.publisher_published_at).toISOString()
        : null,
      is_read: row.is_read,
      is_saved: row.is_saved,
    };
  });
}
