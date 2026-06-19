
-- 1) modes: revoke broad SELECT and re-grant only safe columns
REVOKE SELECT ON public.modes FROM anon, authenticated;
GRANT SELECT (id, name, emoji, placeholder, description, is_pro, active, "order", created_at)
  ON public.modes TO anon, authenticated;
-- service_role keeps full access for server-side reads of system_prompt
GRANT ALL ON public.modes TO service_role;

-- 2) Lock down SECURITY DEFINER functions from anon/public execution
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.increment_message_count(integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_profile_username() FROM PUBLIC, anon, authenticated;

-- Ensure server-side role still has access
GRANT EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_email(text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.increment_message_count(integer) TO authenticated, service_role;

-- username_available is intentionally callable by anyone (used during signup)
GRANT EXECUTE ON FUNCTION public.username_available(text) TO anon, authenticated, service_role;
