# Editor de status igual ao do Instagram: Fase 1 (varredura, relatório e prévia)

Nada foi construído no app e nada foi mudado no banco. Esta pasta não vai para o site, porque `previas/` está em `.assetsignore`.

**Referência:** o vídeo enviado na sessão, em que o Instagram compartilha um post no story. Ele foi usado só para consulta: nada dele está aqui, porque tem pessoas reais.

**Etiquetas usadas na tabela:**
- **[vídeo]**: visto no vídeo;
- **[memória]**: de memória do Instagram, a confirmar com o dono. Nada com esta etiqueta será construído antes da confirmação.

## Arquivos

| Arquivo | O que é |
|---|---|
| `prototipo.html` | Protótipo estático clicável (390×844). Abra no navegador. Os links embaixo levam a cada tela; `&tema=escuro` mostra as folhas no tema escuro. |
| `capturas/atual-*` | Editor de HOJE (v239), iPhone 13, claro e escuro, em cada estado com defeito |
| `capturas/prototipo-*` | Telas do protótipo, claro e escuro |
| `capturas/avisos-navegador.txt` | O que o navegador registrou ao usar o editor de hoje |
| `capturar-atual.cjs`, `capturar-prototipo.cjs` | Roteiros que tiraram as capturas (contas e imagem inventadas, banco local) |

## A. Varredura do editor atual

O editor de hoje só existe para **compartilhar um post no status**. O botão "Status" de criar um status novo usa outra tela, `modalStoryNew` (`app.js:1344`), que não faz parte desta varredura.

**Como abre:** `app.js:4799`, ação `post-to-status`, vinda da folha "Compartilhar" (`modalSharePost`, `app.js:526`).
- Zera o estado do editor: `ui.stCap`, `ui.stText`, `ui.stMentions`, `ui.stPoll`, `ui.stPos` e outros.
- Abre a janela `stedit`.

**Tela inteira: `modalStEdit()`, `app.js:519–525`.** São 7 linhas compactadas, com milhares de caracteres cada.
- Fundo com a própria imagem (`.stbg`).
- No topo: voltar (`stedit-back`) e ferramentas Aa, @ e 📊 (`.sttools2`).
- No meio: o palco (`.ststage`), com as guias `#stgv` e `#stgh`, o cartão do post (`.stcardbox`, sempre com cabeçalho branco), os adesivos (`#stoverlaytxt`, `.stmention2`, `.stpollbox`) e a lixeira (`#sttrash`).
- Embaixo: a legenda (`#stcapin`), a pílula "Seu status" e a seta de enviar.
- Painéis (`ui.stPanel`): `text`, `mention` e `poll`. São folhas que entram dentro da mesma tela e empurram o cartão para cima.

**Gestos: `stT()` e `stDrag()`, `app.js:488–518`.**
- `stDrag` faz arrastar, pinça, giro, encaixe no centro, guias e exclusão pela lixeira.
- **É ligado pelo atributo `onpointerdown="stDrag(...)"` escrito no HTML.**
- Do mesmo jeito estão a prévia ao digitar o texto (`oninput`), a busca de pessoas (`oninput`), a enquete (`oninput="stSave()"`) e a legenda (`oninput`).

**Botões: `app.js:4804–4815`.** As ações `stedit-*` abrem e fecham painéis, escolhem fonte e cor, marcam pessoas e confirmam a enquete.

**Voltar: `backModal()`, `app.js:3724`.** Com painel aberto, fecha o painel. Sem painel, sai do editor na hora, sem perguntar.

**Enviar: `stedit-send`, `app.js:4815`.**
- Junta texto, legenda, @nomes e "Enquete: pergunta (a ou b)" numa frase só.
- Chama `Store.createStory({ fromPost, bg, anon, text })`.
- O fundo é sorteado (`Math.random()*6`) e o anonimato vem da preferência da conta.

