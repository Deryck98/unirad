# Presença online (bolinha verde) + "Online agora" no Painel — Fase 1: só prévia e diagnóstico

Nada foi construído e nada mudou no banco da produção (só consultas de leitura).
As capturas são do **app de verdade** (servidor local, iPhone 13 simulado, claro e escuro) com contas e conversas **inventadas**.
O arquivo `prototipo.js` desenha por cima só o que ainda não existe. A pasta `previas/` não vai para o site (`.assetsignore`).
Refazer: `node previas/presenca/capturar.cjs <pasta>` com o servidor local ligado.

## O que já existe no app (diagnóstico)
- O app **já grava o último uso** de cada pessoa (a cada 2 minutos de uso) e **já tem** a chave "Mostrar quando estou online" em Perfil › Configurações.
- A presença **já aparece** em três lugares: lista de conversas, topo da conversa aberta e perfil (só para quem segue a pessoa).
- A chave nasceu **desligada para todos**. Na produção: **678 contas, 40 com a chave ligada**, 118 usaram o app nas últimas 24 h, 3 online agora (leitura de hoje).
- Quando o app vai para segundo plano, ele **já para** de falar com o servidor. Então o "último uso" para de ser gravado sozinho.
- O tempo "Ativo há…" já é arredondado: de 5 em 5 minutos na 1ª hora, depois em horas cheias, e some depois de 24 h. Por isso o exemplo "12 min" aparece como **"Ativo há 10 min"**.
- **Risco encontrado:** o horário de um post anônimo chega ao celular **exato, até o milésimo de segundo**.

## Capturas (claro e escuro)
| Arquivo | O que mostra |
|---|---|
| `AxB-01-conversas-*` | Lista de conversas: A (bolinha cinza + "Ativo há…") ao lado de B (só o texto) |
| `AxB-02-perfil-online-*` | Perfil de outra pessoa online |
| `AxB-03-perfil-ativo-ha-*` | Perfil de outra pessoa que saiu há pouco (A e B) |
| `AxB-04-busca-*` | Busca por pessoas, com a bolinha (novo) |
| `AxB-05-seguidores-*` | Seguidores e seguindo, com a bolinha (novo) |
| `AxB-08-pessoas-em-comum-*` | Cartão "Pessoas em comum" no Início, com a bolinha (novo) |
| `06-configuracoes-chave-*` | Perfil › Configurações: chave "Mostrar quando estou online" com o texto novo |
| `07-painel-visao-*` | Painel do fundador › Visão: "Online agora", "Ativos hoje", "Últimas 24 horas" e o botão Atualizar |

Os arquivos sem "AxB" são as mesmas telas, uma por estilo.
Quem não usa o app há mais de 24 h não mostra nada (ex.: o primeiro da lista).
O próprio avatar nunca tem bolinha.
Os números do Painel nas capturas são contados no banco local, que tem muitas contas de teste.

## Regra proposta
- **Online:** usou o app nos últimos 5 minutos. O último uso é gravado **no máximo 1 vez a cada 5 minutos**, aproveitando uma chamada que o app já faz, por isso a conta tem 1 minuto de folga.
- **Offline:** "Ativo há 10 min" ou "Ativo há 2 h". Estilo A (bolinha cinza) já decidido; o B está nas capturas para comparar.
- **Chave desligada:** ninguém vê a pessoa online e ela também não vê ninguém. Bloqueio, nos dois sentidos, esconde sempre. Perfil privado: só seguidores aprovados.
- **Painel:** os 3 números se atualizam a cada 1 minuto, só com o Painel aberto e visível, mais o botão "Atualizar". O servidor guarda o resultado por 60 s. "Ativos hoje" conta a partir da meia-noite de Manaus.

## Custo no banco (D1)
Premissas:
- **hoje, ~700 contas:** ~120 pessoas usam o app por dia, ~40 min cada;
- **com 5.000 contas:** ~1.500 por dia, uma conta de propósito pessimista;
- o Painel fica aberto ~1 h por dia.

| Ação | Leituras | Gravações | Índice usado |
|---|---|---|---|
| Por pessoa online, por hora (gravar o último uso) | 12 | 12 (hoje são 30) | chave do cadastro (users.id) |
| Abrir a lista de conversas (20 conversas) | +~60 | 0 | chaves de follows e blocks |
| Abrir um perfil | +3 | 0 | chave do cadastro, follows, blocks |
| Busca / Pessoas em comum (só quem aparece na tela, até 20) | +~60 | 0 | chaves de follows e blocks |
| Seguidores (só os 30 primeiros da tela) | +~90 | 0 | idem |
| Abrir o Painel (só os 3 números) | 700 / 5.000 | 0 | sem índice (lê o cadastro uma vez) |
| Cada atualização automática do Painel (1 por minuto) | 700 / 5.000 (0 se outra atualização foi há menos de 60 s) | 0 | idem |

Por mês:
| | Leituras | Gravações |
|---|---|---|
| ~700 contas | ~3,8 milhões | ~29 mil (hoje o app já grava ~72 mil) |
| 5.000 contas | ~40 milhões | ~360 mil (com a regra de hoje seriam ~900 mil) |
| Cota incluída no Workers Paid | 25 bilhões | 50 milhões |
| Quanto da cota | ~0,02% (700) · ~0,16% (5.000) | ~0,06% (700) · ~0,7% (5.000) |

A função **diminui** as gravações em relação ao app de hoje, porque grava a cada 5 minutos em vez de 2.

**Partes caras e a versão barata:**
- **Painel:** só os 3 números se atualizam sozinhos, nunca a Visão inteira, que lê o cadastro ~10 vezes. A conta fica guardada 60 s no servidor.
- **Listas longas** (seguidores): pega a presença só de quem aparece na tela (até 30) e guarda 60 s no celular.
- **Índice novo para o Painel:** não compensa agora, porque cada gravação passaria a contar em dobro. Está no SQL como opcional.

## SQL proposto (não aplicado)
Arquivo: `proposta-0041_presenca.sql`.
- Coluna nova `presenca_perguntada`: só é necessária se a resposta à pergunta 1 for "perguntar uma vez".
- Índice em `last_seen`: opcional, e não recomendado por enquanto.

## Anônimo: risco e proteção
**Risco, em palavras simples:** sai um post anônimo "há 1 min". Se, naquele momento, só a Juliana (nome inventado) da sua região está com a bolinha verde, ou se logo depois ela aparece como "Ativo há 5 min", dá para desconfiar que foi ela. Repetindo isso algumas vezes, a desconfiança vira quase certeza.

Hoje isso fica mais fácil, porque o horário exato do post anônimo chega ao celular.

**Proposta:**
1. **Post e comentário anônimos com horário arredondado.** O servidor manda só "há menos de 1 h", "há 2 h"…, nunca minutos. O horário exato fica só no banco, para ordenar o feed.
2. **Publicar como anônimo não conta como "uso"** para a presença. Essa ação não atualiza o último uso.
3. **"Ativo há…" continua arredondado** (de 5 em 5 min, depois horas) e some depois de 24 h.
4. **Ninguém tem uma lista de "quem está online".** A bolinha só aparece em quem você já está vendo, e o Painel mostra só números, nunca nomes.
5. **Opcional, a proteção mais forte:** o post anônimo entra no feed com um atraso sorteado de 1 a 10 minutos. Quem publica vê "Seu post aparece em instantes". Dá para aproveitar o "Agendar posts", que já existe.
