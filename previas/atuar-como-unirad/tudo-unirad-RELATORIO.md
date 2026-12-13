# Diagnóstico e prévia: "Atuando como UniRad" em todo o app

Prévia sem PR. A main não foi alterada, nenhum dado de produção foi mudado e não há migração. No banco de produção só fiz leituras (SELECT) para medir o custo.
O código está em `tudo-unirad-prototipo.diff` e mexe só no app (app.js e styles.css), sem nenhuma mudança no servidor.

## 1. Onde a sua conta pessoal aparece com o modo ligado (main de hoje)

Legenda da última coluna: **sim** = já está na prévia; **pergunta** = depende de você (veja o fim); **PR 3** = curtir e reagir, já combinado.

| # | Onde (celular / computador) | Hoje, com o modo ligado | No modo UniRad (proposta) | O que muda no servidor | Na prévia |
|---|---|---|---|---|---|
| 1 | Início: bolinha "Seu status" (os dois) | Sua foto e os seus status | Logo do UniRad. Abre os status do UniRad, ou cria um status novo se não houver nenhum. Os seus status pessoais ficam escondidos | Nada (o status como UniRad já existe) | sim |
| 2 | Tela "Novo status" | Escolha "Deryck / UniRad", começando em Deryck | Já vem "Como UniRad", sem a escolha | Nada. Proposta: exigir a senha das 24 h também para status como UniRad | sim |
| 3 | Caixa "Compartilhe algo…", com a câmera e a enquete (os dois) | Sua foto; o post sai pessoal | Logo do UniRad; "Publicar como UniRad (oficial)" já vem marcado e Brasil todo selecionado | Nada. Proposta: exigir a senha das 24 h para post oficial | sim |
| 4 | Avião de mensagens (celular: topo, à direita; computador: "Mensagens" no menu da esquerda) | Abre as suas conversas, com o número de não lidas | Opção A: abre "Mensagens do UniRad" e as suas conversas ficam escondidas; o número pessoal some | A: nada. B: grande (veja a seção 3) | sim (A) |
| 5 | Botão "Mensagem" no perfil de alguém; "Enviar para conversa" de um post; responder status; nova conversa | Abre conversa pessoal | A: aviso "Saia do modo para usar as suas mensagens pessoais". B: conversa como UniRad | A: nada | sim (A) |
| 6 | "Online agora" nas conversas | Você aparece online para os seus contatos | Continua pessoal (o UniRad nunca aparece online) | Nada | não |
| 7 | Sininho / Avisos | Já separado em Você / UniRad (#72); o número soma os dois | Sem mudança | Nada | — |
| 8 | Computador: cartão de baixo, à esquerda (seu nome + "Tema") | Seu nome e sua foto | Logo + "UniRad" | Nada | sim |
| 9 | Computador (1280 px ou mais), coluna da direita | Colegas para seguir, os seus avisos e a agenda da sua região | Sem "Colegas"; avisos da caixa do UniRad; agenda do Brasil todo | Nada | sim |
| 10 | Início: "Colegas que você pode conhecer", com "Seguir" (os dois) | Seguir sai pessoal | Escondido no modo | Nada | sim |
| 11 | "Seguir" em perfis, em Pessoas e na Busca | Seguir sai pessoal | Botão escondido, ou aviso para sair do modo | Seguir como UniRad seria possível, mas o UniRad apareceria em listas | pergunta |
| 12 | Raio (curtir), reações, curtir comentário, raio no status | Pessoal | Como UniRad | Sim | PR 3 |
| 13 | Repostar e Salvar post | Pessoal | Repostar como UniRad (servidor) ou aviso; Salvar continua pessoal | Repostar: sim | pergunta |
| 14 | Votar em enquete | Pessoal | Continua fora, como combinado | — | — |
| 15 | Ver status de outras pessoas | Seu nome aparece em "quem viu" | Continua pessoal, ou não registrar a visita no modo | Pequeno | pergunta |
| 16 | Atrasos (relatar), Direitos (demandas e apoio), avaliar local ou empresa, Conselho, Comunidades (entrar, criar, postar), Agenda (criar evento, "Vou") | Pessoal | Aviso "Saia do modo UniRad para fazer isso" | Nada | pergunta |
| 17 | Feed "Minha região", "Seguindo" e "Para você" | Pela sua região e por quem você segue | Continua: é o que você lê, não o que publica | Nada | — |
| 18 | Comentar e responder | Já como UniRad (#72) | — | — | — |
| 19 | Aba Perfil | Já é o perfil do UniRad (#73) | — | — | — |
| 20 | Avisos no celular (push) | Só os pessoais; o UniRad não tem push (#72) | Sem mudança | — | — |

## 2. Status e foto (prévia pronta)

Com o modo ligado:
- a bolinha "Seu status" e a foto da caixa de publicar mostram a **logo do UniRad**;
- o status novo já sai **"Como UniRad"**;
- o post novo já vem com **"Publicar como UniRad"** marcado.

Os status do UniRad deixam de aparecer duas vezes na barra: ficam só na primeira bolinha.

## 3. Mensagens: duas opções

### A. "Mensagens do UniRad" (o que chega pelo "Fale com o UniRad"), com as suas conversas escondidas

- **O que é:** o avião abre a lista do "Fale com o UniRad" (problemas e sugestões), com o botão "Resolvido". As suas conversas e o número de não lidas pessoais ficam escondidos enquanto o modo está ligado.
- **Migração:** nenhuma. **Servidor:** nada obrigatório. Opcional: mostrar o número de pendentes no avião.
- **Custo no D1:** a lista lê só as mensagens pendentes, pelo índice. Medido em produção: **0 linhas lidas**.
- **Segurança:** a lista já é só do fundador (Painel).
- **Limite:** é de mão única, você não consegue responder pelo app.
- **Dado importante:** em produção, **ninguém mandou nada pelo "Fale com o UniRad" até hoje** (0 mensagens). Então a caixa vai começar vazia.
- **Risco:** baixo. Não mexe no chat.

### B. Caixa de mensagens real do UniRad (a pessoa escreve para o UniRad e você responde como UniRad)

- **Precisa de uma conta UniRad real no banco?** Não. As conversas não exigem que a outra ponta exista na tabela de usuários, e o "unirad" já é usado assim em seguidores, comentários e status. Dá para fazer **sem migração de esquema**.
- **Por que não criar a conta real:** seria uma migração de dados (uma linha nova em usuários). Aí o UniRad passaria a contar como usuário (627 → 628) e apareceria em Pessoas, Busca, sugestões, "Nova conversa" e nas métricas do Painel. Teria de ser filtrado em cerca de 20 consultas. **Não recomendo.**
- **O que muda no servidor (sem a conta real):**
  - o código das conversas junta cada conversa com a tabela de usuários; uma conversa com o UniRad sumiria da lista da pessoa;
  - é preciso tratar o "unirad" em uns 10 pontos: lista, abrir, enviar, lida, silenciar, limpar, bloquear, denunciar, presença e "Nova conversa";
  - é preciso um número de não lidas só do UniRad;
  - e decidir para onde vai o "Fale com o UniRad": conversa, formulário ou os dois.
- **O que aparece em contagens e listas:**
  - na caixa da pessoa, o UniRad aparece com logo e selo, nunca "online";
  - no seu modo, aparece um número de não lidas separado;
  - no Painel, as mensagens do UniRad entram no total de mensagens.
  - Nada muda na contagem de usuários.
- **Custo no D1:** igual ao das suas conversas.
  - Não lidas do UniRad, medido em produção: **0 linhas lidas hoje**, porque não há nenhuma conversa.
  - Para comparar, a mesma conta na sua conta pessoal (9 mensagens) leu **24 linhas**.
  - Com o modo ligado, o app faz mais essa consulta pequena a cada atualização do sininho.
- **Segurança:**
  - só o fundador, com a senha das 24 h, lê e responde;
  - se algum dia houver outro fundador, ele também vê todas as conversas do UniRad;
  - não fica registrado qual fundador respondeu, e registrar isso exigiria uma migração.
- **Risco:** médio. O chat de hoje funciona e tem testes (`chat-leve`, `pres`, `share`); o PR seria grande e mexeria nele.

### Recomendação

**A agora**, junto com o status e a foto: sem migração, sem risco no chat e com PR pequeno.

**B depois**, se o "Fale com o UniRad" começar a ser usado. Hoje são 0 mensagens, então ainda não há conversa para responder.

## 4. Capturas e comparação

Os arquivos `tudo-unirad-*.png` são iPhone 13 simulado e computador (1280 px), nos temas claro e escuro, com ANTES (main) e DEPOIS.

Comparei a main e a prévia **pixel a pixel**: o Início e a tela de mensagens, no celular e no computador, nos temas claro e escuro.
- **Pessoa comum:** 8 telas, todas idênticas.
- **Fundador com o modo desligado:** 8 telas, todas idênticas.

Resultado: **0 diferenças em 16 telas** e nenhum erro na tela.
