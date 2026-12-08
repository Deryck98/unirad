-- Links no perfil (como no Instagram): até 3 links por pessoa, guardados como texto JSON [{"url": "...", "title": "..."}].
-- Só ACRESCENTA uma coluna; não altera nem apaga nada que já existe. Começa vazia para todos.
ALTER TABLE users ADD COLUMN links TEXT NOT NULL DEFAULT '';
