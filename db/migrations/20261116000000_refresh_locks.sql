-- Account refresh leases avoid session-level advisory locks, which are not
-- portable through transaction-pooling PostgreSQL endpoints.
CREATE TABLE public.refresh_locks (
  user_id text PRIMARY KEY,
  lock_token uuid NOT NULL,
  expires_at timestamptz NOT NULL
);
ALTER TABLE public.refresh_locks ENABLE ROW LEVEL SECURITY;
CREATE POLICY refresh_locks_owner ON public.refresh_locks FOR ALL TO authenticated
  USING (user_id = auth.user_id()) WITH CHECK (user_id = auth.user_id());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.refresh_locks TO authenticated;
