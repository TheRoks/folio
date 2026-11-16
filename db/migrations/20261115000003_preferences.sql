CREATE TABLE IF NOT EXISTS public.reader_preferences (
 user_id text PRIMARY KEY,
 settings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(settings) = 'object'),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.reader_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner" ON public.reader_preferences FOR ALL TO authenticated
 USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reader_preferences TO authenticated;
