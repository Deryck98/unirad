-- Aniversário (só acrescenta). Data opcional, que só a própria pessoa e o sistema leem.
-- nasc: AAAA-MM-DD. dia: MM-DD, para achar quem faz aniversário hoje sem percorrer a tabela.
CREATE TABLE IF NOT EXISTS aniversarios (user_id TEXT PRIMARY KEY, nasc TEXT NOT NULL, dia TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_aniversarios_dia ON aniversarios (dia);
