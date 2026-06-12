-- Repair profile/role creation after auth signup and backfill existing users.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, avatar)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(public.profiles.email, EXCLUDED.email),
    name = COALESCE(public.profiles.name, EXCLUDED.name),
    avatar = COALESCE(public.profiles.avatar, EXCLUDED.avatar);

  IF NEW.email = 'mahendrobiswas2009@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.profiles (id, email, name, avatar)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email,'@',1)),
  u.raw_user_meta_data->>'avatar_url'
FROM auth.users u
ON CONFLICT (id) DO UPDATE SET
  email = COALESCE(public.profiles.email, EXCLUDED.email),
  name = COALESCE(public.profiles.name, EXCLUDED.name),
  avatar = COALESCE(public.profiles.avatar, EXCLUDED.avatar);

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, CASE WHEN u.email = 'mahendrobiswas2009@gmail.com' THEN 'admin'::public.app_role ELSE 'user'::public.app_role END
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id
)
ON CONFLICT DO NOTHING;

-- Keep AI system prompts server-only for browser/API clients.
REVOKE SELECT (system_prompt) ON public.modes FROM anon, authenticated;
GRANT SELECT (id, name, emoji, is_pro, "order", active, description, placeholder, created_at) ON public.modes TO anon, authenticated;
GRANT ALL ON public.modes TO service_role;

-- Restrict realtime subscriptions instead of allowing every authenticated user to read every topic.
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can subscribe to realtime" ON realtime.messages;
DROP POLICY IF EXISTS "Authenticated users can read notifications-feed topic" ON realtime.messages;
DROP POLICY IF EXISTS "Service role full access to realtime" ON realtime.messages;
DROP POLICY IF EXISTS "Service role full access to realtime messages" ON realtime.messages;

CREATE POLICY "Authenticated users can read safe realtime topics"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  realtime.topic() IN ('notifications-feed')
  OR realtime.topic() LIKE 'realtime:public:notifications%'
  OR realtime.topic() LIKE 'realtime:public:notification_reads%'
);

CREATE POLICY "Service role full access to realtime messages"
ON realtime.messages
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);