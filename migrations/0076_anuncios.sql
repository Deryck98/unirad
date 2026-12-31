-- Patrocinado (anúncios). JÁ APLICADA na produção, comando por comando, com aprovação do dono. Não rodar de novo lá.
CREATE TABLE IF NOT EXISTS anuncios (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  tipo         TEXT NOT NULL,
  alvo         TEXT NOT NULL,
  botao        TEXT NOT NULL,
  destino      TEXT,
  onde         TEXT NOT NULL,
  estado       TEXT NOT NULL DEFAULT 'fila',
  motivo       TEXT,
  criado_em    INTEGER NOT NULL,
  decidido_em  INTEGER
);
CREATE INDEX IF NOT EXISTS idx_anuncios_estado ON anuncios (estado, criado_em);
CREATE INDEX IF NOT EXISTS idx_anuncios_dono ON anuncios (user_id, criado_em);
CREATE TABLE IF NOT EXISTS anuncio_dias (
  anuncio_id  TEXT NOT NULL,
  dia         INTEGER NOT NULL,
  vistas      INTEGER NOT NULL DEFAULT 0,
  toques      INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (anuncio_id, dia)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS anuncio_pessoas (
  user_id  TEXT PRIMARY KEY,
  dia      INTEGER NOT NULL DEFAULT 0,
  vistos   TEXT NOT NULL DEFAULT '[]',
  ocultos  TEXT NOT NULL DEFAULT '[]'
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS anuncio_denuncias (
  anuncio_id  TEXT NOT NULL,
  user_id     TEXT NOT NULL,
  criado_em   INTEGER NOT NULL,
  PRIMARY KEY (anuncio_id, user_id)
) WITHOUT ROWID;
