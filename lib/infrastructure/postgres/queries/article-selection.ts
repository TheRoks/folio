import 'server-only';

export type ArticleSelectionView = 'today' | 'all' | 'saved' | 'feed' | 'folder' | 'board' | 'ids';
export type ArticleSelection = {
  view: ArticleSelectionView;
  id?: string;
  ids?: string[];
  since?: string;
  status?: 'all' | 'read' | 'unread';
  query?: string;
  category?: string;
  olderDays?: 1 | 7 | 30;
};

export function buildArticleSelectionPredicate(
  userId: string,
  selection: ArticleSelection,
  options: { unreadOnly?: boolean } = {},
) {
  const values: unknown[] = [userId];
  const bind = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  const conditions = ['a.user_id = $1'];

  switch (selection.view) {
    case 'today':
      if (!selection.since) throw new Error('A day boundary is required for the Today view.');
      conditions.push(`a.published_at >= ${bind(selection.since)}::timestamptz`);
      break;
    case 'saved':
      conditions.push('a.is_saved = true');
      break;
    case 'feed':
      if (!selection.id) throw new Error('A feed identifier is required for this view.');
      conditions.push(`a.feed_id = ${bind(selection.id)}::uuid`);
      break;
    case 'folder':
      if (!selection.id) throw new Error('A folder identifier is required for this view.');
      conditions.push(`f.folder_id = ${bind(selection.id)}::uuid`);
      break;
    case 'board':
      if (!selection.id) throw new Error('A board identifier is required for this view.');
      conditions.push(
        `EXISTS (SELECT 1 FROM board_articles ba WHERE ba.article_id=a.id AND ba.user_id=a.user_id AND ba.board_id=${bind(selection.id)}::uuid)`,
      );
      break;
    case 'ids':
      if (!selection.ids?.length) throw new Error('At least one article identifier is required.');
      conditions.push(`a.id = ANY(${bind(selection.ids)}::uuid[])`);
      break;
    case 'all':
      break;
    default: {
      const exhaustive: never = selection.view;
      throw new Error(`Unsupported article view: ${exhaustive}`);
    }
  }

  if (options.unreadOnly) conditions.push('a.is_read = false');
  if (selection.status === 'read') conditions.push('a.is_read = true');
  if (selection.status === 'unread') conditions.push('a.is_read = false');
  if (selection.category?.trim()) {
    conditions.push(
      `EXISTS (SELECT 1 FROM jsonb_array_elements(a.categories) category WHERE lower(category->>'name')=lower(${bind(selection.category.trim().slice(0, 200))}))`,
    );
  }
  if (selection.query?.trim()) {
    const query = bind(
      `%${selection.query
        .trim()
        .slice(0, 200)
        .replace(/[\\%_]/g, '\\$&')}%`,
    );
    conditions.push(
      `(a.title ILIKE ${query} OR a.excerpt ILIKE ${query} OR f.title ILIKE ${query})`,
    );
  }
  if (selection.olderDays !== undefined) {
    if (![1, 7, 30].includes(selection.olderDays)) throw new Error('Invalid article age filter.');
    conditions.push(
      `a.published_at < now() - (${bind(selection.olderDays)}::int * interval '1 day')`,
    );
  }

  return { conditions, values, bind };
}
