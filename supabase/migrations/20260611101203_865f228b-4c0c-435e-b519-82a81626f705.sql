-- Replace overly strict realtime.messages RLS with a permissive policy for authenticated users.
-- Table-level RLS on public.notifications already protects the underlying data.
DROP POLICY IF EXISTS "Authenticated users can read notifications-feed topic" ON realtime.messages;
DROP POLICY IF EXISTS "Service role full access to realtime messages" ON realtime.messages;

CREATE POLICY "Authenticated users can subscribe to realtime"
ON realtime.messages
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Service role full access to realtime"
ON realtime.messages
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);