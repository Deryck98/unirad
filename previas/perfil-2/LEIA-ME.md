# Prévia: perfil do UniRad mais organizado (inspirado no perfil do Instagram)

**Só prévia.** Nada disto está no app. O código mudado neste ramo (`app.js` e `styles.css`) serve só para tirar as capturas reais. Aqui não há PR, mudança no `sw.js` nem mudança no banco.

- Contas de exemplo ("Conta Exemplo" e "Conta Exemplo Dois") e imagens desenhadas, sem pessoas.
- Nenhuma imagem do Instagram foi copiada.
- Os números de visualizações e os destaques das capturas são **de mentira**, porque o servidor ainda não guarda esses dados. Foram colocados só na hora da captura.

## Capturas

- `antes-*` e `depois-*`: telas inteiras, em 390 e 360 de largura, nos temas claro e escuro.
- `lado-a-lado/`: o antes e o depois juntos, na mesma imagem.

| Número | Tela |
|---|---|
| 01 | Topo do meu perfil |
| 02 | Aba de fotos (grade) |
| 03 | Perfil de outra pessoa |
| 04 | Editar perfil |
| 05 | Configurações (hoje ficam no fim do perfil; na prévia têm tela própria) |
| 06 (só depois) | Configurações com a busca ("senha") |
| 07 (só depois) | Aba Salvos dentro do perfil |
| 08 (só depois) | Aba Publicações com o post fixado no topo |
| 09 (só depois) | Editar perfil no grupo "Informações profissionais" |

## Como é hoje

**Já existe:**
- Foto grande com o anel do status, nome com selo, contadores em linha (publicações, seguidores, seguindo), bio com emojis, quebras de linha e @menções, links e o local de trabalho.
- "Editar perfil" e "Compartilhar perfil".
- Atalhos para Capacitações, Experiências e Conquistas, e o "Complete seu perfil".
- Abas com ícones (Publicações e Fotos) e grade de fotos. Tocar numa foto da grade abre o post.
- Fixar **1** post no perfil. Post anônimo não pode ser fixado.
- No post: curtir (⚡), comentar, repostar, enviar e salvar.
- "Editar perfil" com nome, região, bio, links, hobbies, capa, local de trabalho, capacitações e experiências.

**Não existe:**
- Destaques.
- Mais de 1 post fixado.
- Número de visualizações por post.
- Salvos dentro do perfil (hoje ficam escondidos nas Configurações).
- Busca nas Configurações.
- Configurações em tela própria: hoje elas ficam **no fim do perfil, depois de todos os posts**, e é preciso rolar tudo para achar "Trocar senha" ou "Sair".

## Comparação com o Instagram

| Item do Instagram | Decisão | Motivo |
|---|---|---|
| Botão "+" no topo | JÁ TEMOS | O "+" amarelo da barra de baixo. |
| Nome de usuário com setinha (trocar de conta) | JÁ TEMOS (só fundador) | "Atuar como UniRad". Para os outros, uma conta por pessoa. |
| Ponto vermelho e avisos com número | JÁ TEMOS | O ⚡ do topo com o número. |
| Menu ☰ | VALE TER | Tira as Configurações do fim do perfil (feito na prévia). |
| Foto grande | JÁ TEMOS | Com o anel do status. |
| Balãozinho de recado em cima da foto ("nota") | NÃO VALE | O status já faz esse papel. Seria mais uma coisa para moderar. |
| Nome, contadores em linha, bio e link | JÁ TEMOS | Só pequenos ajustes (veja "Ajustes de texto"). |
| Etiqueta de página ligada | JÁ TEMOS (adaptado) | A etiqueta do local de trabalho. |
| "Editar perfil" e "Compartilhar perfil" lado a lado | JÁ TEMOS | Compartilhar já abre o envio para o chat e para outros apps. Na prévia ganharam um terceiro botão, o ☰. |
| Destaques redondos | VALE TER (grande) | Guardar status de plantão, dicas e cursos. Precisa de banco novo (veja abaixo). |
| Aba de vídeos (reels) | NÃO VALE | Post não tem vídeo. O vídeo fica só no status. |
| Aba de reposts | NÃO VALE agora | Os reposts já aparecem no feed. Seria mais uma consulta por perfil. |
| Aba de marcados | NÃO VALE | O app não marca pessoas em fotos, e marcar colegas em foto de trabalho pode expor pacientes ou setores. |
| Alfinete de fixado na grade | VALE TER | Já fixamos 1 post. A prévia mostra até 3, com o alfinete. |
| Visualizações em cada miniatura (só o dono) | VALE TER (com cuidado) | Motiva quem posta. É a parte que mais custa no banco. |
| Ao tocar no post, abrir a lista a partir dele | JÁ TEMOS (parecido) | Tocar abre o post. Rolar para os seguintes fica para depois. |
| Insights e "Turbinar" | JÁ TEMOS em parte | O turbinar já existe nos planos. Insights detalhados não valem agora. |
| Editar perfil: foto, nome, bio, links, capa | JÁ TEMOS | A prévia organiza em grupos. |
| Pronomes e gênero | NÃO VALE | Dado pessoal sensível, sem uso no app. |
| Banners e música | NÃO VALE | Fora do foco de uma rede de técnicos. |
| "Reordenar grade" | NÃO VALE | Fixar até 3 já resolve. |
| Categoria e opções de contato | NÃO VALE agora | Quem vende já tem a vitrine de Cursos e o status de venda. |
| "Perfil gerado por IA" | NÃO VALE | Não se aplica. |
| Configurações com busca e grupos | VALE TER | Feito na prévia. |

