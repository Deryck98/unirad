/* Exemplos (texto cinza dentro dos campos) sem nome próprio de hospital nem de escola.
   "Nome do local" (Avaliar) tinha o nome de um hospital; "Escola ou faculdade" (cadastro de estudante) tinha o nome de uma escola.
   Depois: exemplos sem nome real. sw.js v225 ou mais nova. Antes (main): falha. Depois: passa.
   Não precisa de servidor. Uso: node testes/exemplos-local-escola.cjs */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const ph = (re) => ((app.match(re) || [])[1] || '');
const local = ph(/id="pickName"[^>]*placeholder="([^"]*)"/), escola = ph(/name="school"[^>]*placeholder="([^"]*)"/);
/* nome próprio = palavra com letra maiúscula depois do "Ex.:" */
const semNome = (t) => !!t && !/[A-ZÀ-Ú]/.test(t.replace(/^Ex\.:\s*/, ''));
check('sw.js v225 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 225);
check('achou os dois campos', !!local && !!escola, `${local} | ${escola}`);
check('"Nome do local" sem nome de hospital ou clínica', semNome(local), local);
check('"Escola ou faculdade" sem nome de escola', semNome(escola), escola);
check('os nomes antigos não aparecem em lugar nenhum do app', !/Santa Maria|Escola Técnica de Manaus/.test(app));
console.log(`\n${ok} ok, ${fail} falhas`);
process.exit(fail ? 1 : 0);
