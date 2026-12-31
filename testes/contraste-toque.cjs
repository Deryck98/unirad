/* Etapa 5 (5.1, 5.2, 5.3, 5.5): contraste do texto, tamanho de toque e foco do teclado no celular.
   Varre as telas principais no iPhone SE, temas claro e escuro.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/contraste-toque.cjs */
const { chromium, devices } = require('playwright');
const B = process.env.B || 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
/* contraste (WCAG AA: 4,5 para texto normal, 3 para grande) e alvos de toque (mínimo 40 px; a área invisível de ::after com recuo negativo conta) */
const AUDIT = () => {
  const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
  const L = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const bgOf = (e) => { while (e && e.nodeType === 1) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none') return null; const c = rgb(s.backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] >= 0.95)) return c; e = e.parentElement; } return [255, 255, 255]; };
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const low = [], small = [], seen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode; if (!t.textContent.trim()) continue; const e = t.parentElement; if (!e || seen.has(e) || !vis(e)) continue; seen.add(e);
    const s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity < 0.5) continue;
    if (e.closest('[aria-hidden="true"], .overlay:not(:last-of-type)')) continue;
    const bg = bgOf(e); if (!bg) continue; const f = rgb(s.color); if ((f[3] ?? 1) < 0.95) continue;
    const l1 = L(f), l2 = L(bg), r = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700);
    if (r < (big ? 3 : 4.5)) low.push(`${r.toFixed(2)}:1 "${t.textContent.trim().slice(0, 28)}"`);
  }
  for (const b of document.querySelectorAll('button, a[href], [role=button]')) {
    if (!vis(b) || b.closest('[aria-hidden="true"]') || b.closest('label')) continue; /* dentro de um rótulo, a linha inteira é o alvo */
    const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'); let h = r.height, wd = r.width;
    if (a.content !== 'none' && a.position === 'absolute') { const n = (v) => Math.max(0, -(parseFloat(v) || 0)); h += n(a.top) + n(a.bottom); wd += n(a.left) + n(a.right); }
    if (h < 40 || wd < 40) small.push(`${Math.round(wd)}x${Math.round(h)} ${(b.getAttribute('aria-label') || b.textContent || b.className).trim().slice(0, 30)}`);
  }
  return { low: [...new Set(low)], small: [...new Set(small)] };
};
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const tag = String(stamp).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[d]);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const mail = name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com'; const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email: mail, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u, mail }; };
  const A = await mk(`Alice Contraste ${tag}`), Bo = await mk(`Bento Contraste ${tag}`);
  /* dados para as telas: aviso com foto (Bento segue Alice), conversa, evento na agenda, um post */
  await api(Bo.pg, 'POST', `/api/users/${A.u.id}/follow`);
  const cid = (await api(Bo.pg, 'POST', '/api/chats', { userId: A.u.id })).d.id;
  await api(Bo.pg, 'POST', `/api/chats/${cid}/messages`, { text: 'Oi Alice, tudo bem?' });
  const d = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  await api(A.pg, 'POST', '/api/events', { title: 'Curso de TC ' + tag, kind: 'Curso', date: d, time: '19:00', place: 'Hospital', scope: 'regiao' });
  await api(Bo.pg, 'POST', '/api/posts', { cat: 'geral', text: 'Post de teste de contraste ' + tag });
  const total = { low: 0, small: 0 };
  for (const esc of [false, true]) {
    const ctx = await br.newContext({ ...devices['iPhone SE'], reducedMotion: 'reduce', serviceWorkers: 'block' });
    await ctx.addInitScript((esc) => { localStorage.setItem('unirad-tema', esc ? 'escuro' : 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); }, esc);
    const p = await ctx.newPage(); await p.goto(B + '/api/health');
    await p.evaluate(async (e) => fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: e, password: 'senha12345' }) }), A.mail);
    const home = async () => { await p.goto(B + '/'); await p.waitForSelector('nav.nav'); await p.waitForTimeout(1200); for (let i = 0; i < 3; i++) { const b = await p.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await p.waitForTimeout(300); } await p.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); }); await p.waitForTimeout(400); };
    const tap = async (sel) => { await p.locator(sel).first().evaluate((e) => e.click()); await p.waitForTimeout(900); };
    const steps = [['feed', () => home()], ['atrasos', () => tap('nav.nav [data-t="atrasos"]')], ['perfil', () => tap('nav.nav [data-t="perfil"]')],
      ['busca', async () => { await home(); await tap('.top [data-action="open-search"], .nav [data-action="open-search"]'); }],
      ['avisos', async () => { await home(); await tap('.top [data-action="open-notifs"], .nav [data-action="open-notifs"]'); }],
      ['conversa', async () => { await home(); await tap('.top [data-action="open-inbox"], .nav [data-action="open-inbox"]'); await tap('[data-action="chat-open"]'); }],
      ['agenda', async () => { await home(); await tap('.top [data-action="open-search"]'); await tap('#srtopo [data-to="open-agenda"]'); }],
      ['publicar', async () => { await home(); await tap('[data-action="new-post"]'); }]];
    const th = esc ? 'escuro' : 'claro';
    for (const [n, go] of steps) {
      let r; try { await go(); r = await p.evaluate(AUDIT); } catch (e) { r = { low: ['erro ' + String(e).slice(0, 60)], small: [] }; }
      total.low += r.low.length; total.small += r.small.length;
      check(`${th}/${n}: contraste`, !r.low.length, r.low.join('; '));
      check(`${th}/${n}: alvos de toque`, !r.small.length, r.small.join('; '));
    }
    /* 5.5 teclado no celular (teclado externo): Tab mostra o contorno de foco */
    await home();
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
    const foc = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return 'nada focado'; const s = getComputedStyle(e); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 ? 'ok' : `${e.tagName} sem contorno (${s.outlineStyle} ${s.outlineWidth})`; });
    check(`${th}: Tab no celular mostra o contorno de foco`, foc === 'ok', foc);
    /* tocar com o dedo não acende o contorno */
    await home();
    const btn = p.locator('nav.nav [data-t="atrasos"]').first(); await btn.tap(); await p.waitForTimeout(300);
    const tapFoc = await p.evaluate(() => { const e = document.activeElement; return e && e !== document.body ? getComputedStyle(e).outlineStyle : 'none'; });
    check(`${th}: toque com o dedo não mostra contorno`, tapFoc === 'none', tapFoc);
    await ctx.close();
  }
  console.log(`\n(total: ${total.low} textos com contraste baixo, ${total.small} alvos pequenos)\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
