-- PROPOSTA (Fase 1). NÃO APLICADA em lugar nenhum além da leitura. Só vira migração depois da aprovação do dono.
-- Só ACRESCENTA. Nada é alterado, apagado ou renomeado.
--
-- O que JÁ EXISTE na produção (conferido só com leitura):
--   users.last_seen      (migração 0014): horário do último uso do app, gravado hoje a cada 2 minutos de uso.
--   users.show_presence  (migração 0033): a chave "Mostrar quando estou online". Foi criada DESLIGADA para todos;
--                        hoje 40 de 678 contas ligaram.
-- Por isso NÃO precisa de tabela nova de presença: o horário e a chave já estão no cadastro.

-- 1) Necessária só na opção "perguntar uma vez" (ver LEIA.md, pergunta 1):
--    guarda se a pessoa já respondeu ao convite "Mostrar quando estou online?", para não perguntar de novo
--    em outro aparelho. 0 = ainda não perguntado; 1 = já respondeu (ligou ou não).
ALTER TABLE users ADD COLUMN presenca_perguntada INTEGER NOT NULL DEFAULT 0;

-- 2) OPCIONAL e NÃO recomendado agora: índice para o Painel contar sem ler o cadastro inteiro.
--    Cada gravação do "último uso" passaria a custar 2 gravações em vez de 1 (regra do Cloudflare).
--    Com 5.000 pessoas: economiza ~6 milhões de leituras por mês, mas gasta ~360 mil gravações a mais.
--    Gravação é a parte escassa da cota (50 milhões) e custa 1.000 vezes mais que leitura. Fica para depois, se precisar.
-- CREATE INDEX IF NOT EXISTS idx_users_last_seen ON users (last_seen);

-- Consulta proposta para os 3 números do Painel (1 leitura do cadastro por atualização, guardada 60 s no servidor).
-- ?1 = agora − 6 min (5 min de atividade + 1 min de folga), ?2 = meia-noite de hoje em Manaus (UTC−4), ?3 = agora − 24 h
-- SELECT COALESCE(SUM(last_seen > ?1), 0) AS online,
--        COALESCE(SUM(last_seen >= ?2), 0) AS hoje,
--        COALESCE(SUM(last_seen > ?3), 0) AS h24
--   FROM users WHERE suspended = 0;

-- Gravação do último uso (já existe; muda só o intervalo de 2 para 5 minutos, sem migração).
-- Usa a chave do cadastro (users.id): 1 leitura + 1 gravação.
-- UPDATE users SET last_seen = ? WHERE id = ?;
