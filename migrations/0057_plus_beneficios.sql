-- Plano Plus: resumo e "Disponível para o mercado" no currículo, pedidos de contato ("Tenho interesse")
-- e turbinar 1 post por mês. Só ACRESCENTA: 2 colunas em curriculos, 1 tabela nova, 1 coluna em posts e 2 índices.
-- Nada existente muda. Sem esta migração o app continua funcionando como antes (as funções novas avisam "em breve").
ALTER TABLE curriculos ADD COLUMN resumo TEXT;
ALTER TABLE curriculos ADD COLUMN disponivel INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS cv_interesses (
  id         TEXT PRIMARY KEY,
  dono_id    TEXT NOT NULL,
  de_user_id TEXT,
  nome       TEXT,
  contato    TEXT,
  msg        TEXT NOT NULL,
  situacao   INTEGER NOT NULL DEFAULT 0,
  criado_em  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cvint_dono ON cv_interesses (dono_id, criado_em);
ALTER TABLE posts ADD COLUMN turbo_ate INTEGER;
CREATE INDEX IF NOT EXISTS idx_posts_turbo ON posts (turbo_ate) WHERE turbo_ate IS NOT NULL;
-- Plus para quem vende curso: turbinar curso (24 h no topo da aba Cursos) e o preço cheio do Destaque quando teve desconto do Plus
ALTER TABLE cursos ADD COLUMN turbo_ate INTEGER;
CREATE INDEX IF NOT EXISTS idx_cursos_turbo ON cursos (turbo_ate) WHERE turbo_ate IS NOT NULL;
ALTER TABLE pedidos ADD COLUMN cheio INTEGER;
ALTER TABLE cursos ADD COLUMN turbo_ate INTEGER;
CREATE INDEX IF NOT EXISTS idx_cursos_turbo ON cursos (turbo_ate) WHERE turbo_ate IS NOT NULL;
ALTER TABLE pedidos ADD COLUMN cheio INTEGER;
