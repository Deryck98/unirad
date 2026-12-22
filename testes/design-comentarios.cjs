/* Etapa 7, lote A (comentários): item 14 da revisão de design.
   O texto de dica do campo de comentário ("Adicione um comentário…") ficava cortado pela etiqueta "anônimo" nos celulares.
   Agora a dica cabe inteira no campo (iPhone SE, iPhone 13 e Pixel 7), e o campo continua com nome para o leitor de tela.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-comentarios.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let cookies = null, pid = null;
  for (const dn of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const c = await br.newContext({ ...devices[dn], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); await pg.goto(B + '/api/health');
    if (!cookies) {
      for (let i = 0; i < 5 && !pid; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Caio Comenta ${tag}`, email: `cc${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) pid = (await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post para comentar ${tag}` })).d.id; }
      cookies = await c.cookies();
    } else await c.addCookies(cookies);
    await pg.goto(B + '/'); await sleep(3800);
    await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'open-comments'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, pid);
    await pg.waitForSelector('#cin'); await sleep(500);
    const r = await pg.evaluate(() => {
      const i = document.getElementById('cin'), cs = getComputedStyle(i);
      const cv = document.createElement('canvas').getContext('2d'); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const room = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { ph: i.placeholder, need: Math.ceil(cv.measureText(i.placeholder).width), room: Math.floor(room), label: i.getAttribute('aria-label') || (i.labels && i.labels[0] && i.labels[0].textContent) || '' };
    });
    check(`${dn}: a dica "${r.ph}" cabe inteira no campo`, r.need <= r.room, `precisa de ${r.need} px, cabe ${r.room} px`);
    check(`${dn}: o campo tem nome para o leitor de tela`, r.label.length > 3, r.label);
    await c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
