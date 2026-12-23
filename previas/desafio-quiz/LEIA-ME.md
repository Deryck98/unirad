# Prévia: Desafio por link no quiz (SÓ PRÉVIA, nada construído)

Telas desenhadas (iPhone 13, claro e escuro), com nomes inventados ("Marina Exemplo", "Júlio Exemplo"). O selo "PRÉVIA" fica no canto.
Este ramo não muda o app, a versão nem o banco.

| Tela | O que mostra |
|---|---|
| d01 | Fim do quiz com o botão "Desafiar" |
| d02 e d03 | Escolha entre "1 contra 1" e "Grupo (até 5)" |
| d04 | O link `unirad.app.br/desafio/<código>` (sorteado, difícil de adivinhar), com WhatsApp, Instagram, Chat UniRad e Mais |
| d05 | Quem já tem conta: "Marina Exemplo te desafiou", com Aceitar e jogar |
| d06 | Quem não tem conta: o convite e "Criar conta e jogar" |
| d07 | O jogo: as MESMAS 5 perguntas para todos, prazo de 24 h |
| d08 e d09 | Placar final do 1 contra 1 e do grupo |
| d10 | Sino com "te desafiou", "sua vez" e "saiu o resultado" |
| d11 | Configuração "Não aceitar desafios" |

## Regras
- Limite de 5 desafios criados por pessoa por dia.
- O nome só aparece para quem tem perfil público e não escondeu o nome. Os outros aparecem como "Colega anônimo".
- Publicação anônima nunca revela quem é.
- Quem marcar "Não aceitar desafios" não pode ser desafiado, e o link mostra que a pessoa não participa.
- O link vence em 24 h. Depois disso só mostra o resultado.

## SQL proposto (só acrescenta; NÃO aplicado em lugar nenhum)
```sql
CREATE TABLE IF NOT EXISTS quiz_desafios (
  id TEXT PRIMARY KEY,                 -- código sorteado do link (difícil de adivinhar)
  dono_id TEXT NOT NULL,
  tipo TEXT NOT NULL,                  -- '1x1' ou 'grupo'
  perguntas TEXT NOT NULL,             -- os ids das 5 perguntas, iguais para todos
  max_pessoas INTEGER NOT NULL DEFAULT 2,
  criado_em INTEGER NOT NULL,
  expira_em INTEGER NOT NULL,
  fechado INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS quiz_desafio_jog (
  desafio_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  aceitou_em INTEGER NOT NULL,
  terminou_em INTEGER,
  pontos INTEGER NOT NULL DEFAULT 0,
  acertos INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (desafio_id, user_id)
);
CREATE TABLE IF NOT EXISTS quiz_desafio_resp (
  desafio_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  ordem INTEGER NOT NULL,
  escolha INTEGER NOT NULL,
  certo INTEGER NOT NULL,
  PRIMARY KEY (desafio_id, user_id, ordem)
);
CREATE INDEX IF NOT EXISTS idx_qd_dono ON quiz_desafios (dono_id, criado_em);
CREATE INDEX IF NOT EXISTS idx_qd_expira ON quiz_desafios (expira_em) WHERE fechado = 0;
CREATE INDEX IF NOT EXISTS idx_qdj_user ON quiz_desafio_jog (user_id, aceitou_em);
ALTER TABLE quiz_placar ADD COLUMN sem_desafio INTEGER NOT NULL DEFAULT 0;
```

## Custo estimado no D1 (5.000 pessoas)
- **Criar um desafio:** 1 leitura do limite do dia (`idx_qd_dono`), 1 leitura de "não aceita desafios" e 2 gravações.
- **Cada jogador:** 1 leitura do desafio (chave do link) e cerca de 7 gravações (entrar, 5 respostas e terminar), com o aviso no sino incluso.
- **Placar:** cerca de 3 leituras (`PRIMARY KEY` de `quiz_desafio_jog`).
- **Por mês:** supondo uns 1.500 desafios com cerca de 3 pessoas cada, dá perto de **47 mil gravações e 90 mil leituras**. Isso fica bem abaixo do limite gratuito, que é de milhões de leituras por dia.
- **Limpeza de vencidos:** feita pelo agendamento diário, que usa `idx_qd_expira`.
