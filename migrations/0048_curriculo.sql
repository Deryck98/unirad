-- Plano Plus: currículo digital (unirad.app.br/cv/NOME) e o contador de visitas, que só o dono vê.
-- Só ACRESCENTA: 1 tabela nova e 1 índice. Nada existente muda.
-- mostrar: JSON com o que a pessoa marcou como público (foto, região, bio e cada linha de formação e de local de trabalho).
CREATE TABLE IF NOT EXISTS curriculos (
  user_id       TEXT PRIMARY KEY,
  slug          TEXT NOT NULL,
  mostrar       TEXT NOT NULL DEFAULT '{}',
  visitas       INTEGER NOT NULL DEFAULT 0,
  criado_em     INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_curriculos_slug ON curriculos (slug);
