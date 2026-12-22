/* Etapa 7, lote B, item 6: no celular, os posts do feed vão de ponta a ponta, sem caixa
   (sem margem lateral, sem cantos arredondados, separados por uma linha fina). No PC continuam como cartões.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-posts-inteiros.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let cookies = null;
  for (const [dn, dev] of [['iPhone 13', devices['iPhone 13']], ['Pixel 7', devices['Pixel 7']], ['PC 1366', { viewport: { width: 1366, height: 820 } }]]) for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...dev, serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); }, tema);
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    if (!cookies) {
      let okSign = false;
      for (let i = 0; i < 5 && !okSign; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Ines Inteira ${tag}`, email: `ii${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); okSign = r.s === 201; }
      for (let i = 0; i < 3; i++) await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post inteiro ${i + 1} ${tag}` });
      cookies = await c.cookies();
    } else await c.addCookies(cookies);
    await pg.goto(B + '/'); await sleep(4000);
    const r = await pg.evaluate(() => {
      const ps = [...document.querySelectorAll('main.feed article.post')].slice(0, 3).map((e) => { const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return { w: Math.round(b.width), l: Math.round(b.left), rad: parseFloat(cs.borderTopLeftRadius), line: parseFloat(cs.borderBottomWidth), side: parseFloat(cs.borderLeftWidth) }; });
      const f = document.querySelector('main.feed').getBoundingClientRect();
      return { ps, fw: Math.round(f.width), fl: Math.round(f.left) };
    });
    const t = `${dn} ${tema}`;
    if (!r.ps.length) { check(`${t}: o feed tem posts`, false); await c.close(); continue; }
    if (dn.startsWith('PC')) {
      check(`${t}: no PC os posts continuam como cartões (cantos arredondados)`, r.ps.every((p) => p.rad >= 8), r.ps.map((p) => p.rad).join(','));
    } else {
      check(`${t}: os posts ocupam a largura toda da tela`, r.ps.every((p) => p.w === r.fw && p.l === r.fl), r.ps.map((p) => `${p.w}/${r.fw}`).join(','));
      check(`${t}: sem caixa (sem cantos nem borda lateral)`, r.ps.every((p) => p.rad === 0 && p.side === 0), r.ps.map((p) => `canto ${p.rad} lado ${p.side}`).join(','));
      check(`${t}: separados por uma linha fina`, r.ps.every((p) => p.line >= 0.5 && p.line <= 1.5), r.ps.map((p) => p.line).join(','));
    }
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
