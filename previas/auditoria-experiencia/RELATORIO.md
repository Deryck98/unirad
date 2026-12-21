# Auditoria de experiência do UniRad (só olhar e propor)

Feita no servidor local, com toque simulado no iPhone 13 (390 e 360 px, claro e escuro). Todos os nomes são inventados. Nada do app foi mudado e nenhum SQL foi aplicado.

As capturas "antes" estão nesta pasta: `a..` é a pessoa nova, `b..` é quem volta. As prévias do "depois" são os arquivos `depois-..`.

Cada prévia foi montada só na página aberta no navegador de teste e leva a etiqueta roxa "PRÉVIA". Não alterei nenhum arquivo do app para fazê-las.

## Medidas (o que a pessoa sente)

| O que | Tempo |
|---|---|
| Abrir o app até sumir a tela de entrada (logo animada) | **3,5 a 4 s, em toda abertura** |
| ...e o feed já estava pronto aos | 1,3 s |
| Mesma abertura com 4G fraco simulado, até o 1º post | 3,0 s |
| Criar cadastro (do toque até a 1ª tela do app) | 1,3 s |
| Abrir status, Avisos, Busca, Conversas, publicar | 50 a 110 ms |
| Trocar de aba ou de feed (Minha região / Brasil todo) | 50 a 250 ms |

**O que pesa:**
- **A espera fixa da logo.** Ela fica 3 s na tela mesmo com o feed pronto (`app.js:7752-7764`).
- **O tamanho do app.** O `app.js` tem 809 KB (235 KB comprimido) e é baixado inteiro na primeira vez, com tudo dentro: Painel do fundador, editor de status, Cursos.

Fotos e vídeos não foram medidos de verdade, porque o banco local não tem imagens reais.

## O que já existe e funciona bem (motivos para voltar)

- **Feed e Início:**
  - esqueleto de carregamento (`app.js:1862`);
  - o Início volta no mesmo ponto da rolagem (`app.js:3098-3104`);
  - aviso de "novas publicações" sem recarregar (`app.js:7883`).
- **Avisos e conversas:**
  - curtidas agrupadas nos Avisos ("Fulano e mais 2", `app.js:5104`);
  - conversas abrem na hora.
- **Conteúdo do dia e da semana:**
  - Pergunta do dia e Notícia do dia;
  - "Sua vez da semana" e status no topo.
- **Pessoas:**
  - "Pessoas em comum" e hobbies;
  - o passo a passo do primeiro dia já sugere colegas para seguir (`a05b`).

## Melhorias propostas (no máximo 15)

**Custo no banco D1.** Considero cerca de 150 pessoas ativas por dia hoje e cerca de 1.000 com 5.000 pessoas. "0" quer dizer que nada muda no banco, porque tudo fica no aparelho.

