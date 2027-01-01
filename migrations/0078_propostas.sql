-- Mural de propostas do Censo (só acrescenta).
-- censo_propostas: a pergunta e o pedido ao conselho. estado: ap (recebendo apoios), ok (virou votação), nao (não seguiu), den (fora do mural, 3 denúncias), x (apagada por quem propôs).
-- censo_apoiou: quem apoia cada proposta, para contar um apoio por pessoa. Nunca sai do servidor. region: de onde o apoio foi somado, para tirar do lugar certo.
-- censo_apoios: só a soma dos apoios por região do CRTR.
-- censo_prop_den: uma denúncia por pessoa por proposta.
CREATE TABLE IF NOT EXISTS censo_propostas (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, anon INTEGER NOT NULL DEFAULT 0, tema TEXT NOT NULL, par TEXT NOT NULL, q TEXT NOT NULL, pedido TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'ap', motivo TEXT, den INTEGER NOT NULL DEFAULT 0, post_id TEXT, criada_em INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_censo_propostas_estado ON censo_propostas (estado, criada_em);
CREATE INDEX IF NOT EXISTS idx_censo_propostas_user ON censo_propostas (user_id, criada_em);
CREATE TABLE IF NOT EXISTS censo_apoiou (user_id TEXT NOT NULL, prop_id TEXT NOT NULL, region INTEGER NOT NULL, PRIMARY KEY (user_id, prop_id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS censo_apoios (prop_id TEXT NOT NULL, region INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (prop_id, region)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS censo_prop_den (user_id TEXT NOT NULL, prop_id TEXT NOT NULL, motivo TEXT NOT NULL, PRIMARY KEY (user_id, prop_id)) WITHOUT ROWID;
