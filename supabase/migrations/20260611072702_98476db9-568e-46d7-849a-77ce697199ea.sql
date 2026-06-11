
-- Re-apply: hide system_prompt from clients
REVOKE SELECT (system_prompt) ON public.modes FROM anon, authenticated;

-- Prevent privilege escalation: limit which profile columns the user can update.
-- RLS policy still scopes to auth.uid() = id; column-level GRANT restricts mutable columns.
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (name, avatar, custom_ai_name) ON public.profiles TO authenticated;
-- service_role keeps full access (admin grants pro, ban, etc. via server functions)
GRANT ALL ON public.profiles TO service_role;
