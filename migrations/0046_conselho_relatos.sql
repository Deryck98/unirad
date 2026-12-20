-- Relatos de problemas com o conselho (CONTER ou CRTR da região). Só acrescenta: tabela nova e índices.
-- Não guarda texto livre nem nome de ninguém; quem relatou nunca aparece.
CREATE TABLE IF NOT EXISTS council_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  council TEXT NOT NULL,
  topic TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_creports_council ON council_reports (council, topic);
CREATE INDEX IF NOT EXISTS idx_creports_user ON council_reports (user_id, created_at);
