ALTER TABLE public.feeds
  ADD COLUMN refresh_revision uuid NOT NULL DEFAULT gen_random_uuid();
