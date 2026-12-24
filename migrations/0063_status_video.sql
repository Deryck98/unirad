-- Vídeo no status: só acrescenta. Status de foto ou texto ficam como estão (video vazio).
ALTER TABLE stories ADD COLUMN video TEXT;
ALTER TABLE stories ADD COLUMN video_seg INTEGER;
-- vídeos enviados: conta os 3 por dia e garante a limpeza (linhas com mais de 2 dias são apagadas pela rotina)
CREATE TABLE IF NOT EXISTS story_videos (key TEXT PRIMARY KEY, user_id TEXT NOT NULL, bytes INTEGER NOT NULL, seg INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_story_videos_user ON story_videos (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_story_videos_time ON story_videos (created_at);
