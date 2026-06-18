
-- 1) modes.system_prompt: revoke column SELECT from anon/authenticated
REVOKE SELECT ON public.modes FROM anon, authenticated;
GRANT SELECT (id, name, emoji, is_pro, "order", active, description, placeholder, created_at) ON public.modes TO anon, authenticated;
GRANT ALL ON public.modes TO service_role;

-- 2) profiles privilege escalation: attach existing trigger
DROP TRIGGER IF EXISTS prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

DROP TRIGGER IF EXISTS validate_profile_username ON public.profiles;
CREATE TRIGGER validate_profile_username
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_username();

-- 3) Email queue functions: set search_path and restrict execute to service_role
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public, pg_temp;
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public, pg_temp;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_email(text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) TO service_role;

-- 4) Telegram tables: server-only. Block all client access via explicit deny policies.
REVOKE ALL ON public.telegram_users, public.telegram_messages, public.telegram_chat_history FROM anon, authenticated;
GRANT ALL ON public.telegram_users, public.telegram_messages, public.telegram_chat_history TO service_role;

CREATE POLICY "deny all client access" ON public.telegram_users FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY "deny all client access" ON public.telegram_messages FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY "deny all client access" ON public.telegram_chat_history FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
