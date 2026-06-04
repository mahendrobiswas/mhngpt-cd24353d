
-- 1. settings: limit public SELECT to the announcement key only
DROP POLICY IF EXISTS "settings readable" ON public.settings;
CREATE POLICY "public can read announcement only"
  ON public.settings FOR SELECT
  TO anon, authenticated
  USING (key = 'announcement');

-- 2. modes: drop has_role from anon path; admin policy already covers admins
DROP POLICY IF EXISTS "modes readable by all" ON public.modes;
CREATE POLICY "active modes readable by all"
  ON public.modes FOR SELECT
  TO anon, authenticated
  USING (active = true);

-- 3. revoke has_role from anon (authenticated still needs it for RLS)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon;
