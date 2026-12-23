-- Pedidos de mensagem no chat: só acrescenta uma coluna. As conversas que já existem ficam normais (0).
-- 0 = conversa normal; 1 = pedido esperando user_a aceitar; 2 = pedido esperando user_b aceitar.
ALTER TABLE convs ADD COLUMN pedido INTEGER NOT NULL DEFAULT 0;
