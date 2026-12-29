DROP POLICY "Admins manage hidden pages" ON public.user_hidden_pages;
DROP POLICY "Users see their own hidden pages" ON public.user_hidden_pages;

CREATE POLICY "Read own hidden pages or all as admin"
  ON public.user_hidden_pages FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.has_role((select auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins add hidden pages"
  ON public.user_hidden_pages FOR INSERT TO authenticated
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role));

CREATE POLICY "Admins remove hidden pages"
  ON public.user_hidden_pages FOR DELETE TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role));