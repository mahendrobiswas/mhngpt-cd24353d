-- Re-apply safe column access for modes so system prompts are never readable by anon/authenticated clients.
REVOKE SELECT ON TABLE public.modes FROM anon, authenticated;
GRANT SELECT (id, name, emoji, is_pro, "order", active, description, placeholder, created_at)
ON TABLE public.modes TO anon, authenticated;
GRANT ALL ON TABLE public.modes TO service_role;

-- Re-apply safe profile update permissions so users cannot change privileged account fields.
REVOKE UPDATE ON TABLE public.profiles FROM anon, authenticated;
GRANT UPDATE (email, name, avatar, custom_ai_name, username)
ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;

DROP POLICY IF EXISTS "users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "users update own profile safe fields" ON public.profiles;
CREATE POLICY "users update own profile safe fields"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);