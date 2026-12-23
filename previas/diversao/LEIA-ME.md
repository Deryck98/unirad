# Prévias da diversão (nada foi construído de verdade)

Capturas de celular (iPhone 13, 390 × 844), tema claro e escuro. Nomes e fotos são inventados.
Nenhum código do app, nenhum banco e nenhuma versão do `sw.js` mudaram neste ramo: só esta pasta.

Como as capturas foram feitas:
- **B1 e B2:** app de verdade rodando no computador de teste, com um protótipo rápido só para a foto.
- **B3:** desenho por cima do app de verdade. **As radiografias são DESENHOS** (marcadas "DESENHO · PRÉVIA" na imagem). O acesso ao banco de imagens livres estava bloqueado nesta sessão, então nenhuma imagem real foi baixada e nenhuma licença foi conferida ainda.

---

## B1. Figurinhas no chat e nos comentários

| Arquivo | O que mostra |
|---|---|
| b1-01 | conversa com o botão novo de figurinha (carinha), ao lado da câmera |
| b1-02 / b1-03 | bandeja: 6 grátis para todos; as outras com cadeado para quem não tem plano |
| b1-04 | tocar numa figurinha com cadeado abre a tela do plano |
| b1-05 | figurinha enviada: grande, sem balão |
| b1-06 | lista de conversas: "Você enviou uma figurinha" |
| b1-07 | quem tem Plus: tudo liberado |
| b1-08 / b1-09 | comentários: botão de figurinha no campo e a mesma bandeja |
| b1-10 | comentário com figurinha |
| b1-11 | sino: "enviou uma figurinha" e "Profissional anônimo comentou com uma figurinha" (no anônimo, o nome não aparece) |

**Para decidir:**
1. Quais 6 ficam grátis. Na prévia: as 5 que já são grátis no status, mais "Café e contraste".
2. As figurinhas de Radiologia ficam liberadas com o selo Básico, e as do Plus só com Plus, como já é no status.

## B2. Figurinhas interativas no status (grátis para todos)

A maior parte **já existe no app**: Contagem, Deslizante e Pergunta aí. A prévia mostra o que mudaria.

| Arquivo | O que mostra |
|---|---|
| b2-01 | a folha de figurinhas do editor, onde ficam Contagem, Deslizante e Pergunta aí |
| b2-02 | o dono cria a contagem (título + data) |
| b2-03 | **novo:** botão "🌡️ Termômetro do plantão", que já preenche a pergunta e o emoji |
| b2-04 | o dono cria a caixinha de perguntas |
| b2-05 | quem vê a contagem; o botão passa a se chamar **"Lembrar"** (hoje é "Pedir aviso") |
| b2-06 | quem vê o termômetro: arrasta o emoji |
| b2-07 | o dono vê a média e quem votou |
| b2-08 | quem vê a caixinha: escreve a pergunta (só o dono vê) |
| b2-09 | **novo:** o dono responde "Por mensagem", além de "Responder" num status novo |

**Para decidir:** trocar o nome "Pedir aviso" por "Lembrar", e incluir o atalho do termômetro e o botão "Por mensagem".

## B3. Quiz "Que exame é esse?" (grátis)

| Arquivo | O que mostra |
|---|---|
| b3-01 | Início: cartão logo abaixo dos status, com a sequência 🔥 e o botão "Jogar agora" |
| b3-02 | pergunta em tela cheia: imagem, crédito, "Qual é a incidência?" e 4 opções |
| b3-03 / b3-04 | acertou (+10) ou errou, com a explicação de como reconhecer e "Próxima pergunta" |
| b3-05 | 3ª pergunta |
| b3-06 | resultado e "Compartilhar no status": cartão só com a sequência, sem nome, foto nem região |
| b3-07 | ranking da semana: Brasil todo ou Minha região; chave "Esconder meu nome" |
| b3-08 | Início depois de jogar: "Volte amanhã" e a posição |
| b3-09 | Perfil: atalho com a sequência, o recorde e as medalhas (7, 30 e 100 dias; 50 acertos) |
| b3-10 | sino no fim da tarde, só para quem não jogou: "sua sequência vai acabar hoje" |

Nada novo na barra de baixo.

