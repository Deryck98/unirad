-- Chat fase 2: foto, resposta, perfil compartilhado e reações
ALTER TABLE messages ADD COLUMN image TEXT;
ALTER TABLE messages ADD COLUMN reply_to TEXT;
ALTER TABLE messages ADD COLUMN kind TEXT;
ALTER TABLE messages ADD COLUMN ref TEXT;
CREATE TABLE msg_reactions (
  message_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id)
);
CREATE INDEX idx_react_msg ON msg_reactions (message_id);
