# CONTINUAR — onde paramos (13/12/2026)

## O projeto
UniRad: rede social (PWA para celular) dos técnicos e tecnólogos em radiologia.
- Front: `app.js`, `data.js` (lista REGIONS), `styles.css`, `sw.js` (hoje **v195**).
- Backend: Cloudflare Worker (`worker/index.js`), banco D1 `unirad-db` (`migrations/`, última **0035**), fotos no R2.
- Testes em `testes/` (roteiros em Playwright). Não há GitHub Actions: o deploy acontece quando o dono mescla na `main`.

## Já feito (mesclado na main)
- **#64:** 6 índices para o D1 ler menos (`migrations/0035_indices_leitura.sql`).
  - Já aplicados na produção com aprovação, só `CREATE INDEX IF NOT EXISTS`.
  - A tabela `d1_migrations` da produção **não** registra a 0035.
- **#65:** sugestões de colegas com os "em comum" calculados uma vez só (`SUGG_SQL` no worker).
- **#66:** aba Direitos reescrita a partir do guia, com a seção "Onde denunciar" e `sw` v195. Já foi testada no celular.

## Em que ponto paramos: bloco "Na sua região" (aba Direitos)
- Etapa 1 entregue (diagnóstico e prévias com captura real). **Nenhum código foi para o GitHub.**
- Proposta:
  - O bloco fica logo abaixo do "Em 1 minuto" e antes de "Seus direitos". Usa a região do perfil; sem região, mostra uma lista que não salva nada.
  - No "Em 1 minuto", o texto do piso vira "Piso: depende da convenção ou da lei da sua região".
  - Os dados ficam em `regioes.json` na raiz do repo (sem migração, 0 leituras do D1); o dono edita pelo lápis do GitHub. Um teste valida o arquivo.
- **Esperando aprovação do dono:**
  1. Aprovar o bloco como está nas prévias, com os dados em `regioes.json`.
  2. Região 7 × 8. O `data.js` diz 8ª = "Bahia, Alagoas e Sergipe"; os dados do dono dizem 7ª = AL e SE e 8ª = BA. Corrigir junto ou em outro PR?
  3. Quando a data final da convenção já passou, mostrar sozinho "Vigência encerrada, nova em verificação"?
  4. Quem já tem região pode ver outra região, sem salvar?
- Depois de aprovado:
  - branch nova a partir da `main` e código;
  - teste que falha na main e passa na branch;
  - ajustar `testes/direitos-guia.cjs`, que exige "nenhum campo para digitar";
  - bateria e 7 roteiros;
  - `sw` v196;
  - PR sem conflito e passos para testar no celular.
- Regras de conteúdo do bloco:
  - **nenhum valor de piso** (nem R$, nem "piso 2026"); não afirmar que existe ou não existe piso;
  - sem nomes de presidentes, clínicas ou hospitais; não linkar Pontotel;
  - PJ nunca descrito como sempre legal ou sempre ilegal; sem 12x48; não somar insalubridade e periculosidade;
  - o PL 5631/2026 não é lei; não dizer que os 40% estão incluídos no piso ou acima dele;
  - sem a Lei RJ 8.315/2019 e sem o PL do Piauí;
  - dado não confirmado aparece como "em verificação";
  - Mediador: https://www3.mte.gov.br/sistemas/mediador/, sem link profundo, com o número do registro escrito ao lado;
  - texto do AM: "No Amazonas não há atualmente sindicato de técnicos em radiologia. Em caso de dúvida ou denúncia, procure o CRTR 19 ou o Ministério Público do Trabalho.";
  - CRTR 19: "diretoria provisória até a eleição 2026/2030 (Res. CONTER 28/2026)", sem nomes;
  - rodapé fixo: "Informação orientativa, conferida em [data]. Confirme com seu sindicato ou CRTR. Não é orientação jurídica."

## Também pendente
- Medição do D1: o dono vai mandar o "Rows read" do painel da Cloudflare. Comparar dias inteiros: 12/12 contra 14/12.
- Só quando o dono pedir:
  - várias fotos, foto em comentário, vídeo;
  - destaques (etapa 2);
  - calculadora do piso;
  - "Quem nos representa".

## Regras de trabalho do dono
- Respostas em português simples e curto, dizendo o que mudou, o que foi testado e o que não deu para testar.
- O dono **não roda comandos**. Tudo para ele é clique no GitHub, na Cloudflare ou no celular, com a localização exata de cada botão.
- **Nunca** mexer em dados de produção sem explicar e ter aprovação. Na produção, só SELECT.
  - Não publicar post, status ou notificação oficial.
  - Não gerar notificação retroativa.
- Migração: explicar e pedir aprovação **antes** de criar ou aplicar.
- Cada PR em sua branch, sempre a partir da `main`. Nunca mesclar: o dono mescla.
- Para cada mudança:
  - um teste que falha na main e passa na branch;
  - rodar os testes anteriores e os 7 roteiros.
- Mudou o visual no celular? Mostrar uma prévia com captura real **antes** de criar o PR.
- Layout:
  - no celular, tudo idêntico ao atual, exceto a parte nova;
  - no computador, a partir de 1024px;
  - azul-marinho e amarelo, tema escuro, cantos de 14px.
- Conflito no `sw.js`: resolver sozinho (o dono nunca usa "Resolve conflicts").