**Servidor: `createStory`, `worker/index.js:1613`.**
- Quando vem de um post (`fromPost`), a linha 1629 **troca o texto recebido pelo texto do post + autor**.
- Tudo o que foi feito no editor (texto, @, enquete, legenda) é jogado fora.
- A tabela `stories` não tem onde guardar posição, tamanho, giro nem enquete.

**Visualizador: `modalStory()`, `app.js:1217`.** Um status que vem de post mostra o cartão do post (`postBtn`, linha 1231) e o texto do post. Não há adesivo nenhum para mostrar.

**Estilos: `styles.css:2157–2261`.**
- São 97 regras `.st*`, empilhadas em 6 PRs.
- A mesma peça é redefinida várias vezes: `.stv2` aparece 3 vezes; `.sttrash` e `.sttrashwrap` são duas lixeiras.

**Testes:** nenhum teste cobre o editor. Os PRs #103 a #108 mudaram só `app.js`, `styles.css` e `sw.js`.

## B. Tabela: Instagram × UniRad hoje

| Item | Instagram | UniRad hoje | O que está errado | Causa no código |
|---|---|---|---|---|
| 1. Cartão e imagem | Imagem inteira num cartão centralizado, fundo desfocado da própria imagem; cabeçalho e mini descrição só no toque, com a dica "Toque para ver mais" **[vídeo]** | Cartão com cabeçalho branco sempre visível; tocar não faz nada (`atual-01`, `atual-02`) | Cabeçalho sempre aparece; o toque não mostra a descrição; o cartão encolhe quando um painel abre | O toque está em `stDrag` (`wasTap`), que nunca roda (ver C); `.stcardhead` é desenhado sempre em `modalStEdit` (`app.js:525`) |
| 2. Arrastar, guias e encaixe | Arrastar mostra guias azuis no centro e nas bordas **[vídeo]** | Nada se move (`atual-03`) | Sem movimento, sem guias | `onpointerdown="stDrag(...)"` é bloqueado pela regra de segurança do app e, mesmo sem ela, não acharia `stDrag` (`app.js:525`) |
| 2. Pinça e giro | Dois dedos aumentam, diminuem e giram **[memória]** | Não funciona | Igual ao de cima | Mesma causa |
| 3. Arraste para excluir | Ao segurar, as ferramentas somem e aparecem "Arraste para excluir" e a lixeira embaixo **[vídeo]**; soltar em cima exclui **[memória]** | A lixeira nunca aparece | Não dá para excluir nada | Mesma causa; duas lixeiras no CSS (`.sttrash` e `.sttrashwrap`) |
| 4. Ferramentas | Coluna de botões redondos à direita, dentro da tela, com Aa, adesivos, música, @, moldura e "mais" **[vídeo]** | Aa, @ e 📊 (emoji) à direita; adesivos passam por cima dos botões (`atual-08`) | Ícone de enquete é emoji; o texto cobre os botões | Posições iniciais fixas em pixels (`ui.stPos`, `app.js:4801`), sem área livre para as ferramentas |
| 5. Texto | Fundo escuro; texto centralizado em cima numa caixa arredondada; régua de tamanho à esquerda; fileira de fontes e opções (cor, alinhar, fundo) acima do teclado; ✓ em cima à direita **[vídeo]** | Folha clara embaixo, com campo, fontes e cores; sem fundo escuro e sem régua; a prévia não acompanha a digitação (`atual-04`) | Organização diferente; nada acima do teclado | `sheetHtml` de `text` (`app.js:521`); prévia por `oninput` bloqueado |
| 6. Marcar | Folha de largura total; busca; frase explicando; caixinha em cada pessoa; botão azul "Adicionar" **[vídeo]** | Folha parecida, mas a busca não filtra (`atual-06`); o cartão é esmagado em cima | Busca morta; a imagem é cortada | `oninput` da busca bloqueado (`app.js:522`); folha dentro do palco empurra o cartão |
| 7. Legenda, pílula e enviar | "Adicione uma legenda…" discreto; pílula; seta azul; com o teclado aberto, a barra da legenda sobe junto e a imagem fica escurecida atrás **[vídeo]** | Visual parecido; a legenda só é lida ao enviar | O teclado empurra e esmaga a tela; a legenda não chega ao status | Altura fixa `100dvh` em vários `.stv2` (`styles.css:2183–2187`); servidor descarta o texto (`worker/index.js:1629`) |
| 8. Voltar | Fecha só o painel aberto **[vídeo]**; sem painel, sai pedindo confirmação **[pedido do dono]** | Com painel: fecha o painel. Sem painel: sai na hora e perde tudo (`atual-09`); deslizar para baixo nos painéis não existe | Falta a confirmação; falta o deslizar | `backModal()` (`app.js:3724`); nenhum código de deslizar para `.stsheet` |
| Adesivos salvos | Ficam no status publicado no mesmo lugar, tamanho e giro **[memória]** | Texto, @ e enquete somem: o status mostra só o post (`atual-10`, `avisos-navegador.txt`) | Tudo se perde | `createStory` troca o texto (`worker/index.js:1629`); não há colunas para adesivos |
| Enquete votável | Tocar vota; a porcentagem aparece depois do voto; só o dono vê quem votou **[memória]** | A enquete vira texto e depois some | Não existe voto no status | Não há tabela nem rota de voto em status |

