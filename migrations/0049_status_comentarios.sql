-- Comentários no status (somem junto com o status, em 24 h). Só acrescenta: tabela e índice novos.
CREATE TABLE IF NOT EXISTS story_comments (
  id         TEXT PRIMARY KEY,
  story_id   TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  text       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_story_comments_story ON story_comments (story_id, created_at);
