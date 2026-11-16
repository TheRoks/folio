ALTER TABLE public.feeds ADD COLUMN IF NOT EXISTS refresh_error_code text;
ALTER TABLE public.feeds ADD COLUMN IF NOT EXISTS refresh_failed_at timestamptz;