## C. Por que os PRs #103 a #108 não ficaram iguais

1. **A parte que mexe na tela nunca rodou.**
   - Arrastar, pinça, giro, guias, lixeira, descrição no toque, busca e prévia do texto foram ligados com atributos `onpointerdown="..."` e `oninput="..."` dentro do HTML.
   - A regra de segurança do app (`script-src 'self'`, em `_headers` e no servidor) bloqueia esse tipo de código. O navegador registra isso (`capturas/avisos-navegador.txt`).
   - Mesmo sem essa regra, as funções ficam fechadas dentro do arquivo do app e não seriam achadas.
   - Os 6 PRs foram ajustando a aparência em cima de uma base que nunca funcionou.
2. **O servidor descarta tudo.** Ao publicar um status vindo de post, o servidor troca o texto pelo texto do post. Texto, @, enquete e legenda nunca chegam ao banco. E não há onde guardar posição, tamanho e giro.
3. **Ninguém conferiu com toque de verdade.** Nenhum dos 6 PRs trouxe teste nem captura do editor. O código foi colado compactado, em poucas linhas enormes, e as regras de estilo foram empilhadas e se contradizem.

## D. Prévia

- **Capturas do editor de hoje:** `capturas/atual-01` a `atual-10`, claro e escuro.
- **Protótipo:** `prototipo.html`, com estas telas: cartão, descrição (toque), texto, marcar, enquete, adesivos, lixeira, legenda (teclado), enviar e sair (confirmação). Capturas em `capturas/prototipo-*`.
- **O que o protótipo prova com mouse:**
  - arrastar com guias azuis e encaixe no centro;
  - arrastar até a lixeira exclui;
  - voltar fecha só o painel;
  - sem painel, pede confirmação;
  - a busca filtra e a caixinha marca.
- **O que o protótipo NÃO prova:**
  - pinça e giro com dois dedos (não dá com mouse);
  - teclado de verdade (ele é desenhado);
  - deslizar para baixo nas folhas;
  - botão voltar do aparelho;
  - fluidez num celular real.
- **A enquete do protótipo tem a etiqueta "de memória, a confirmar".**


### Imagens do protótipo (tema claro; as do escuro estão na pasta `capturas/`)

**Cartão**

<img src="capturas/prototipo-p01-cartao-claro.jpg" width="260" alt="Cartão">

**Descrição (toque)**

<img src="capturas/prototipo-p02-descricao-claro.jpg" width="260" alt="Descrição (toque)">

**Texto**

