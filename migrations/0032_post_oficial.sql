-- Publicações oficiais: o fundador posta como "UniRad" (marca do app), não como pessoa.
ALTER TABLE posts ADD COLUMN official INTEGER NOT NULL DEFAULT 0;
