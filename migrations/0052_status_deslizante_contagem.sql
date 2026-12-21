-- Deslizante de emoji e contagem regressiva no status (Fase 6). Só acrescenta: 2 tabelas novas e índices. Nada existente muda.
-- Deslizante: uma resposta por pessoa por status (pode trocar). valor 0 a 100. anon = 1: o dono vê a resposta sem o nome.
CREATE TABLE IF NOT EXISTS story_deslizes (
  story_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  valor INTEGER NOT NULL,
  anon INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (story_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_story_deslizes_user ON story_deslizes (user_id);
-- Contagem regressiva: quem pediu aviso. A linha sai quando o aviso é dado (ou quando o dono apaga o status).
-- evento e dono ficam aqui porque o status vence em 24 h e a contagem pode ir até 90 dias.
CREATE TABLE IF NOT EXISTS story_contagem_avisos (
  story_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  quando INTEGER NOT NULL,
  evento TEXT NOT NULL,
  dono_id TEXT NOT NULL,
  dono_anon INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (story_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_story_contagem_quando ON story_contagem_avisos (quando);
CREATE INDEX IF NOT EXISTS idx_story_contagem_user ON story_contagem_avisos (user_id);
