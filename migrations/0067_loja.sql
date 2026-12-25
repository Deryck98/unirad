-- Loja UniRad: produtos oficiais e quem desbloqueou o quê. O pagamento usa a tabela pedidos que já existe.
-- Só ACRESCENTA: 2 tabelas novas. Nada do que existe é alterado ou apagado.
CREATE TABLE IF NOT EXISTS loja_produtos (
  id               TEXT PRIMARY KEY,
  nome             TEXT NOT NULL,
  descricao        TEXT NOT NULL DEFAULT '',
  categoria        TEXT NOT NULL DEFAULT 'digital',
  centavos         INTEGER,
  ativo            INTEGER NOT NULL DEFAULT 0,
  conteudo         TEXT,
  amostra          TEXT,
  upgrade_de       TEXT,
  upgrade_centavos INTEGER,
  vendedor_id      TEXT,
  ordem            INTEGER NOT NULL DEFAULT 0,
  criado_em        INTEGER NOT NULL,
  atualizado_em    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS loja_compras (
  user_id    TEXT NOT NULL,
  produto_id TEXT NOT NULL,
  pedido_id  TEXT NOT NULL,
  criado_em  INTEGER NOT NULL,
  PRIMARY KEY (user_id, produto_id)
);
