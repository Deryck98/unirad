# Polimento visual: um padrão só (PRÉVIA, nada mudou no app)

Capturas reais do app rodando no computador de teste, em 360 e 390, claro e escuro. Contas, textos e imagens são inventados.
O "depois" é a mesma tela, no mesmo instante, com o arquivo `depois.css` por cima. Esse arquivo não é usado pelo app.

| Pasta | O que tem |
|---|---|
| `folhas/01` a `folhas/17` | Antes e depois lado a lado, 17 telas, cada folha com 360 e 390, claro e escuro |
| `folhas/inventario-*` | As 52 telas de hoje numa folha só, por aparelho e tema |
| `antes/` e `depois/` | As capturas soltas, uma por tela (`390-claro`, `390-escuro`, `360-claro`, `360-escuro`) |

Sem "depois" de propósito: ver status, novo status e tela de entrada. A conversa e a lista de mensagens saem iguais: já foram refeitas há pouco.

## 1. O que está desencontrado hoje

**Defeitos (não é gosto, está errado):**
1. **Formulários:** o conteúdo aparece por baixo dos botões fixos (Divulgar evento, Nova publicação, Editar perfil, Relatar atraso).
2. **Apagar conta:** "Apagar tudo" é um botão amarelo igual ao de publicar, com letra vermelha difícil de ler (contraste 3,0; o mínimo é 4,5).
3. **Comunidade:** para quem administra, o botão ⋮ fica cortado na borda da tela, em 390 e mais ainda em 360.
4. **Perfil em 360:** "publicações" encosta em "seguidores".
5. **Abas Minha região / Brasil todo:** 24 px de altura sobrando, com o risco amarelo longe do nome.
6. **Botões lado a lado** (Cancelar e Publicar, Meus cursos e Divulgar): desalinhados em alguns pixels.
7. **Entrar:** "Esqueci minha senha" azul sobre azul-marinho, difícil de ler (contraste 3,6).
8. **Tema escuro:** a chave desligada quase some.
9. **Denunciar perfil:** a janela "Qual o motivo?" não tem alça e não entra no botão voltar, ao contrário das outras (visto no código).

**Falta de padrão:**

| Assunto | Hoje |
|---|---|
| Letras | Existe uma escala de 6 tamanhos, mas o arquivo de estilos usa mais 41 tamanhos soltos. Nas telas capturadas aparecem 21 |
| Cantos | 22 medidas soltas, além das 3 oficiais |
| Botões | 5 alturas (40, 44, 46, 48, 52); quase todos em pílula, mas retos no Perfil e nos Avisos |
| Botão secundário | Contorno escuro em quase tudo, cinza cheio no Perfil |
| Janela de baixo | Título pequeno à esquerda na maioria, no meio em Comentários; muito vazio no topo |
| Campo de busca | 3 jeitos: branco com contorno (Buscar), cinza (Configurações), cinza com borda (Comunidades) |
| Escolhas | 3 jeitos de marcar: fundo escuro, contorno azul (Vagas/Concursos), contorno fino |
| Foto nas listas | 28 px em Pessoas e Seguidores, 52 nos Avisos, 54 nas Mensagens. Com o anel, o nome sai do alinhamento |
| Tela vazia | 4 jeitos: círculo escuro, círculo cinza, círculo amarelo em cartão, emoji em cartão |
| Carregando | Desenho mais para dentro que a lista de verdade; a Loja mostra só "Carregando…" |
| Confirmações | 23 perguntas usam a caixa cinza do navegador, fora do visual do app |
| Cartões do Início e do Perfil | Larguras e cantos diferentes, um embaixo do outro |
| Ícones | Mesma espessura (bom), mas 18 tamanhos, contando logo e desenhos |

## 2. Padrão proposto

