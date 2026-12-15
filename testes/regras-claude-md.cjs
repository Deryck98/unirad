/* As regras fixas do UniRad ficam no CLAUDE.md da raiz, para valerem em toda sessão.
   Antes: falha (o arquivo não existe); depois: passa. Não precisa do servidor. Uso: node testes/regras-claude-md.cjs */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c) => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n); };
const arq = path.join(ROOT, 'CLAUDE.md');
const t = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : '';
check('CLAUDE.md existe na raiz', !!t);
const regras = [
  ['celular: comparar capturas pixel a pixel, iPhone 13, claro e escuro', /pixel a pixel/i, /iPhone 13/, /claro e escuro/i],
  ['desktop a partir de 1024 px', /1024 px/],
  ['deslizar para fechar e botão voltar iguais em todas as telas', /deslizar para fechar/i, /botão voltar/i],
  ['estimativa de custo no D1 em toda função nova', /custo no D1/i],
  ['migração só acrescenta e só com aprovação', /só\*{0,2} \*{0,2}acrescenta/i, /aprovação do dono/i],
  ['nunca a migração automática em produção', /nunca rode o comando de migração automática em produção/i, /migrate:remote/],
  ['nunca mexer em dado de produção sem aprovação', /Nunca mexa em dado de produção sem aprovação/i],
  ['nenhum nome de pessoa no código (repositório público)', /Nenhum nome de pessoa no código/i, /público/i],
  ['sw.js com versão nova, conferindo a main', /sw\.js`? com versão nova/i, /confira a versão na `?main/i],
  ['teste novo que falha no código antigo', /falha no código antigo/i],
  ['capturas reais no PR', /Capturas reais/i],
  ['abrir PR sem mesclar', /Abra o PR sem mesclar/i],
  ['o dono não roda comandos no terminal', /não roda comandos no terminal/i],
  ['explicar em português simples', /português simples/i],
  ['sem valores em reais só para piso e salário da categoria', /Piso e salário da categoria/i, /valores em reais/i],
  ['os preços dos planos e cursos podem aparecer', /NÃO vale para os preços do UniRad/i, /tela de compra/i, /aba Cursos/i]
];
for (const [n, ...res] of regras) check('regra: ' + n, res.every((r) => r.test(t)));
check('a regra dos reais não proíbe qualquer texto da tela', !/Nos textos que o usuário vê: nada de valores em reais/i.test(t));
check('nenhum e-mail no arquivo', !/[\w.+-]+@[\w-]+\.[\w.]+/.test(t));
check('sw.js v219 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 219);
console.log(`\n${ok} OK, ${fail} falhas`);
process.exit(fail ? 1 : 0);
