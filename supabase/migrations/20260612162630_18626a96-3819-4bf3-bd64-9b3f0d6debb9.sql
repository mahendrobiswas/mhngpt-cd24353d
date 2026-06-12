
-- 1. PROFILES: prevent privilege escalation via self-update of sensitive fields
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- service_role bypass (server-side admin operations)
  IF current_setting('request.jwt.claim.role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;
  -- admins may modify these fields
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  -- Non-admins: lock sensitive fields to their OLD values
  IF NEW.is_pro IS DISTINCT FROM OLD.is_pro
     OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
     OR NEW.pro_expires_at IS DISTINCT FROM OLD.pro_expires_at
     OR NEW.message_count IS DISTINCT FROM OLD.message_count THEN
    RAISE EXCEPTION 'Not allowed to modify privileged profile fields';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_prevent_privilege_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- message_count is updated by app code on the user's own row; allow it via a SECURITY DEFINER RPC instead
CREATE OR REPLACE FUNCTION public.increment_message_count(_delta integer DEFAULT 1)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  UPDATE public.profiles
     SET message_count = GREATEST(0, message_count + COALESCE(_delta, 1))
   WHERE id = auth.uid()
   RETURNING message_count INTO new_count;
  RETURN new_count;
END;
$$;
REVOKE ALL ON FUNCTION public.increment_message_count(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_message_count(integer) TO authenticated;


-- 2. NOTIFICATIONS: per-user targeting
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS target_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS notifications_target_user_id_idx
  ON public.notifications(target_user_id);

DROP POLICY IF EXISTS "Authenticated users can read notifications" ON public.notifications;
CREATE POLICY "Users read their own or broadcast notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (target_user_id IS NULL OR target_user_id = auth.uid());


-- 3. REALTIME.MESSAGES: only allow the exact safe notifications-feed topic.
-- The previous LIKE patterns could match unintended topics; restrict to an exact match.
DROP POLICY IF EXISTS "Authenticated users can read safe realtime topics" ON realtime.messages;
CREATE POLICY "Authenticated users can read notifications-feed topic"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (realtime.topic() = 'notifications-feed');