| Item | Regra |
|---|---|
| Espaços | 4, 8, 12, 16 e 24. Margem da tela: 16 (cartões do Início: 12) |
| Letras | As 6 que já existem: 12 detalhe, 14 apoio e abas, 16 texto, 18 título de janela, 22 título de tela, 28 número grande |
| Cantos | 8 (miniaturas), 14 (cartões e campos), 20 (janelas) e pílula (botões, escolhas, busca) |
| Botão principal | Amarelo, letra azul-marinho. Um por tela |
| Botão secundário | Cinza suave, sem contorno |
| Botão de perigo | Vermelho com letra branca, só para apagar |
| Altura dos botões | 48 nos formulários, 40 nas listas |
| Escolhas | Pílula de 36; marcada em azul-marinho (amarelo no escuro) |
| Janela de baixo | Alça curta, título de 18 no meio, fechar à direita, linha fina embaixo. Botões fixos encostados no fim |
| Foto da pessoa | 34 no topo do post e nos comentários, 44 nas listas, 52 a 54 em avisos e mensagens, 62 no status, 94 no perfil. O anel cabe dentro do tamanho |
| Tela vazia | Círculo amarelo-claro com ícone, frase curta, explicação e botão amarelo |
| Carregando | Desenho cinza do mesmo tamanho e lugar da lista que vai chegar |
| Aviso rápido | Pílula escura acima do menu, numa linha sempre que couber |
| Ícones | 16 dentro de texto, 20 em botões e listas, 24 no topo, 26 no menu |

Continuam iguais: amarelo e azul-marinho, anel de status, selos, contadores e logo. Tudo sai das variáveis que o app já tem.

**O que esta prévia ainda não mostra:** a troca dos tamanhos de letra e de ícone soltos (lote 5) e a janela nova de confirmação (lote 4). No "depois", essas duas coisas estão como hoje.

## 3. Lotes (um PR por vez, do mais seguro ao mais mexido)

| Lote | O que muda | Arquivos do app | Risco | Pixel a pixel (360 e 390, claro e escuro) |
|---|---|---|---|---|
| **1. Consertos** | Defeitos 1 a 8 | `styles.css` | Baixo | As 52 telas. Só mudam as dos defeitos; o resto fica idêntico |
| **2. Janelas, busca e escolhas** | Topo das janelas, campo de busca, pílulas, janela de denúncia (defeito 9) | `styles.css`, um trecho de `app.js` | Médio: aparece em cerca de 40 janelas | As 52 telas. Início, abas e conversa idênticos. Testar deslizar e voltar em cada tipo de janela |
| **3. Botões e listas** | 3 botões, fotos de 44, Compartilhar, Salvos, Avisos, Comunidades | `styles.css` | Médio: botão está em todo lugar | As 52 telas, mais as de plano, curso e currículo |
| **4. Vazio, carregando e confirmações** | Uma tela vazia, um carregando, um aviso rápido, janela própria no lugar das 23 caixas do navegador | `styles.css`, `app.js` | Médio para alto: mexe em apagar, sair e denunciar | Telas vazias e de espera; testar o toque em cada uma das 23 perguntas |
| **5. Início, Perfil, letras e ícones** | Cartões da mesma largura, tamanhos soltos trocados pela escala | `styles.css`, `app.js` | O mais alto: muda um pouco em toda parte | Todas as telas, conferidas uma a uma, mais status e editor idênticos |

Todo lote também sobe a versão do `sw.js`, traz teste novo em `testes/` e repete os testes que tocam no que mudou. Há testes que conferem tamanho de botão, janela e lista; no lote 4, três deles esperam a caixa do navegador e precisam ser atualizados junto.
**Nenhum lote mexe no banco.** Custo no D1: zero leitura e zero gravação a mais.
O computador (1024 px ou mais) não muda: todas as regras valem só abaixo disso.

**Conflito com os destaques do perfil:** o lote 5 mexe nos mesmos cartões e no topo do perfil. Os lotes 1 e 3 tocam só nos números e nos botões de lá. O melhor é mesclar os cinco antes de começar os destaques. Se os destaques precisarem vir antes, faça os lotes 1 a 4, depois os destaques, e deixe o 5 para o fim.

## Como as capturas foram feitas

`capturar.cjs` abre cada tela, fotografa, põe o `depois.css` por cima e fotografa de novo. `folhas.py` monta as folhas. Tudo no servidor e no banco locais.
As contas inventadas vêm de um arquivo fora do repositório, porque ele guarda e-mails de teste e a entrada das contas; sem ele o `capturar.cjs` não roda.
Em "Divulgar evento", a data aparece em inglês por causa do navegador de teste.
