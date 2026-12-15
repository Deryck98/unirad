# Hobbies e gostos · Pessoas em comum · perfil novo (Fase 2, app construído)

Capturas **reais** do app (iPhone 13 simulado, claro e escuro), feitas no banco **local** com contas e fotos **inventadas**.
Refazer: `node previas/hobbies-e-gostos/capturar.cjs <pasta>` com o servidor local ligado e a migração 0040 aplicada só no banco local.

## Capturas
| Arquivo | O que mostra |
|---|---|
| 01 / 02 | Meu perfil: bio, bolinhas logo depois da bio, 3 atalhos, botões, faixa fina do selo de fundador |
| 03 / 04 | Perfil de outra pessoa: bio cortada em 3 linhas com "ver mais", bolinhas, faixa "Vocês têm em comum", Seguir azul-marinho |
| 17 | Bio aberta depois de tocar em "ver mais" |
| 05 / 05b | Folha com todos os hobbies e gostos (os em comum em amarelo) |
| 06 / 07 / 08 | Atalhos Capacitações, Experiências e Conquistas |
| 09 / 10 / 11 / 11b | Editar perfil: linha nova "Hobbies e gostos" e a tela de escolha com contadores e as 2 chaves |
| 12 | Início: cartão "Pessoas em comum" logo depois do 1º post |
| 13 | Início de quem ainda não escolheu gostos: convite |
| 14 / 14b | Meu perfil sem gostos e sem posts: convites |
| 15 | Perfil de quem desligou "Mostrar meus hobbies": só aparece o que há em comum |
| 16 | Detalhes do selo de fundador, ao tocar na faixa |

## Limite diário
Salvar hobbies e gostos: **10 vezes por dia** por pessoa.

## Custo no banco (leituras e gravações)
| Ação | Leituras | Gravações | Índice usado |
|---|---|---|---|
| Abrir o Início (sugestões guardadas) | ~21 | 0 | chave de `gostos_sugestoes` (user_id) |
| Abrir o Início (sem gostos) | 1 | 0 | chave de `gostos` (user_id) |
| Recalcular sugestões (no máximo a cada 12 h) | ~500 hoje (pior ~855) · ~840 com 5.000 (pior ~2.000) | 1 | `idx_gostos_item (item, region, user_id)` |
| Abrir um perfil | até 30 (normal 16) | 0 | chave de `gostos` (user_id, item) |
| Salvar gostos | até 15 | 4 a 6 (1ª vez ~33, máx. 61) | chave de `gostos` |
| Abrir o app (/api/me) | até 15 | 0 | chave de `gostos` (user_id) |

Por mês: **hoje** ~2,9 milhões de leituras e ~20 mil gravações · **com 5.000 pessoas** ~30 milhões de leituras e ~140 mil gravações.

## Outras telas (comparação pixel a pixel, código antigo × novo)
Início, Atrasos, Direitos, Nova publicação, Buscar, Mensagens e Notificações: **iguais** no claro e no escuro
(a única diferença no claro era o número de avisos não lidos, que muda entre uma rodada e outra).
Configurações e o fim do perfil: iguais (mesmos elementos, tamanhos e cores).
