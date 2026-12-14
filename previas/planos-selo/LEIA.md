# Selo verde pago e planos: diagnóstico e prévia (dez/2026)

Nada aqui muda o app, a main ou o banco de produção. A migração abaixo está **só descrita**:
não existe arquivo em `migrations/` e nada foi aplicado. As capturas foram feitas no app real
rodando no computador de teste (banco local), com as telas novas desenhadas por cima.

## 0. O que já existe hoje

| Hoje no código | Onde |
|---|---|
| `users.verified` (0/1): selo azul "CRTR verificado", o fundador liga e desliga no Painel > Usuários | `migrations/0014_painel.sql`, `worker/index.js` (rota `adm .../verify`) |
| Selo verde de pontas = só a conta oficial UniRad | `obadge()` e `obadgeS()` em `app.js` |
| Post e comentário anônimo já escondem o selo (`authorVerified: !p.anon && ...`) | `worker/index.js`, montagem do post |
| Cron a cada 10 min (já roda; serve para publicar posts agendados) | `wrangler.toml` |
| Cadastro só aceita "Técnico" ou "Tecnólogo" e **exige CRTR** | `app.js`, formulário de cadastro |

O que **falta** para os planos: não existe estudante no cadastro (o selo amarelo depende disso),
não existe chat de suporte com o UniRad, não existe post agendado, não existe currículo público
nem contador de visitas. Ou seja: hoje só o próprio selo verde estaria pronto para vender.

## 1. Como guardar plano, validade e mês grátis (só mudanças aditivas)

Uma estrutura só serve para **selo verde e vendedor de curso**. Muda só o campo `produto`.

### Catálogo de planos: no código, não no banco
```js
const PLANOS = {
  basico:   { produto: 'selo',  centavos: 990,  aberto: true  },
  plus:     { produto: 'selo',  centavos: 1990, aberto: false }, // abre quando os benefícios estiverem prontos
  cortesia: { produto: 'selo',  centavos: 0,    aberto: false }, // só Joab Reis e Tiago Souza
  curso1:   { produto: 'curso', centavos: 1490, aberto: false },
  curso2:   { produto: 'curso', centavos: 2990, aberto: false },
  curso3:   { produto: 'curso', centavos: 4990, aberto: false },
};
```
O preço é copiado para cada pedido, então mudar o preço depois não altera pedidos antigos.

### Migração proposta (0037_planos.sql), NÃO aplicada
```sql
-- Situação atual de cada pessoa em cada produto: 1 linha por pessoa por produto, nunca por evento.
CREATE TABLE IF NOT EXISTS assinaturas (
  user_id      TEXT NOT NULL,
  produto      TEXT NOT NULL,            -- 'selo' ou 'curso'
  plano        TEXT NOT NULL,            -- 'basico', 'plus', 'cortesia', 'curso1'...
  vence_em     INTEGER,                  -- ms; NULL = vitalício (cortesia)
  gratis_em    INTEGER,                  -- quando usou o mês grátis; preenchido = nunca mais ganha outro
  criado_em    INTEGER NOT NULL,
  atualizado_em INTEGER NOT NULL,
  PRIMARY KEY (user_id, produto)
);
CREATE INDEX IF NOT EXISTS idx_assin_vence ON assinaturas (produto, vence_em);

-- Avisos de Pix: 1 linha por pagamento avisado (uma por mês por assinante).
CREATE TABLE IF NOT EXISTS pedidos (
  id           TEXT PRIMARY KEY,         -- código curto que vai na descrição do Pix, ex.: UR-4F7K
  user_id      TEXT NOT NULL,
  produto      TEXT NOT NULL,
  plano        TEXT NOT NULL,
  meses        INTEGER NOT NULL DEFAULT 1,
  centavos     INTEGER NOT NULL,
  pagador      TEXT,                     -- nome de quem pagou, se for outra pessoa
  situacao     TEXT NOT NULL DEFAULT 'aguardando', -- aguardando | ativado | recusado | cancelado
  criado_em    INTEGER NOT NULL,
  resolvido_em INTEGER,
  resolvido_por TEXT
);
CREATE INDEX IF NOT EXISTS idx_pedidos_sit ON pedidos (situacao, criado_em);
CREATE INDEX IF NOT EXISTS idx_pedidos_user ON pedidos (user_id, criado_em);

-- Cópia rápida do selo verde no usuário, para o feed não precisar de JOIN (31 lugares leem users.verified).
ALTER TABLE users ADD COLUMN selo_ate INTEGER;        -- ms; NULL = sem selo verde pago

-- Selo amarelo (estudante): separado do azul, porque o azul é só do fundador.
ALTER TABLE users ADD COLUMN estudante INTEGER NOT NULL DEFAULT 0;

-- Contador de visitas do Plus: 1 linha por dono de perfil, só soma (nunca 1 linha por visita).
CREATE TABLE IF NOT EXISTS visitas_perfil (
  user_id   TEXT PRIMARY KEY,
  total     INTEGER NOT NULL DEFAULT 0,
  semana    INTEGER NOT NULL DEFAULT 0,
  semana_ini INTEGER NOT NULL DEFAULT 0
);

-- Post agendado (benefício do Básico): o cron de 10 min que já existe publica.
ALTER TABLE posts ADD COLUMN publica_em INTEGER;      -- NULL = publicado normal
```
Tudo é `CREATE ... IF NOT EXISTS` ou `ADD COLUMN` com valor padrão: nenhuma linha antiga muda,
e o app atual continua funcionando mesmo antes do código novo subir.

