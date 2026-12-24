-- Status para quem vende: botão de venda, etiqueta "Patrocinado" e onde o anúncio aparece. Só acrescenta.
-- anuncio_onde: vazio = não é anúncio; 'BR' = Brasil todo; ',19,14,' = só essas regiões do CRTR
ALTER TABLE stories ADD COLUMN anuncio_onde TEXT;
-- quantas vezes apareceu na fileira (aproximado, por amostra), para girar
ALTER TABLE stories ADD COLUMN anuncio_mostras INTEGER NOT NULL DEFAULT 0;
-- onde o Destaque do curso aparece: vazio = a sugestão (online e e-book: Brasil; presencial: região de quem vende)
ALTER TABLE cursos ADD COLUMN destaque_onde TEXT;
-- quem tocou no botão: 0 ou 1, na linha de "quem viu" que já existe
ALTER TABLE story_views ADD COLUMN toque INTEGER NOT NULL DEFAULT 0;
-- botão desligado pelo fundador para um vendedor
ALTER TABLE vendedores ADD COLUMN botao_off INTEGER NOT NULL DEFAULT 0;
-- uma denúncia do botão por pessoa em cada status (some junto com o status)
CREATE TABLE IF NOT EXISTS story_botao_den (story_id TEXT NOT NULL, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (story_id, user_id));
-- achar só os anúncios no ar, sem ler os outros status
CREATE INDEX IF NOT EXISTS idx_stories_anuncio ON stories (created_at) WHERE anuncio_onde IS NOT NULL;
