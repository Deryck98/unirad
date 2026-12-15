-- Posts agendados (benefício dos planos). Só ACRESCENTA: 1 tabela nova e 2 índices.
-- Nenhuma linha que já existe é alterada ou apagada.
-- Cada linha é um post que ainda vai sair. Quando o post sai (ou é cancelado), a linha é apagada:
-- a tabela guarda no máximo 10 linhas por pessoa.

CREATE TABLE IF NOT EXISTS agendados (
  id         TEXT PRIMARY KEY,   -- vira o id do post quando ele sai (nunca sai duas vezes)
  user_id    TEXT NOT NULL,
  quando     INTEGER NOT NULL,   -- ms (UTC) do horário marcado
  dados      TEXT NOT NULL,      -- o post como seria enviado agora (texto, tipo, foto, enquete, anônimo...)
  created_at INTEGER NOT NULL
);
-- o servidor procura, a cada 10 minutos, só o que já chegou na hora
CREATE INDEX IF NOT EXISTS idx_agendados_quando ON agendados (quando);
-- a lista "Posts agendados" e o limite de 10 por pessoa
CREATE INDEX IF NOT EXISTS idx_agendados_user ON agendados (user_id, quando);
