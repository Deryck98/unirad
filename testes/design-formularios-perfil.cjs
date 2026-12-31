/* Etapa 7, lote A (formulários e perfil): itens 2, 3, 7, 11 e 15 da revisão de design.
   2) entrar e cadastro no PC numa coluna central (antes: campos de ponta a ponta);
   3) números do perfil de outra pessoa legíveis no tema escuro;
   7) atalhos do topo do feed (Pessoas, Convidar, Comunidades, Agenda) neutros, sem cores próprias;
   11) cantos arredondados padronizados (poucos tamanhos);
   15) Buscar e Posts salvos no PC abrem com tamanho de janela, não minúsculas.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-formularios-perfil.cjs */
const { chromium, devices } = require('playwright');
const fs = require('fs');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lum = (rgb) => { const [r, g, b] = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const init = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); };
  const mk = async (name, opts, tema) => {
    const c = await br.newContext({ ...opts, serviceWorkers: 'block' }); await c.addInitScript(init, tema); const pg = await c.newPage();
    await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name, email: `df${i}${Math.random().toString(36).slice(2, 7)}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return { pg, c, u: r.d.user };
      if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s})`);
    }
    throw new Error('CRTR repetido');
  };
  const PC = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };

  console.log('— 2) entrar e cadastro no PC —');
  { const c = await br.newContext({ ...PC, serviceWorkers: 'block' }); await c.addInitScript(init, 'claro'); const pg = await c.newPage();
    await pg.goto(B + '/'); await pg.waitForSelector('[data-action="go-login"]'); await sleep(3500);
    await pg.evaluate(() => document.querySelector('[data-action="go-login"]').click()); await sleep(600);
    const wl = await pg.$eval('form input[name=email]', (e) => Math.round(e.getBoundingClientRect().width));
    check('entrar (1440 px): campo de e-mail com até 440 px de largura', wl <= 440, `${wl} px`);
    await pg.goto(B + '/'); await sleep(1500);
    await pg.evaluate(() => document.querySelector('[data-action="go-signup"]').click()); await sleep(600);
    const ws = await pg.$eval('form input[name=name]', (e) => Math.round(e.getBoundingClientRect().width));
    check('cadastro (1440 px): campo de nome com até 440 px de largura', ws <= 440, `${ws} px`);
    const cx = await pg.$eval('form input[name=name]', (e) => { const r = e.getBoundingClientRect(); return Math.round(r.left + r.width / 2); });
    check('cadastro (1440 px): coluna no meio da tela', Math.abs(cx - 720) < 40, `centro em ${cx} px`);
    await c.close(); }

  console.log('— 3) perfil de outra pessoa no tema escuro —');
  const A = await mk(`Ana Design ${tag}`, devices['iPhone 13'], 'escuro');
  const O = await mk(`Otavio Design ${tag}`, devices['iPhone 13'], 'claro');
  await api(O.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post de teste ${stamp}` });
  await A.pg.goto(B + '/'); await sleep(3500);
  await A.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); }, O.u.id);
  await A.pg.waitForSelector('.ustats b', { timeout: 10000 }); await sleep(500);
  const st = await A.pg.evaluate(() => { const b = document.querySelector('.ustats b'); let e = b, bg = 'rgba(0, 0, 0, 0)'; while (e && (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent')) { bg = getComputedStyle(e).backgroundColor; e = e.parentElement; } return { fg: getComputedStyle(b).color, bg }; });
  const cr = contrast(st.fg, st.bg);
  check('números (posts, seguidores, seguindo) legíveis no escuro: contraste de pelo menos 4,5', cr >= 4.5, `${cr.toFixed(2)} (${st.fg} sobre ${st.bg})`);

  console.log('— 7) atalhos do topo do feed —');
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await c.addInitScript(init, tema); const pg = await c.newPage();
    await c.addCookies(await A.c.cookies()); await pg.goto(B + '/'); await sleep(3500);
    const pills = await pg.$$eval('.pills .pill.comm:not(.fnd)', (a) => a.map((e) => ({ t: e.textContent.trim(), bg: getComputedStyle(e).backgroundColor })));
    const plain = await pg.$eval('.pills .pill:not(.comm):not(.on)', (e) => getComputedStyle(e).backgroundColor).catch(() => null);
    /* lote 2 (celular): atalhos numa fileira só, em bolinhas do mesmo fundo neutro dos cartões */
    if (!(await pg.$('.pills'))) { await pg.click('.top [data-action="open-search"]'); await pg.waitForSelector('#srtopo .atic'); }
    if (await pg.$('#srtopo')) { const bs = await pg.$$eval('#srtopo .atic', (a) => a.map((e) => getComputedStyle(e).backgroundColor)); const card = await pg.evaluate(() => { const d = document.createElement('div'); d.style.background = 'var(--card)'; document.body.appendChild(d); const v = getComputedStyle(d).backgroundColor; d.remove(); return v; }); check(`tema ${tema}: atalhos com o mesmo fundo neutro`, bs.length === 5 && new Set(bs).size === 1, bs.join(' · ') + ' | ' + card); await c.close(); continue; }
    check(`tema ${tema}: atalhos com o mesmo fundo neutro dos filtros`, pills.length >= 3 && pills.every((p) => p.bg === plain), pills.map((p) => `${p.t}: ${p.bg}`).join(' · ') + ` | filtro: ${plain}`);
    await c.close();
  }

  console.log('— 11) cantos —');
  const css = fs.readFileSync(__dirname + '/../styles.css', 'utf8');
  const vals = new Set();
  for (const m of css.matchAll(/border-radius:([^;}]+)/g)) for (const v of m[1].trim().split(/\s+/)) { const n = /^(\d+)px$/.exec(v); if (n && +n[1] > 4) vals.add(v); else if (/^var\(/.test(v)) vals.add(v); }
  const px = [...vals].filter((v) => /px$/.test(v) && v !== '999px');
  check('cantos: no máximo 4 tamanhos (pequeno, cartão/campo, janela e pílula), fora círculos e traços finos', vals.size <= 4 && px.length === 0, [...vals].join(', '));

  console.log('— 15) Buscar e Posts salvos no PC —');
  { const c = await br.newContext({ ...PC, serviceWorkers: 'block' }); await c.addInitScript(init, 'claro'); await c.addCookies(await A.c.cookies()); const pg = await c.newPage();
    await pg.goto(B + '/'); await sleep(3500);
    await pg.evaluate(() => document.querySelector('[data-action="open-search"]').click()); await sleep(700);
    const h1 = await pg.$eval('.sheet[aria-label="Buscar"]', (e) => Math.round(e.getBoundingClientRect().height));
    check('Buscar (1440 px): janela com pelo menos 400 px de altura', h1 >= 400, `${h1} px`);
    await pg.keyboard.press('Escape'); await sleep(500);
    await pg.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-saved'; document.body.appendChild(b); b.click(); }); await sleep(1200);
    const h2 = await pg.$eval('.sheet[aria-label="Posts salvos"]', (e) => Math.round(e.getBoundingClientRect().height)).catch(() => 0);
    check('Posts salvos (1440 px): janela com pelo menos 400 px de altura', h2 >= 400, `${h2} px`);
    await c.close(); }

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
