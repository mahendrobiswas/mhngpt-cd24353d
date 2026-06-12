REVOKE SELECT ON public.modes FROM anon, authenticated;
GRANT SELECT (id, name, emoji, is_pro, "order", active, description, placeholder, created_at) ON public.modes TO anon, authenticated;
GRANT ALL ON public.modes TO service_role;