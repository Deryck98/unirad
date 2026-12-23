/* Benefícios do plano Básico (e acima, pela regra temPlano):
   - 20 figurinhas da radiologia no status: só quem tem plano publica (o servidor recusa as outras pessoas);
     nunca dentro do deslizante;
   - prioridade: em "Colegas que você pode conhecer" quem tem plano vem primeiro, e o selo verde aparece na lista
     (antes ele nunca aparecia ali: a consulta era montada antes de o servidor saber quem tem plano);
   - agendar: Básico 5 de cada vez, Plus sem limite (o teste agendar-posts.cjs confere).
   Sem migração. Antes: falha (figurinhas e prioridade não existem); depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/planos-beneficios.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();

(async () => {
  check('sw.js v309 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 309);
  const figs = fs.existsSync(path.join(ROOT, 'fig/rad')) ? fs.readdirSync(path.join(ROOT, 'fig/rad')).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)).sort() : [];
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), wk = fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8');
  const doApp = ((app.match(/const RAD_FIGS = \[(.*?)\];/) || [])[1] || '').match(/\['([a-z]+)'/g) || [];
  const doWk = ((wk.match(/const RAD_FIG = \/\^rad:\(([a-z0-9|]+)\)\$\//) || [])[1] || '').split('|').filter(Boolean);
  const doPlus = ((app.match(/const RAD_PLUS = \[(.*?)\];/) || [])[1] || '').match(/\['([a-z0-9]+)'/g) || [];
  check('20 figurinhas do Básico + 10 do Plus, as mesmas no app e no servidor', figs.length === 30 && doApp.length === 20 && doPlus.length === 10 && doWk.slice().sort().join() === figs.join(), `${figs.length}/${doApp.length}/${doPlus.length}/${doWk.length}`);
  check('nenhum handler inline nas figurinhas', figs.every((f) => !/\son[a-z]+=/i.test(fs.readFileSync(path.join(ROOT, 'fig/rad', f + '.svg'), 'utf8'))));

  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `pb${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, id: r.d && r.d.user && r.d.user.id };
  };
  const SEM = await conta('Sem Plano Teste'), BAS = await conta('Basico Teste'), VE = await conta('Quem Ve Teste');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${SEM.id}', '${BAS.id}', '${VE.id}')`);
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${stamp + 20 * 86400000} WHERE id = '${BAS.id}'`);

  const st = (e, kk = 'emo') => ({ text: `Plantão de hoje ${tag}`, stickers: { w: 390, h: 693, items: [kk === 'emo' ? { k: 'emo', x: 0.1, y: 0.1, s: 1, r: 0, e } : { k: 'sld', x: 0, y: 0, s: 1, r: 0, q: 'Que tal?', e }] } });
  const sem = await api(SEM.pg, 'POST', '/api/stories', st('rad:plantao'));
  check('sem plano: o servidor recusa a figurinha da radiologia', sem.s === 403, sem.s + ' ' + (sem.d && sem.d.error));
  const com = await api(BAS.pg, 'POST', '/api/stories', st('rad:sextou'));
  check('com o Básico: publica com a figurinha', com.s === 201, com.s + ' ' + (com.d && com.d.error));
  const sld = await api(BAS.pg, 'POST', '/api/stories', st('rad:sextou', 'sld'));
  check('figurinha da radiologia não entra no deslizante', sld.s === 400, String(sld.s));
  const falsa = await api(BAS.pg, 'POST', '/api/stories', st('rad:inventada'));
  check('nome de figurinha que não existe: recusa', falsa.s === 400, String(falsa.s));
  const emoji = await api(SEM.pg, 'POST', '/api/stories', st('🔥'));
  check('emoji comum continua liberado para todos', emoji.s === 201, String(emoji.s));

  const sg = await api(VE.pg, 'GET', '/api/suggestions');
  const lista = (sg.d && sg.d.people) || [], iB = lista.findIndex((p) => p.id === BAS.id), iS = lista.findIndex((p) => p.id === SEM.id);
  check('sugestões: quem tem plano aparece e vem antes de quem não tem', iB >= 0 && (iS < 0 || iB < iS), `${iB} / ${iS}`);
  check('sugestões: o selo verde aparece na lista', iB >= 0 && !!lista[iB].verde);
  check('sugestões: ninguém some (quem não tem plano continua na lista)', iS >= 0);
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
