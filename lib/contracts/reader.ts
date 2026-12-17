export type SubscriptionSummary = {
  id: string;
  title: string;
  url: string;
  folder_id: string | null;
  stories_last_30_days?: number;
  latest_article_at?: string | null;
  inactive_for_90_days?: boolean;
  last_refreshed_at?: string | null;
  refresh_error_code?: string | null;
  refresh_failed_at?: string | null;
  items_truncated?: boolean;
  site_url?: string | null;
  description?: string | null;
  channel_metadata?: {
    language?: string | null;
    copyright?: string | null;
    image?: string | null;
    favicon?: string | null;
  };
};
export type FolderType = { id: string; name: string };
export type Article = {
  id: string;
  feed_id: string;
  title: string;
  url: string | null;
  excerpt: string;
  content?: string | null;
  content_html?: string | null;
  author?: string | null;
  categories?: { name: string; domain: string | null }[];
  comments_url?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  enclosure_url?: string | null;
  enclosure_type?: string | null;
  enclosure_length?: number | null;
  image_url: string | null;
  published_at: string;
  publisher_published_at?: string | null;
  is_read: boolean;
  is_saved: boolean;
};

export type ReaderArticleDetail = Omit<
  Article,
  | 'content'
  | 'content_html'
  | 'author'
  | 'categories'
  | 'comments_url'
  | 'source_name'
  | 'source_url'
  | 'enclosure_url'
  | 'enclosure_type'
  | 'enclosure_length'
> & {
  content: string | null;
  content_html: string | null;
  author: string | null;
  categories: { name: string; domain: string | null }[];
  comments_url: string | null;
  source_name: string | null;
  source_url: string | null;
  enclosure_url: string | null;
  enclosure_type: string | null;
  enclosure_length: number | null;
};
export type Data = {
  feeds: SubscriptionSummary[];
  folders: FolderType[];
  boards: FolderType[];
};

export type ReaderView =
  | { type: 'today' | 'all' | 'saved'; id?: never }
  | { type: 'feed' | 'folder' | 'board'; id: string };

export type ArticleListFilters = {
  view: ReaderView['type'];
  id?: string;
  status: 'all' | 'read' | 'unread';
  sort: 'newest' | 'oldest';
  query?: string;
  category?: string;
  since?: string;
  todaySince?: string;
  cursor?: string;
};

export type ArticleList = {
  articles: Article[];
  total: number;
  counts: { feed_id: string; count: number }[];
  todayUnreadTotal: number;
  savedUnreadTotal: number;
  nextCursor: string | null;
};