### Regras
- **Vence sozinho, sem cron:** o selo aparece só se `selo_ate > agora`. Ninguém precisa "desligar".
- **Mês grátis uma vez só:** `gratis_em` preenchido bloqueia outro. O CRTR é único por região, então
  não dá para criar outra conta para ganhar de novo.
- **Ativar soma, não perde dias:** novo prazo = maior entre (agora, vence_em) + 1 mês.
- **Cortesia:** `plano='cortesia'`, `vence_em=NULL`, `selo_ate` = ano 9999. Quem pode resgatar fica
  numa variável do Cloudflare (`CORTESIA_IDS`, com o id das duas contas), não no código nem no banco.
  O cartão "Resgatar" só aparece para essas duas contas.
- **Anônimo nunca mostra selo:** o servidor manda `selo: null` em tudo que é anônimo, como já faz hoje com o azul.
- **Um selo por pessoa, nesta ordem:** oficial > verde (pago ativo) > azul > amarelo.

### Ponto para o fundador decidir
Se qualquer pessoa puder pagar o verde, uma conta **não conferida** fica com selo e parece confiável.
Sugestão: só vender o selo verde para quem já tem azul ou amarelo. Assim o verde sempre quer dizer
"conferido e assinante".

## 2. Fluxos

### Usuário (capturas 3 a 7)
1. Perfil > Configurações > **Selo verde e planos**.
2. Escolhe **Básico** > "Começar meu mês grátis". O selo aparece na hora, sem esperar o fundador.
   O Plus aparece "Em breve", desligado.
3. 7 dias antes de vencer: aviso no sino "Seu selo vence em 7 dias".
4. "Renovar": vê o valor, a chave Pix do fundador (botão Copiar) e o **código do pedido** (ex.: UR-4F7K)
   para escrever na descrição do Pix.
5. Paga no banco e toca **"Já paguei, avisar o UniRad"**. Cria 1 pedido "Aguardando".
6. Quando o fundador ativa, recebe aviso no sino. Se ninguém renovar, o selo some no fim do prazo.
   Nada é cobrado automaticamente.

### Fundador no Painel (captura 8), aba nova **Selos**
- Topo: Pix para conferir, selos ativos (quantos no mês grátis), vencem em 7 dias, recebido no mês.
- **Pix**: cada pedido mostra nome, plano, valor, código e quem pagou. Botões: **Ativar 1 mês**
  (confira antes no extrato o valor e o código), **Recusar** e **Conversar**.
- **A vencer**: Renovar 1 mês (por exemplo, quem pagou fora do app), Lembrar (manda aviso) e
  **Tirar selo agora** (por exemplo, Pix devolvido).
- **Ativos** e **Vencidos**: listas simples, com busca pelo nome.
- Ativar, renovar e recusar fazem 1 gravação em lote (pedido + assinatura + `users.selo_ate`), tudo junto ou nada.
- Vendedor de curso usa a **mesma aba** (filtro Selo / Cursos).

### Vendedor de curso (captura 9)
Mesma tabela, mesmo Pix, mesmo mês grátis, mesmo Painel: só muda `produto='curso'` e os 3 planos
(R$ 14,90, R$ 29,90 e R$ 49,90). Falta o fundador dizer o que cada plano de curso dá.
Quando entrar o Mercado Pago, só muda **quem** cria o pedido "ativado" (a confirmação do Mercado Pago no lugar do fundador).
As tabelas continuam as mesmas.

## 3. Custo estimado no D1

Conta feita com **5.000 usuários e 500 assinantes** (10%). Nada grava uma linha por evento.

| O quê | Linhas por mês |
|---|---|
| Pedidos de Pix (1 por assinante por mês) | ~500 novas linhas, ~4.000 gravações com índices e ativação |
| Mês grátis (ativar na hora) | ~3 gravações por pessoa, uma vez na vida |
| Selo no feed | **0 leitura a mais**: `selo_ate` vem na mesma linha de `users` que já é lida |
| Painel do fundador (abrir a aba ~10 vezes/dia) | ~15.000 leituras |
| Contador de visitas do Plus (só para assinante Plus, 1 por visitante por dia) | ~30.000 gravações, sempre na **mesma** linha |
| Post agendado (cron de 10 min, por índice) | ~4.500 leituras, quase nada |
| Armazenamento | ~100 KB por mês de pedidos (~1,2 MB por ano) |

Limites do D1: plano grátis = 100 mil gravações e 5 milhões de leituras **por dia**, 5 GB.
Plano pago = 50 milhões de gravações e 25 bilhões de leituras **por mês**.
O selo usaria menos de 1% disso. **Custo extra estimado: R$ 0.**
Mesmo com 50 mil usuários, continua bem abaixo do que já está incluído.

## 4. Capturas (iPhone 13, claro e escuro)
| # | Tela |
|---|---|
| 1 | Feed: verde (assinante) e azul (verificado) |
| 1b | Feed: amarelo (estudante), anônimo sem selo e oficial UniRad |
| 2 | O que cada selo quer dizer |
| 3 | Perfil com o selo verde |
| 3b | Entrada "Selo verde e planos" nas Configurações |
| 4 | Escolher plano (Básico com mês grátis, Plus "Em breve") |
| 5 | Pagar por Pix |
| 6 | Aviso enviado, aguardando o fundador |
| 7 | Cortesia UniRad (só as 2 contas convidadas) |
| 8 | Painel do fundador, aba Selos |
| 9 | Vendedor de cursos, 3 planos |

Os nomes, a chave Pix (`pix@unirad.app.br`) e os números das capturas são exemplos.
Para refazer: `npx wrangler dev --port 8787` e depois `node previas/planos-selo/capturar.cjs` (usa só o banco local).
