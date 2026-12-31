CREATE TABLE IF NOT EXISTS piko_users (
  session_id UUID PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  display_name VARCHAR(32) NOT NULL,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS piko_users_ip_last_seen_idx
  ON piko_users (ip_hash, last_seen DESC);

CREATE TABLE IF NOT EXISTS piko_messages (
  id BIGSERIAL PRIMARY KEY,
  ip_hash TEXT NOT NULL,
  sender_session_id UUID NOT NULL REFERENCES piko_users(session_id) ON DELETE CASCADE,
  recipient_session_id UUID REFERENCES piko_users(session_id) ON DELETE CASCADE,
  body VARCHAR(2000) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS piko_messages_group_idx
  ON piko_messages (ip_hash, recipient_session_id, id);

CREATE INDEX IF NOT EXISTS piko_messages_direct_idx
  ON piko_messages (sender_session_id, recipient_session_id, id);