**Três exemplos do banco inicial** (são 30 perguntas no total, 3 por dia, sem repetir em 10 dias):
1. **Tórax PA** (opções: AP, PA, perfil, lordótica). Escápulas fora dos pulmões, clavículas na horizontal e coração no tamanho real.
2. **Mão PA** (opções: perfil, oblíqua, PA, punho PA). Os cinco dedos abertos, sem sobreposição, e os metacarpos lado a lado.
3. **Joelho perfil** (opções: AP, perfil, patela axial, túnel). Fêmur e tíbia de lado, com a patela na frente e os côndilos sobrepostos.

Os outros 27, cada um com 4 opções e uma explicação curta:
- **Membro superior:** punho perfil, cotovelo AP, ombro AP, escápula em Y, clavícula AP.
- **Membro inferior e quadril:** pé AP, pé oblíquo, tornozelo AP, tornozelo perfil, calcâneo axial, joelho AP, patela axial, bacia AP, quadril perfil (rã).
- **Coluna:** cervical AP, cervical perfil, transoral (dente), torácica perfil, lombar AP, lombar perfil, lombar oblíqua.
- **Crânio e face:** crânio PA, crânio perfil, Waters (seios da face).
- **Tórax e abdome:** abdome AP em pé, tórax perfil, tórax AP no leito.

**Imagens reais (antes de construir):**
- Usar só radiografias de domínio público, CC0 ou CC-BY, de bancos livres (por exemplo, o Wikimedia Commons), sem nenhum dado de paciente visível.
- Guardar no app o autor, a licença e o endereço de cada uma, e mostrar o crédito embaixo da imagem.
- Recortar qualquer nome, data ou marca de hospital que apareça na imagem.
- Conferir a licença de cada imagem, uma por uma, antes de usar.

**Para decidir:**
- Medalhas de 7, 30 e 100 dias e de 50 acertos.
- O sino às 17h (horário de Brasília), só para quem não jogou no dia e tem sequência de 2 dias ou mais.
- O ranking da semana recomeça na segunda.

---

## SQL que cada item precisaria (só acrescenta; NÃO aplicado)

```sql
-- B1: figurinha no chat e no comentário (uma coluna nova em cada)
ALTER TABLE messages ADD COLUMN fig TEXT;
ALTER TABLE comments ADD COLUMN fig TEXT;

-- B2: nada novo (contagem, deslizante e caixinha já têm tabelas: story_contagem_avisos, story_deslizes, story_perguntas)

-- B3: quiz
CREATE TABLE IF NOT EXISTS quiz_perguntas (id TEXT PRIMARY KEY, img TEXT NOT NULL, credito TEXT NOT NULL, licenca TEXT NOT NULL, fonte TEXT NOT NULL,
  ops TEXT NOT NULL, certa INTEGER NOT NULL, explica TEXT NOT NULL, ativo INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS quiz_respostas (user_id TEXT NOT NULL, dia TEXT NOT NULL, pergunta_id TEXT NOT NULL, certo INTEGER NOT NULL, created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, dia, pergunta_id));
CREATE TABLE IF NOT EXISTS quiz_placar (user_id TEXT PRIMARY KEY, seq INTEGER NOT NULL DEFAULT 0, recorde INTEGER NOT NULL DEFAULT 0, ultimo_dia TEXT,
  semana TEXT, pts_semana INTEGER NOT NULL DEFAULT 0, acertos INTEGER NOT NULL DEFAULT 0, region INTEGER, esconder INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_quiz_rank ON quiz_placar (semana, pts_semana DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_rank_reg ON quiz_placar (semana, region, pts_semana DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_lembrete ON quiz_placar (ultimo_dia, seq);
```

## Custo no banco (estimativa)

- **B1:** enviar uma figurinha custa o mesmo que uma mensagem ou um comentário hoje (1 gravação). Não há leitura nova.
- **B2:** sem custo novo.
- **B3:** cada dia jogado faz cerca de 3 leituras e 4 gravações (3 respostas e o placar). Abrir o ranking faz 1 leitura pelo índice `idx_quiz_rank` (ou `idx_quiz_rank_reg`), limitada a 50 linhas. O lembrete da tarde faz 1 leitura pelo índice `idx_quiz_lembrete`, mais os avisos.
  - **Hoje** (cerca de 300 jogadores/dia): uns 27 mil leituras e 36 mil gravações por mês.
  - **Com 5.000 pessoas** (cerca de 2.000 jogadores/dia): uns 180 mil leituras e 240 mil gravações por mês.
  - Os dois cabem com folga no plano atual do D1.
