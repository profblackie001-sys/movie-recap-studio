CREATE TABLE public.recap_projects (
  id text PRIMARY KEY,
  user_id uuid NOT NULL,
  movie_title text NOT NULL,
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recap_projects TO authenticated;
GRANT ALL ON public.recap_projects TO service_role;
ALTER TABLE public.recap_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY recap_projects_select_own ON public.recap_projects FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY recap_projects_insert_own ON public.recap_projects FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY recap_projects_update_own ON public.recap_projects FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY recap_projects_delete_own ON public.recap_projects FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
CREATE INDEX recap_projects_user_updated_idx ON public.recap_projects (user_id, updated_at DESC);