-- Censo da Radiologia: votações com resultado por região do CRTR (só acrescenta).
-- censo_votacoes: cada votação aberta pela conta oficial (a pergunta é o texto da publicação), com o tema e o que será pedido ao conselho. fim 0 = sem prazo.
-- censo_votou: quem já votou em cada votação. NUNCA em quê: a resposta não é guardada junto da pessoa. 'censo' = já participou do Censo.
-- censo_soma: só a soma de cada resposta por região. Região 0 = estudantes, que ficam numa linha separada.
CREATE TABLE IF NOT EXISTS censo_votacoes (post_id TEXT PRIMARY KEY, tipo TEXT NOT NULL, tema TEXT NOT NULL, pedido TEXT NOT NULL, opcoes TEXT NOT NULL, crtr INTEGER NOT NULL DEFAULT 0, censo INTEGER NOT NULL DEFAULT 1, fim INTEGER NOT NULL DEFAULT 0, criada_em INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS censo_votou (user_id TEXT NOT NULL, post_id TEXT NOT NULL, PRIMARY KEY (user_id, post_id)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS censo_soma (post_id TEXT NOT NULL, region INTEGER NOT NULL, opt INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (post_id, region, opt)) WITHOUT ROWID;
