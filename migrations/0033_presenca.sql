-- Status de presença: cada pessoa escolhe se mostra quando está online. Começa DESLIGADO para todos.
ALTER TABLE users ADD COLUMN show_presence INTEGER NOT NULL DEFAULT 0;
