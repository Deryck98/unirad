-- Quiz: perguntas só de texto, tema, enunciado e chave para achar perguntas repetidas na importação.
-- Só acrescenta colunas e um índice. As perguntas que já existem ficam como "img" (com radiografia).
ALTER TABLE quiz_perguntas ADD COLUMN tipo TEXT NOT NULL DEFAULT 'img';
ALTER TABLE quiz_perguntas ADD COLUMN tema TEXT;
ALTER TABLE quiz_perguntas ADD COLUMN enunciado TEXT;
ALTER TABLE quiz_perguntas ADD COLUMN chave TEXT;
CREATE INDEX IF NOT EXISTS idx_quiz_chave ON quiz_perguntas (chave);
