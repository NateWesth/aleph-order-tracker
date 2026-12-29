CREATE TABLE public.user_hidden_pages (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  page text NOT NULL CHECK (length(page) BETWEEN 1 AND 60),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, page)
);

GRANT SELECT, INSERT, DELETE ON public.user_hidden_pages TO authenticated;
GRANT ALL ON public.user_hidden_pages TO service_role;

ALTER TABLE public.user_hidden_pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage hidden pages"
  ON public.user_hidden_pages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Users see their own hidden pages"
  ON public.user_hidden_pages FOR SELECT TO authenticated
  USING (user_id = auth.uid());