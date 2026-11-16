-- Existing dates cannot reliably be classified as publisher-provided.
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS publisher_published_at timestamptz;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS first_seen_at timestamptz;
UPDATE public.articles SET first_seen_at = published_at WHERE first_seen_at IS NULL;
ALTER TABLE public.articles ALTER COLUMN first_seen_at SET DEFAULT now();
ALTER TABLE public.articles ALTER COLUMN first_seen_at SET NOT NULL;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS author text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS categories jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS comments_url text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS source_name text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS enclosure_url text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS enclosure_type text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS enclosure_length bigint;
ALTER TABLE public.feeds ADD COLUMN IF NOT EXISTS channel_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.feeds ADD COLUMN IF NOT EXISTS items_truncated boolean NOT NULL DEFAULT false;
