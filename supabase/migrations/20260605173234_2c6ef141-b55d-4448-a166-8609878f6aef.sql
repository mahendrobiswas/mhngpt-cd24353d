UPDATE public.modes SET "order" = "order" + 1 WHERE "order" >= 2 AND name <> 'CHESS';
UPDATE public.modes SET "order" = 2, is_pro = true WHERE name = 'CHESS';