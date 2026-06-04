-- Remove all blanket grants on modes from public roles
REVOKE ALL ON public.modes FROM anon, authenticated, PUBLIC;

-- Grant SELECT only on safe, non-sensitive display columns
GRANT SELECT (id, name, emoji, is_pro, "order", active, description, placeholder, created_at)
  ON public.modes TO anon, authenticated;

-- Service role keeps full access for server functions
GRANT ALL ON public.modes TO service_role;