
CREATE TABLE public.telegram_users (
  telegram_id BIGINT PRIMARY KEY,
  phone TEXT,
  first_name TEXT,
  last_name TEXT,
  username TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  message_count INTEGER NOT NULL DEFAULT 0,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.telegram_users TO service_role;
ALTER TABLE public.telegram_users ENABLE ROW LEVEL SECURITY;
-- No policies: only service_role (server-side) reads/writes.

CREATE TABLE public.telegram_messages (
  update_id BIGINT PRIMARY KEY,
  telegram_id BIGINT,
  chat_id BIGINT,
  text TEXT,
  raw_update JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_telegram_messages_telegram_id ON public.telegram_messages (telegram_id);
GRANT ALL ON public.telegram_messages TO service_role;
ALTER TABLE public.telegram_messages ENABLE ROW LEVEL SECURITY;

-- Per-thread short history for context-aware chat
CREATE TABLE public.telegram_chat_history (
  id BIGSERIAL PRIMARY KEY,
  telegram_id BIGINT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_tg_history_user ON public.telegram_chat_history (telegram_id, created_at DESC);
GRANT ALL ON public.telegram_chat_history TO service_role;
ALTER TABLE public.telegram_chat_history ENABLE ROW LEVEL SECURITY;