| # | O que é | Por que ajuda | Tela (antes) | Esforço | D1 por mês: hoje / 5.000 pessoas | Risco |
|---|---|---|---|---|---|---|
| 1 | **Abertura rápida.** A logo completa só na 1ª vez no aparelho; nas outras, ela sai assim que o feed estiver pronto (até 1 s). | Ganha 2 a 3 s em toda abertura. É o maior atrito medido. | `b01`, `app.js:7763` | pequeno | 0 / 0 | baixo |
| 2 | **Início compacto.** "Instale o app" e "Seu pagamento atrasou?" viram um cartão fino de uma linha, um de cada vez. | Hoje, no 360, o 1º post só começa a 592 px de 780 (quase meia tela de avisos). Na prévia ele sobe 121 px. | `b01`, `app.js:3073` e `1156` | pequeno | 0 / 0 | baixo |
| 3 | **Atalhos à vista.** Pessoas, Cursos, Agenda, Comunidades e Vagas numa fileira com ícone, sem rolar para o lado. | Hoje a pílula de Cursos começa a 814 px, fora da tela (no 360). Quase ninguém acha. | `b01`, `app.js:2036` | pequeno | 0 / 0 | baixo |
| 4 | **Avisos consistentes.** O ícone vira sino, o título vira "Avisos" (hoje diz "Notificações") e "seguiu você de volta" é agrupado. | Hoje o ⚡ quer dizer "avisos" no topo e "reagir" no post. E três linhas de "seguiu você" viram uma só. | `b05`, `app.js:5760`, `5088`, `5120` | pequeno | 0 / 0 | baixo |
| 5 | **Busca que sugere.** Com o campo vazio, mostra as buscas recentes (só no aparelho), o "Em alta" (que já existe) e atalhos. | Hoje a busca vazia só diz "Digite pelo menos 2 letras". | `b07`, `app.js:477` | pequeno | 0 / 0 | baixo |
| 6 | **Reagir com animação leve.** Um pulo de 150 ms no ⚡ e o número sobe. | Dá retorno claro de que o toque contou. | `a10` | pequeno | 0 / 0 | baixo |
| 7 | **Fim do feed com convite.** "Você viu tudo da sua região" com botões para Brasil todo e Seguir colegas. | Hoje o feed só acaba. | `b04` | pequeno | 0 / 0 | baixo |
| 8 | **Estados vazios com convite.** Mural sem relatos ("Seja quem abre o caminho, de forma anônima"), conversas e perfil sem posts. | Hoje aparece "Relatos 0" e "Atraso médio —" sem orientação. | `b08`, `app.js:1059` | pequeno | 0 / 0 | baixo |
| 9 | **Completar o perfil em 3 passos** (foto, hobbies, capacitação), com barrinha de progresso. Some quando estiver completo. | Perfil completo ajuda a achar colegas e vagas. Hoje são cartões soltos. | `b10`, `app.js:4519` | pequeno | 0 / 0 | baixo |
| 10 | **Mensagens no mesmo formato das outras janelas.** Hoje abre como página inteira com seta; Avisos e Busca sobem de baixo e fecham deslizando. | Consistência do voltar e do deslizar para fechar. | `b06`, `app.js:4720` | médio | 0 / 0 | médio (mexe na navegação) |
| 11 | **Lembrar a aba do feed** (Minha região / Brasil todo / Seguindo) entre aberturas. | Quem prefere o Brasil todo não precisa trocar toda vez. | `b03`, `app.js:103` | pequeno | 0 / 0 | baixo |
| 12 | **Primeiro dia: "Seguir todos da minha região"** no passo a passo, mais a sugestão de um primeiro post ("Me apresento: ..."). | O 1º feed fica vivo mais rápido. | `a05b`, `a06` | pequeno | só as gravações dos próprios "seguir" (as mesmas de tocar um a um): 0 a mais | baixo |
| 13 | **"Hoje na radiologia".** Um cartão só, com a Pergunta do dia, a Notícia do dia e o "Sua vez da semana", no lugar de 3 lugares diferentes. | Um motivo claro para abrir todo dia, com valor real. | `b01` | médio | 0 / 0 (os dados já chegam com o feed) | baixo |
| 14 | **Resumo da semana da região** (domingo, no Início): posts mais comentados, vagas novas, atrasos relatados. Só números, sem nomes; o anônimo continua anônimo. | Mostra o que a categoria fez na semana. | `b04` | grande | leituras: cerca de 4.000 / 40.000 (1 conta por região por semana, índice `idx_posts_region`). Gravações: cerca de 80 / 80 (1 linha por região por semana) | médio: precisa de uma tabela nova (migração só aditiva, com a sua aprovação) |
| 15 | **App mais leve:** baixar as partes raras (Painel do fundador, editor de status, Cursos) só quando abrir. | Menos espera na 1ª vez e no 4G fraco. | (medida acima) | grande | 0 / 0 | médio |

Nenhuma proposta usa urgência falsa, contador de vício ou mudança nas regras de anonimato e privacidade.

## As 5 de maior impacto e menor custo: prévias para aprovar

1. **Abertura rápida:** `depois-1-abertura-rapida-390-escuro.png` (linha do tempo de antes e depois).
2. **Início compacto:** `depois-2-inicio-compacto-390-claro.png` (o 1º post sobe de 548 para 427 px).
3. **Atalhos à vista:** `depois-3-atalhos-390-claro.png`.
4. **Avisos com sino e agrupados:** `depois-4-avisos-agrupados-360-escuro.png`.
5. **Busca que sugere:** `depois-5-busca-sugestoes-360-claro.png`.

Todas custam 0 no banco.

## Ordem sugerida (um PR por lote)

1. **Lote 1:** #1 abertura rápida e #11 lembrar a aba.
2. **Lote 2:** #2 Início compacto e #3 atalhos.
3. **Lote 3:** #4 Avisos (sino, título, agrupar) e #6 reagir com animação.
4. **Lote 4:** #5 busca que sugere, #7 fim do feed e #8 estados vazios.
5. **Lote 5:** #9 completar o perfil e #12 primeiro dia.
6. **Lote 6:** #13 "Hoje na radiologia".
7. **Lote 7:** #10 Mensagens no mesmo formato.
8. **Lote 8:** #15 app mais leve.
9. **Lote 9:** #14 resumo da semana. Só com a sua aprovação da migração.

## Notas do percurso

- **Cadastro:** são 2 passos claros, e a escolha "Tenho CRTR / Sou estudante" está bem visível (`a03`, `a04`).
  - O passo 2 do estudante pede 6 campos e 2 caixas de marcar. Está ok.
  - O botão "Criar cadastro" fica abaixo da dobra no 360.
- **Banco local:** tem colegas repetidos (sobra de testes antigos), por isso aparecem nomes duplicados em `a05b` e `a07`. Não é defeito do app.
