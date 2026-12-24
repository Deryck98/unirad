# Prévia do perfil, passo 2: grade, fixados, visualizações e destaques (E, F, G)

**Só prévia.** Não tem PR, não muda o `sw.js` e não toca no banco.
- O código de protótipo está neste ramo (`previas-perfil-3`) só para gerar as capturas.
- Ele roda por cima do passo 1 (☰, Configurações, aba Salvos, editar em grupos).
- Nada foi construído de verdade: E, F e G só serão feitos quando o dono mandar.

As capturas usam contas de exemplo e imagens desenhadas, e foram feitas no celular, em 360 e 390 de largura, no tema claro e no escuro.
- **Os números de visualização são INVENTADOS.** Toda captura que mostra números tem a faixa rosa "números INVENTADOS".
- `antes-*`: o perfil de hoje.
- `depois-*`: a prévia.
- `lado-a-lado/`: hoje e prévia, um ao lado do outro.

| Captura | O que mostra |
|---|---|
| 10-grade-dono | Grade de 3 por fileira no meu perfil: 3 fixados com alfinete, ícone de várias fotos, número de visualizações (inventado) |
| 11-texto-opcao-b / 11-texto-opcao-c | As outras duas opções de miniatura para post só de texto (a 10 já é a opção A) |
| 12-destaques-topo | Bolinhas de destaques abaixo de "Editar perfil / Compartilhar perfil", com "Novo" para o dono |
| 13-novo-destaque | Janela para criar um destaque com os status que estão no ar |
| 14-tocar-abre-e-rola | Tocar numa miniatura abre "Publicações" já naquele post; dá para rolar pelos outros |
| 15-carregando / 16-vazio | Grade carregando e perfil sem publicações |
| 17-outra-pessoa / 18-outra-pessoa-grade | O perfil visto por outra pessoa: destaques e grade, **sem** número de visualizações |

## E) Grade de 3 por fileira

- **Fica no lugar** da lista comprida de "Publicações", no meu perfil e no de outras pessoas. Só no celular: o computador continua como está.
- **Aba "Fotos": recomendo juntar na grade e tirar a aba.** A grade já mostra a capa de cada foto, então a aba Fotos repetiria o mesmo conteúdo. No meu perfil ficam duas abas: Grade e Salvos (só você vê).
- **O que cada miniatura mostra:**
  - post com foto: a capa;
  - várias fotos: o ícone de várias fotos no canto de cima à direita;
  - fixado: o alfinete no canto de cima à esquerda.
- **Post só de texto, três opções:**
  - **A (recomendo):** fundo azul-marinho do UniRad, a categoria em amarelo e as primeiras linhas do texto em branco. É a cor do topo do app e se lê bem nos dois temas.
  - **B:** fundo do cartão (claro ou escuro, conforme o tema) com um traço amarelo à esquerda. É mais discreta, mas some no meio das fotos.
  - **C:** degradê azul-marinho, com aspas amarelas e a categoria embaixo. É mais enfeitada e cabe menos texto.
- **Post anônimo nunca entra na grade**, nem na sua nem na de outra pessoa.
  - O servidor de hoje já filtra isso na busca dos posts de um perfil (`p.anon = 0`).
  - Na prévia foi criado um post anônimo de exemplo, e ele não apareceu em nenhuma das duas grades.
- **Ao tocar:** abre "Publicações", que é a lista de posts do perfil com o cartão de sempre, já no post tocado. Dá para rolar para cima e para baixo pelos outros.
- **Carregar aos poucos:** 18 miniaturas, e mais 18 quando a pessoa chega perto do fim. Enquanto carrega, aparecem quadrados cinza. O perfil vazio tem um convite para a primeira publicação.

**No servidor:** só aceitar `?lim=18` na busca de posts de um perfil (hoje vem de 20 em 20). Não tem tabela nova nem coluna nova.

**Custo no banco:** igual ao de hoje.
- Cada página da grade lê até 18 posts pelo índice `idx_posts_user (user_id, created_at)`, que já existe.
- Com 800 ou com 5.000 pessoas, o custo é o mesmo de abrir um perfil hoje.

## F) Fixar até 3 posts e número de visualizações (só o dono vê)

### Fixar até 3
- O **fixado de hoje** (`users.pinned_post_id`) continua onde está e vira o **primeiro** da lista. Nenhum dado é copiado nem alterado.
- Os outros dois ficam numa coluna nova do post.
- No menu "⋯" do post aparece "Fixar no perfil (2 de 3)". Com 3 fixados, o app pede para desafixar um antes.
- Post anônimo e post de comunidade continuam sem poder ser fixados, como hoje.

### Visualizações, uma vez por pessoa em cada post, sem amostra
- **Quando conta:** quando o post fica pelo menos 1 segundo na tela de outra pessoa, ou quando ela abre o post.
- **Quem não conta:** o próprio autor e a mesma pessoa de novo.
- **Como o app envia:** junta os posts vistos e manda tudo de uma vez a cada 10 segundos. O celular guarda o que já mandou, para não mandar de novo.
- **No servidor:** "gravar se ainda não existe". Só quando grava pela primeira vez, soma 1 no contador do post. É contagem exata, não estimativa.
- **Quem vê o número:** só o dono, na miniatura da grade. Ninguém mais vê, nem o número nem quem viu.
- **Proposta para o banco não crescer sem fim:** contar só nos **primeiros 30 dias** do post. Depois disso o número fica parado, e uma tarefa automática apaga, toda noite, as marcas de "quem já viu" dos posts com mais de 30 dias.

