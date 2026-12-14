-- Selo verde (planos Básico e Plus), Cortesia UniRad e controle de vencimento. Sem cobrança nesta etapa.
-- Só ACRESCENTA: 2 tabelas novas, 3 colunas novas em users (vazias para todo mundo) e 4 índices.
-- Nenhuma linha que já existe é alterada ou apagada.

-- Situação de cada pessoa em cada produto: 1 linha por pessoa por produto (nunca 1 linha por evento).
-- produto: 'selo' agora; depois 'curso' (vendedor de curso) usa a mesma tabela.
CREATE TABLE IF NOT EXISTS assinaturas (
  user_id       TEXT NOT NULL,
  produto       TEXT NOT NULL,
  plano         TEXT NOT NULL,       -- 'basico', 'plus', 'cortesia'
  vence_em      INTEGER,             -- ms; vazio = sem vencimento (Cortesia)
  base          TEXT,                -- plano para onde volta quando este vence (Cortesia que subiu para o Plus)
  gratis_em     INTEGER,             -- quando usou o mês grátis; preenchido = não ganha outro
  avisado       TEXT,                -- último aviso de vencimento já mandado: v5, v0 ou vx
  criado_em     INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL,
  PRIMARY KEY (user_id, produto)
);
CREATE INDEX IF NOT EXISTS idx_assin_vence ON assinaturas (produto, vence_em);

-- Pedidos (Pix manual no futuro): 1 linha por pagamento. O id é o código curto do Pix, ex.: UR-4F7K.
CREATE TABLE IF NOT EXISTS pedidos (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL,
  produto       TEXT NOT NULL,
  plano         TEXT NOT NULL,
  meses         INTEGER NOT NULL DEFAULT 1,
  centavos      INTEGER NOT NULL DEFAULT 0,  -- preço copiado no pedido: mudar o preço depois não muda pedidos antigos
  gratis        INTEGER NOT NULL DEFAULT 0,  -- 1 = mês grátis
  pagador       TEXT,                        -- nome de quem pagou, se for outra pessoa
  situacao      TEXT NOT NULL DEFAULT 'aguardando', -- aguardando | ativado | recusado
  criado_em     INTEGER NOT NULL,
  resolvido_em  INTEGER,
  resolvido_por TEXT
);
CREATE INDEX IF NOT EXISTS idx_pedidos_sit ON pedidos (situacao, criado_em);
CREATE INDEX IF NOT EXISTS idx_pedidos_user ON pedidos (user_id, criado_em);

-- Cópia rápida no usuário, para o feed mostrar o selo verde sem ler outra tabela.
ALTER TABLE users ADD COLUMN selo_ate INTEGER;   -- ms: fim do plano pago; vazio = sem plano pago (a Cortesia não tem data)
ALTER TABLE users ADD COLUMN selo_plano TEXT;    -- 'basico' ou 'plus' (plano pago atual)
ALTER TABLE users ADD COLUMN cortesia INTEGER;   -- 1 = marcada pelo fundador (pode resgatar); 2 = resgatada (selo verde do Básico, sem vencimento)
CREATE INDEX IF NOT EXISTS idx_users_cortesia ON users (cortesia) WHERE cortesia IS NOT NULL;
