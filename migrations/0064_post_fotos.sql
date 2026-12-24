-- Post com várias fotos: as fotos extras (a partir da 2ª), na ordem, numa lista (JSON). A capa continua na coluna image.
-- Só acrescenta: posts antigos ficam com NULL e não mudam.
ALTER TABLE posts ADD COLUMN fotos TEXT;
