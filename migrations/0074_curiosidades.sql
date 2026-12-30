-- Curiosidades do "Você sabia?" cadastradas no Painel (só acrescenta). As do app continuam no próprio app.
-- grupo: historia, funciona, protecao, anatomia, tomo, dia ou profissao. imagem: chave da foto enviada, ou vazio.
CREATE TABLE IF NOT EXISTS curiosidades (id TEXT PRIMARY KEY, texto TEXT NOT NULL, grupo TEXT NOT NULL, imagem TEXT, ativo INTEGER NOT NULL DEFAULT 1, criado_em INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_curiosidades_ativo ON curiosidades (ativo, criado_em);
