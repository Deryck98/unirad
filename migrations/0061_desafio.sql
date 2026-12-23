-- Desafio por link no quiz "Que exame é esse?" (só acrescenta: 3 tabelas, 2 índices e 1 coluna). Aplicar um comando por vez.
CREATE TABLE IF NOT EXISTS quiz_desafios (id TEXT PRIMARY KEY, dono_id TEXT NOT NULL, tipo TEXT NOT NULL, perguntas TEXT NOT NULL, max_pessoas INTEGER NOT NULL DEFAULT 2, criado_em INTEGER NOT NULL, expira_em INTEGER NOT NULL, fechado INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS quiz_desafio_jog (desafio_id TEXT NOT NULL, user_id TEXT NOT NULL, aceitou_em INTEGER NOT NULL, terminou_em INTEGER, pontos INTEGER NOT NULL DEFAULT 0, acertos INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (desafio_id, user_id));
CREATE TABLE IF NOT EXISTS quiz_desafio_resp (desafio_id TEXT NOT NULL, user_id TEXT NOT NULL, ordem INTEGER NOT NULL, escolha INTEGER NOT NULL, certo INTEGER NOT NULL, PRIMARY KEY (desafio_id, user_id, ordem));
CREATE INDEX IF NOT EXISTS idx_qd_dono ON quiz_desafios (dono_id, criado_em);
CREATE INDEX IF NOT EXISTS idx_qd_fecha ON quiz_desafios (fechado, expira_em);
ALTER TABLE quiz_placar ADD COLUMN sem_desafio INTEGER NOT NULL DEFAULT 0;
