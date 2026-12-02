CREATE TABLE pw_resets (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER);
CREATE INDEX idx_pw_resets_user ON pw_resets(user_id);
CREATE TABLE pw_log (k TEXT NOT NULL, t INTEGER NOT NULL);
CREATE INDEX idx_pw_log ON pw_log(k, t);
ALTER TABLE users ADD COLUMN pw_requested_at INTEGER;
