-- PROPOSTA (Fase 1). NÃO APLICADA EM LUGAR NENHUM. Fica em previas/ de propósito, fora da pasta migrations/,
-- para nenhum comando aplicar sem querer. Só vira migrations/0040_gostos.sql depois da aprovação do dono.
-- Só ACRESCENTA: 2 tabelas novas, 2 colunas novas em users (com valor padrão) e 1 índice. Nada é alterado ou apagado.
-- Para desfazer (se um dia precisar): apagar as 2 tabelas novas; as 2 colunas ficam paradas, sem efeito.

-- Gostos escolhidos: 1 linha por item escolhido (no máximo 15 por pessoa: 5 hobbies, 5 músicas, 5 séries e filmes).
-- item = código curto de uma lista fechada do app (ex.: 'futebol', 'rock', 'suspense'); ninguém digita texto.
-- O grupo (hobby, música, série/filme) sai do próprio código, então não precisa de coluna.
CREATE TABLE IF NOT EXISTS gostos (
  user_id TEXT NOT NULL,
  item    TEXT NOT NULL,
  region  INTEGER NOT NULL,          -- cópia da região da pessoa (CRTR; estudante: onde estuda). Trocar de região atualiza estas linhas.
  PRIMARY KEY (user_id, item)        -- abrir um perfil: lê só os itens daquela pessoa (até 15 linhas)
) WITHOUT ROWID;
-- "quem mais da minha região gosta de futebol?": usado só ao recalcular as sugestões (no máximo a cada 12 horas por pessoa).
-- Lê todos da mesma região e no máximo 40 de outras regiões por gosto: a conta fica barata mesmo com muita gente.
CREATE INDEX IF NOT EXISTS idx_gostos_item ON gostos (item, region, user_id);

-- As duas chaves (ligadas para quem já existe e para quem entrar; quem não escolher gostos não aparece em nada).
ALTER TABLE users ADD COLUMN gostos_mostrar INTEGER NOT NULL DEFAULT 1;  -- 0: no perfil, os outros só veem o que têm em comum
ALTER TABLE users ADD COLUMN gostos_sugerir INTEGER NOT NULL DEFAULT 1;  -- 0: não aparece em "Pessoas em comum" de ninguém

-- Resultado guardado de "Pessoas em comum": 1 linha por pessoa, com até 10 sugestões.
-- O Início lê só esta linha. Refaz a conta quando passou de 12 horas ou quando a pessoa muda os gostos
-- (salvar os gostos apaga a linha).
CREATE TABLE IF NOT EXISTS gostos_sugestoes (
  user_id  TEXT PRIMARY KEY,
  lista    TEXT NOT NULL,            -- [{"id":"...","p":11,"m":["futebol","sertanejo"],"r":1}]  (p = pontos, r = mesma região)
  feito_em INTEGER NOT NULL          -- ms
) WITHOUT ROWID;