## O que a prévia mostra (os itens que VALE TER)

**a) Cabeçalho mais limpo.** O convite "Escolha seus hobbies e gostos" saía duas vezes: no cabeçalho e no "Complete seu perfil". Agora fica só no "Complete seu perfil". O cabeçalho mostra foto, nome com selo, função, bio, local de trabalho e os botões. *(ideia minha)*

**b) Botões.** "Editar perfil", "Compartilhar perfil" e o ☰, que abre as Configurações. O compartilhar continua como hoje.

**c) Destaques.** Bolinhas logo abaixo dos atalhos: "Novo" (+) e os destaques guardados. Aparecem também no perfil de outra pessoa. Na prévia é só o desenho: tocar mostra um aviso. Construir de verdade é grande (veja o banco).

**d) Até 3 fixados.** Na grade, os fixados vêm primeiro, com o alfinete no canto. Na lista, aparecem no topo com "Fixado no perfil", como hoje.

**e) Visualizações só para o dono.** O olho com o número aparece no canto de cada foto da grade, e "N visualizações · só você vê" no fim de cada post da lista. Quem visita o perfil não vê nada disso.

**f) Abas com ícones.** Publicações (lista), Fotos (grade) e, só para o dono, **Salvos**, com o aviso "Só você vê o que salvou". Os Salvos aparecem do jeito resumido da tela de Salvos de hoje.

**g) Editar perfil em grupos.** Atalhos no topo levam a cada grupo:
- Foto e nome: foto com "Trocar foto", nome e região;
- Bio e links: bio, links e hobbies;
- Informações profissionais: local de trabalho, capacitações e experiências;
- Capa do perfil.

Os campos são os mesmos de hoje.

**h) Configurações em tela própria** *(ideia minha; é o que mais melhora)*:
- abrem pelo ☰, como no Instagram, com o título "Configurações e atividade";
- têm uma busca no topo: escrever "senha" mostra só "Trocar senha";
- ficam em grupos: Seu jeito de usar · Privacidade e segurança · Seu conteúdo e conexões · Fundador (só para o fundador) · Ajuda e convites · Sobre o UniRad · Conta;
- no fim do perfil fica um atalho "Configurações e atividade".

**Ajustes de texto** *(ideia minha, ainda não feitos)*:
- Na 360, "publicações" encosta em "seguidor". Dá para diminuir um pouco a letra só nessa largura.
- Com 3 botões, "Compartilhar perfil" fica apertado na 360. Dá para mostrar só "Compartilhar" nessa largura.

## O que cada item exige

| Item | Só visual? | Servidor? | Banco? |
|---|---|---|---|
| a) Cabeçalho mais limpo | Sim | Não | Não |
| b) Botão ☰ | Sim | Não | Não |
| f) Abas com Salvos | Sim (usa a lista de Salvos que já existe) | Não | Não |
| g) Editar perfil em grupos | Sim | Não | Não |
| h) Configurações com busca | Sim | Não | Não |
| d) Até 3 fixados | Não | Sim (fixar, desafixar, lista do perfil) | Sim, coluna nova |
| e) Visualizações | Não | Sim (contar e devolver só ao dono) | Sim, coluna nova |
| c) Destaques | Não | Sim (criar, guardar o status, apagar) | Sim, 2 tabelas novas |

### SQL PROPOSTO (não aplicado; só acrescenta)

