-- DÚVIDA: a melhor resposta escolhida por quem perguntou (uma por dúvida). Só acrescenta.
-- user_id = quem respondeu com o nome; vazio quando a resposta é anônima (ou do UniRad): não conta para ninguém.
-- O tipo "duvida" usa a coluna posts.cat, que já existe e aceita qualquer texto: nenhuma coluna nova.
CREATE TABLE IF NOT EXISTS melhores (post_id TEXT PRIMARY KEY, comment_id TEXT NOT NULL, user_id TEXT, em INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_melhores_user ON melhores (user_id) WHERE user_id IS NOT NULL;
