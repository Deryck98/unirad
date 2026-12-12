-- Só ÍNDICES, para o banco ler menos linhas. Não cria, altera nem apaga nenhuma tabela, coluna ou dado.
-- IF NOT EXISTS: rodar duas vezes não faz nada. Para desfazer: DROP INDEX <nome> (também não mexe nos dados).
CREATE INDEX IF NOT EXISTS idx_notif_unread ON notifications (user_id, read);
CREATE INDEX IF NOT EXISTS idx_posts_user ON posts (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pw_log_t ON pw_log (t);
CREATE INDEX IF NOT EXISTS idx_users_admin ON users (is_admin);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notif_ref ON notifications (ref);
