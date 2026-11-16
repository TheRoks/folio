-- Original feed HTML is stored separately from the legacy plain-text body.
-- It must be sanitized before it is rendered or sent to a browser.
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS content_html text;
