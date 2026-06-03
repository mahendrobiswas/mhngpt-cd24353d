-- pro_requests table
CREATE TABLE public.pro_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  message text,
  status text NOT NULL DEFAULT 'pending',
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pro_requests TO authenticated;
GRANT ALL ON public.pro_requests TO service_role;

ALTER TABLE public.pro_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users insert own pro requests"
ON public.pro_requests FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users read own pro requests"
ON public.pro_requests FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admin manage pro requests"
ON public.pro_requests FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_pro_requests_status ON public.pro_requests(status, created_at DESC);
CREATE INDEX idx_pro_requests_user ON public.pro_requests(user_id);

-- profiles: add pro_expires_at (null = no expiry / not pro / lifetime when is_pro=true and null)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS pro_expires_at timestamptz;

-- Seed settings defaults
INSERT INTO public.settings (key, value) VALUES
  ('pro_system_enabled', 'true'),
  ('pro_price', '199')
ON CONFLICT (key) DO NOTHING;
