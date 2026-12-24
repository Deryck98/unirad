# Prévia: post com várias fotos (carrossel)

Só prévia. Nada disto está no app, e nada foi aplicado no banco.

As capturas são reais: o app rodando no computador, com um protótipo que existe só para tirar as fotos de tela. Foram feitas no iPhone 13 simulado (390) e num celular estreito (360), nos temas claro e escuro. As contas são de exemplo e as fotos são desenhos neutros numerados de 1 a 5.

## Como fica

| Arquivo | O que mostra |
|---|---|
| `01-compositor-sem-foto` | A nova publicação, igual a hoje. |
| `02-fotos-escolhidas-na-galeria` | Depois de escolher 3 fotos de uma vez na galeria: aparece uma fileira de miniaturas. A 1ª tem a etiqueta "Capa", cada uma tem um X, e o "+" adiciona mais. Abaixo está escrito "3 de 5 fotos". |
| `03-miniaturas-reordenando` | Segurando a 1ª foto e arrastando para o lado. A foto fica "levantada" e o lugar de destino aparece tracejado. |
| `04-limite-de-5-atingido` | Com 5 fotos, o "+" some e aparece "Limite de 5 fotos por post. Tire uma para trocar." |
| `05-inicio-foto-1-de-3` | O post no Início, com a pílula "1/3" no canto de cima à direita. |
| `06` e `07` | O post depois de passar para a 2ª e para a 3ª foto, com as bolinhas embaixo marcando a atual. |
| `08-carregando-a-proxima` | Enquanto a próxima foto chega, aparece um fundo cinza que brilha (esqueleto). |
| `09-perfil-grade-icone-varias` | Na grade de fotos do perfil, um ícone de "várias fotos" no canto da miniatura. |
| `10-salvos` | Posts salvos: miniatura da capa com o ícone de várias fotos. Hoje os salvos não têm miniatura; a prévia acrescenta uma pequena, à direita. |
| `11-cartao-no-chat` | Post enviado no chat: a capa, com o ícone e "+2". |
| `12-publicacao-aberta` | O post aberto, com o mesmo carrossel. |

Observações:
- **A tela da galeria** é do próprio celular (iPhone ou Android), não do UniRad. Por isso não dá para capturar. A captura 02 mostra o momento logo depois de escolher.
- **Tamanho das fotos:** todas ficam no tamanho da 1ª, sem pulo de altura ao passar.
- **No iPhone 13**, com a 1ª foto em pé (4:5), a foto inteira mais as bolinhas não cabem entre as abas e a barra de baixo. Por isso a captura 05 mostra o contador e as 06 e 07 mostram as bolinhas. No celular de 360 cabe tudo.
- **Toque duplo para curtir** não existe hoje no app. Tocar na foto continua ampliando, como hoje.
- **Post de uma foto só** fica exatamente como hoje.
- **O limite** fica num lugar só do código: `FOTOS_MAX = 5`.
- **Carregar aos poucos:** só a foto que está na tela e a vizinha são baixadas. Ninguém baixa as 5 de uma vez.

## Proposta de banco (NÃO aplicada)

**Recomendado: uma coluna nova em `posts`**, com as chaves das fotos extras numa lista. A coluna `image` continua sendo a capa.

```sql
-- migrations/00NN_post_fotos.sql (só acrescenta; posts antigos ficam com NULL e não mudam)
ALTER TABLE posts ADD COLUMN fotos TEXT;  -- ex.: ["chave2.jpg","chave3.jpg"] (só as extras, na ordem)
```

Por que a coluna e não uma tabela:
- As fotos extras vêm **na mesma linha** que o Início já lê. Fica com **zero consultas a mais e zero leituras a mais** por página.
- Com uma tabela nova (`post_fotos`), cada página do Início precisaria de **1 consulta a mais**.

A tabela também serve, se preferir:

```sql
CREATE TABLE IF NOT EXISTS post_fotos (post_id TEXT NOT NULL, posicao INTEGER NOT NULL, chave TEXT NOT NULL, PRIMARY KEY (post_id, posicao));
-- a chave principal já serve de índice por post_id
```

Com a tabela, cada página do Início faria mais uma consulta, `SELECT post_id, posicao, chave FROM post_fotos WHERE post_id IN (...)`. Ela leria cerca de 8 linhas a mais por página de 20 posts.

**Apagar e cópia de segurança:**
- Cada foto extra é registrada em `uploads`, como a foto de hoje.
- Ao apagar o post, cada foto passa pela mesma rotina que já existe para a foto única: some do armazenamento e a cópia vai para a lixeira de 30 dias. Não sobra foto órfã.
- A cópia diária das fotos já confere tudo o que está em `uploads`, então inclui as extras sem trabalho a mais.

## Custo

**Hoje (consulta só de leitura na produção):**
- 792 pessoas;
- cerca de 370 posts por mês, 317 deles com foto.

**Para 5.000 pessoas** usei a mesma proporção: cerca de 2.300 posts por mês.

**Suposições:**
- 20% dos posts com várias fotos;
- em média 2 fotos extras por post com limite 5, e 3,5 com limite 10;
- cada foto ocupa cerca de 0,5 MB (foto comprimida no celular mais a miniatura do Início), e 1 MB contando a cópia de segurança.

**Por mês:**

| | 800 pessoas, limite 5 | 800 pessoas, limite 10 | 5.000 pessoas, limite 5 | 5.000 pessoas, limite 10 |
|---|---|---|---|---|
| Fotos extras | ~150 | ~260 | ~930 | ~1.630 |
| Armazenamento a mais (com a cópia) | ~0,15 GB | ~0,26 GB | ~0,9 GB | ~1,6 GB |
| Gravações a mais no banco (registro de cada foto) | ~300 | ~520 | ~1.900 | ~3.300 |
| Leituras a mais no banco (conferir as fotos ao publicar) | ~150 | ~260 | ~930 | ~1.630 |
| Consultas a mais no Início (com a coluna) | 0 | 0 | 0 | 0 |

**Em dinheiro:**
- **Armazenamento:** o plano gratuito das fotos cobre 10 GB. Com 5.000 pessoas e limite 5, as fotos extras somam cerca de 11 GB em um ano. Isso passaria do gratuito em centavos de dólar por mês. Com limite 10 seriam cerca de 20 GB por ano.
- **Abrir fotos:** não tem custo de saída. Como a foto seguinte só baixa quando a pessoa passa o dedo, quem não passa não gasta nada.
- **Banco:** os números acima são muito pequenos perto do que o plano já inclui (milhões de linhas por mês).

**Limite de 5 ou 10:** o limite 5 é bom para o custo. Com 10, as fotos extras e o espaço crescem cerca de 75%, mas continuam baratos. O Início não muda nos dois casos, porque usa a coluna. Recomendo começar com 5.
