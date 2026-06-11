-- 1) Restrict modes.system_prompt: revoke column-level SELECT from anon/authenticated
REVOKE SELECT (system_prompt) ON public.modes FROM anon, authenticated;
-- Ensure service_role retains full access (already has GRANT ALL typically)
GRANT SELECT ON public.modes TO anon, authenticated;
REVOKE SELECT (system_prompt) ON public.modes FROM anon, authenticated;

-- 2) Realtime channel access: restrict subscribers via RLS on realtime.messages
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read notifications-feed topic" ON realtime.messages;
CREATE POLICY "Authenticated users can read notifications-feed topic"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  (realtime.topic() = 'notifications-feed')
  OR (realtime.topic() LIKE 'realtime:public:notifications%')
  OR (realtime.topic() LIKE 'realtime:public:notification_reads%')
);

DROP POLICY IF EXISTS "Service role full access to realtime messages" ON realtime.messages;
CREATE POLICY "Service role full access to realtime messages"
ON realtime.messages
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);