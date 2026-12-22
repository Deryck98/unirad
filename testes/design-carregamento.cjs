/* Etapa 7, lote A (carregamento): item 8 da revisão de design.
   Enquanto uma tela carrega (comunidades, agenda, avisos, salvos, conversas, perfil), aparece o esqueleto cinza no formato
   da lista, e não só a palavra "Carregando…". A abertura do app usa o fundo azul-marinho do UniRad.
   A internet lenta é simulada atrasando as respostas do servidor em 2,5 s.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-carregamento.cjs */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  console.log('— no código —');
  const src = fs.readFileSync(__dirname + '/../app.js', 'utf8');
  const txt = (src.match(/<p[^>]*>Carregando…<\/p>/g) || []).length;
  check('nenhuma tela usa só o texto "Carregando…" como espera (botões "Ver mais" podem)', txt === 0, `${txt} lugares`);

  console.log('— abertura do app —');
  { const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); });
    const pg = await c.newPage(); await pg.goto(B + '/'); await pg.waitForSelector('.splash');
    const bg = await pg.$eval('.splash', (e) => getComputedStyle(e).backgroundColor);
    check('abertura com fundo azul-marinho do UniRad (tema claro)', bg === 'rgb(11, 31, 58)', bg);
    await c.close(); }

  console.log('— telas carregando com internet lenta —');
  const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
  const pg = await c.newPage(); await pg.goto(B + '/api/health');
  let me = null;
  for (let i = 0; i < 5 && !me; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Carla Espera ${tag}`, email: `dc${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) me = r.d.user; }
  await pg.goto(B + '/'); await sleep(3800);
  let slow = false;
  await pg.route('**/api/**', async (route) => { if (slow && route.request().method() === 'GET' && !/\/api\/(me|health)\b/.test(route.request().url())) await sleep(2500); route.continue(); });
  const tela = async (nome, action, extra = {}) => {
    slow = true;
    await pg.evaluate(({ action, extra }) => { const b = document.createElement('button'); b.dataset.action = action; Object.assign(b.dataset, extra); document.body.appendChild(b); b.click(); b.remove(); }, { action, extra });
    await sleep(700);
    const r = await pg.evaluate(() => { const o = document.querySelector('.overlay') || document; return { skel: !!o.querySelector('.skel'), txt: /Carregando…/.test(o.textContent) }; });
    check(`${nome}: enquanto carrega mostra o esqueleto, sem o texto "Carregando…"`, r.skel && !r.txt, JSON.stringify(r));
    slow = false; await sleep(2600);
    await pg.keyboard.press('Escape'); await sleep(600);
    await pg.evaluate(() => { if (document.querySelector('.overlay')) history.back(); }); await sleep(500);
  };
  await tela('Comunidades', 'open-comms');
  await tela('Agenda', 'open-agenda');
  await tela('Posts salvos', 'open-saved');
  await tela('Pessoas', 'open-people');
  await tela('Perfil de outra pessoa', 'view-user', { id: me.id });
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
