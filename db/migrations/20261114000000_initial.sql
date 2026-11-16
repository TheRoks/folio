-- Core reader schema. Authenticated requests run under the authenticated role
-- with feeds.user_id set to the signed-in Better Auth user ID.

CREATE TABLE public.folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  name text NOT NULL,
  CONSTRAINT folders_id_user_id_key UNIQUE (id, user_id)
);

CREATE TABLE public.feeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  folder_id uuid,
  url text NOT NULL,
  title text NOT NULL,
  site_url text,
  description text,
  last_refreshed_at timestamptz,
  CONSTRAINT feeds_user_url_key UNIQUE (user_id, url),
  CONSTRAINT feeds_id_user_id_key UNIQUE (id, user_id),
  CONSTRAINT feeds_folder_owner_fkey
    FOREIGN KEY (folder_id, user_id)
    REFERENCES public.folders (id, user_id)
    ON DELETE SET NULL (folder_id)
);

CREATE TABLE public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  feed_id uuid NOT NULL,
  external_id text NOT NULL,
  title text NOT NULL,
  url text,
  content text,
  excerpt text,
  image_url text,
  published_at timestamptz NOT NULL DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false,
  is_saved boolean NOT NULL DEFAULT false,
  CONSTRAINT articles_feed_external_id_key UNIQUE (feed_id, external_id),
  CONSTRAINT articles_id_user_id_key UNIQUE (id, user_id),
  CONSTRAINT articles_feed_owner_fkey
    FOREIGN KEY (feed_id, user_id)
    REFERENCES public.feeds (id, user_id)
    ON DELETE CASCADE
);

CREATE TABLE public.boards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL,
  name text NOT NULL,
  CONSTRAINT boards_id_user_id_key UNIQUE (id, user_id)
);

CREATE TABLE public.board_articles (
  user_id text NOT NULL,
  board_id uuid NOT NULL,
  article_id uuid NOT NULL,
  PRIMARY KEY (user_id, board_id, article_id),
  CONSTRAINT board_articles_board_owner_fkey
    FOREIGN KEY (board_id, user_id)
    REFERENCES public.boards (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT board_articles_article_owner_fkey
    FOREIGN KEY (article_id, user_id)
    REFERENCES public.articles (id, user_id)
    ON DELETE CASCADE
);

CREATE INDEX feeds_user_title_idx ON public.feeds (user_id, title);
CREATE INDEX feeds_user_folder_idx ON public.feeds (user_id, folder_id);
CREATE INDEX articles_user_published_idx ON public.articles (user_id, published_at DESC, id DESC);
CREATE INDEX articles_user_feed_published_idx
  ON public.articles (user_id, feed_id, published_at DESC, id DESC);
CREATE INDEX articles_unread_user_feed_idx
  ON public.articles (user_id, feed_id) WHERE is_read = false;
CREATE INDEX articles_saved_user_published_idx
  ON public.articles (user_id, published_at DESC, id DESC) WHERE is_saved = true;
CREATE INDEX board_articles_user_article_idx ON public.board_articles (user_id, article_id);

ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY folders_owner ON public.folders FOR ALL TO authenticated
  USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());
CREATE POLICY feeds_owner ON public.feeds FOR ALL TO authenticated
  USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());
CREATE POLICY articles_owner ON public.articles FOR ALL TO authenticated
  USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());
CREATE POLICY boards_owner ON public.boards FOR ALL TO authenticated
  USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());
CREATE POLICY board_articles_owner ON public.board_articles FOR ALL TO authenticated
  USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.folders, public.feeds, public.articles, public.boards, public.board_articles
  TO authenticated;
