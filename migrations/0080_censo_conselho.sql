-- Censo: "Leve ao seu CRTR", quadro de respostas dos conselhos (só acrescenta).
-- censo_oficio_enviou: quem tocou em "Já enviei", por tema, para contar um ofício por pessoa e avisar quando o conselho responder. Nunca sai do servidor. est 1 = estudante.
-- censo_oficio_soma: só a soma por região do CRTR e tema. Região 0 = estudantes, fora dos números.
-- censo_oficio_quadro: quadro público, preenchido só no Painel do fundador. orgao 0 = CONTER. Sem campo de texto livre: só órgão, tema, datas, protocolo e situação.
CREATE TABLE IF NOT EXISTS censo_oficio_enviou (user_id TEXT NOT NULL, tema TEXT NOT NULL, region INTEGER NOT NULL, est INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, tema)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_censo_oficio_enviou_region ON censo_oficio_enviou (region);
CREATE TABLE IF NOT EXISTS censo_oficio_soma (region INTEGER NOT NULL, tema TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (region, tema)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS censo_oficio_quadro (id TEXT PRIMARY KEY, orgao INTEGER NOT NULL, tema TEXT NOT NULL, enviado TEXT NOT NULL, protocolo TEXT NOT NULL DEFAULT '', situacao TEXT NOT NULL DEFAULT 'env', respondido TEXT NOT NULL DEFAULT '', mudou_em INTEGER NOT NULL) WITHOUT ROWID;
