-- Knowledge: add title, keywords[], priority (keep old keyword for back-compat)
ALTER TABLE public.knowledge
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS keywords text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','low'));

-- Backfill keywords from legacy single keyword
UPDATE public.knowledge SET keywords = ARRAY[keyword] WHERE array_length(keywords,1) IS NULL AND keyword IS NOT NULL;
UPDATE public.knowledge SET title = COALESCE(title, keyword);

-- Modes: add description (welcome subtitle) and placeholder (input)
ALTER TABLE public.modes
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS placeholder text;

-- Allow admin to delete profile rows (account deletion)
DROP POLICY IF EXISTS "admin delete profiles" ON public.profiles;
CREATE POLICY "admin delete profiles" ON public.profiles
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));