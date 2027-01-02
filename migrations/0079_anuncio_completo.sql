-- Anúncio completo: reações, comentários, salvar e compartilhar no anúncio. Só acrescenta. Na produção, só com aprovação do dono, um comando por vez.
-- anuncios.sem_com: 1 = quem anuncia desligou os comentários. Anúncio que já existe fica com 0 (comentários ligados).
ALTER TABLE anuncios ADD COLUMN sem_com INTEGER NOT NULL DEFAULT 0;
-- comments.tirado_por: comentário removido de um anúncio. 'anuncio' = por quem anuncia; 'unirad' = pelo fundador; vazio = no ar.
ALTER TABLE comments ADD COLUMN tirado_por TEXT;
-- quantas pessoas salvaram cada anúncio (Painel do anunciante). Sem ele, a conta leria a tabela inteira.
CREATE INDEX IF NOT EXISTS idx_saves_post ON saves (post_id);
