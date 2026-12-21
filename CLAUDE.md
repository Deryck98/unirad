# UniRad: regras fixas

Estas regras valem para toda sessão e todo PR neste repositório. Quando um pedido parecer ir contra uma delas, pergunte antes de fazer.

## Quem pede e como responder
- O dono do projeto **não roda comandos no terminal**. Nunca peça para ele rodar comando, script ou migração. Faça você mesmo o que for possível. Quando algo depender dele, diga exatamente o que tocar e onde, na tela do celular, do GitHub ou do Cloudflare.
- Explique tudo em **português simples**, sem termos técnicos. O relatório final deve ser curto e dizer:
  - o que mudou;
  - o que precisa da aprovação dele (migração, dado de produção);
  - como testar no celular, com o lugar exato de cada botão (aba, posição na tela, o que fica acima e abaixo).

## Telas
- **Celular: só muda o que foi pedido.** Antes e depois de cada mudança, compare as capturas das outras telas **pixel a pixel**: iPhone 13 simulado, tema **claro e escuro**. Qualquer diferença fora do pedido é defeito.
- **Desktop começa em 1024 px de largura** (`min-width:1024px` em `styles.css`). Abaixo disso é celular. Não mexa no desktop se o pedido não for sobre ele.
- **O mesmo comportamento em todas as telas:**
  - **deslizar para fechar** funciona igual em toda janela que sobe de baixo;
  - o **botão voltar** (do aparelho e do app) volta um passo, do mesmo jeito em todas as telas.
  
  Tela nova segue o padrão das que já existem.

## Banco de dados (D1)
- **Toda função nova vem com estimativa de custo no D1:** leituras e gravações por uso e por mês, hoje e com 5.000 pessoas. Diga qual índice a consulta usa.
- **Migração:**
  - só **acrescenta** (tabela, coluna ou índice novo): nunca altera, apaga nem renomeia o que existe;
  - só vai para a produção **com aprovação do dono**;
  - **nunca rode o comando de migração automática em produção** (`migrate:remote` / `wrangler d1 migrations apply --remote`), porque a produção não tem a tabela de controle de migrações. Uma migração aprovada é aplicada arquivo por arquivo;
  - no banco local pode testar à vontade.
- **Nunca mexa em dado de produção sem aprovação.** Isso vale para contas reais, posts, avisos e configurações. Sem aprovação, só consultas de leitura.

## Código
- **Nenhum nome de pessoa no código, nos testes ou nas capturas:** o repositório é público. Use nomes inventados e fotos desenhadas.
- **Piso e salário da categoria:** nos textos escritos pelo app (cartões de Direitos, guias, avisos), nada de valores em reais nem porcentagens por região.
- **Essa proibição NÃO vale para os preços do UniRad.** Os preços dos planos (por exemplo, R$ 9,90 e R$ 14,90) e dos cursos podem e devem aparecer na tela de compra e na aba Cursos. O que as pessoas escrevem também não entra na regra (por exemplo, o salário de uma vaga).
- Nos textos escritos pelo app: nenhum nome de hospital, clínica ou pessoa.
- Nenhuma chave, senha ou credencial no repositório.

## Cada PR
1. **`sw.js` com versão nova** (`const CACHE = 'unirad-vNNN'`). Antes, **confira a versão na `main`** e nos PRs abertos, e use um número maior que todos. Em conflito nessa linha, fica o número maior.
2. **Teste novo** em `testes/` que **falha no código antigo** e passa no novo. Rode no código antigo para provar.
3. **Rode de novo** os testes que já existem e tocam no que mudou.
4. **Capturas reais** (iPhone 13 simulado, claro e escuro) da tela nova ou mudada, salvas em `previas/<assunto>/`. Só nomes inventados.
5. **Um PR por pedido.** Se o pedido tiver vários itens, junte tudo num PR só, ou faça um de cada vez e só abra o próximo depois que o dono avisar que o anterior foi mesclado. **Nunca deixe dois PRs abertos mexendo na linha da versão do `sw.js`.**
6. **Abra o PR sem mesclar.** Nunca mescle, nem quando parecer pronto. Quem mescla é o dono.
7. Resolva conflitos com a `main` você mesmo.

## Como rodar localmente
- **Servidor local:** `npx wrangler dev --port 8787 --test-scheduled`. O `--test-scheduled` libera `/__scheduled?cron=...` para testar os agendamentos.
- **Banco local:** `npx wrangler d1 execute unirad-db --local --command "..."`. Para aplicar uma migração só no local, use `--file migrations/NNNN_nome.sql`.
- **Testes:** `node testes/<nome>.cjs`, com o servidor local ligado. Se aparecer limite de tentativas, limpe com `DELETE FROM pw_log` no banco local.
- **Planos (selo):** todo benefício de plano é liberado **só** por `temPlano(u, 'basico')` em `worker/selo.js`. Isso vale para Básico, Plus, Cortesia e Fundador. Estudante e quem não tem plano não veem nada novo.
