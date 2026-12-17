DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['quotes','merchants','contact_messages','complaints'] LOOP
    EXECUTE format('CREATE TABLE public.%I (id text PRIMARY KEY, user_id uuid, reference text, data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())', t);
    EXECUTE format('CREATE INDEX %I ON public.%I (user_id, created_at DESC)', t || '_user_idx', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Owners and admins read" ON public.%I FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), ''admin'')))', t);
    EXECUTE format('CREATE POLICY "Admins update" ON public.%I FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), ''admin''))) WITH CHECK ((select public.has_role((select auth.uid()), ''admin'')))', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['quotes','merchants','contact_messages'] LOOP
    EXECUTE format('GRANT INSERT ON public.%I TO anon', t);
    EXECUTE format('CREATE POLICY "Visitors submit" ON public.%I FOR INSERT TO anon WITH CHECK (user_id IS NULL)', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['quotes','merchants','contact_messages','complaints'] LOOP
    EXECUTE format('CREATE POLICY "Users submit" ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id IS NULL OR user_id = (select auth.uid()))', t);
  END LOOP;
END $$;

CREATE TABLE public.newsletter_subscribers (email text PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now());
GRANT INSERT ON public.newsletter_subscribers TO anon, authenticated;
GRANT SELECT ON public.newsletter_subscribers TO authenticated;
GRANT ALL ON public.newsletter_subscribers TO service_role;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone subscribes" ON public.newsletter_subscribers FOR INSERT TO anon, authenticated WITH CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 254);
CREATE POLICY "Admins read" ON public.newsletter_subscribers FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));