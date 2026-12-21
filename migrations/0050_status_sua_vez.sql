-- "Sua vez" (corrente de status): o modelo (a pergunta) e, em cada status que entrou na corrente, o id do modelo.
-- Só acrescenta: tabela, coluna e índice novos.
CREATE TABLE IF NOT EXISTS story_modelos (
  id         TEXT PRIMARY KEY,
  story_id   TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  pergunta   TEXT NOT NULL,
  fixo       INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
ALTER TABLE stories ADD COLUMN modelo_id TEXT;
CREATE INDEX IF NOT EXISTS idx_stories_modelo ON stories (modelo_id, created_at);
