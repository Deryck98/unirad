-- Estudantes de radiologia entram pelo número da matrícula (sem CRTR).
-- Só ACRESCENTA: 4 colunas novas (vazias para quem já está cadastrado) e 2 índices. Nada é apagado nem alterado.
-- O estudante é marcado pelo campo role = 'Estudante de Radiologia' (coluna que já existe).
ALTER TABLE users ADD COLUMN est_mat TEXT;      -- número da matrícula: sigilo, só o Painel do fundador vê
ALTER TABLE users ADD COLUMN est_school TEXT;   -- escola ou faculdade
ALTER TABLE users ADD COLUMN est_course TEXT;   -- curso (opcional)
ALTER TABLE users ADD COLUMN est_ok_at INTEGER; -- quando o fundador tocou em "Ok, pode ficar"
-- achar matrícula repetida sem ler a tabela inteira (só guarda as linhas de estudante)
CREATE INDEX IF NOT EXISTS idx_users_est_mat ON users (est_mat) WHERE est_mat IS NOT NULL;
-- quadro "Estudantes novos" do Painel (só guarda os estudantes ainda não olhados)
CREATE INDEX IF NOT EXISTS idx_users_est_new ON users (created_at) WHERE role = 'Estudante de Radiologia' AND est_ok_at IS NULL;