### SQL PROPOSTO (só acrescenta; NÃO aplicado)
```sql
-- fixar até 3 (o 1º continua sendo users.pinned_post_id, sem copiar nada)
ALTER TABLE posts ADD COLUMN fixado_em INTEGER;
CREATE INDEX IF NOT EXISTS idx_posts_fixado ON posts (user_id, fixado_em) WHERE fixado_em IS NOT NULL;

-- visualizações: uma por pessoa em cada post
ALTER TABLE posts ADD COLUMN vistas INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS post_vistas (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  em INTEGER NOT NULL,
  PRIMARY KEY (post_id, user_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_post_vistas_em ON post_vistas (em);
```

### Custo no banco
Suposição: metade das pessoas abre o app por dia e cada uma vê uns 30 posts novos de outras pessoas.

**Fixar**
- Quando a pessoa fixa: 1 gravação.
- Ao abrir um perfil: mais 1 leitura de até 3 linhas, pelo índice parcial `idx_posts_fixado`.
- Isso fica abaixo de 1% do que o app já usa hoje.

**Visualizações**
- Cada visualização nova faz 2 gravações: a marca e o contador.
- Uma visualização repetida faz 1 leitura pela chave (post, pessoa) e nenhuma gravação.
- A limpeza da noite usa `idx_post_vistas_em`.

| | Hoje (cerca de 800 pessoas) | 5.000 pessoas |
|---|---|---|
| Visualizações novas por dia | cerca de 12 mil | cerca de 75 mil |
| Gravações por dia | cerca de 24 mil | cerca de 150 mil |
| Gravações por mês | cerca de 720 mil | cerca de 4,5 milhões |
| Tamanho da tabela (janela de 30 dias) | cerca de 360 mil linhas, uns 36 MB | cerca de 2,2 milhões de linhas, uns 225 MB |

- **Atenção:** o plano gratuito do Cloudflare permite **100 mil gravações por dia**. Com 5.000 pessoas, as visualizações sozinhas passariam disso. No plano pago dos Workers, o mês já inclui 50 milhões de gravações, então sobra muito.
- Hoje o banco inteiro tem uns 8 MB.

## G) Destaques (bolinhas no perfil)

- **Onde ficam:** as bolinhas aparecem abaixo de "Editar perfil / Compartilhar perfil" (para outra pessoa, abaixo de "Seguir / Mensagem"). Elas rolam para o lado. A primeira bolinha, "Novo", só aparece para o dono.
- **De onde vem o status:** hoje o app **apaga o status (e a foto) depois de 24 horas**. Por isso, **recomendo destacar só status que ainda estão no ar**. A pessoa também pode destacar direto no próprio status, pelo menu "⋯" → "Destacar no perfil".
  - O status que entra num destaque deixa de ser apagado.
  - A outra opção seria guardar um arquivo de todos os status por 30 dias, como o Instagram faz. Ela custa mais espaço de fotos e não recomendo agora.
- **Status anônimo nunca pode entrar** num destaque.
- **Quem vê:** os mesmos que veem o status hoje (perfil privado: só quem segue).
- **Limite sugerido:** 10 destaques por pessoa e 30 status em cada um.

### SQL PROPOSTO (só acrescenta; NÃO aplicado)
```sql
CREATE TABLE IF NOT EXISTS destaques (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  capa TEXT,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_destaques_user ON destaques (user_id, ordem);
CREATE TABLE IF NOT EXISTS destaque_itens (
  destaque_id TEXT NOT NULL,
  story_id TEXT NOT NULL,
  ordem INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (destaque_id, story_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_destaque_itens_story ON destaque_itens (story_id);
```
- **No servidor:** a limpeza de status vencidos passa a pular os que estão em algum destaque, usando `idx_destaque_itens_story`.
- **Ao apagar um status** que está num destaque, ele sai do destaque.

**Custo no banco**
- Criar um destaque: algumas gravações, uma vez só.
- Abrir um perfil: mais 1 leitura de até 10 linhas, por `idx_destaques_user`.
- Abrir um destaque: até 30 linhas.
- Com 800 pessoas fica bem abaixo de 1% de hoje. Com 5.000, uns 1 a 2 milhões de leituras por mês, que é pouco perto do limite.
- O que mais cresce é o **espaço das fotos** dos status guardados. Com 5.000 pessoas, se 1 em cada 5 usar 30 status de uns 200 KB, são uns 6 GB.

## O que dá para construir em cada PR (recomendação)

1. **PR da grade (E).** Não mexe no banco e pode ir sozinho.
2. **PR de fixar 3 e visualizações (F).** Tem migração: 2 colunas, 1 tabela e 2 índices.
3. **PR dos destaques (G).** Tem migração: 2 tabelas e 2 índices.

Cada um sobe o `sw.js` uma vez, e o próximo só é aberto depois que o anterior for mesclado.

## Perguntas que dependem do dono

1. **Miniatura de texto:** A, B ou C? (Recomendo A.)
2. **Aba "Fotos":** tirar e juntar tudo na grade? (Recomendo tirar.)
3. **Visualização:** conta com 1 segundo na tela, ou só quando abre o post? E fica só nos primeiros 30 dias do post? (Recomendo: 1 segundo na tela, e só 30 dias.)
4. **Plano do Cloudflare:** com 5.000 pessoas as visualizações passam do limite diário do plano gratuito. Qual plano você usa hoje?
5. **Destaques:** só com status que estão no ar? (Recomendo.) Ou guardar um arquivo de 30 dias?
6. **Limites:** 10 destaques com 30 status cada está bom?
7. **Ordem dos fixados:** o de hoje primeiro e depois os outros, do mais novo para o mais antigo. Está bom?
