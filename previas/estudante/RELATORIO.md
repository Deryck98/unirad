# Estudantes de radiologia no UniRad: diagnóstico e prévia

Dezembro de 2026. Só diagnóstico e prévia: **nada mudou na main, nenhuma migração rodou e os dados de produção não foram tocados.**
O protótipo rodou só num banco de teste dentro do contêiner. O código dele está em `prototipo.patch` e **não foi aplicado** ao app.

## 1) Como o cadastro funciona hoje, e onde entra o "Sou estudante"

Hoje são 2 passos:
- **Passo 1:** nome, e-mail e senha (igual para todos).
- **Passo 2:** função (técnico ou tecnólogo), número do CRTR (a letra T/N entra sozinha) e região do CRTR.
  O servidor (`worker/index.js`, função `signup`) confere o formato, bloqueia CRTR repetido na mesma região e cria a conta.
  O selo azul (`verified`) começa desligado. Só o fundador liga, no Painel → Usuários → "A conferir".

**Proposta:** no topo do passo 2 entra uma chave com duas opções: **Tenho CRTR | Sou estudante**.
- "Tenho CRTR" já vem marcada. Para quem tem CRTR, **nada muda**: nenhum campo e nenhum toque a mais.
- "Sou estudante" troca os campos do passo 2 (captura 2).

## 2) Campos e o que o estudante pode fazer

**Campos do estudante (passo 2):**
| Campo | Obrigatório | Quem vê |
|---|---|---|
| Curso (Técnico ou Tecnólogo em Radiologia) | sim | o fundador |
| Escola ou faculdade | sim | o fundador |
| Número da carteira de estudante (4 a 20 letras ou números, **sem foto**) | sim | só o fundador, em sigilo |
| Região onde estuda | sim | todos (como hoje) |
| "Declaro que sou estudante de radiologia" | sim | — |

**Proposta do que pode e do que não pode:**
| | Técnico ou tecnólogo | Estudante |
|---|---|---|
| Ler tudo, publicar, comentar, reagir, enquetes, salvar | ✅ | ✅ |
| Chat, seguir, status, comunidades, agenda, cursos | ✅ | ✅ |
| Ver vagas | ✅ | ✅ |
| **Publicar vaga ou salário** | ✅ | ❌ |
| **Relatar atraso de salário** (mural) | ✅ | ❌ |
| **Avaliar local, empresa ou conselho** | ✅ | ❌ |
| **Criar ou apoiar cobrança ao CRTR ou ao CONTER** | ✅ | ❌ |
| Post anônimo | aparece "Profissional anônimo" | aparece **"Estudante anônimo"** |
| Selo | azul (só o fundador dá) | amarelo (automático) |

Motivo: o que vira **número da categoria** (atrasos, salários, notas, cobranças) fica só com quem tem CRTR. Assim os dados não se misturam.
O bloqueio é feito no servidor e o app mostra um aviso amarelo no lugar do botão (captura 5). No teste, as 4 tentativas de um estudante foram recusadas, e o pedido de selo azul para um estudante também.

## 3) Como o selo amarelo é guardado e como o fundador revisa

**O selo amarelo não usa a coluna `verified`.** Ela continua significando só o selo azul.
- Quem é estudante fica marcado como `role = 'Estudante de Radiologia'` (essa coluna já existe).
- A coluna `crtr` é obrigatória, então recebe um código interno `E-xxxxxxxx`, que nunca aparece.
- O app recebe um campo novo, `student: true`. Um app antigo, guardado no celular, simplesmente não mostra o selo amarelo. **Não existe risco de um estudante aparecer com o selo azul.**

**Migração proposta (só aditiva, NÃO aplicada).** O texto está em `migracao-proposta.sql.txt`. Seria o arquivo `0037_estudante.sql`:
```sql
ALTER TABLE users ADD COLUMN est_card TEXT;      -- nº da carteira (sigilo)
ALTER TABLE users ADD COLUMN est_school TEXT;    -- escola ou faculdade
ALTER TABLE users ADD COLUMN est_course TEXT;    -- curso
ALTER TABLE users ADD COLUMN est_ok_at INTEGER;  -- quando o fundador olhou (vazio = novo)
CREATE INDEX IF NOT EXISTS idx_users_est_card ON users (est_card) WHERE est_card IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_est_new ON users (created_at) WHERE role = 'Estudante de Radiologia' AND est_ok_at IS NULL;
```
Só adiciona colunas vazias e índices parciais. Não muda nem apaga nada do que já existe.

**No Painel (capturas 6, 7 e 8):**
- Visão: um quadro novo, **"Estudantes novos — para olhar"**. O "A conferir" continua só com CRTR, sem estudantes misturados.
- Usuários: um filtro novo, **"Estudantes"**. Cada estudante mostra o curso, a escola, a carteira e os sinais:
  - 🔴 "o mesmo número de carteira está em mais N contas";
  - 🟢 "e-mail de instituição de ensino (.edu.br)".
- Botões: **"Ok, pode ficar"** (a pessoa sai da lista e continua com o selo amarelo) ou **"Suspender"** (botão que já existe). O botão "Marcar verificado" não aparece para estudante.

