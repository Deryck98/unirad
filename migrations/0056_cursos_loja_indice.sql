-- Loja do vendedor: cursos aprovados de uma pessoa (GET /api/cursos/loja/...). Só acrescenta um índice.
CREATE INDEX IF NOT EXISTS idx_cursos_user_estado ON cursos (user_id, estado);
