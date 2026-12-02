-- Silenciar conversa (cada lado tem o seu)
ALTER TABLE convs ADD COLUMN a_mute INTEGER NOT NULL DEFAULT 0;
ALTER TABLE convs ADD COLUMN b_mute INTEGER NOT NULL DEFAULT 0;
