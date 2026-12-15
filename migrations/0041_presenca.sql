-- Presença online: convite "Mostrar quando estou online?" uma única vez.
-- AINDA NÃO APLICADA NA PRODUÇÃO: aplicar arquivo por arquivo, só depois do "pode criar" do dono. Nunca pelo migrate:remote.
-- Só ACRESCENTA 1 coluna (com valor padrão). Nada é alterado ou apagado.
-- 0 = ainda não viu o convite; 1 = já viu (ativou, disse "Agora não" ou fechou).
-- Quem já ligou a chave (show_presence = 1) não vê o convite. Contas novas já nascem com a chave ligada e sem convite.
ALTER TABLE users ADD COLUMN presenca_perguntada INTEGER NOT NULL DEFAULT 0;
