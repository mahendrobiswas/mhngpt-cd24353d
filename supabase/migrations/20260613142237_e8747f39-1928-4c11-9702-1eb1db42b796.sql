
-- 1) Restrict modes SELECT to safe columns only (hide system_prompt)
REVOKE SELECT ON public.modes FROM anon, authenticated;
GRANT SELECT (id, name, emoji, is_pro, "order", active, description, placeholder, created_at) ON public.modes TO anon, authenticated;

-- 2) Scope realtime notifications-feed subscription to only the recipient or broadcasts (target_user_id IS NULL)
DROP POLICY IF EXISTS "Authenticated users can read notifications-feed topic" ON realtime.messages;

CREATE POLICY "Users read own or broadcast notifications-feed"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  realtime.topic() = 'notifications-feed'
  AND EXISTS (
    SELECT 1 FROM public.notifications n
    WHERE n.id::text = (realtime.messages.extension::text)
      AND (n.target_user_id IS NULL OR n.target_user_id = auth.uid())
  )
);
