/* Anel de status: o próprio status também fica cinza depois de visto, e cor nova do anel.
   - Ver o próprio status marca como visto só para o anel (não entra em "quem viu" nem nas contagens).
   - Meu anel fica cinza no perfil e na barra ("Seu status"), e continua cinza depois de fechar e abrir o app.
   - Perfil de outra pessoa: depois de ver tudo, anel cinza; continua cinza depois de fechar e abrir o app.
   - Cor: degradê circular com as cores do emblema (amarelo, laranja, magenta, roxo, azul, verde, amarelo),
     começando em 200 graus; anel de 4 px e espaço de 4 px até a foto; cinza #9a9aa0 quando visto;
     igual no perfil, na busca, nas listas e na barra de status.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/anel-visto.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: path.join(__dirname, '..'), stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CORES = ['rgb(245, 232, 10)', 'rgb(232, 163, 23)', 'rgb(194, 58, 138)', 'rgb(138, 47, 158)', 'rgb(46, 95, 191)', 'rgb(29, 158, 117)'];
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, dev) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `av${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me };
  };
  const btn = (pg, action, data = {}) => pg.evaluate(({ action, data }) => { const b = document.createElement('button'); b.dataset.action = action; Object.assign(b.dataset, data); document.body.appendChild(b); b.click(); b.remove(); }, { action, data });
  const fechaStatus = async (pg) => { await pg.evaluate(() => { const b = document.querySelector('.stfoot') && document.querySelector('[data-action="close-modal"]'); if (b) b.click(); }); await sleep(1000); };

  const A = await conta('Alice Dona', devices['iPhone 13']);
  const O = await conta('Otto Outro');
  const s1 = (await api(A.pg, 'POST', '/api/stories', { text: `Meu status ${tag}`, bg: 1 })).d.id;
  const o1 = (await api(O.pg, 'POST', '/api/stories', { text: `Status do Otto 1 ${tag}`, bg: 2 })).d.id;
  const o2 = (await api(O.pg, 'POST', '/api/stories', { text: `Status do Otto 2 ${tag}`, bg: 3 })).d.id;

  /* servidor */
  check('antes de ver: meu anel colorido', (await api(A.pg, 'GET', `/api/users/${A.me.id}`)).d.user.ring === 'new');
  await api(A.pg, 'POST', `/api/stories/${s1}/view`);
  const r1 = (await api(A.pg, 'GET', `/api/users/${A.me.id}`)).d.user.ring;
  check('depois de ver meu próprio status: servidor diz anel cinza', r1 === 'seen', String(r1));
  const mine = (await api(A.pg, 'GET', '/api/stories')).d.mine;
  check('barra de status: meu status vem marcado como visto', !!mine && mine.stories.length === 1 && mine.stories[0].seen === true, mine ? JSON.stringify(mine.stories.map((x) => x.seen)) : '');
  check('ver o próprio status não conta como visualização', mine && mine.stories[0].views === 0, mine ? String(mine.stories[0].views) : '');
  const v0 = (await api(A.pg, 'GET', `/api/stories/${s1}/views`)).d.views || [];
  check('o dono não aparece em "quem viu"', v0.length === 0, JSON.stringify(v0.map((x) => x.name)));
  await api(O.pg, 'POST', `/api/stories/${s1}/view`);
  const v1 = (await api(A.pg, 'GET', `/api/stories/${s1}/views`)).d.views || [];
  const m1 = (await api(A.pg, 'GET', '/api/stories')).d.mine;
  check('"quem viu" mostra só as outras pessoas', v1.length === 1 && v1[0].id === O.me.id, JSON.stringify(v1.map((x) => x.name)));
  check('contagem de visualizações conta só as outras pessoas', m1.stories[0].views === 1, String(m1.stories[0].views));
  sql(`DELETE FROM story_views WHERE story_id = '${s1}' AND user_id = '${A.me.id}'`); /* volta a "não visto" para testar na tela */

  /* tela: meu perfil */
  const pg = A.pg; await pg.goto(B + '/'); await sleep(3500);
  const barra = () => pg.evaluate(() => { const b = document.querySelector('.stitem [data-g="0"]'); return b ? b.className : null; });
  check('barra: "Seu status" com anel colorido antes de ver', /ring/.test(await barra() || '') && !/seen/.test(await barra() || ''), String(await barra()));
  await pg.evaluate(() => document.querySelector('[data-action="tab"][data-t="perfil"]').click()); await sleep(1500);
  const meu = () => pg.evaluate(() => { const b = document.querySelector('.avwrap [data-action="ring-open"]'); return b ? b.className : null; });
  check('meu perfil: anel colorido antes de ver', !!(await meu()) && !/seen/.test(await meu()), String(await meu()));
  await pg.locator('.avwrap [data-action="ring-open"]').tap(); await sleep(1500);
  check('tocar na minha foto abre meu status', !!(await pg.$('.stfoot')));
  await fechaStatus(pg);
  check('voltei: meu anel no perfil ficou cinza', /seen/.test(await meu() || ''), String(await meu()));
  await pg.evaluate(() => document.querySelector('[data-action="tab"][data-t="inicio"]').click()); await sleep(1500);
  check('barra: "Seu status" ficou cinza', /seen/.test(await barra() || ''), String(await barra()));
  const v2 = (await api(A.pg, 'GET', `/api/stories/${s1}/views`)).d.views || [];
  check('mesmo vendo pela tela, não apareço em "quem viu"', v2.length === 1 && v2[0].id === O.me.id, JSON.stringify(v2.map((x) => x.name)));
  /* fechar e abrir o app */
  await pg.reload(); await sleep(3500);
  check('fechei e abri o app: "Seu status" continua cinza', /seen/.test(await barra() || ''), String(await barra()));
  await pg.evaluate(() => document.querySelector('[data-action="tab"][data-t="perfil"]').click()); await sleep(1500);
  check('fechei e abri o app: meu anel no perfil continua cinza', /seen/.test(await meu() || ''), String(await meu()));
  await pg.evaluate(() => document.querySelector('[data-action="tab"][data-t="inicio"]').click()); await sleep(1200);

  /* tela: perfil de outra pessoa com 2 status */
  await btn(pg, 'view-user', { id: O.me.id }); await sleep(1800);
  const dele = () => pg.evaluate(() => { const b = document.querySelector('.uhero [data-action="ring-open"]'); return b ? b.className : null; });
  check('perfil do outro: anel colorido antes de ver', !!(await dele()) && !/seen/.test(await dele()), String(await dele()));
  /* cor do anel colorido */
  const cor = await pg.evaluate(() => { const b = document.querySelector('.uhero .avring'); const a = b.querySelector('.avatar'); const cs = getComputedStyle(b), ca = getComputedStyle(a); return { bg: cs.backgroundImage, pad: cs.paddingTop, bw: ca.borderTopWidth }; });
  check('cor: degradê circular começando em 200 graus', /conic-gradient\(from 200deg/.test(cor.bg), cor.bg.slice(0, 60));
  check('cor: amarelo, laranja, magenta, roxo, azul, verde e volta ao amarelo, nessa ordem', (() => { let at = -1; for (const c of CORES) { const k = cor.bg.indexOf(c, at + 1); if (k < 0) return false; at = k; } return cor.bg.lastIndexOf(CORES[0]) > at; })(), cor.bg);
  check('anel de 4 px e espaço de 4 px até a foto', cor.pad === '4px' && cor.bw === '4px', `${cor.pad} / ${cor.bw}`);
  await pg.locator('.uhero [data-action="ring-open"]').tap(); await sleep(1500);
  const st1 = await pg.evaluate(() => (document.querySelector('.sttext') || {}).textContent || '');
  check('tocar abre o status do outro (o primeiro)', /Otto 1/.test(st1), st1);
  await fechaStatus(pg);
  check('vi só 1 de 2: anel continua colorido', !!(await dele()) && !/seen/.test(await dele()), String(await dele()));
  await pg.locator('.uhero [data-action="ring-open"]').tap(); await sleep(1500);
  const st2 = await pg.evaluate(() => (document.querySelector('.sttext') || {}).textContent || '');
  check('reabrir começa no que ainda não vi', /Otto 2/.test(st2), st2);
  await fechaStatus(pg);
  check('vi todos: anel do outro ficou cinza', /seen/.test(await dele() || ''), String(await dele()));
  const cinza = await pg.evaluate(() => getComputedStyle(document.querySelector('.uhero .avring')).backgroundColor);
  check('anel visto é cinza #9a9aa0', cinza === 'rgb(154, 154, 160)', cinza);
  await pg.reload(); await sleep(3500);
  await btn(pg, 'view-user', { id: O.me.id }); await sleep(1800);
  check('fechei e abri o app: anel do outro continua cinza', /seen/.test(await dele() || ''), String(await dele()));
  await pg.keyboard.press('Escape'); await sleep(600);
  const grp = await pg.evaluate((nm) => [...document.querySelectorAll('.stitem .stav')].map((b) => b.className + '|' + (b.getAttribute('aria-label') || '')).find((x) => x.includes(nm)) || null, `Otto Outro ${tag}`);
  check('fechei e abri o app: na barra o grupo do outro está cinza', !!grp && /seen/.test(grp), String(grp));

  /* mesma cor na barra e nas listas */
  const s3 = (await api(O.pg, 'POST', '/api/stories', { text: `Status do Otto 3 ${tag}`, bg: 4 })).d.id;
  await pg.reload(); await sleep(3500);
  const barCor = await pg.evaluate((nm) => { const b = [...document.querySelectorAll('.stitem .stav.ring')].find((x) => (x.getAttribute('aria-label') || '').includes(nm)); return b ? { bg: getComputedStyle(b).backgroundImage, pad: getComputedStyle(b).paddingTop } : null; }, `Otto Outro ${tag}`);
  check('barra de status: mesmo degradê e anel de 4 px', !!barCor && /conic-gradient\(from 200deg/.test(barCor.bg) && barCor.pad === '4px', barCor ? `${barCor.bg.slice(0, 40)} ${barCor.pad}` : 'sem grupo');
  await btn(pg, 'open-people'); await sleep(2500);
  const lst = await pg.evaluate(() => { const b = document.querySelector('.frow .avring'); return b ? { bg: getComputedStyle(b).backgroundImage, pad: getComputedStyle(b).paddingTop, bw: getComputedStyle(b.querySelector('.avatar')).borderTopWidth } : null; });
  check('lista de pessoas: mesmo degradê, anel de 4 px e espaço de 4 px', !!lst && /conic-gradient\(from 200deg/.test(lst.bg) && lst.pad === '4px' && lst.bw === '4px', lst ? `${lst.pad} / ${lst.bw}` : 'sem anel');
  void s3; void o1; void o2;
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
