-- Alerta de vaga (dez/2026): encontrar quem ligou "Avisar de vagas" numa região sem varrer a tabela de pessoas.
-- Só acrescenta. Já aplicado na produção com aprovação do dono, em 21/12/2026.
CREATE INDEX IF NOT EXISTS idx_users_jobalert ON users (region, job_alert);
