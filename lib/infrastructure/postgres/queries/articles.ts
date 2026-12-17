import 'server-only';
import { imageFromArticleHtml } from '@/lib/infrastructure/publisher-feeds/article-image';
import { buildArticleSelectionPredicate } from '@/lib/infrastructure/postgres/queries/article-selection';
import { decodeHtmlEntities } from '@/lib/infrastructure/content/html-entities';
import { withUserTransaction } from '@/lib/infrastructure/postgres/transaction';
import type { Pool } from 'pg';
import type { Article, ArticleList, ArticleListFilters } from '@/lib/contracts/reader';

type ArticleRow = Omit<Article, 'published_at' | 'publisher_published_at'> & {
  published_at: Date | string;
  publisher_published_at: Date | string | null;
  image_candidate_html: string | null;
  image_base_site: string | null;
  image_base_feed: string;
};

export async function getArticleList(
  userId: string,
  filters: ArticleListFilters,
  pool: Pool,
): Promise<ArticleList> {
  return withUserTransaction(pool, userId, async (client) => {
    const predicate = buildArticleSelectionPredicate(userId, {
      view: filters.view,
      ...(filters.id ? { id: filters.id } : {}),
      ...(filters.since ? { since: filters.since } : {}),
      status: filters.status,
      ...(filters.query ? { query: filters.query } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    });
    const { conditions, values: args } = predicate;

    const join = 'FROM articles a JOIN feeds f ON f.id=a.feed_id AND f.user_id=a.user_id';
    const totalResult = await client.query(
      `SELECT count(*)::int AS count ${join} WHERE ${conditions.join(' AND ')}`,
      args,
    );
    const countResult = await client.query(
      'SELECT feed_id, count(*)::int AS count FROM articles WHERE user_id=$1 AND NOT is_read GROUP BY feed_id',
      [userId],
    );
    const todaySince =
      filters.todaySince ??
      filters.since ??
      (() => {
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        return today.toISOString();
      })();
    const todayUnreadResult = await client.query(
      'SELECT count(*)::int AS count FROM articles WHERE user_id=$1 AND NOT is_read AND published_at >= $2::timestamptz',
      [userId, todaySince],
    );
    const savedUnreadResult = await client.query(
      'SELECT count(*)::int AS count FROM articles WHERE user_id=$1 AND is_saved AND NOT is_read',
      [userId],
    );

    const pageConditions = [...conditions];
    const pageArgs = [...args];
    if (filters.cursor) {
      pageArgs.push(filters.cursor);
      const cursor = `$${pageArgs.length}`;
      const operator = filters.sort === 'oldest' ? '>' : '<';
      pageConditions.push(
        `(a.published_at,a.id) ${operator} (SELECT published_at,id FROM articles WHERE id=${cursor}::uuid AND user_id=$1)`,
      );
    }
    const direction = filters.sort === 'oldest' ? 'ASC' : 'DESC';
    const pageResult = await client.query<ArticleRow>(
      `SELECT a.id,a.feed_id,a.title,a.url,a.excerpt,a.image_url,CASE WHEN a.image_url IS NULL THEN a.content_html ELSE NULL END AS image_candidate_html,f.site_url AS image_base_site,f.url AS image_base_feed,a.published_at,a.publisher_published_at,a.is_read,a.is_saved ${join} WHERE ${pageConditions.join(' AND ')} ORDER BY a.published_at ${direction},a.id ${direction} LIMIT 51`,
      pageArgs,
    );
    const hasMore = pageResult.rows.length > 50;
    const articles = pageResult.rows.slice(0, 50).map((row) => {
      const { image_candidate_html, image_base_site, image_base_feed, ...article } = row;
      return {
        ...article,
        title: decodeHtmlEntities(article.title),
        excerpt: decodeHtmlEntities(article.excerpt),
        published_at: new Date(article.published_at).toISOString(),
        publisher_published_at: article.publisher_published_at
          ? new Date(article.publisher_published_at).toISOString()
          : null,
        image_url:
          article.image_url ||
          imageFromArticleHtml(
            image_candidate_html,
            article.url || image_base_site || image_base_feed,
          ),
      };
    });

    return {
      articles,
      total: Number(totalResult.rows[0]?.count ?? 0),
      counts: countResult.rows as { feed_id: string; count: number }[],
      todayUnreadTotal: Number(todayUnreadResult.rows[0]?.count ?? 0),
      savedUnreadTotal: Number(savedUnreadResult.rows[0]?.count ?? 0),
      nextCursor: hasMore ? (articles[articles.length - 1]?.id ?? null) : null,
    };
  });
}
