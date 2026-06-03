-- 1. Restrict knowledge to admins (server-side uses supabaseAdmin which bypasses RLS)
DROP POLICY IF EXISTS "knowledge readable" ON public.knowledge;
CREATE POLICY "admin read knowledge"
  ON public.knowledge FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- 2. Explicit admin-only write policies on user_roles to harden privilege escalation
CREATE POLICY "admin insert user_roles"
  ON public.user_roles FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "admin update user_roles"
  ON public.user_roles FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "admin delete user_roles"
  ON public.user_roles FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));