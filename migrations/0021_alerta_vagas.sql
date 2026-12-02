-- Alerta de vagas: avisar quando sair vaga nova na região da pessoa
ALTER TABLE users ADD COLUMN job_alert INTEGER NOT NULL DEFAULT 0;
