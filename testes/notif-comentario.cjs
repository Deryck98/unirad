/* Notificação de comentário abre o post já no comentário (dez/2026), como no Instagram.
   Confere:
   1) tocar em "comentou no seu post", "respondeu ao seu comentário" e "raio no seu comentário": o post abre rolado até
      aquele comentário, com destaque rápido e o "Responder" à vista acima da caixa de comentar;
      se for uma resposta, a conversa do comentário já vem aberta;
   2) fundador com o modo ligado: o mesmo na aba UniRad e em "Últimos comentários nos posts do UniRad";
   3) aviso no celular (push): o link leva o id do comentário (post:ID:ID_DO_COMENTÁRIO) e abre o post nele;
      comentário que não existe mais: abre no topo, como antes; post aberto normalmente continua no topo, sem destaque;
   4) nada novo no banco: o id do comentário vai só no link do aviso; sw.js v203 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/notif-comentario.cjs */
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
  check('sw.js v203 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 203);
  /* 3) link do aviso no celular */
  let pushUrl = null; try { ({ pushUrl } = await import(path.join(ROOT, 'worker/notify.js'))); } catch { /* main: não existe */ }
  const P1 = '11111111-1111-4111-8111-111111111111', C1 = '22222222-2222-4222-8222-222222222222';
  check('push: link com o id do comentário', !!pushUrl && pushUrl('comment', 'x', P1, `post:${P1}:${C1}`) === '/?go=' + encodeURIComponent(`post:${P1}:${C1}`));
  check('push: os outros avisos continuam com o mesmo link', !!pushUrl && pushUrl('follow', 'abc', null) === '/?go=' + encodeURIComponent('user:abc') && pushUrl('like', null, P1) === '/?go=avisos');
  const W = fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8');
  check('push: comentário, resposta e menção em comentário mandam o comentário no link', /go: `post:\$\{id\}:\$\{cId\}`/.test(W));
  check('push: raio no comentário manda o comentário no link', /type: 'clike'[^\n]*go: `post:\$\{ex\.post_id\}:\$\{clm\[1\]\}`/.test(W));

  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const prep = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); };
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { name: `${nome} ${tag}`, email: `nc${k++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const abre = async (st, url, on, fast) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: st });
    await c.addInitScript(prep, 'claro'); if (on) await c.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + (url || '/')); if (!fast) { await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500); }
    return { c, pg, errs };
  };
  /* o que está na tela depois de abrir: comentário destacado, se está à vista acima da caixa de comentar, e onde está a rolagem */
  const alvo = async (pg) => {
    await pg.waitForSelector('.cmt.chl', { timeout: 6000 }).catch(() => {});
    return pg.evaluate(() => {
      const e = document.querySelector('.cmt.chl'); const f = document.querySelector('.pvpage .cform'); const b = document.getElementById('pvbody');
      if (!e) return { cid: null, top: b ? b.scrollTop : null };
      const r = e.getBoundingClientRect(), fr = f.getBoundingClientRect(), rb = e.querySelector('[data-action="reply"]').getBoundingClientRect();
      return { cid: e.dataset.cid, rep: e.classList.contains('rep'), vis: r.top >= 0 && rb.bottom <= fr.top && rb.top >= 0 };
    });
  };
  const toca = async (pg, sel) => { await pg.click('.top [data-action="open-notifs"]'); await sleep(1500); await pg.click(sel); return alvo(pg); };

  const F = await conta('Fundador Notif');
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const A = await conta('Ana Notif'), C = await conta('Carlos Notif'), M = await conta('Marina Notif');
  const cmt = async (u, pid, text, parent) => (await api(u.pg, 'POST', `/api/posts/${pid}/comments`, { text, anon: false, ...(parent ? { parent } : {}) })).d;
  const pa = (await api(A.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'regiao', anon: false, text: `Qual a sua escala? ${tag}`, poll: ['12x36', '6 h', '24 h'] })).d;
  for (let i = 0; i < 8; i++) await cmt([C, M][i % 2], pa.id, `Comentário antigo ${i} ${tag}`);
  rows(`UPDATE notifications SET read = 1 WHERE user_id IN ('${A.me.id}', '${C.me.id}', '${M.me.id}')`);
  const ca = await cmt(C, pa.id, `Pergunta do Carlos ${tag}`);
  const ra = await cmt(A, pa.id, `Resposta da Ana ${tag}`, ca.id);
  await api(M.pg, 'POST', `/api/comments/${ra.id}/like`);
  const po = (await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Oficial notif ${tag}` })).d;
  for (let i = 0; i < 8; i++) await cmt([C, M][i % 2], po.id, `Ideia ${i} ${tag}`);
  const ao = await cmt(A, po.id, `Comentário da Ana no oficial ${tag}`);
  rows(`UPDATE notifications SET read = 1 WHERE user_id = 'unirad' AND snippet NOT LIKE 'Comentário da Ana%'`);
  rows(`DELETE FROM notifications WHERE user_id = 'unirad' AND snippet NOT LIKE 'Comentário da Ana%'`);
  check('dados prontos', !!(pa.id && ca.id && ra.id && po.id && ao.id));

  /* 1) pessoa comum */
  let X = await abre(await A.c.storageState());
  await X.pg.click('.top [data-action="open-notifs"]'); await sleep(1500);
  const iCmt = await X.pg.evaluate(() => [...document.querySelectorAll('.nrow .nbody[data-action="notif-cmt"]')].findIndex((b) => /comentou/.test(b.textContent)));
  await X.pg.locator('.nrow .nbody[data-action="notif-cmt"]').nth(Math.max(0, iCmt)).click();
  let r = await alvo(X.pg);
  check('"comentou no seu post": abre no comentário, com destaque', r.cid === ca.id, JSON.stringify(r));
  check('"comentou no seu post": comentário e "Responder" à vista acima da caixa de comentar', r.vis === true);
  await X.pg.goto(B + '/'); await sleep(2500);
  /* raio no comentário (o da Ana) */
  await X.pg.click('.top [data-action="open-notifs"]'); await sleep(1500);
  const iClike = await X.pg.evaluate(() => { const l = [...document.querySelectorAll('.nrow .nbody[data-action="notif-cmt"]')]; return l.findIndex((b) => /raio no seu comentário/.test(b.textContent)); });
  if (iClike >= 0) { await X.pg.locator('.nrow .nbody[data-action="notif-cmt"]').nth(iClike).click(); r = await alvo(X.pg); } else r = {};
  check('"raio no seu comentário": abre no comentário da Ana (resposta já aberta)', r.cid === ra.id && r.rep === true && r.vis === true, JSON.stringify(r) + ' ' + iClike);
  check('pessoa comum: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
  await X.c.close();
  X = await abre(await C.c.storageState());
  r = await toca(X.pg, '.nrow .nbody[data-action="notif-cmt"]');
  check('"respondeu ao seu comentário": abre na resposta, com a conversa aberta', r.cid === ra.id && r.rep === true && r.vis === true, JSON.stringify(r));
  await X.c.close();

  /* 3) push: link com o comentário; comentário que não existe: topo; post aberto normalmente: topo */
  X = await abre(await C.c.storageState(), '/?go=' + encodeURIComponent(`post:${pa.id}:${ca.id}`), false, true);
  r = await alvo(X.pg);
  check('aviso no celular: abre o post no comentário', r.cid === ca.id && r.vis === true, JSON.stringify(r));
  await X.c.close();
  X = await abre(await C.c.storageState(), '/?go=' + encodeURIComponent(`post:${pa.id}:${C1}`));
  r = await alvo(X.pg);
  check('comentário que não existe: abre no topo, como antes', r.cid === null && r.top === 0 && X.errs.length === 0, JSON.stringify(r));
  await X.c.close();
  X = await abre(await C.c.storageState(), '/?post=' + pa.id);
  r = await alvo(X.pg);
  check('post aberto normalmente: topo, sem destaque', r.cid === null && r.top === 0, JSON.stringify(r));
  await X.c.close();

  /* 2) fundador com o modo ligado: caixa do UniRad e "Últimos comentários" */
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  X = await abre(await F.c.storageState(), '/', true);
  r = await toca(X.pg, '.nrow .nbody[data-action="notif-cmt"][data-nid]');
  check('aba UniRad: abre no comentário do post do UniRad', r.cid === ao.id && r.vis === true, JSON.stringify(r));
  await X.pg.goto(B + '/'); await sleep(2500);
  await X.pg.click('.top [data-action="open-notifs"]'); await sleep(1800);
  await X.pg.click(`.nrow .nbody[data-action="notif-cmt"][data-cid="${ao.id}"]`); r = await alvo(X.pg);
  check('"Últimos comentários nos posts do UniRad": abre no comentário', r.cid === ao.id && r.vis === true, JSON.stringify(r));
  check('fundador: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
  await X.c.close();

  /* 4) nada novo no banco */
  const cols = rows('PRAGMA table_info(notifications)').map((c) => c.name).join(',');
  check('notificações: as mesmas colunas de sempre (sem migração)', cols === 'id,user_id,type,actor_id,actor_name,ref,snippet,n,created_at,read', cols);

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