<img src="capturas/prototipo-p03-texto-claro.jpg" width="260" alt="Texto">

**Marcar**

<img src="capturas/prototipo-p04-marcar-claro.jpg" width="260" alt="Marcar">

**Enquete**

<img src="capturas/prototipo-p05-enquete-claro.jpg" width="260" alt="Enquete">

**Adesivos**

<img src="capturas/prototipo-p06-adesivos-claro.jpg" width="260" alt="Adesivos">

**Lixeira**

<img src="capturas/prototipo-p07-lixeira-claro.jpg" width="260" alt="Lixeira">

**Legenda (teclado)**

<img src="capturas/prototipo-p08-legenda-claro.jpg" width="260" alt="Legenda (teclado)">

**Enviar**

<img src="capturas/prototipo-p09-enviar-claro.jpg" width="260" alt="Enviar">

**Sair (confirmação)**

<img src="capturas/prototipo-p10-sair-claro.jpg" width="260" alt="Sair (confirmação)">

**Como os gestos vão funcionar** (só os dois primeiros itens foram vistos no vídeo):
- **Um dedo:** arrasta.
- **Perto do centro:** encaixa e mostra a linha azul.
- **Dois dedos [memória]:** aproximar ou afastar muda o tamanho, girar gira. Limites de 0,4× a 3×.
- **Lixeira [memória para "soltar em cima exclui"]:** ao arrastar, as ferramentas somem e aparece a lixeira; passar por cima deixa a lixeira vermelha e maior; soltar exclui.
- **A imagem do post também pode ir para a lixeira:** aí a edição volta para a escolha do post. Isto também é [memória] e precisa da sua confirmação.

## E. Modelo de dados proposto (SQL NÃO aplicado)

```sql
-- migrations/0043_status_adesivos.sql (proposta, NÃO aplicada; só acrescenta)
-- Adesivos do status, numa lista guardada na própria linha do status (sem leitura a mais ao abrir).
-- Cada item: {t:'cartao'|'texto'|'marca'|'enquete', x, y (0 a 1, em proporção da tela do status),
--             s (tamanho), r (giro em graus), z (ordem), e o conteúdo: texto, fonte, cor, fundo,
--             pessoas marcadas (ids), pergunta e opções da enquete}.
ALTER TABLE stories ADD COLUMN stickers TEXT;
-- legenda opcional do status
ALTER TABLE stories ADD COLUMN caption TEXT;
-- votos da enquete do status: um voto por pessoa; trocar de opção substitui
CREATE TABLE IF NOT EXISTS story_votes (
  story_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  opt INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (story_id, user_id)
);
```

**Regras:**
- A posição fica em proporção, então o adesivo cai no mesmo lugar em qualquer tamanho de tela.
- A porcentagem só é enviada a quem já votou e ao dono.
- A lista de quem votou só é enviada ao dono.
- Pessoas marcadas recebem um aviso no sino.
- Anônimo, perfil privado e bloqueio seguem as regras que o status já tem.
- Os votos são apagados junto com o status, depois de 24 h.
- As consultas usam a chave `(story_id, user_id)`. Não precisa de índice novo.

## F. Custo no D1 (linhas)

**Por uso:**

| Ação | Hoje | Com a proposta |
|---|---|---|
| Publicar um status | ~3 lidas, 2 gravadas | Igual, mais ~4 lidas e 1 gravada por pessoa marcada (aviso) |
| Abrir um status (visualização) | Igual a hoje | +0 nos adesivos (mesma linha). Com enquete, para quem votou ou o dono: +1 lida (meu voto) + 1 lida por voto já dado |
| Votar | (não existe) | ~3 lidas, 1 gravada (+1 gravada ao apagar com o status) |

**Por mês**, supondo:
- 10% das pessoas publicam 1 status por dia pelo editor;
- 20% desses status têm enquete;
- cada status é visto por 50 pessoas (com 700 pessoas) ou 100 pessoas (com 5.000 pessoas);
- metade de quem vê uma enquete vota.

