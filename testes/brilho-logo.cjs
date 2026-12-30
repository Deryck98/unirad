/* Brilho do logo na temporada (bug visto pelo fundador em 30/12/2026): as estrelinhas mexiam só nos primeiros segundos e paravam.
   Agora mexem a temporada toda: antes e depois do toque (fogos), trocando de aba, status, conversa e voltando do segundo plano.
   Param com o app em segundo plano ou com uma janela por cima; "Efeitos de datas" desligado ou "reduzir movimento": nada anima.
   Contas e textos inventados. Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/brilho-logo.cjs */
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
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector(innerWidth > 1000 ? 'main' : 'main.feed .composer, main.feed .fake'), null, { timeout: 20000 }); await sleep(900);
    const v = () => pg.evaluate(() => ({ topo: (document.querySelector('.homebtn .tmpnome') || {}).textContent || '', cd: (document.querySelector('.tmpcd') || {}).innerText || '', g: !!document.querySelector('.tmpcd.g'), campo: (document.querySelector('.fake') || {}).textContent, feliz: !!document.querySelector('.tmpfz'), fogos: document.querySelectorAll('canvas').length, larg: document.documentElement.scrollWidth <= innerWidth }));
    return { c, pg, err, tap, desce, foto, v };
  };
  const um = async (nome, f) => { try { await f(); } catch (e) { check(nome, false, String(e).split('\n')[0].slice(0, 120) + (/ano-novo.cjs:\d+:\d+/.exec(e.stack) || '')); } };
  /* mexe: olha as estrelinhas por 1,2 s. Conta quantas posições diferentes cada uma teve */
  const mexe = (pg) => pg.evaluate(async () => { const v = new Map(); for (let i = 0; i < 12; i++) { [...document.querySelectorAll('.homebtn .tmpb')].filter((e) => e.getClientRects().length).forEach((e, k) => { if (!v.has(k)) v.set(k, new Set()); v.get(k).add(getComputedStyle(e).transform); }); await new Promise((r) => setTimeout(r, 100)); } return [...v.values()].map((s) => s.size); });
  const anda = async (n, pg) => { const m = await mexe(pg); check(n, m.length >= 2 && m.every((x) => x > 3), JSON.stringify(m)); }, parado = async (n, pg) => { const m = await mexe(pg); check(n, m.every((x) => x === 1), JSON.stringify(m)); };
  const fundo = (pg, h) => pg.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const abaT = (pg, t) => pg.evaluate((t) => document.querySelector(`nav [data-t="${t}"]`).click(), t).then(() => sleep(900));
  const D30 = M('2026-12-30');
  await api(Z.pg, 'POST', '/api/stories', { text: 'Bom plantão, gente!', bg: 2, anon: false });
  await Promise.all([
    um('toque', async () => { const V = await tela(A, D30), P = V.pg; await anda('ao abrir: mexe', P); await sleep(7000); await anda('8 segundos depois, sem tocar: continua mexendo', P);
      for (const k of [1, 2]) { await V.tap('.homebtn', 250); check(`toque ${k}: solta os fogos`, !!(await P.$('.tmpfogos'))); await anda(`toque ${k}: mexe durante os fogos`, P); await sleep(2600); check(`toque ${k}: fogos somem`, !(await P.$('.tmpfogos'))); await sleep(5500); await anda(`toque ${k}: 9 segundos depois, continua mexendo`, P); }
      check('toque: sem erro na tela', !V.err.length, V.err.join()); await V.c.close(); }),
    um('telas', async () => { const V = await tela(A, D30), P = V.pg; await sleep(6500); await abaT(P, 'perfil'); await sleep(500); await abaT(P, 'inicio'); await sleep(7000); await anda('voltou de outra aba: mexe', P);
      await P.locator('.stav.ring').first().click(); await P.waitForSelector('#stcanvas'); await sleep(500); await parado('status aberto: brilho parado por baixo', P); await P.goBack(); await sleep(7200); check('status fechou', !(await P.$('#stcanvas'))); await anda('fechou o status: mexe', P);
      check('telas: sem erro na tela', !V.err.length, V.err.join()); await V.c.close(); }),
    um('conversa', async () => { const V = await tela(A, D30), P = V.pg; await sleep(6500); await P.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'chat-start'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, Z.me.id); await sleep(1500); check('conversa abriu', !!(await P.$('.chatfs'))); await parado('conversa aberta: brilho parado por baixo', P); for (let i = 0; i < 3 && await P.$('.chatfs'); i++) { await P.goBack(); await sleep(900); } await sleep(7000); check('conversa fechou', !(await P.$('.chatfs'))); await anda('voltou da conversa: mexe', P);
      check('conversa: sem erro na tela', !V.err.length, V.err.join()); await V.c.close(); }),
    um('segundo plano', async () => { const V = await tela(A, D30), P = V.pg; await fundo(P, true); await sleep(200); await parado('em segundo plano: parado (não gasta bateria)', P); await sleep(6000); await fundo(P, false); await sleep(400); await anda('voltou do segundo plano: mexe', P); await sleep(6500); await anda('voltou do segundo plano: continua mexendo', P); await V.c.close(); }),
    um('desligado', async () => { const V = await tela(A, D30, { off: true }); check('"Efeitos de datas" desligado: sem estrelinhas', !(await V.pg.$('.tmpb'))); await V.c.close();
      const R = await tela(A, D30, { mov: 'reduce' }); check('"reduzir movimento": enfeite aparece', (await R.v()).topo === 'Feliz 2027'); await parado('"reduzir movimento": nada anima', R.pg); await R.tap('.homebtn', 300); await parado('"reduzir movimento": nem depois do toque', R.pg); await R.c.close(); }),
    um('leve', async () => { const V = await tela(A, M('2026-12-31'), { tema: 'escuro' }); await sleep(7000); await anda('31/12, escuro: as 4 estrelinhas mexem', V.pg); const p = await V.pg.evaluate(() => { const s = new Set(); document.querySelectorAll('.tmpb').forEach((e) => e.getAnimations().forEach((a) => a.effect.getKeyframes().forEach((k) => Object.keys(k).forEach((x) => s.add(x))))); return [...s].filter((x) => !['offset', 'computedOffset', 'easing', 'composite'].includes(x)).sort().join(); }); check('leve: só mexe em tamanho e transparência', p === 'opacity,transform', p); await V.c.close(); })]);
  await br.close(); console.log(`\n${ok} OK, ${fail} FALHA`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
