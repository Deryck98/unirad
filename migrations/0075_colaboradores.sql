-- Colaborador na publicação. JÁ APLICADA na produção, comando por comando, com aprovação do dono. Não rodar de novo lá.
CREATE TABLE IF NOT EXISTS colaboradores (post_id TEXT NOT NULL, user_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendente', post_em INTEGER NOT NULL, criado_em INTEGER NOT NULL, respondido_em INTEGER, PRIMARY KEY (post_id, user_id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_colab_user ON colaboradores (user_id, status, post_em);
ALTER TABLE posts ADD COLUMN colab INTEGER NOT NULL DEFAULT 0;
