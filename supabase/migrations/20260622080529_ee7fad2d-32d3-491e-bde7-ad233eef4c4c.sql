REVOKE EXECUTE ON FUNCTION public.username_available(text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.username_available(text) TO authenticated, service_role;