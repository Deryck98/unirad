# Diagnóstico e prévia: tocar numa notificação de comentário abre o post no comentário

Prévia sem PR. A main não foi alterada e nenhum dado de produção foi mudado.
O código está em `notif-comentario-prototipo.diff` e mexe só no app (app.js e styles.css).

## 1. Onde acontece

Não é só na aba UniRad. Acontece em **todas** as notificações de comentário, para todo mundo, e também na main de hoje com um usuário comum:

| Notificação | Hoje (main) |
|---|---|
| "comentou no seu post" (pessoal) | abre o post no topo |
| "respondeu ao seu comentário" (pessoal) | abre no topo, com a resposta escondida dentro de "Ver 1 resposta" |
| "curtiu o seu comentário" (raio) | abre no topo |
| "mencionou você" num comentário | abre no topo |
| Aba UniRad: comentário no post do UniRad (#72) | abre no topo |
| "Últimos comentários nos posts do UniRad" | abre no topo |
| Aviso no celular (push) de comentário | abre no topo |

As capturas ANTES mostram isso: uma pessoa comum, sem o modo, abre o post na enquete, e o comentário fica lá embaixo.

## 2. Causa

- A notificação guarda **só o id do post**; o id do comentário não é guardado. No raio no comentário, o servidor até guarda o comentário, mas troca pelo id do post antes de mandar para o app.
- O app então só chama "abrir post", que sempre começa no topo.
- As respostas começam fechadas ("Ver 1 resposta"), então uma resposta fica escondida mesmo depois de rolar.

## 3. Correção (prévia pronta, só no app)

- Ao tocar na notificação, o app abre o post como hoje e acha o comentário. Já tem tudo o que precisa:
  - o post aberto já traz **todos** os comentários;
  - a notificação já traz o texto do comentário (o trecho), quem escreveu e a hora.
- O app compara o texto, quem escreveu e a hora mais próxima. Na lista "Últimos comentários nos posts do UniRad", ele usa o id do comentário, que já vem do servidor.
- Depois, rola até o comentário, com o "Responder" à vista acima da caixa de comentar, e faz um destaque amarelo rápido (cerca de 2 s).
- Se for uma **resposta**, abre a conversa do comentário e vai direto na resposta.
- Se não achar o comentário (apagado, por exemplo), abre no topo, como hoje.

Vale para a aba UniRad e para as notificações pessoais, com e sem o modo ligado.

**Não coberto na prévia:** o aviso no celular (push) ainda abre no topo. Para cobrir, seria preciso uma mudança pequena no servidor: pôr o id do comentário no link do aviso. Não cria linha nova nem leitura extra.

## 4. Custo no D1

- **Nenhuma** linha nova e **nenhuma** leitura extra. O feed e a lista de notificações ficam iguais.
- O post aberto já lia todos os comentários antes desta mudança.
- Não precisa mudar o servidor nem fazer migração. (O push, se você quiser, precisa só da mudança pequena no servidor descrita acima, sem migração.)

## 5. Capturas e comparação

Os arquivos `notif-comentario-*.png` são iPhone 13 simulado, nos temas claro e escuro, com ANTES (main) e DEPOIS:
1. pessoa comum: comentário no post dela;
2. pessoa comum: resposta ao comentário dela;
3. fundador com o modo ligado: comentário na caixa do UniRad.

Comparei a main e a prévia **pixel a pixel**, para uma pessoa comum, nas telas que não devem mudar: Início, lista de notificações e post aberto normalmente, no celular e no computador, nos temas claro e escuro.
Resultado: **0 diferenças em 12 telas**.

Só muda, de propósito, a tela que abre ao tocar na notificação: agora ela abre no comentário. Não houve erros na tela, e em todos os casos o comentário e o "Responder" ficaram à vista acima da caixa de comentar.
