# Diagnóstico: "atuar como UniRad"

Só diagnóstico. Nenhum código foi mudado, nenhum PR foi aberto e nada foi gravado na produção. Na produção fiz só leitura (SELECT).

Versão lida: main em `c0cacfa` (depois do PR #71).

---

## Resumo

- Hoje a "conta UniRad" **não é um usuário**. É uma marca: um rótulo nos posts, mais o código `unirad` usado em seguidores e status.
- O servidor só deixa usar a marca a quem tem `is_admin = 1`. Na produção, hoje, é só você.
- **Recomendo a abordagem A**: um modo "atuar como UniRad" na mesma sessão, só para o fundador, com uma faixa verde fixa enquanto estiver ligado.
- **Não precisa de migração** no caminho recomendado.
- **O custo no D1 por ação é o mesmo de hoje.** Não cria linha extra por evento nem leitura extra quando o app abre.
- **Achado importante:** hoje, quando alguém comenta num post oficial (como a Simone), **ninguém recebe aviso**. O código descarta de propósito o aviso de post oficial "para não avisar a pessoa que administra". Por isso você só vê o comentário se abrir o post.

---

## 1. Como funciona hoje o "Publicar como UniRad"

**Onde fica no app**
- Em **Publicar**, o fundador vê o interruptor **"Publicar como UniRad (oficial)"**, logo acima de "Publicar como anônimo". Ele não aparece dentro de comunidades.
- O botão do Painel "Publicar aviso do UniRad" abre o mesmo formulário já marcado como oficial, com o tipo Aviso.
- Os formulários de **Novidade** e **Notícia** do Painel também publicam como UniRad.
- No **status**, o fundador escolhe entre **[Seu nome] | UniRad** no alto da tela de criação.

**Como o servidor confere que é você**
- O app só manda `official: true` junto com o post.
- O servidor descobre quem é você pelo cookie de sessão (HttpOnly; o JavaScript não consegue ler).
- Se a conta da sessão não tiver `is_admin = 1`, ele responde 403: "Só a equipe do UniRad publica como UniRad".
- O app não consegue se passar por você só mudando o pedido: a verificação acontece no servidor, a cada envio.
- A sessão de administrador dura 7 dias. A de usuário comum dura mais.

**O que fica gravado no post oficial**
- `user_id` = **o seu id pessoal**. É assim que o servidor sabe que foi você, mas isso nunca é mostrado.
- `official = 1`, `author_name = 'UniRad'`, `anon = 0`.
- Aviso oficial: `scope = 'brasil'` e `region = 0`.
- Ao exibir, o servidor troca o autor por "UniRad" e esconde o seu id e a sua foto (`authorId: null`).

**Status oficial:** é gravado de outro jeito, com `user_id = 'unirad'` direto.

---

## 2. Existe uma conta própria da UniRad no banco?

**Não.** Na produção, `SELECT COUNT(*) FROM users WHERE id = 'unirad'` dá **0**. O próprio código diz: "Conta oficial do UniRad: não é uma linha em users".

O nome "UniRad" aparece de três formas:

| Onde | Como |
|---|---|
| Posts oficiais | linha com o **seu** `user_id` mais `official = 1` |
| Status oficiais e seguidores | o código fixo `'unirad'` no lugar de um id de usuário. Seguir o UniRad = linha em `follows` com `followee_id = 'unirad'` |
| Perfil do UniRad | montado na hora pelo servidor, com bio e links guardados à parte |

**Relação com a sua conta:** qualquer usuário com `is_admin = 1` administra a marca. Se a sua conta fosse apagada, os posts oficiais passariam para o próximo administrador. Hoje só existe 1 administrador.

**Números da produção (só leitura):**
- 1 administrador;
- 14 posts oficiais;
- **12 comentários em posts oficiais, nenhum deles avisado a ninguém**;
- 623 seguidores do UniRad;
- 0 status oficiais ativos.

---

## 3. As duas abordagens

### A. Modo "atuar como UniRad" na mesma sessão (recomendada)

**Como funciona**
- No app, o fundador liga o modo por um seletor. O app guarda isso **só no aparelho**, sem gravar nada no banco.
- Enquanto o modo estiver ligado, cada pedido de comentar, responder ou curtir leva o aviso "como UniRad".
- O servidor confere `is_admin` **a cada pedido**, como já faz nos posts. Se não for administrador, responde 403.
- O comentário é gravado com `user_id = 'unirad'`, como o status oficial já é. Assim o comentário "pertence" à marca, e as respostas a ele chegam à caixa do UniRad, não à sua caixa pessoal.

**Prós**
- Usa o que já existe: a regra `is_admin`, o código `'unirad'`, o selo verde e a escolha "Como UniRad" do status.
- Sem migração, sem segunda senha e sem tabela nova.
- Custo no D1 igual ao de hoje.

**Contras**
- Se a sua conta for invadida, o invasor também age como UniRad. Isso já é verdade hoje, porque ele já poderia publicar como UniRad. Veja o item 5.
- Se um dia houver 2 administradores, não dá para saber qual deles comentou como UniRad. Para isso seria preciso uma coluna nova, ou seja, uma migração, que fica para depois.

### B. Troca de conta completa, estilo Instagram

**Como funciona:** a UniRad viraria um usuário de verdade, com e-mail e senha, e o aparelho guardaria duas sessões.

**Contras**
- Exige **criar uma linha de usuário na produção** (mudança de dados) e uma segunda senha.
- Exige mudar a forma como o app guarda o login. Hoje é um único cookie protegido. Duas sessões no mesmo aparelho pediriam guardar uma delas em lugar menos protegido, ou refazer o login.
- Esse "usuário UniRad" passaria a aparecer em contagens, sugestões, "Pessoas no UniRad", buscas e no Painel. Haveria dezenas de lugares para excluir, com risco de vazamento.
- Os 14 posts oficiais e os 623 seguidores teriam de ser migrados ou ficar duplicados.
- Senha extra = mais um alvo de ataque.

**Pró:** fica separado de verdade. Mas aqui isso não vale o risco.

**Recomendação: A.** É mais segura, mais barata e coerente com o que já existe, e entrega o que você quer: o mesmo comportamento de dono de página do Facebook, sem sair da sua conta.

---

## 4. O que o modo oficial deve cobrir

| Ação | Recomendo? | Muda o servidor? | Telas que mudam |
|---|---|---|---|
| **Comentar** | Sim | Sim: aceitar "como UniRad", gravar com `user_id = 'unirad'`, nome UniRad, nunca anônimo | Caixa de comentário: o botão "anônimo" vira o selo "Como UniRad" (igual ao do status) |
| **Responder** | Sim | Sim: o mesmo do comentário; o aviso para quem recebe a resposta sai **como UniRad**, nunca com o seu nome ou foto | Barra "Respondendo a…" e caixa de comentário |
| **Editar ou apagar comentário do UniRad** | Sim | Sim: administrador pode editar ou apagar comentários com `user_id = 'unirad'` | Menu "…" do comentário |
| **Curtir comentário** | Sim | Sim: a curtida é gravada em nome de `'unirad'`, e o aviso para o autor sai como UniRad | Nenhuma tela nova |
| **Reagir a post** (⚡ e as outras) | Sim | Sim: o mesmo esquema | Nenhuma tela nova |
| **Notificações recebidas** | Sim | Sim, veja abaixo | Tela de Notificações: separador "Você / UniRad" (só o fundador vê) |
| **Votar em enquete** | Não | Bloquear no modo UniRad, porque falsearia o resultado | — |
| **Compartilhar (repost) / salvar** | Não por agora | Continuam pessoais | — |
| **Seguir / deixar de seguir** | Não por agora | O UniRad seguir pessoas não tem uso hoje e criaria a lista "UniRad segue…" | — |
| **Mensagens (conversas)** | Não nesta etapa | Seria grande: hoje "Fale com o UniRad" vai para o Retorno do Painel, não para conversa. Uma caixa de mensagens do UniRad seria um projeto separado | — |
| **Status** | Já existe | Não | Não |
| **Publicar post** | Já existe | Não | Opcional: com o modo ligado, o interruptor "Publicar como UniRad" já vem marcado |

**Quem recebe as respostas e os comentários oficiais**

Hoje:
- Comentário num post oficial: **ninguém** recebe aviso.
- Resposta a um comentário que você fez com a sua conta pessoal: vai para **você** (pessoal).

Proposta:
- Comentários em posts oficiais, respostas e curtidas em comentários do UniRad vão para a **caixa do UniRad**: avisos gravados com `user_id = 'unirad'`.
- Só administradores leem essa caixa, no separador **UniRad** da tela de Notificações.
- Vários comentários no mesmo post continuam virando **um aviso só** ("Simone e mais 2 comentaram"), como já é para todo mundo.
- **Alerta no celular** para a caixa do UniRad: proponho **não** enviar no começo, só o número no sininho. Decisão sua (pergunta 4).

---

## 5. Segurança

1. **Só o fundador consegue ativar.** O seletor só aparece para quem tem `admin`. O que vale mesmo é o servidor, que confere `is_admin` pela sessão em **cada** comentário, resposta ou curtida. Um aplicativo adulterado que mande "como UniRad" sem ser administrador recebe 403.

2. **Ninguém se passa pela UniRad pelo app.** O id `'unirad'` nunca é aceito vindo do app como autor. O servidor só o usa depois de conferir `is_admin`. Além disso, o cadastro e a troca de nome já bloqueiam nomes parecidos com "UniRad", "Oficial" e "Suporte", inclusive com letras disfarçadas.

3. **Comentário anônimo nunca mostra selo.** No modo UniRad, o servidor força `anon = 0`. Fora do modo, um comentário anônimo é gravado com o seu id pessoal e `anon = 1`, e o selo só aparece quando o autor é `'unirad'`. As duas coisas não se misturam.

4. **Se a sua conta for invadida.** Hoje o invasor já consegue publicar como UniRad, apagar posts oficiais e abrir o Painel. O modo não abre nada que já não esteja aberto. Proteções sugeridas:
   - **Pedir a sua senha para ligar o modo**, uma vez a cada X horas. Só confirma a senha que você já tem, não cria outra. Custa 1 leitura no D1 por ativação. Decisão sua (pergunta 2).
   - O modo **desliga sozinho** ao fechar o app.
   - No Painel, uma lista **"Atividade do UniRad"** com os últimos comentários e curtidas da marca, lida das linhas que já existem, sem tabela nova. Se aparecer algo que você não fez, você troca a senha, e todas as sessões caem.

5. **Nada do seu perfil pessoal vaza.** Os avisos de resposta e de curtida enviados como UniRad saem com o autor `'unirad'` e o nome "UniRad", nunca com o seu nome, foto ou id. Esse é o ponto que mais precisa de teste.

6. **Bloqueios.** Se alguém bloqueou a sua conta pessoal, a regra de hoje para conteúdo oficial é não filtrar. Para os avisos, proponho a regra conservadora: quem bloqueou você não recebe o alerta da resposta do UniRad, mas ainda vê o comentário no post.

---

## 6. Custo no D1

O caminho recomendado **não precisa de migração** e não cria tabela nova.

| Ação | Hoje (conta pessoal) | Como UniRad |
|---|---|---|
| Ligar ou desligar o modo | — | **0** (fica no aparelho). Com a confirmação de senha: 1 leitura por ativação |
| Abrir o app | igual | **igual**: nenhuma consulta a mais. Para o fundador, o número do sininho passa a somar também os avisos do UniRad na mesma consulta que já existe |
| Comentar ou responder | ~4 a 6 leituras e 1 gravação (o comentário), mais os avisos | **o mesmo**. Num post oficial passa a haver 1 aviso para a caixa do UniRad: 1 leitura e 1 gravação, mas comentários seguidos no mesmo post **atualizam a mesma linha** em vez de criar outra |
| Curtir comentário ou reagir a post | ~2 a 4 leituras e 1 gravação | **o mesmo** |
| Abrir Notificações > UniRad | — | 1 consulta, igual à das suas notificações pessoais, só quando você toca no separador |

**Se você preferir guardar quem agiu** (para quando houver mais de um administrador), seria preciso uma **migração**:

```sql
ALTER TABLE comments ADD COLUMN acted_by TEXT
```

Não proponho agora. Só com a sua aprovação.

---

## 7. Como ficaria

### Celular

Nada muda para quem não é fundador.

**Onde fica o seletor (só o fundador vê)**
- Em **Perfil**, no topo, junto ao seu nome, aparece uma pequena seta ⌄, como na troca de conta do Instagram.
- Tocar abre uma folha **"Atuar como"** com duas linhas: **[Seu nome]** (marcada) e **UniRad ✓ verde**.
- O mesmo atalho fica também no **Painel do fundador**, no alto.

**Como você sabe que está como UniRad**
- **Uma faixa verde fina, fixa, logo abaixo do topo:** "Atuando como UniRad · Sair". Ela aparece em todas as telas enquanto o modo estiver ligado. O botão **Sair** fica na ponta direita da faixa.
- Na caixa de comentário, no lugar do botão "anônimo", aparece o selo **"Como UniRad"** com o logo, o mesmo já usado no status.
- O seu avatar da barra de baixo (aba Perfil) vira o logo do UniRad.

### Computador (a partir de 1024 px)
- O seletor fica no **cartão do seu perfil, na coluna da esquerda**.
- A mesma faixa verde aparece no **topo da coluna central**.
- A caixa de comentário muda do mesmo jeito.

As capturas reais (iPhone 13, claro e escuro) ficam para a fase de prévia, depois que você escolher as opções abaixo, para não desenhar o que talvez mude.

---

## 8. Divisão em PRs (ordem recomendada)

Cada PR terá: teste que falha na main e passa no branch, bateria completa com os 7 roteiros, prévia com captura real antes de abrir e sw.js novo.

1. **PR 1: comentar e responder como UniRad.** Servidor (conferência de administrador, gravação com `'unirad'`, avisos saindo como UniRad, editar e apagar), seletor, faixa verde e selo "Como UniRad" na caixa de comentário. Celular e computador.
2. **PR 2: caixa de notificações do UniRad.** Comentários em posts oficiais e respostas a comentários do UniRad passam a avisar (hoje não avisam ninguém), mais o separador "Você / UniRad" e o número no sininho.
3. **PR 3: curtir e reagir como UniRad.** Reações em posts e curtidas em comentários.
4. **PR 4 (opcional): segurança extra.** Confirmação de senha ao ligar o modo e a lista "Atividade do UniRad" no Painel.

Fora por agora: mensagens do UniRad, seguir pessoas como UniRad e votar em enquete como UniRad.

---

## Perguntas para você decidir

1. **Abordagem:** aprova a **A** (modo na mesma sessão, sem segunda senha)?
2. **Senha ao ligar o modo:** pedir a sua senha ao ligar? Se sim, de quanto em quanto tempo (a cada vez, a cada 12 h, a cada 24 h)?
3. **Quando o modo desliga:** ao fechar o app (recomendado), após 30 min parado, ou só quando você tocar em "Sair"?
4. **Alerta no celular** para comentários e respostas no UniRad: só o número no sininho (recomendado no começo), ou também o alerta no celular?
5. **Onde fica o seletor:** no topo do Perfil, ao lado do nome (recomendado), também no Painel, ou só no Painel?
6. **Faixa verde:** aprova a faixa fixa "Atuando como UniRad · Sair" abaixo do topo?
7. **O que entra:** confirma comentar, responder, editar e apagar, curtir e reagir, e notificações? E deixar fora mensagens, seguir e votar?
8. **Quer as capturas reais** (iPhone 13, claro e escuro) do seletor, da faixa e da caixa de comentário antes do PR 1?

---

# Prévia (depois das suas decisões)

**Decisões registradas**
- Abordagem A.
- Senha ao ligar o modo, uma vez a cada 24 h.
- O modo desliga ao fechar o app.
- A caixa do UniRad aparece só no número do sininho, sem alerta no celular.
- O seletor fica no Perfil, ao lado do nome. No computador, num cartão na coluna da esquerda.
- Faixa verde no celular e no computador.
- Entram: comentar, responder, editar e apagar comentários, curtir e reagir, caixa do UniRad.
- Ficam fora: mensagens, seguir pessoas, votar em enquete.

As capturas são reais, feitas num banco local com dados fictícios (Deryck Prévia, Ana Souza, Carlos Lima), num iPhone 13 simulado, nos temas claro e escuro. O antes está à esquerda e o depois à direita. Nada foi feito na produção.

| Arquivo | O que mostra |
|---|---|
| `atuar-1-perfil-*.png` | O nome no Perfil ganha a seta ⌄ (só o fundador vê) |
| `atuar-2-seletor-e-senha-*.png` | A folha "Atuar como" e a tela "Confirme a sua senha" |
| `atuar-3-inicio-*.png` | A faixa verde "Atuando como UniRad · Sair", logo abaixo do topo |
| `atuar-4-comentarios-*.png` | A resposta sai como UniRad, com selo verde. A caixa de comentário mostra o logo e "Como UniRad" no lugar de "anônimo". A faixa também aparece no post aberto |
| `atuar-5-notificacoes-*.png` | Separador **Você / UniRad**. Na aba UniRad aparecem os avisos novos e, embaixo, "Comentários anteriores nos posts do UniRad" |
| `atuar-6-computador-*.png` | Faixa no topo da coluna central e cartão "Atuando como ⌄" na coluna da esquerda, acima do seu nome |

As capturas soltas estão em `capturas/`. O código usado está em `previa-prototipo.diff`.

## Como a prévia funciona por dentro

- **Senha a cada 24 h, sem migração e sem senha nova.** Quando você confirma a senha, o servidor grava **uma** linha na tabela de sessões que já existe, com o dono `ofc:<seu id>` e validade de 24 h. O app guarda um código num cookie protegido, que o JavaScript não lê. Essa linha não serve para entrar no app. Cada fundador tem no máximo uma linha, e a anterior é apagada.
- **Em cada comentário como UniRad**, o servidor confere duas coisas: que a conta é de fundador e que esse código está válido. Se o código venceu, a resposta é "Confirme a sua senha", e o app volta sozinho para a conta pessoal.
- **Desligar ao fechar o app:** o modo fica guardado só na sessão do navegador, que se apaga ao fechar.

## Os 12 comentários antigos

Dá para mostrá-los **barato e sem migração**. Na aba UniRad, a lista "Comentários anteriores" é lida direto dos comentários nos posts do UniRad, **só quando você toca na aba**. Nada é gravado.

**Custo:** 1 consulta por toque, que hoje lê cerca de 170 linhas (os posts mais os comentários deles), no máximo 30 comentários mostrados. Nada muda ao abrir o app.

**O que fica de fora:** esses antigos **não** entram no número do sininho. Para entrarem, seria preciso criar avisos na produção, o que é mudança de dados. Não fiz e não proponho.

## Custo no D1 (confirmado no protótipo)

| Ação | Custo |
|---|---|
| Abrir o app | Mesmo número de consultas. A contagem do sininho continua numa consulta só, agora somando também a caixa do UniRad (só para o fundador) |
| Confirmar a senha | 1 leitura de senha, 1 apagamento e 1 gravação. No máximo uma vez a cada 24 h |
| Ligar o modo já confirmado | 1 leitura |
| Comentar como UniRad | O mesmo de um comentário normal, mais 1 leitura de chave primária (o código das 24 h) |
| Comentário num post do UniRad | Agora avisa a caixa do UniRad. Comentários seguidos no mesmo post **atualizam a mesma linha** |

**Nenhuma migração** é necessária.

## Mudança no celular além das capturas

- Para quem não é fundador: **nada muda**.
- Para o fundador, com o modo desligado, só a seta ⌄ ao lado do nome e o separador Você / UniRad nas Notificações.

## Primeiro PR (proposta, quando você aprovar)

**"Comentar e responder como UniRad + caixa do UniRad"**, juntos, como você pediu:
- servidor e app como na prévia;
- editar e apagar comentários do UniRad;
- testes (um que falha na main e passa no branch);
- bateria completa com os 7 roteiros;
- sw.js na versão v200.

Curtir e reagir ficam para o PR seguinte.
