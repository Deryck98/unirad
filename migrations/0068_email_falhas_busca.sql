-- Lote 11: confirmação de e-mail por link, registro de falhas do app e busca sem acento.
-- Só ACRESCENTA: 2 colunas novas (vazias) e 3 tabelas novas. Nada do que existe é apagado, renomeado ou muda de tipo.
-- O preenchimento dos dados antigos da busca está à parte, em 0069_busca_preenche.sql.

-- 1) Quando a pessoa confirmou o e-mail (vazio = ainda não confirmou; ninguém é bloqueado por isso)
ALTER TABLE users ADD COLUMN email_ok_at INTEGER;

-- 2) Links de confirmação: só o código embaralhado (hash); o link de verdade só existe no e-mail
CREATE TABLE IF NOT EXISTS email_links (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  email      TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER
);
CREATE INDEX IF NOT EXISTS idx_email_links_user ON email_links (user_id);
CREATE INDEX IF NOT EXISTS idx_email_links_exp ON email_links (expires_at);

-- 3) Falhas do app: sem pessoa, sem texto digitado. A mesma falha no mesmo dia só aumenta "n"
CREATE TABLE IF NOT EXISTS falhas (
  chave    TEXT PRIMARY KEY,
  tipo     TEXT NOT NULL,
  tela     TEXT NOT NULL,
  msg      TEXT NOT NULL,
  versao   TEXT NOT NULL,
  aparelho TEXT NOT NULL,
  n        INTEGER NOT NULL DEFAULT 1,
  primeira INTEGER NOT NULL,
  ultima   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_falhas_ultima ON falhas (ultima);

-- 4) Busca de pessoas sem acento: uma linha por palavra do nome (tipo n) e do local de trabalho (tipo l)
CREATE TABLE IF NOT EXISTS busca_pessoas (
  palavra TEXT NOT NULL,
  user_id TEXT NOT NULL,
  tipo    TEXT NOT NULL,
  PRIMARY KEY (palavra, user_id, tipo)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_busca_pessoas_user ON busca_pessoas (user_id, palavra);

-- 5) Texto do post sem acento e em minúsculas, só para a busca (vazio = a busca usa o texto original)
ALTER TABLE posts ADD COLUMN busca TEXT;
