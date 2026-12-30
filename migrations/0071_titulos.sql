-- TÍTULOS E COLEÇÃO. Só acrescenta. Aplicar um comando por vez.
-- titulos: uma linha por título ganho (ganho_em) ou contado (n). Linhas de controle: "_base" (a pessoa já foi conferida uma vez,
-- sem festa) e "_sabe" (último dia em que compartilhou o "Você sabia?"). O que a pessoa faz como anônima nunca entra aqui.
CREATE TABLE IF NOT EXISTS titulos (user_id TEXT NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, ganho_em INTEGER, PRIMARY KEY (user_id, id)) WITHOUT ROWID;
-- users.titulo: o título escolhido para aparecer ao lado do nome (vazio = nenhum). Não aceita IF NOT EXISTS: conferir antes se já existe.
ALTER TABLE users ADD COLUMN titulo TEXT;
