# Hobbies e gostos + Pessoas em comum — Fase 1 (só prévia)

Nada do app mudou. Nada foi aplicado no banco. As telas "depois" foram desenhadas por cima do app real
(servidor de teste, banco de teste) com `prototipo.js`; quem tira as fotos é `capturar.cjs`.
Pessoas e gostos são todos inventados. A pasta `previas/` não vai para o site.

## Capturas (iPhone 13, claro e escuro)
| Arquivo | O que mostra |
|---|---|
| 01 / 02 meu-perfil (antes, depois) | topo e parte de baixo do meu perfil |
| 03 / 04 perfil-outra-pessoa (antes, depois) | folha do perfil de outra pessoa |
| 05 folha-mais-hobbies | o que abre ao tocar no "+5" |
| 06, 07, 08 atalho-… | Capacitações, Experiências e Conquistas abertos |
| 09 editar-perfil-linha-hobbies | a linha nova "Hobbies e gostos" no Editar perfil |
| 10, 11, 11b editar-hobbies-e-gostos | a folha de escolher (início, meio e as duas chaves) |
| 12 inicio (antes, depois) | cartão "Pessoas em comum" no Início |
| 13 inicio-convite-sem-gostos | convite no Início para quem não escolheu |
| 14 meu-perfil-convite-sem-gostos | convite no meu perfil |
| 15 perfil-outra-pessoa-hobbies-escondidos | chave "Mostrar meus hobbies" desligada: só o que temos em comum |

## Banco (proposta, NÃO aplicada): `proposta-0040_gostos.sql`
Só acrescenta: tabela `gostos` (até 15 linhas por pessoa), tabela `gostos_sugestoes` (1 linha por pessoa),
colunas `gostos_mostrar` e `gostos_sugerir` em `users` (ligadas por padrão) e 1 índice `idx_gostos_item (item, region, user_id)`.

## Custo no D1 (medido com 700 e 5.000 pessoas inventadas; metade escolhe gostos, ~8 itens cada)
Uso real hoje (consulta só de leitura): 675 pessoas, ~126 entram por dia.

| Ação | Linhas lidas (700) | Linhas lidas (5.000) | Gravações | Índice |
|---|---|---|---|---|
| Abrir o Início (sugestões guardadas) | ~21 | ~21 | 0 | chave de `gostos_sugestoes` |
| Abrir o Início sem gostos (convite) | 1 | 1 | 0 | chave de `gostos` |
| Refazer as sugestões (no máx. a cada 12 h) | ~500 (pior 855) | ~840 (pior ~2.000) | 1 a 2 | `idx_gostos_item` |
| Abrir um perfil | até 30 (normal ~16) | até 30 | 0 | chave de `gostos` |
| Salvar os gostos | até 15 | até 15 | normal 4 a 6; 1ª vez ~33; máx. 61 | chave de `gostos` |

Por mês (estimativa): hoje **~2,6 milhões de leituras e ~20 mil gravações**; com 5.000 pessoas **~28 milhões de leituras e ~140 mil gravações** (perto de 1 milhão de leituras por dia).

## Riscos em palavras simples
- **Custo:** a conta "simples" (comparar com todo mundo que tem o mesmo gosto) leria ~9.800 linhas por vez com 5.000 pessoas: ~280 milhões por mês, o que passa do limite diário do plano gratuito do Cloudflare. Por isso a proposta olha primeiro a mesma região e só 40 pessoas de outras regiões por gosto.
- **Privacidade:** com "Mostrar meus hobbies" desligado, alguém pode marcar muitos gostos só para descobrir os seus. O limite de 5 por grupo atrapalha isso; sugiro também limitar quantas vezes por dia dá para salvar.
- **Privacidade:** perfil privado, conta suspensa, quem desligou a chave e **quem está bloqueado (nos dois sentidos)** ficam fora das sugestões. O bloqueio não estava no pedido, mas é necessário. Nada usa posts anônimos, então nunca revela autoria. A conta oficial não está entre as pessoas e nunca aparece.
- **Layout:** azul-marinho puro some no tema escuro; na prévia, o "Seguir" escuro usa um azul-marinho mais claro com borda.
- **Layout:** o selinho "+N" é pequeno para o dedo, então tocar na última bolinha inteira também abre a folha. Nomes longos ("Músicas antigas", "Documentário") ficam cortados com "…" embaixo da bolinha.
- **Conquistas:** hoje existem 5 automáticas (Primeira publicação, 10 publicações, 25 raios, 10 seguidores, Veterano), além do "Verificado", que sai.

## Achado fora do pedido (já existe hoje, não mexi)
No Editar perfil, o exemplo do campo "Nome" usa um nome de pessoa real e o de "Onde trabalha" usa um nome de hospital.
As duas coisas vão contra as regras fixas.
