-- 1) Add username column to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text;

-- 2) Validation trigger for username (format + lowercase enforced)
CREATE OR REPLACE FUNCTION public.validate_profile_username()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.username IS NOT NULL THEN
    NEW.username := lower(trim(NEW.username));
    IF NEW.username !~ '^[a-z0-9_]{3,20}$' THEN
      RAISE EXCEPTION 'username must be 3-20 chars, only a-z, 0-9, _';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_validate_username ON public.profiles;
CREATE TRIGGER profiles_validate_username
  BEFORE INSERT OR UPDATE OF username ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.validate_profile_username();

-- 3) Backfill username for existing rows using email prefix
UPDATE public.profiles
SET username = lower(regexp_replace(split_part(email, '@', 1), '[^a-z0-9_]', '_', 'g'))
WHERE username IS NULL AND email IS NOT NULL;

-- Handle duplicates from backfill by appending row offset
WITH dupes AS (
  SELECT id, username,
    row_number() OVER (PARTITION BY username ORDER BY created_at) AS rn
  FROM public.profiles
  WHERE username IS NOT NULL
)
UPDATE public.profiles p
SET username = p.username || '_' || (d.rn - 1)::text
FROM dupes d
WHERE p.id = d.id AND d.rn > 1;

-- 4) Unique index (case-insensitive via stored lowercase)
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_key
  ON public.profiles (username) WHERE username IS NOT NULL;

-- 5) Allow authenticated users to update their own username
GRANT UPDATE (username) ON public.profiles TO authenticated;

-- 6) Update handle_new_user to auto-assign username
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  meta_username text;
  base_username text;
  candidate text;
  i int := 0;
BEGIN
  meta_username := NULLIF(lower(trim(NEW.raw_user_meta_data->>'username')), '');
  IF meta_username IS NOT NULL AND meta_username !~ '^[a-z0-9_]{3,20}$' THEN
    meta_username := NULL;
  END IF;

  base_username := COALESCE(
    meta_username,
    lower(regexp_replace(split_part(NEW.email, '@', 1), '[^a-z0-9_]', '_', 'g'))
  );
  IF length(base_username) < 3 THEN base_username := base_username || '_user'; END IF;
  IF length(base_username) > 18 THEN base_username := substring(base_username, 1, 18); END IF;

  candidate := base_username;
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = candidate) LOOP
    i := i + 1;
    candidate := substring(base_username, 1, 18) || '_' || i::text;
    IF i > 9999 THEN candidate := substring(base_username, 1, 10) || '_' || floor(random()*1000000)::text; EXIT; END IF;
  END LOOP;

  INSERT INTO public.profiles (id, email, name, avatar, username)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email,'@',1)),
    NEW.raw_user_meta_data->>'avatar_url',
    candidate
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(public.profiles.email, EXCLUDED.email),
    name = COALESCE(public.profiles.name, EXCLUDED.name),
    avatar = COALESCE(public.profiles.avatar, EXCLUDED.avatar),
    username = COALESCE(public.profiles.username, EXCLUDED.username);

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

-- Re-attach trigger (safe if already present)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 7) Notifications: email broadcast columns
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS send_email boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_sent_count int NOT NULL DEFAULT 0;

-- 8) Public read function for username availability (avoids broad profiles SELECT)
CREATE OR REPLACE FUNCTION public.username_available(_username text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles WHERE username = lower(_username))
     AND lower(_username) ~ '^[a-z0-9_]{3,20}$';
$$;
REVOKE ALL ON FUNCTION public.username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.username_available(text) TO anon, authenticated;