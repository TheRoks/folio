/** Normalized publisher data produced by the RSS, Atom, and JSON Feed adapters. */
export type PublisherArticle = {
  external_id: string;
  title: string;
  url: string | null;
  content: string;
  content_html: string;
  excerpt: string;
  image_url: string | null;
  published_at: string;
  publisher_published_at: string | null;
  author: string | null;
  categories: string;
  comments_url: string | null;
  source_name: string | null;
  source_url: string | null;
  enclosure_url: string | null;
  enclosure_type: string | null;
  enclosure_length: number | null;
};

export type PublisherFeed = {
  title: string;
  site_url: string | null;
  description: string;
  channel_metadata: string;
  truncated: boolean;
  items: PublisherArticle[];
};
