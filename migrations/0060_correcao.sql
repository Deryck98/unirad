-- "Pedir correção" completo: pedido com motivo, prazo de 7 dias contado de quando a pessoa VIU o cartão,
-- lembretes nos dias 3 e 6 e conta limitada no 7º dia. Só acrescenta (tabela, índices e uma coluna nova em users).
CREATE TABLE IF NOT EXISTS correcoes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  tipo TEXT NOT NULL,
  motivo TEXT NOT NULL,
  nota TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'aberto',
  pedido_por TEXT,
  pedido_em INTEGER NOT NULL,
  visto_em INTEGER,
  prazo_em INTEGER,
  passo INTEGER NOT NULL DEFAULT 0,
  proximo_em INTEGER,
  selo_antes INTEGER NOT NULL DEFAULT 0,
  antes TEXT,
  depois TEXT,
  corrigido_em INTEGER,
  fechado_em INTEGER
);
CREATE INDEX IF NOT EXISTS idx_corr_user ON correcoes (user_id, estado);
CREATE INDEX IF NOT EXISTS idx_corr_prox ON correcoes (estado, proximo_em);
ALTER TABLE users ADD COLUMN corr_ate INTEGER;
