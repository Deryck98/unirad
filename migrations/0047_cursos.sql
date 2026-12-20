-- UniRad Cursos, fase 1: vitrine de cursos (a compra é por link externo; o UniRad não cobra nem hospeda curso),
-- cliques no "Ver curso", selo "Vendedor conferido" e plano Destaque (ativado à mão pelo fundador, sem cobrança).
-- Só acrescenta: três tabelas novas e índices. Nada existente muda.
CREATE TABLE IF NOT EXISTS cursos (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  user_id TEXT NOT NULL,
  titulo TEXT NOT NULL,
  descricao TEXT NOT NULL,
  imagem TEXT,
  modalidade TEXT NOT NULL,
  preco INTEGER,
  link TEXT NOT NULL,
  cidade TEXT,
  estado TEXT NOT NULL DEFAULT 'analise',
  motivo TEXT,
  cliques INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cursos_slug ON cursos (slug);
CREATE INDEX IF NOT EXISTS idx_cursos_estado ON cursos (estado, updated_at);
CREATE INDEX IF NOT EXISTS idx_cursos_user ON cursos (user_id, created_at);
CREATE TABLE IF NOT EXISTS curso_cliques (
  curso_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (curso_id, user_id)
);
CREATE TABLE IF NOT EXISTS vendedores (
  user_id TEXT PRIMARY KEY,
  conferido_at INTEGER,
  destaque_ate INTEGER,
  gratis_usado INTEGER NOT NULL DEFAULT 0
);
