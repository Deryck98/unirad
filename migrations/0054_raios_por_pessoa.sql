-- Seu 2026 no UniRad (dez/2026): contar os raios que a pessoa deu sem ler a tabela de raios inteira.
-- Só acrescenta. Já aplicado na produção com aprovação do dono, em 21/12/2026.
CREATE INDEX IF NOT EXISTS idx_likes_user ON likes (user_id);
