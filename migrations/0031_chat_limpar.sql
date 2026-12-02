-- Excluir conversa só para mim (como no Instagram): guarda desde quando cada lado enxerga
ALTER TABLE convs ADD COLUMN a_clear INTEGER NOT NULL DEFAULT 0;
ALTER TABLE convs ADD COLUMN b_clear INTEGER NOT NULL DEFAULT 0;
