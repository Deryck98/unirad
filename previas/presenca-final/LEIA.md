# Presença online — Fase 2 (construída)

Capturas **reais** do app (servidor local, iPhone 13 simulado, claro e escuro). Todas as contas e conversas são **inventadas**.
Nada foi desenhado por cima. A pasta `previas/` não vai para o site.
Refazer: `node previas/presenca-final/capturar.cjs <pasta>` com o servidor local ligado.

## Capturas
| Arquivo | O que mostra |
|---|---|
| `01-conversas-*` (.jpg) | Lista de conversas: bolinha verde "Online agora" e bolinha cinza "Ativo há 10 min" / "Ativo há 2 h" |
| `02-conversa-topo-*` | Topo de uma conversa aberta, com a bolinha |
| `03-perfil-online-*` e `04-perfil-ativo-ha-*` | Perfil de outra pessoa (agora também para quem não segue, se o perfil for público) |
| `05-busca-*` | Busca por pessoas, com a bolinha menor no avatar pequeno |
| `06-seguidores-*` | Seguidores e seguindo |
| `07-configuracoes-chave-*` | Perfil › Configurações: chave "Mostrar quando estou online" com o texto novo |
| `08-painel-visao-*` | Painel do fundador › Visão: "Online agora", "Ativos hoje", "Últimas 24 horas" e "Atualizar" |
| `09-post-anonimo-*` | Post anônimo no Início: **"há menos de 1 h"**, nunca minutos |
| `10-pessoas-em-comum-*` | Cartão "Pessoas em comum" no Início |
| `11-convite-*` | Convite que aparece **uma vez só**, com "Ativar" e "Agora não" |

Quem não usa o app há mais de 24 h não mostra nada. O próprio avatar nunca tem bolinha.
Os números do Painel nas capturas vêm do banco local, cheio de contas de teste.

## Regras
- **Online:** usou o app nos últimos 6 minutos. O último uso é gravado no máximo 1 vez a cada 5 minutos, junto com uma chamada que o app já faz. Com o app em segundo plano, para de gravar.
- **Quem vê:** qualquer pessoa logada, para perfis públicos. Perfil privado: só seguidores aprovados. Bloqueio esconde sempre, nos dois sentidos. Chave desligada: a pessoa não aparece e não vê ninguém.
- **Listas longas** só pedem a presença de quem está na tela (até 30 por vez).
- **Convite:** quem já tinha ligado continua ligado. Os outros veem o convite uma vez. Fechar sem responder conta como visto. Contas novas já nascem com a chave ligada.
- **Anônimo:**
  - post e comentário anônimos mostram só "há menos de 1 h" ou "há 2 h";
  - o horário exato não sai do servidor (vale para Início, busca, comentários, avisos e posts compartilhados no chat);
  - publicar ou comentar como anônimo não conta como uso do app;
  - ninguém vê uma lista de quem está online;
  - sem atraso aleatório.

## Custo no banco (D1)
| Ação | Leituras | Gravações | Índice usado |
|---|---|---|---|
| Por pessoa online, por hora | 12 | 12 (antes eram 30) | chave do cadastro (users.id) |
| Presença de quem está na tela (até 30) | ~1 por pessoa + seguidores/bloqueios | 0 | chave do cadastro, chaves de follows e blocks |
| Painel: os 3 números | 1 por conta (700 hoje / 5.000 depois), no máximo 1 vez por minuto | 0 | nenhum: lê o cadastro uma vez, guardado 60 s |
| Convite visto | 1 | 1 (uma vez na vida da conta) | chave do cadastro |

| Por mês | Leituras | Gravações |
|---|---|---|
| ~700 contas | ~4 milhões | ~30 mil |
| 5.000 contas | ~40 milhões | ~360 mil |
| Cota incluída | 25 bilhões | 50 milhões |

Nenhum índice novo, de propósito: um índice no "último uso" dobraria as gravações.
