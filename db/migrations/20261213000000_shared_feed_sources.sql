CREATE TABLE public.feed_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL UNIQUE,
  next_check_at timestamptz NOT NULL DEFAULT now(),
  last_checked_at timestamptz,
  lease_token uuid,
  lease_expires_at timestamptz,
  etag text,
  last_modified text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX feed_sources_due_idx ON public.feed_sources (next_check_at, id);
ALTER TABLE public.feed_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.feed_sources FROM authenticated;

INSERT INTO public.feed_sources(url)
SELECT DISTINCT url FROM public.feeds
ON CONFLICT (url) DO NOTHING;

ALTER TABLE public.feeds ADD COLUMN source_id uuid;
UPDATE public.feeds f
SET source_id = s.id
FROM public.feed_sources s
WHERE s.url = f.url;
ALTER TABLE public.feeds ALTER COLUMN source_id SET NOT NULL;
ALTER TABLE public.feeds
  ADD CONSTRAINT feeds_source_id_fkey FOREIGN KEY (source_id)
  REFERENCES public.feed_sources(id) ON DELETE RESTRICT;
CREATE INDEX feeds_source_id_idx ON public.feeds (source_id, user_id);

CREATE FUNCTION public.attach_feed_source() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  INSERT INTO public.feed_sources(url) VALUES (NEW.url)
  ON CONFLICT (url) DO UPDATE SET url = EXCLUDED.url
  RETURNING id INTO NEW.source_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER feeds_attach_source
BEFORE INSERT OR UPDATE OF url ON public.feeds
FOR EACH ROW EXECUTE FUNCTION public.attach_feed_source();

REVOKE ALL ON FUNCTION public.attach_feed_source() FROM PUBLIC;
