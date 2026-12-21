-- Caixinha de perguntas no status (Fase 2). Só acrescenta: tabela nova e índices. Nada existente muda.
-- estado: 0 nova, 1 respondida, 2 ignorada. Quem perguntou só o dono do status vê.
CREATE TABLE IF NOT EXISTS story_perguntas (
  id TEXT PRIMARY KEY,
  story_id TEXT NOT NULL,
  dono_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  texto TEXT NOT NULL,
  estado INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_story_perguntas_story ON story_perguntas (story_id, created_at);
CREATE INDEX IF NOT EXISTS idx_story_perguntas_user ON story_perguntas (user_id, story_id);
