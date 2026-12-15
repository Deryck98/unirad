/* Editar perfil: os exemplos (texto cinza dentro dos campos) não podem ter nome de pessoa nem de hospital ou clínica.
   Antes: "Nome que aparece no app" tinha um nome de pessoa real e "Onde trabalha" tinha o nome de um hospital.
   Depois: exemplos sem nome real. sw.js v224 ou mais nova. Antes (main): falha. Depois: passa.
   Não precisa de servidor. Uso: node testes/exemplos-editar-perfil.cjs */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const form = app.slice(app.indexOf('function profileForm('), app.indexOf('/* Trocar região:'));
const ex = (name) => ((form.match(new RegExp(`name="${name}"[^>]*placeholder="([^"]*)"`)) || [])[1] || '');
check('sw.js v224 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 224);
check('achou o formulário do Editar perfil', form.length > 500 && !!ex('dname') && !!ex('workplace'));
const nome = ex('dname'), lugar = ex('workplace');
/* nome próprio = duas palavras seguidas começando com letra maiúscula (ex.: "Maria Souza") */
check('exemplo do Nome sem nome de pessoa', !/\b[A-ZÀ-Ú][a-zà-ú]+\s+[A-ZÀ-Ú][a-zà-ú]+/.test(nome.replace(/^Ex\.:\s*/, '')), nome);
check('exemplo de "Onde trabalha" sem nome de hospital ou clínica', !/(Hospital|Clínica|Clinica|Santa|São|Sao)\s+[A-ZÀ-Ú]/.test(lugar), lugar);
check('o nome de pessoa antigo não aparece em lugar nenhum do app', !/Deryck|Bento/.test(app));
check('o nome de hospital antigo não aparece em lugar nenhum do app', !/Delfina/.test(app));
console.log(`\n${ok} ok, ${fail} falhas`);
process.exit(fail ? 1 : 0);
