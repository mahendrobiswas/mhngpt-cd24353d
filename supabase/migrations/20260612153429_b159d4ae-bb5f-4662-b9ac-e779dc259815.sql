-- Remove client-facing admin exceptions from RLS; admin actions use protected server functions with admin access.
DROP POLICY IF EXISTS "users own chats" ON public.chats;
CREATE POLICY "users own chats"
ON public.chats
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users access messages of own chats" ON public.messages;
CREATE POLICY "users access messages of own chats"
ON public.messages
FOR ALL
TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.chats c WHERE c.id = messages.chat_id AND c.user_id = auth.uid())
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.chats c WHERE c.id = messages.chat_id AND c.user_id = auth.uid())
);

DROP POLICY IF EXISTS "users read own profile" ON public.profiles;
DROP POLICY IF EXISTS "users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "admin delete profiles" ON public.profiles;
CREATE POLICY "users read own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);
CREATE POLICY "users update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "users read own roles" ON public.user_roles;
DROP POLICY IF EXISTS "admin delete user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "admin insert user_roles" ON public.user_roles;
DROP POLICY IF EXISTS "admin update user_roles" ON public.user_roles;
CREATE POLICY "users read own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "users read own pro requests" ON public.pro_requests;
DROP POLICY IF EXISTS "admin manage pro requests" ON public.pro_requests;
CREATE POLICY "users read own pro requests"
ON public.pro_requests
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "admin manage knowledge" ON public.knowledge;
DROP POLICY IF EXISTS "admin read knowledge" ON public.knowledge;
DROP POLICY IF EXISTS "admin manage modes" ON public.modes;
DROP POLICY IF EXISTS "Admins can manage notifications" ON public.notifications;
DROP POLICY IF EXISTS "admin manage settings" ON public.settings;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO service_role;