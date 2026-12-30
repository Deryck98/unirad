-- Termômetro do plantão (só acrescenta).
-- plantao_votou: quem já votou no dia (nunca em quê). Também conta os dias do título "Sobrevivente de plantão".
-- plantao_soma: só a soma de cada resposta por região e dia, sem ligação com ninguém.
CREATE TABLE IF NOT EXISTS plantao_votou (user_id TEXT NOT NULL, dia TEXT NOT NULL, PRIMARY KEY (user_id, dia)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS plantao_soma (dia TEXT NOT NULL, region INTEGER NOT NULL, v INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (dia, region, v)) WITHOUT ROWID;