```sql
-- d) até 3 fixados. A coluna antiga users.pinned_post_id fica como está.
ALTER TABLE posts ADD COLUMN fixado_em INTEGER;
CREATE INDEX IF NOT EXISTS idx_posts_fixado ON posts (user_id, fixado_em) WHERE fixado_em IS NOT NULL;

-- e) visualizações (um número por post)
ALTER TABLE posts ADD COLUMN views INTEGER NOT NULL DEFAULT 0;

-- c) destaques: uma cópia do status, que não some depois de 24 horas
CREATE TABLE IF NOT EXISTS destaques (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, titulo TEXT NOT NULL, capa TEXT, ordem INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_destaques_user ON destaques (user_id, ordem);
CREATE TABLE IF NOT EXISTS destaque_itens (id TEXT PRIMARY KEY, destaque_id TEXT NOT NULL, image TEXT, video TEXT, texto TEXT, bg INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_destaque_itens ON destaque_itens (destaque_id, created_at);
```

Os posts já fixados hoje (`users.pinned_post_id`) passariam para a coluna nova **só com a sua aprovação**, porque isso mexe em dado da produção. Sem copiar, o app pode ler as duas por um tempo.

## Custo no banco

Contas para 800 e para 5.000 pessoas, imaginando metade abrindo o app por dia.

**d) Até 3 fixados**
- Ao abrir um perfil: no máximo 3 leituras a mais, pelo índice `idx_posts_fixado` (ou nenhuma, se vier na mesma consulta).
- Fixar e desafixar: 1 gravação por toque. É raro.
- 800 pessoas: cerca de 2.000 perfis abertos por dia, ou até 6.000 leituras por dia (180 mil por mês). Gravações: quase nada.
- 5.000 pessoas: cerca de 12.000 perfis por dia, ou até 36.000 leituras por dia (1,1 milhão por mês).

**e) Visualizações** (é o item mais caro)
- Ler o número: nenhuma leitura a mais. Ele vem na mesma linha do post, pela chave principal.
- Contar: 1 gravação por post visto. O app junta os posts vistos e manda tudo de uma vez a cada minuto. Cada aparelho conta cada post uma vez por dia.
- Uma pessoa vê uns 60 posts por dia.
- 800 pessoas: cerca de 24 mil gravações por dia, ou 720 mil por mês.
- 5.000 pessoas: cerca de 150 mil gravações por dia, ou 4,5 milhões por mês. Cabe com folga no plano pago do Cloudflare, que inclui 50 milhões de gravações por mês. **No plano gratuito, passa do limite de 100 mil gravações por dia.**
- Opção mais barata: contar 1 de cada 10 visualizações e mostrar "cerca de N". Isso divide o custo por 10 (450 mil por mês com 5.000 pessoas).

**c) Destaques**
- Ao abrir um perfil: 1 leitura da lista de destaques, pelo índice `idx_destaques_user`.
- Ao abrir um destaque: 1 leitura por item, pelo índice `idx_destaque_itens`.
- Guardar um status num destaque: 1 ou 2 gravações. É raro.
- 800 pessoas: cerca de 60 mil leituras por mês.
- 5.000 pessoas: cerca de 360 mil leituras por mês.
- O armazenamento de fotos cresce pouco, porque as fotos do status são reaproveitadas, em vez de apagadas depois de 24 horas.

## Ordem sugerida de construção

1. **PR 1, só visual, sem banco (num PR só, sem conflito):**
   - a) cabeçalho mais limpo;
   - b) botão ☰;
   - h) Configurações em tela própria, com busca;
   - f) aba Salvos;
   - g) editar perfil em grupos;
   - os ajustes de texto da 360.
2. **PR 2:** d) até 3 fixados. Precisa do SQL acima, com sua aprovação, e do servidor.
3. **PR 3:** e) visualizações. Antes, decidir o plano do Cloudflare e se conta tudo ou 1 de cada 10.
4. **PR 4, o maior:** c) destaques. Precisa de 2 tabelas novas, de "guardar em destaque" no status e de uma tela própria para assistir.

O PR 1 mexe só no perfil, nas Configurações e no editar perfil. Ele precisa da comparação pixel a pixel das outras telas e dos testes de perfil e configurações.

## Dúvidas que anotei e decidi sozinho

- A aba "Publicações" continuou em lista, não em grade. A maior parte dos posts é só texto, e texto numa grade fica ruim de ler.
- Na prévia, os Salvos aparecem no formato resumido da tela de Salvos de hoje, sem a foto grande.
- Os destaques entram logo abaixo dos atalhos de Capacitações, Experiências e Conquistas, e não colados nos botões, para não empurrar os atalhos para baixo.
- Todas as capturas saíram; não precisei pular nenhuma.
