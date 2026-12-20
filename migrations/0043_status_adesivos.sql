-- PR 7a: o status publicado guarda a legenda e os adesivos (texto e enquete) com posição,
-- tamanho, giro e ordem em proporção da tela. Só acrescenta colunas; nada é alterado nem apagado.
ALTER TABLE stories ADD COLUMN caption TEXT NOT NULL DEFAULT '';
ALTER TABLE stories ADD COLUMN stickers TEXT;
