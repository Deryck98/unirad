-- Perfil: fixar até 3 posts e visualizações (uma por pessoa em cada post, só nos primeiros 30 dias do post).
-- Só acrescenta. O fixado de hoje (users.pinned_post_id) continua onde está e vira o 1º: nada é copiado.
ALTER TABLE posts ADD COLUMN fixado_em INTEGER;
CREATE INDEX IF NOT EXISTS idx_posts_fixado ON posts (user_id, fixado_em) WHERE fixado_em IS NOT NULL;
ALTER TABLE posts ADD COLUMN vistas INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS post_vistas (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  em INTEGER NOT NULL,
  PRIMARY KEY (post_id, user_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_post_vistas_em ON post_vistas (em);
