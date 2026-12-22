/* Etapa 7, lote B, item 5: escala de tamanhos de letra.
   Todo texto das telas principais usa só os 6 tamanhos da escala (12, 14, 16, 18, 22 e 28 px), nunca menos de 12 px.
   Fora da escala só o que é desenho: letras dentro das fotos, emojis de reação, logotipo e números grandes.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-tamanhos-letra.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
const ESCALA = [12, 14, 16, 18, 22, 28];
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tamanhos = () => {
  const m = {};
  for (const e of document.querySelectorAll('body *')) {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (e.closest('.avatar,.emgrid,.rbar,.rxpick,.rxfly,.brand,.big-n,.cbadge.big,.splash,.welcome h1,.authlogo,.sn-frame')) continue;
    const f = parseFloat(getComputedStyle(e).fontSize); const k = Math.round(f * 100) / 100;
    (m[k] = m[k] || []).push((e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName.toLowerCase()) + ` "${e.textContent.trim().slice(0, 18)}"`);
  }
  return m;
};
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let cookies = null;
  const telas = {
    'feed': async () => {},
    'perfil': async (pg) => { await pg.click('nav.nav button:has-text("Perfil")'); await sleep(2000); },
    'comentários': async (pg) => { await pg.click('main.feed article.post [data-action="open-comments"]'); await sleep(2000); },
    'agenda': async (pg) => { await pg.click('[data-action="open-agenda"]'); await sleep(2000); },
  };
  for (const [dn, dev] of [['iPhone 13', devices['iPhone 13']], ['PC 1366', { viewport: { width: 1366, height: 820 } }]]) for (const [tela, fn] of Object.entries(telas)) {
    if (dn.startsWith('PC') && tela !== 'feed' && tela !== 'perfil') continue;
    const c = await br.newContext({ ...dev, serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    if (!cookies) {
      let okSign = false;
      for (let i = 0; i < 5 && !okSign; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Leda Letra ${tag}`, email: `ll${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); okSign = r.s === 201; }
      await api(pg, 'PATCH', '/api/me', { bio: 'Tecnóloga em TC.', workplace: 'Hospital Central' });
      for (let i = 0; i < 3; i++) await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post da escala ${i + 1} #letra${tag}` });
      cookies = await c.cookies();
    } else await c.addCookies(cookies);
    await pg.goto(B + '/'); await sleep(4000);
    try { await fn(pg); } catch (e) { check(`${dn}, ${tela}: tela abriu`, false, e.message.split('\n')[0]); await c.close(); continue; }
    const m = await pg.evaluate(tamanhos);
    const fora = Object.keys(m).map(Number).filter((k) => !ESCALA.includes(k));
    const peq = Object.keys(m).map(Number).filter((k) => k < 12);
    check(`${dn}, ${tela}: nenhum texto menor que 12 px`, !peq.length, peq.map((k) => `${k}px: ${m[k].slice(0, 2).join(', ')}`).join(' | '));
    check(`${dn}, ${tela}: todo texto usa a escala de 6 tamanhos`, !fora.length, fora.length ? fora.map((k) => `${k}px: ${m[k].slice(0, 2).join(', ')}`).join(' | ') : Object.keys(m).join(', ') + ' px');
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
