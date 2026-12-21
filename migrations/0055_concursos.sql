-- Concursos: o tipo usa a coluna cat ('concursos'); nome, órgão, vagas, prazo e link do edital ficam juntos aqui (JSON).
-- Aplicado na produção com aprovação do dono, um comando por vez.
ALTER TABLE posts ADD COLUMN concurso TEXT;
-- Listas de Vagas e de Concursos da região sem ler todos os posts.
CREATE INDEX IF NOT EXISTS idx_posts_cat ON posts (cat, region, created_at);
