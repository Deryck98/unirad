-- PR 7b: votos das enquetes do status (um por pessoa por status; pode trocar). Só acrescenta.
-- Aplicada na produção em 2026-12-20 com aprovação do dono.
CREATE TABLE IF NOT EXISTS story_votes (story_id TEXT NOT NULL, user_id TEXT NOT NULL, opt INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (story_id, user_id));
