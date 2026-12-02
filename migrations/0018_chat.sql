-- Chat privado (fase 1): conversas, mensagens, bloqueios e denúncias de mensagem
CREATE TABLE convs (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL,
  user_b TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  a_read INTEGER NOT NULL DEFAULT 0,
  b_read INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_a, user_b)
);
CREATE INDEX idx_convs_a ON convs (user_a, last_at);
CREATE INDEX idx_convs_b ON convs (user_b, last_at);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conv_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  edited_at INTEGER,
  deleted_at INTEGER
);
CREATE INDEX idx_msgs_conv ON messages (conv_id, created_at);
CREATE INDEX idx_msgs_sender ON messages (sender_id, created_at);

CREATE TABLE blocks (
  blocker_id TEXT NOT NULL,
  blocked_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id)
);

CREATE TABLE msg_reports (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  conv_id TEXT NOT NULL,
  reporter_id TEXT NOT NULL,
  reported_id TEXT NOT NULL,
  text_snapshot TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  handled INTEGER NOT NULL DEFAULT 0,
  UNIQUE (message_id, reporter_id)
);
