/* Anel de status na foto do perfil (como no Instagram).
   - Quem tem status ativo que EU posso ver: anel colorido na foto do perfil e nas listas (pessoas, busca, seguidores).
   - Se eu já vi todos: anel cinza. Sem status: sem anel (como antes).
   - Tocar na foto com anel abre o status; depois de ver, o anel fica cinza. Toque longo (ou "Ampliar foto") amplia.
   - Sem anel: tocar amplia a foto, como antes.
   - Privacidade: status anônimo nunca dá anel a ninguém; perfil privado que não sigo: sem anel;
     bloqueio nos dois sentidos: sem anel; outra região que não sigo: sem anel (igual à barra de status).
   - As listas pegam o anel de todo mundo numa consulta só.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/anel-status.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: path.join(__dirname, '..'), stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, region = 1, dev) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `an${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me };
  };
  const status = async (P, anon = false) => (await api(P.pg, 'POST', '/api/stories', { text: `Status de teste ${tag}`, bg: 1, anon })).d;

  const A = await conta('Ana Leitora', 1, devices['iPhone 13']);
  const Bp = await conta('Bruno Publico', 1);
  const C = await conta('Carla Privada', 1);
  const D = await conta('Davi Bloqueador', 1);
  const E = await conta('Elisa Bloqueada', 1);
  const F = await conta('Fabio Anonimo', 1);
  const G = await conta('Gil Outra Regiao', 2);
  const H = await conta('Helena Sem Status', 1);
  const I = await conta('Igor Seguido Longe', 3);
  await api(C.pg, 'PATCH', '/api/me', { private: true });
  await api(D.pg, 'POST', `/api/users/${A.me.id}/block`);
  await api(A.pg, 'POST', `/api/users/${E.me.id}/block`);
  await api(A.pg, 'POST', `/api/users/${I.me.id}/follow`);
  for (const P of [Bp, C, D, E, G, I]) await status(P);
  await status(F, true);
  sql(`UPDATE users SET avatar = 'av-${tag}.jpg' WHERE id IN ('${Bp.me.id}', '${H.me.id}')`);

  const ring = async (P) => { const r = await api(A.pg, 'GET', `/api/users/${P.me.id}`); return r.d && r.d.user ? (r.d.user.ring || null) : `(${r.s})`; };
  check('perfil público da mesma região com status: anel colorido', (await ring(Bp)) === 'new', await ring(Bp));
  check('pessoa que sigo, de outra região, com status: anel colorido', (await ring(I)) === 'new', await ring(I));
  check('perfil sem status: sem anel', (await ring(H)) === null, await ring(H));
  check('perfil privado que não sigo: sem anel', (await ring(C)) === null, await ring(C));
  check('quem me bloqueou: sem anel (nem perfil)', (await ring(D)) !== 'new' && (await ring(D)) !== 'seen', await ring(D));
  check('quem eu bloqueei: sem anel', (await ring(E)) !== 'new' && (await ring(E)) !== 'seen', await ring(E));
  check('status anônimo nunca revela autor: sem anel', (await ring(F)) === null, await ring(F));
  check('outra região que não sigo: sem anel (igual à barra de status)', (await ring(G)) === null, await ring(G));
  const meu = (await api(Bp.pg, 'GET', `/api/users/${Bp.me.id}`)).d.user.ring;
  check('o próprio perfil com status: anel colorido', meu === 'new', meu);
  const anonG = await api(A.pg, 'GET', `/api/stories/user/${F.me.id}`);
  check('abrir status pelo perfil não entrega status anônimo', anonG.s === 200 && !anonG.d.group, JSON.stringify(anonG.d));
  const privG = await api(A.pg, 'GET', `/api/stories/user/${C.me.id}`);
  check('abrir status pelo perfil respeita perfil privado', !privG.d || !privG.d.group, String(privG.s));

  /* listas: anel vindo do servidor */
  const ppl = (await api(A.pg, 'GET', '/api/people')).d.people || [];
  const pr = (id) => (ppl.find((x) => x.id === id) || {}).ring || null;
  check('lista de pessoas: anel em quem tem status visível', pr(Bp.me.id) === 'new' && pr(I.me.id) === 'new', `${pr(Bp.me.id)} ${pr(I.me.id)}`);
  check('lista de pessoas: sem anel em privado/anônimo/sem status/outra região', !pr(C.me.id) && !pr(F.me.id) && !pr(H.me.id) && !pr(G.me.id));
  const sr = (await api(A.pg, 'GET', `/api/search?q=${encodeURIComponent('Bruno Publico ' + tag)}`)).d.people || [];
  check('busca: anel na pessoa com status', (sr.find((x) => x.id === Bp.me.id) || {}).ring === 'new', JSON.stringify(sr.map((x) => x.ring)));
  const fr = (await api(A.pg, 'GET', '/api/follow-requests')).d;
  check('lista de quem sigo: anel', ((fr.following || []).find((x) => x.id === I.me.id) || {}).ring === 'new');

  /* uma consulta só para o anel das listas, não uma por pessoa */
  const src = require('fs').readFileSync(path.join(__dirname, '..', 'worker', 'index.js'), 'utf8');
  const fn = (src.match(/async function storyRings[\s\S]*?\n}\n/) || [''])[0];
  check('anel das listas: uma consulta só (sem laço por pessoa)', !!fn && (fn.match(/env\.DB\.prepare/g) || []).length === 1 && (fn.match(/await/g) || []).length === 1);

  /* tela: perfil de outra pessoa com anel */
  const pg = A.pg; await pg.goto(B + '/'); await sleep(3500);
  const abrePerfil = async (id) => { await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, id); await sleep(1800); };
  await abrePerfil(Bp.me.id);
  const av = await pg.evaluate(() => { const b = document.querySelector('.uhero [data-action="ring-open"]'); return b ? { cls: b.className, bg: getComputedStyle(b).backgroundImage } : null; });
  check('perfil com status: foto tem anel colorido', !!av && /avring/.test(av.cls) && !/seen/.test(av.cls) && /gradient/.test(av.bg), av ? av.cls : 'sem anel');
  check('perfil com anel tem "Ampliar foto" no menu', !!(await pg.$('.urep [data-action="zoom"]')));
  /* toque longo amplia */
  const box = await pg.locator('.uhero [data-action="ring-open"]').boundingBox();
  if (box) {
    await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await pg.mouse.down(); await sleep(800); await pg.mouse.up(); await sleep(500);
    check('toque longo na foto com anel amplia a foto (não abre o status)', await pg.evaluate(() => !!document.querySelector('.overlay.zoom') && !document.querySelector('.sttext')));
  }
  await pg.keyboard.press('Escape'); await sleep(600);
  if (!(await pg.$('.uhero [data-action="ring-open"]'))) { await abrePerfil(Bp.me.id); }
  await pg.locator('.uhero [data-action="ring-open"]').tap(); await sleep(1500);
  const st = await pg.evaluate(() => !!document.querySelector('.sttext'));
  check('tocar na foto com anel abre o status', st);
  await pg.keyboard.press('Escape'); await sleep(900);
  if (!(await pg.$('.uhero'))) await abrePerfil(Bp.me.id);
  const av2 = await pg.evaluate(() => { const b = document.querySelector('.uhero [data-action="ring-open"]'); return b ? b.className : null; });
  check('depois de ver, o anel fica cinza', !!av2 && /seen/.test(av2), String(av2));
  check('servidor também diz que já vi (anel cinza ao reabrir)', (await ring(Bp)) === 'seen', await ring(Bp));
  await pg.keyboard.press('Escape'); await sleep(600);
  /* sem anel: tocar amplia como antes */
  await abrePerfil(H.me.id);
  const semAnel = await pg.evaluate(() => ({ anel: !!document.querySelector('.uhero .avring'), zoom: !!document.querySelector('.uhero .pav[data-action="zoom"]') }));
  check('perfil sem status: foto sem anel e tocar amplia, como antes', !semAnel.anel && semAnel.zoom, JSON.stringify(semAnel));
  await pg.keyboard.press('Escape'); await sleep(600);
  /* busca na tela */
  await pg.evaluate(async (q) => { const b = document.createElement('button'); b.dataset.action = 'open-search'; document.body.appendChild(b); b.click(); b.remove(); }, ''); await sleep(800);
  const inp = await pg.$('#srq');
  if (inp) { await inp.fill('Bruno Publico ' + tag); await sleep(1800); }
  const srTela = await pg.evaluate((id) => { const b = document.querySelector(`.srp[data-id="${id}"]`); return b ? !!b.querySelector('.avring') : null; }, Bp.me.id);
  check('busca na tela: anel em volta da foto', srTela === true, String(srTela) + ' ' + (await pg.evaluate(() => (document.getElementById('srres') || {}).textContent || 'sem busca')).slice(0, 120));

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
