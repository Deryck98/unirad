-- Mural de atrasos, fase 1: o relato aponta para um local da lista (e, se quiser, a empresa terceirizada).
-- Só acrescenta: colunas novas vazias, uma tabela nova e índices. Nada existente muda.
ALTER TABLE delays ADD COLUMN place_id TEXT;
ALTER TABLE delays ADD COLUMN company_id TEXT;
ALTER TABLE places ADD COLUMN merged_into TEXT;
ALTER TABLE companies ADD COLUMN merged_into TEXT;
CREATE INDEX IF NOT EXISTS idx_delays_place ON delays (place_id);
CREATE INDEX IF NOT EXISTS idx_delays_company ON delays (company_id);
CREATE TABLE IF NOT EXISTS place_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  region INTEGER NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pend',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_place_req_status ON place_requests (status, created_at);