## 4) Custo no D1 (sem linha nova por evento)

| Ação | Leituras | Gravações | Linhas novas |
|---|---|---|---|
| Feed, perfil, lista de pessoas mostrando o selo | **+0** (o selo sai da mesma consulta que já busca o selo azul) | 0 | 0 |
| Conferir se o estudante pode fazer algo | **+0** (a conta já vem carregada) | 0 | 0 |
| Cadastro de estudante | igual ao de hoje (~2) | igual ao de hoje, mais ~2 de índice | as mesmas de hoje (conta e seguir o UniRad) |
| Fundador abre a Visão | +só os estudantes ainda não olhados (índice parcial) | 0 | 0 |
| Fundador abre o filtro Estudantes | ~100 a 150 (50 por página, mais a checagem de carteira repetida pelo índice) | 0 | 0 |
| "Ok, pode ficar" | 1 | ~2 a 3 (1 linha atualizada, mais o índice) | **0** |

Exemplo: 300 estudantes por mês e o Painel aberto 10 vezes por dia dão cerca de 4,5 mil gravações e 50 mil leituras por mês.
Isso é quase nada perto do que o plano já inclui (25 bilhões de leituras e 50 milhões de gravações por mês no plano pago; no grátis, 5 milhões de leituras e 100 mil gravações por dia).
Sem o índice parcial, cada abertura da Visão leria a tabela inteira de usuários. Por isso o índice entra na migração.

## 5) Riscos e como reduzir sem pedir foto

**Risco principal:** gente de fora da área (curioso, vendedor, empresa, perfil falso) entrar como "estudante", porque o número da carteira não dá para conferir.

Como reduzir:
1. **Tudo fica à vista:** o selo amarelo aparece ao lado do nome, o perfil mostra "Estudante" e o post anônimo mostra "Estudante anônimo". Ninguém se passa por profissional.
2. **Os dados da categoria ficam protegidos:** o estudante não lança atraso, salário, vaga, nota nem cobrança. Mesmo que um falso entre, ele não suja os números.
3. **Declaração obrigatória:** "Se não for verdade, a conta é suspensa."
4. **Fila do fundador com sinais:** carteira repetida em outra conta, escola estranha ("Curso Livre Online") e e-mail .edu.br. O fundador decide com 1 toque.
5. **O que já existe continua valendo:** campo-isca anti-robô, tempo mínimo de preenchimento, limite de 15 cadastros por hora por rede, denúncia (3 denúncias ocultam o post) e suspensão.
6. **Opcional (ver perguntas):** limitar o chat de estudante ainda não olhado. Por exemplo, ele só inicia conversa com quem o segue. Dá para fazer só com leitura das conversas que já existem, sem linha nova.

Ponto de atenção: o número da carteira **não é único por escola**. Duas escolas podem ter o mesmo número. Por isso a repetição só **avisa** o fundador e não bloqueia o cadastro.

## 6) Prévia visual (celular, claro e escuro)

Capturas reais do app rodando com o protótipo, num iPhone simulado, nesta pasta:
1. `1-cadastro-tenho-crtr-*`: passo 2 como está hoje, com a chave no topo ("Tenho CRTR" já marcado).
2. `2-cadastro-sou-estudante-*`: campos do estudante e o aviso do selo amarelo.
3. `3-feed-selos-*`: post de estudante (selo amarelo) ao lado de post de tecnóloga verificada (selo azul).
4. `4-perfil-estudante-*`: perfil com a etiqueta "Estudante".
5. `5-mural-estudante-*`: mural de atrasos visto por estudante, com o aviso no lugar do botão.
6. `6-painel-visao-*`: quadro "Estudantes novos".
7. `7-painel-estudantes-*` e `8-painel-botoes-*`: a fila do fundador com os sinais e os botões.

Na geração das capturas não houve erro de JS. O roteiro está em `capturas.cjs` e precisa do protótipo aplicado e do banco local.
Os testes antigos da pasta `testes/` **não** foram rodados com o protótipo.

Ainda falta, se for aprovado: o botão "Tirei meu CRTR" no perfil (o estudante vira técnico e entra na fila do selo azul) e os textos que dizem "Só quem tem CRTR entra" (tela inicial, convite e regras).

## Perguntas para o fundador decidir

1. **Selo amarelo na hora ou só depois de você olhar?** (Proposta: na hora, como você disse. A fila serve para tirar quem é falso.)
2. **A lista do "pode e não pode" (item 2) está certa?** Em especial: o estudante pode **votar em enquetes** sobre salário e escala? (Proposta: pode votar.)
3. **Estudante pode postar anônimo,** aparecendo como "Estudante anônimo"? (Proposta: sim.)
4. **Pedir também o ano previsto de formatura?** Serviria para, depois dessa data, lembrar a pessoa de trocar para CRTR. (Proposta: não pedir agora, para o cadastro ficar curto.)
5. **Limitar o chat do estudante ainda não olhado?** (Proposta: não limitar agora e ver se aparecem abusos.)
6. **Pode aplicar a migração 0037 (só adiciona colunas)** quando for implementar de verdade?
