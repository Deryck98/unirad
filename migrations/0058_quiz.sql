-- Quiz "Que exame é esse?" (só acrescenta: 3 tabelas novas e 3 índices). Aplicar um comando por vez.
CREATE TABLE IF NOT EXISTS quiz_perguntas (id TEXT PRIMARY KEY, img TEXT NOT NULL, ops TEXT NOT NULL, certa INTEGER NOT NULL, explica TEXT NOT NULL, fonte TEXT NOT NULL, licenca TEXT NOT NULL, credito TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1, criada_em INTEGER NOT NULL, criada_por TEXT);
CREATE TABLE IF NOT EXISTS quiz_respostas (user_id TEXT NOT NULL, dia TEXT NOT NULL, ordem INTEGER NOT NULL, pergunta_id TEXT NOT NULL, escolha INTEGER NOT NULL, certo INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user_id, dia, ordem));
CREATE TABLE IF NOT EXISTS quiz_placar (user_id TEXT PRIMARY KEY, seq INTEGER NOT NULL DEFAULT 0, recorde INTEGER NOT NULL DEFAULT 0, ultimo_dia TEXT, semana TEXT, pts_semana INTEGER NOT NULL DEFAULT 0, acertos INTEGER NOT NULL DEFAULT 0, pontos INTEGER NOT NULL DEFAULT 0, region INTEGER, esconder INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_quiz_rank ON quiz_placar (semana, pts_semana DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_rank_reg ON quiz_placar (semana, region, pts_semana DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_lembrete ON quiz_placar (ultimo_dia, seq);
