DROP POLICY IF EXISTS "no direct client access to knowledge" ON public.knowledge;
CREATE POLICY "no direct client access to knowledge"
ON public.knowledge
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);