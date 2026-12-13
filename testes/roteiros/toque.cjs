// Roteiro: toque
// O que testa: Áreas de toque de 44x44 no feed e nos comentários: nenhum vizinho acionado por engano.
// Como rodar (na pasta do repositório, com o banco local já migrado):
//   1) npx wrangler d1 migrations apply unirad-db --local
//   2) npx wrangler dev --port 8787 --ip 127.0.0.1 --test-scheduled   (deixe rodando)
//   3) noutro terminal: node testes/roteiros/toque.cjs
// Resultado na última linha: "N OK, M falhas". Só usa o servidor e o banco LOCAIS, nunca a produção.
// Capturas de tela vão para a pasta temporária do sistema (unirad-roteiros/capturas).
const { chromium } = require('playwright');
const { RAIZ, CAPTURAS, fotos } = require('./_comum.cjs');
const B = 'http://127.0.0.1:8787', S = CAPTURAS;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
(async () => {
  const br = await chromium.launch(); const st = Date.now();
  const mk = async () => { const c = await br.newContext(); const p = await c.newPage(); await p.goto(B + '/api/health'); return p; };
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  /* sorteia outro CRTR se já existir no banco local (409) */
  const signup = async (pg, name) => { for (let i = 0; i < 5; i++) { const r = await api(pg, 'POST', '/api/signup', { name, email: name.replace(/\s/g, '').toLowerCase() + st + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000 }); if (r.s === 201) return r.d.user; if (r.s !== 409) throw new Error('cadastro de teste falhou (' + r.s + ')'); } throw new Error('CRTR repetido 5 vezes'); };
  const P2 = await mk(); await signup(P2, 'Gabriel Toque Nunes');
  const post = await api(P2, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post para medir toque ' + st });
  await api(P2, 'POST', `/api/posts/${post.d.id}/comments`, { text: 'Comentário para responder', anon: false });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); });
  await pg.goto(B + '/api/health'); await signup(pg, 'Helena Toque Prado');
  await pg.goto(B + '/'); await pg.waitForSelector('main.feed article.post'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 15000 }).catch(() => {}); await pg.waitForTimeout(1800);

  /* área efetiva de um alvo: amostra uma grade de 44x44 em volta do centro */
  const area = async (sel) => { await pg.evaluate((sel) => { const e = document.querySelector(sel); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, sel); await pg.waitForTimeout(400); return pg.evaluate((sel) => {
    const e = document.querySelector(sel); if (!e) return null;
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const ACT = 'button, a, label, input, textarea, [data-action]';
    const own = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === e || e.contains(h) || h.closest(ACT) === e); };
    /* área tocável em px²: grade fina de 80x80 em volta do botão */
    let px = 0; for (let dx = -40; dx < 40; dx += 2) for (let dy = -40; dy < 40; dy += 2) if (own(cx + dx + 1, cy + dy + 1)) px += 4;
    const hit = Math.min(100, Math.round(px * 100 / (44 * 44))), tot = 100;
    const hc = document.elementFromPoint(cx, cy);
    return { dbg: hc ? (hc.tagName + '.' + hc.className + ' / ' + (hc.parentElement && hc.parentElement.outerHTML.slice(0, 120)) + ' in ' + (hc.closest(ACT) || {}).className) : 'null', vis: `${Math.round(r.width)}x${Math.round(r.height)}`, pct: hit, eq: Math.round(Math.sqrt(px)) };
  }, sel); };
  /* nenhum botão vizinho perde o próprio centro e os pontos a 25%/75% para outro */
  const neighbors = (where) => pg.evaluate((where) => {
    const ACT = 'button, a, label, input, textarea, [data-action]';
    const bad = [];
    const root = where === 'modal' ? [...document.querySelectorAll('.overlay')].pop() : document.querySelector('.shell');
    root.querySelectorAll(ACT).forEach((e) => {
      if (e.closest('nav.nav') && where === 'modal') return;
      const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom < 60 || r.top > innerHeight - 70 || r.left < 0 || r.right > innerWidth) return;
      if (getComputedStyle(e).visibility === 'hidden' || e.hidden) return;
      for (const [fx, fy] of [[0.5, 0.5], [0.3, 0.5], [0.7, 0.5], [0.5, 0.3], [0.5, 0.7]]) {
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        const h = document.elementFromPoint(x, y); if (!h) continue;
        const t = h.closest(ACT);
        const fixed = (n) => { for (; n && n !== document.body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'sticky' || p === 'fixed') return true; } return false; };
        if (t && fixed(t) && !fixed(e)) continue;
        if (t && t !== e && !e.contains(t) && !t.contains(e) && root.contains(t)) { bad.push(`${(e.className || e.tagName).toString().slice(0, 20)}[${e.dataset.action || ''}] ← ${(t.className || t.tagName).toString().slice(0, 20)}[${t.dataset.action || ''}]`); break; }
      }
    });
    return [...new Set(bad)];
  }, where);

  const T = [['Foto do autor no post', 'main.feed article.post .avbtn'], ['✕ Dispensar sugestão', '.sgc .sgx'], ['✕ Agora não (instalar)', '.instbar .sgx'], ['Logo UniRad', '.top .homebtn'], ['Seguir (sugestão)', '.sgc .btn']];
  for (const [n, sel] of T) { const a = await area(sel); check(`área 44x44: ${n}`, a && a.pct >= 95, a ? `visual ${a.vis} → área tocável ≈ ${a.eq}x${a.eq}` : 'não achei'); }
  for (const y of [0, 600, 1300]) { await pg.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await pg.waitForTimeout(400); const nb = await neighbors('feed'); check(`feed (rolagem ${y}): nenhum vizinho acionado por engano`, nb.length === 0, nb.join('; ')); }

  /* toques de verdade, um pouco fora do desenho */
  await pg.evaluate(() => document.querySelector('.sgc .sgx').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await pg.waitForTimeout(400);
  const nSg = await pg.$$eval('.sgc', (a) => a.length);
  const bx = await pg.$eval('.sgc .sgx', (e) => { const r = e.getBoundingClientRect(); return { x: r.left - 8, y: r.bottom + 8 }; });
  await pg.touchscreen.tap(bx.x, bx.y); await pg.waitForTimeout(500);
  check('toque 8px fora do ✕ dispensa a sugestão', (await pg.$$eval('.sgc', (a) => a.length)) === nSg - 1, `${nSg} → ${await pg.$$eval('.sgc', (a) => a.length)}`);
  const fb = await pg.$eval('.sgc .btn', (e) => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, txt: e.textContent.trim() }; });
  const nSg2 = await pg.$$eval('.sgc', (a) => a.length);
  await pg.touchscreen.tap(fb.x, fb.y); await pg.waitForTimeout(500);
  const toastT = await pg.$eval('#toast', (e) => e.textContent).catch(() => '');
  check('toque no "Seguir" segue (não só dispensa)', /começou a seguir/.test(toastT) && (await pg.$$eval('.sgc', (a) => a.length)) === nSg2 - 1, toastT);
  await pg.screenshot({ path: S + 'to-feed.png' });

  /* comentários */
  await pg.evaluate((id) => document.querySelector(`main.feed .act[data-action="open-comments"][data-id="${id}"]`).scrollIntoView({ block: 'center', behavior: 'instant' }), post.d.id);
  await pg.waitForTimeout(400);
  await pg.click(`main.feed .act[data-action="open-comments"][data-id="${post.d.id}"]`); await pg.waitForSelector('#clist .cmt'); await pg.waitForTimeout(500);
  for (const [n, sel] of [['Responder', '#clist .cacts button[data-action="reply"]'], ['Chave "anônimo"', '.canon']]) { const a = await area(sel); check(`área 44x44: ${n}`, a && a.pct >= 95, a ? `visual ${a.vis} → área tocável ≈ ${a.eq}x${a.eq}` : 'não achei'); }
  const nbm = await neighbors('modal'); check('comentários: nenhum vizinho acionado por engano', nbm.length === 0, nbm.join('; '));
  const rb = await pg.$eval('#clist .cacts button[data-action="reply"]', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top - 6 }; });
  await pg.touchscreen.tap(rb.x, rb.y); await pg.waitForTimeout(400);
  check('toque 6px acima de "Responder" abre a resposta', await pg.$eval('#replybar', (e) => !e.hidden));
  const cb = await pg.$eval('.canon', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom + 7, on: e.classList.contains('on') }; });
  await pg.touchscreen.tap(cb.x, cb.y); await pg.waitForTimeout(300);
  check('toque 7px abaixo de "anônimo" troca a chave', (await pg.$eval('.canon', (e) => e.classList.contains('on'))) !== cb.on);
  const ib = await pg.$eval('#cin', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2 }; });
  await pg.touchscreen.tap(ib.x, ib.y); await pg.waitForTimeout(200);
  check('toque no campo de comentário foca o campo (não a chave)', await pg.evaluate(() => document.activeElement && document.activeElement.id === 'cin'));
  await pg.screenshot({ path: S + 'to-com.png' });
  await pg.goBack(); await pg.waitForTimeout(400);

  /* perfil: chaves liga/desliga (a linha inteira) */
  await pg.click('nav.nav [data-t="perfil"]'); await pg.waitForTimeout(1200);
  const row = await pg.$eval('input.sw[data-action="toggle-jobalert"]', (e) => { const l = e.closest('label'); l.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = l.getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2, h: Math.round(r.height), on: e.checked }; });
  await pg.touchscreen.tap(row.x, row.y); await pg.waitForTimeout(800);
  check('perfil: tocar no texto da linha liga/desliga a chave', (await pg.$eval('input.sw[data-action="toggle-jobalert"]', (e) => e.checked)) !== row.on, `linha com ${row.h}px de altura`);
  for (const y of [0, 500, 1000]) { await pg.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await pg.waitForTimeout(400); const nb = await neighbors('feed'); check(`perfil (rolagem ${y}): nenhum vizinho acionado por engano`, nb.length === 0, nb.join('; ')); }

  check('sem erros de JavaScript', errs.length === 0, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falha(s)`);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
