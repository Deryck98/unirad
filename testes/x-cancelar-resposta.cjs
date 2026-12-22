/* X do "Respondendo a" (dez/2026): tocar no X cancela o modo resposta.
   Confere, abrindo pela notificação e pelo "Responder" de dentro da janela, com o modo UniRad desligado e ligado,
   no celular e no computador:
   1) some o "Respondendo a [nome]"; o "@nome" que o app escreveu é apagado; a caixa volta ao normal ("Comentar…");
   2) o comentário da notificação continua no topo da janela;
   3) se a pessoa já escreveu algo depois do @nome, só o @nome sai;
   4) modo UniRad: uma faixa verde só (a da janela), sem a segunda atrás;
   5) sw.js v205 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/x-cancelar-resposta.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };

(async () => {
  check('sw.js v205 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 205);
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const prep = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); };
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `nc${k++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const abre = async (st, url, on, fast, pc) => {
    const c = await br.newContext({ ...(pc ? { viewport: { width: 1280, height: 860 } } : devices['iPhone 13']), serviceWorkers: 'block', storageState: st });
    await c.addInitScript(prep, 'claro'); if (on) await c.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + (url || '/')); if (!fast) { await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500); }
    return { c, pg, errs };
  };
  /* o que está na tela: janela de comentários, o primeiro da lista, o destacado, as respostas abertas e a caixa de baixo */
  const tela = async (pg, espera = true) => {
    if (espera) await pg.waitForSelector('.cmt.cpin', { timeout: 6000 }).catch(() => {});
    await sleep(300);
    return pg.evaluate(() => {
      const sheet = document.getElementById('csheet'), l = document.getElementById('clist'), box = (sheet || document.querySelector('.pvside') || document);
      const first = l && l.querySelector(':scope > .cmt'), pin = document.querySelector('.cmt.cpin');
      const rb = document.getElementById('replybar'), ci = document.getElementById('cin'), b = document.getElementById('pvbody');
      const fr = ci && ci.closest('.cform').getBoundingClientRect(), r = first && first.getBoundingClientRect(), lr = (l && l.getBoundingClientRect()) || null;
      const reps = first ? [...first.parentElement.querySelectorAll('.cmt.rep')].filter((e) => { let x = e; while (x && x !== l) { if (x.previousElementSibling === first || x === first) return true; x = x.parentElement; } return false; }) : [];
      return {
        janela: !!sheet, pvAtras: !!document.querySelector('.pvpage'),
        primeiro: first ? first.dataset.cid : null, destaque: pin ? pin.dataset.cid : null, nDestaque: document.querySelectorAll('.cmt.cpin').length,
        respostas: [...document.querySelectorAll('#clist .cmt.rep')].map((e) => e.dataset.cid),
        noTopo: !!(r && lr && r.top >= 0 && r.top >= lr.top - 1 && r.top < lr.top + 60 && fr && r.top < fr.top),
        resp: rb && !rb.hidden ? rb.textContent.trim() : '', x: !!(rb && !rb.hidden && rb.querySelector('[data-action="cancel-reply"]')),
        valor: ci ? ci.value : null, foco: document.activeElement ? document.activeElement.id : null,
        unirad: !!document.querySelector('.cform .cofc'), top: b ? b.scrollTop : null,
      };
    });
  };
  const notifs = async (pg) => { await pg.locator('[data-action="open-notifs"]:visible').first().click(); await sleep(1500); };
  const tocaTipo = async (pg, re) => {
    await notifs(pg);
    const i = await pg.evaluate((src) => [...document.querySelectorAll('.nrow .nbody[data-action="notif-cmt"]')].findIndex((b) => new RegExp(src).test(b.textContent)), re.source);
    if (i < 0) return { achou: false };
    await pg.locator('.nrow .nbody[data-action="notif-cmt"]').nth(i).click();
    return tela(pg);
  };

  const F = await conta('Fundador Notif');
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const A = await conta('Ana Notif'), C = await conta('Carlos Notif'), M = await conta('Marina Notif');
  const cmt = async (u, pid, text, parent) => (await api(u.pg, 'POST', `/api/posts/${pid}/comments`, { text, anon: false, ...(parent ? { parent } : {}) })).d;
  const pa = (await api(A.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'regiao', anon: false, text: `Qual a sua escala? ${tag}`, poll: ['12x36', '6 h', '24 h'] })).d;
  for (let i = 0; i < 8; i++) await cmt([C, M][i % 2], pa.id, `Comentário antigo ${i} ${tag}`);
  const mm = await cmt(C, pa.id, `@Marina Notif ${tag} veja isso`);
  const pm = (await api(C.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Olá @Marina Notif ${tag}, bom plantão`, mentions: [M.me.id] })).d;
  rows(`UPDATE posts SET created_at = created_at - 3600000 WHERE id = '${pm.id}'`);
  rows(`UPDATE notifications SET read = 1 WHERE user_id IN ('${A.me.id}', '${C.me.id}', '${M.me.id}')`);
  const ca = await cmt(C, pa.id, `Pergunta do Carlos ${tag}`);
  const ra = await cmt(A, pa.id, `Resposta da Ana ${tag}`, ca.id);
  await api(M.pg, 'POST', `/api/comments/${ra.id}/like`);
  const po = (await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Oficial notif ${tag}` })).d;
  for (let i = 0; i < 8; i++) await cmt([C, M][i % 2], po.id, `Ideia ${i} ${tag}`);
  const ao = await cmt(A, po.id, `Comentário da Ana no oficial ${tag}`);
  rows(`DELETE FROM notifications WHERE user_id = 'unirad' AND snippet NOT LIKE 'Comentário da Ana%'`);
  check('dados prontos', !!(pa.id && ca.id && ra.id && mm.id && pm.id && po.id && ao.id));
  const nome = (u) => u.me.name;
  /* caixa de baixo: modo resposta, valor, placeholder à vista, primeiro da lista e faixas verdes visíveis */
  const caixa = (pg) => pg.evaluate(() => {
    const rb = document.getElementById('replybar'), ci = document.getElementById('cin'), l = document.getElementById('clist');
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    return { resp: rb && !rb.hidden ? rb.textContent.trim() : '', valor: ci ? ci.value : null, ph: ci ? ci.placeholder : null,
      primeiro: l && l.querySelector(':scope > .cmt') ? l.querySelector(':scope > .cmt').dataset.cid : null, destaque: (document.querySelector('.cmt.cpin') || {}).dataset ? document.querySelector('.cmt.cpin').dataset.cid : null,
      faixasJanela: document.querySelectorAll('#csheet .atubar').length, faixasPostAtras: [...document.querySelectorAll('.pvpage .atubar')].filter(vis).length, janela: !!document.getElementById('csheet') };
  });
  const toqueX = async (pg, cel) => { const x = pg.locator('#replybar [data-action="cancel-reply"]'); if (cel) await x.tap(); else await x.click(); await sleep(400); };
  const caso = async (rot, st, on, pc, re) => {
    const X = await abre(st, '/', on, false, pc);
    await notifs(X.pg);
    const i = await X.pg.evaluate((src) => [...document.querySelectorAll('.nrow .nbody[data-action="notif-cmt"]')].findIndex((b) => new RegExp(src).test(b.textContent)), re.source);
    await X.pg.locator('.nrow .nbody[data-action="notif-cmt"]').nth(Math.max(0, i)).click(); await X.pg.waitForSelector('.cmt.cpin', { timeout: 6000 }).catch(() => {}); await sleep(400);
    let r = await caixa(X.pg); const nomeAlvo = (r.resp.match(/^Respondendo a (.+)$/) || [])[1] || '', alvo = r.destaque;
    check(`${rot}: abre em "Respondendo a" com o @nome`, !!nomeAlvo && !!alvo && r.primeiro === alvo && r.valor === `@${nomeAlvo} `, JSON.stringify(r));
    await toqueX(X.pg, !pc); r = await caixa(X.pg);
    check(`${rot}: X (notificação) — some o "Respondendo a" e o @nome; caixa em "Comentar…"`, r.resp === '' && r.valor === '' && /^Comentar/.test(r.ph), JSON.stringify(r));
    check(`${rot}: X — o comentário continua no topo`, r.primeiro === alvo && r.destaque === alvo, JSON.stringify(r));
    /* "Responder" de dentro da janela, escreve algo e toca no X: só o @nome sai */
    await X.pg.locator('[data-action="reply"]:visible').nth(1).click(); await sleep(300);
    const r1 = await caixa(X.pg); const quem = (r1.resp.match(/^Respondendo a (.+)$/) || [])[1] || '';
    await X.pg.locator('#cin').press('End'); await X.pg.keyboard.type('obrigado'); await sleep(200);
    await toqueX(X.pg, !pc); r = await caixa(X.pg);
    check(`${rot}: X (Responder) — some o "Respondendo a"; só o @nome sai, o texto fica`, !!quem && r1.valor === `@${quem} ` && r.resp === '' && r.valor === 'obrigado', JSON.stringify(r1) + ' → ' + JSON.stringify(r));
    await X.pg.locator('[data-action="reply"]:visible').nth(1).click(); await sleep(300); await toqueX(X.pg, !pc); r = await caixa(X.pg);
    check(`${rot}: X (Responder de novo, sem escrever) — caixa vazia`, r.resp === '' && r.valor === '', JSON.stringify(r));
    if (on && !pc) check(`${rot}: uma faixa verde só (a da janela)`, r.faixasJanela === 1 && r.faixasPostAtras === 0, JSON.stringify(r));
    check(`${rot}: sem erro de JS`, X.errs.length === 0, X.errs.join(' | '));
    await X.c.close();
  };
  await caso('celular, modo desligado', await A.c.storageState(), false, false, /comentou/);
  await caso('computador, modo desligado', await A.c.storageState(), false, true, /comentou/);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  await caso('celular, modo UniRad', await F.c.storageState(), true, false, new RegExp(tag));
  await caso('computador, modo UniRad', await F.c.storageState(), true, true, new RegExp(tag));

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