| Pessoas | Status/mês | Lidas a mais/mês | Gravadas a mais/mês | Por pessoa/mês | Parte da cota do Workers Paid (25 bilhões lidas, 50 milhões gravadas) |
|---|---|---|---|---|---|
| 700 | ~2.100 | ~0,4 milhão | ~36 mil | ~570 lidas, ~51 gravadas | 0,002% das lidas, 0,07% das gravadas |
| 5.000 | ~15.000 | ~10 milhões | ~0,44 milhão | ~2.000 lidas, ~88 gravadas | 0,04% das lidas, 0,9% das gravadas |

## G. Plano de teste (um item por vez; nada dado como pronto sem passar)

Os testes rodam no iPhone 13 simulado e em tela de 360 px, nos temas claro e escuro, com toque simulado (eventos de toque de verdade, um e dois dedos). Cada PR também confere, no registro do navegador, que nenhum código foi bloqueado.

| Item | Como vou provar | O que só você prova no celular |
|---|---|---|
| 1 | Medir o cartão (inteiro, centralizado, sem corte, sem aumento além do tamanho da imagem); tocar e conferir a descrição; tocar de novo e conferir que some | Nitidez do desfoque no seu aparelho |
| 2 | Arrastar com toque simulado e medir a posição; pinça e giro com dois toques simulados; conferir as guias perto do centro e o encaixe | Sensação do gesto (rapidez, tremor) |
| 3 | Arrastar texto, @, enquete e imagem até a lixeira e conferir que somem do estado e do status publicado | Alcance do polegar até a lixeira |
| 4 | Medir que cada botão está inteiro dentro da tela e que nenhum adesivo inicial fica por cima deles (360 px e iPhone 13) | — |
| 5 | Abrir Aa, digitar, trocar fonte e cor, ✓ e conferir o adesivo; medir que nada fica atrás do teclado simulado | Teclado real de Android e iPhone |
| 6 | Buscar, conferir o filtro, marcar duas pessoas, Adicionar, conferir o adesivo e o aviso no sino | — |
| 7 | Simular a altura menor da tela (teclado aberto) e medir que legenda, pílula e enviar continuam inteiros; publicar e conferir a legenda salva | Teclado real e barra de gestos do aparelho |
| 8 | Para cada painel: voltar (histórico) e deslizar para baixo fecham só o painel e mantêm a edição; sem painel, aparece a pergunta e "Continuar editando" mantém tudo | Botão voltar físico do Android e o gesto de voltar do iPhone |
| Adesivos salvos | Publicar e abrir o status em outra conta: conferir lugar, tamanho e giro (tolerância de 1%) | — |
| Enquete votável | Votar com outra conta: porcentagem só depois do voto; dono vê quem votou; outra pessoa não vê; bloqueado não vota; vence com o status | — |

## H. Divisão da Fase 2 (ordem recomendada)

Cada PR sobe o `sw.js`, traz teste novo que falha antes e passa depois, traz capturas, e não é mesclado por mim.

1. **Base que funciona:** reescrever o editor como código normal do app, sem atributos `on...` no HTML, e limpar as regras de estilo repetidas. Já entram cartão e imagem (item 1).
2. **Gestos, guias e lixeira** (itens 2 e 3). Pinça e giro só depois da sua confirmação.
3. **Ferramentas e texto** (itens 4 e 5).
4. **Marcar** (item 6), com aviso no sino.
5. **Legenda, envio e teclado** (item 7).
6. **Voltar e deslizar** (item 8), com a confirmação ao sair.
7. **Salvar adesivos e enquete votável**, com a migração aprovada, aplicada arquivo por arquivo. O visualizador passa a mostrar os adesivos no lugar certo.

O PR 1 vem primeiro porque é a causa de verdade: sem ele, os outros repetem o problema dos PRs #103 a #108. O PR 7 precisa da sua aprovação do SQL.
