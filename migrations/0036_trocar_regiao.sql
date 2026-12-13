-- Trocar região: guarda só a data da última troca (milissegundos). 1 troca a cada 30 dias.
-- Só ACRESCENTA uma coluna; não altera nem apaga nada que já existe. Começa vazia para todos (vazia = pode trocar).
ALTER TABLE users ADD COLUMN region_changed_at INTEGER;
