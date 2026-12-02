-- Posts salvos para ler depois
CREATE TABLE IF NOT EXISTS saves (
  user_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, post_id)
);
CREATE INDEX IF NOT EXISTS idx_saves_user ON saves (user_id, created_at DESC);
