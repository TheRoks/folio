import 'server-only';
import {
  buildArticleSelectionPredicate,
  type ArticleSelection,
} from '@/lib/infrastructure/postgres/queries/article-selection';
import { withUserTransaction } from '@/lib/infrastructure/postgres/transaction';
import type { Pool } from 'pg';

export async function markArticlesRead(userId: string, selection: ArticleSelection, pool: Pool) {
  return withUserTransaction(pool, userId, async (client) => {
    const { conditions, values } = buildArticleSelectionPredicate(userId, selection, {
      unreadOnly: true,
    });
    const result = await client.query(
      `UPDATE articles a SET is_read=true FROM feeds f WHERE f.id=a.feed_id AND f.user_id=a.user_id AND ${conditions.join(' AND ')} RETURNING a.id`,
      values,
    );
    return { count: result.rowCount ?? 0 };
  });
}
