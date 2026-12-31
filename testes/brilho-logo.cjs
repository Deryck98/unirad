/* Logo na temporada: desde o Início limpo não há mais estrelinhas no alto. Tocar no logo continua soltando os fogos, em qualquer tela,
   e eles somem sozinhos; com "reduzir movimento" ou "Efeitos de datas" desligado, não saem.
   Contas e textos inventados. Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/brilho-logo.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'ano-novo'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const M = (d, h = '12:00:00') => new Date(`${d}T${h}-04:00`); /* horário de Manaus */

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(), REG = 2 + (stamp % 18); let n = 0;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }), pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `an${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: REG, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const A = await conta('Celeste Moringa'), Z = await conta('Bento Graviola');
  await api(Z.pg, 'POST', `/api/users/${A.me.id}/follow`);
  await api(Z.pg, 'POST', '/api/posts', { text: 'Plantão tranquilo por aqui. Bom descanso para quem folga!', cat: 'geral', scope: 'regiao', anon: false });
  /* tela: o relógio do celular vai para a data pedida e continua andando */
  const tela = async (X, quando, { W = 390, tema = 'claro', off = false, mov = 'no-preference', visto = false } = {}) => {
    const H = W === 360 ? 780 : 844, desk = W > 1000, c = await br.newContext({ ...(desk ? {} : devices['iPhone 13']), viewport: { width: W, height: H }, ...(desk ? {} : { screen: { width: W, height: H } }), timezoneId: 'America/Manaus', serviceWorkers: 'block', reducedMotion: mov });
    await c.addCookies(await X.c.cookies()); await c.clock.install({ time: quando }); c.setDefaultTimeout(9000);
    await c.addInitScript(([tm, off, visto]) => { try { for (const [k, v] of Object.entries({ 'unirad-tema': tm, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), 'unirad-onb': '1', unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1' })) localStorage.setItem(k, v); if (off) localStorage.setItem('unirad_efeitos_off', '1'); if (visto) localStorage.setItem('unirad_feliz_visto', '2027'); } catch {} }, [tema, off, visto]);
    const pg = await c.newPage(), err = []; pg.on('pageerror', (e) => err.push(String(e))); pg.on('console', (m) => { if (/Content Security/i.test(m.text())) err.push(m.text()); });
    const cdp = await c.newCDPSession(pg);
    const tap = async (sel, esp = 500) => { const e = pg.locator(sel).locator('visible=true').first(); await e.scrollIntoViewIfNeeded(); const b = await e.boundingBox(); if (desk) await pg.mouse.click(b.x + b.width / 2, b.y + b.height / 2); else await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(esp); };
    const desce = async (sel) => { const b = await pg.locator(sel).first().boundingBox(), x = b.x + b.width / 2, y = b.y + Math.min(20, b.height / 2), t = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map((q) => ({ x, y: q, id: 1 })) }); await t('touchStart', [y]); for (let i = 1; i <= 10; i++) { await t('touchMove', [y + i * 30]); await sleep(16); } await t('touchEnd', []); await sleep(700); };
    const foto = (nome) => { if (!CAP) return; fs.mkdirSync(DIR, { recursive: true }); return pg.screenshot({ path: path.join(DIR, `${nome}-${W}-${tema}.png`) }); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector(innerWidth > 1000 ? 'main' : 'main.feed .vtabs'), null, { timeout: 20000 }); await sleep(900);
    const v = () => pg.evaluate(() => ({ topo: (document.querySelector('.homebtn .tmpnome') || {}).textContent || '', cd: (document.querySelector('.tmpcd') || {}).innerText || '', g: !!document.querySelector('.tmpcd.g'), campo: (document.querySelector('.fake') || {}).textContent, feliz: !!document.querySelector('.tmpfz'), fogos: document.querySelectorAll('canvas').length, larg: document.documentElement.scrollWidth <= innerWidth }));
    return { c, pg, err, tap, desce, foto, v };
  };
  const um = async (nome, f) => { try { await f(); } catch (e) { check(nome, false, String(e).split('\n')[0].slice(0, 120) + (/ano-novo.cjs:\d+:\d+/.exec(e.stack) || '')); } };
  const D30 = M('2026-12-30'), some = (P) => P.evaluate(() => !document.querySelector('.tmpb') && !document.querySelector('.tmpfogos'));
  await Promise.all(['claro', 'escuro'].map((tema) => um(tema, async () => { const V = await tela(A, D30, { tema }), P = V.pg; check(`${tema}: "Feliz 2027" no logo, sem estrelinhas`, (await V.v()).topo === 'Feliz 2027' && await some(P));
    for (const aba of ['inicio', 'perfil', 'inicio']) { await P.evaluate((t) => document.querySelector(`nav [data-t="${t}"]`).click(), aba); await sleep(700); await V.tap('.homebtn', 250); check(`${tema}, ${aba}: tocar no logo solta os fogos`, !!(await P.$('.tmpfogos'))); await sleep(3200); check(`${tema}, ${aba}: os fogos somem sozinhos`, await some(P)); }
    check(`${tema}: sem erro na tela`, !V.err.length, V.err.join()); await V.c.close(); })).concat([['desligado', { off: true }], ['reduzir movimento', { mov: 'reduce' }]].map(([n, o]) => um(n, async () => { const V = await tela(A, D30, o); await V.tap('.homebtn', 250); check(`${n}: sem fogos`, await some(V.pg)); await V.c.close(); }))));
  await br.close(); console.log(`\n${ok} OK, ${fail} FALHA`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
