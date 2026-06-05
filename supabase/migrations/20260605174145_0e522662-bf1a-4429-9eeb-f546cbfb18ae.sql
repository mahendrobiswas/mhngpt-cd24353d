
-- 1) Prevent client-side reads of modes.system_prompt
REVOKE SELECT (system_prompt) ON public.modes FROM anon, authenticated;

-- 2) Prevent users from updating sensitive profile columns via the client
REVOKE UPDATE (is_pro, is_banned, pro_expires_at, message_count) ON public.profiles FROM anon, authenticated;
