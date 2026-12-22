/* Notificação de comentário abre a janela de comentários, como no Instagram (dez/2026; substitui a rolagem do #75).
   Confere:
   1) "comentou no seu post", "respondeu ao seu comentário" e "mencionou você" num comentário: abre o post com a janela de
      Comentários por cima; o comentário fica no topo, destacado, com as respostas abertas logo abaixo; se for resposta,
      o comentário-pai fica no topo e a resposta destacada; a caixa já vem em "Respondendo a [nome]" com X, o @nome e o cursor;
   2) "raio no seu comentário": o comentário no topo da janela, com a caixa normal (sem "Respondendo a");
   3) fundador com o modo ligado: o mesmo na aba UniRad e em "Últimos comentários nos posts do UniRad", com "Como UniRad";
   4) aviso no celular (push): o link leva o id do comentário (post:ID:ID_DO_COMENTÁRIO) e abre a janela nele;
      comentário que não existe mais: abre o post no topo; post aberto normalmente: sem janela e sem destaque;
      menção no texto do post: abre só o post, sem a janela;
   5) computador: os comentários ao lado do post, o da notificação no topo e "Respondendo a [nome]";
   6) fechar a janela: o post volta ao normal, sem destaque; X cancela a resposta;
   7) nada novo no banco; sw.js v204 ou mais nova; sem erro de JS.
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
  check('sw.js v204 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 204);
  /* 3) link do aviso no celular */
  let pushUrl = null; try { ({ pushUrl } = await import(path.join(ROOT, 'worker/notify.js'))); } catch { /* main: não existe */ }
  const P1 = '11111111-1111-4111-8111-111111111111', C1 = '22222222-2222-4222-8222-222222222222';
  check('push: link com o id do comentário', !!pushUrl && pushUrl('comment', 'x', P1, `post:${P1}:${C1}`) === '/?go=' + encodeURIComponent(`post:${P1}:${C1}`));
  check('push: os outros avisos continuam com o mesmo link', !!pushUrl && pushUrl('follow', 'abc', null) === '/?go=' + encodeURIComponent('user:abc') && pushUrl('like', null, P1) === '/?go=avisos');
  const W = fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8');
  check('push: comentário, resposta e menção em comentário mandam o comentário no link', /go: `post:\$\{id\}:\$\{cId\}`/.test(W));
  check('push: raio no comentário manda o comentário no link', /type: [^\n]*'clike'[^\n]*go: `post:\$\{ex\.post_id\}:\$\{clm\[1\]\}`/.test(W));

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

  /* 1) pessoa comum: comentou no seu post */
  let X = await abre(await A.c.storageState());
  let r = await tocaTipo(X.pg, /comentou/);
  check('"comentou": abre a janela de comentários por cima do post', r.janela === true && r.pvAtras === true, JSON.stringify(r));
  check('"comentou": o comentário é o primeiro da lista, no topo, destacado', r.primeiro === ca.id && r.destaque === ca.id && r.noTopo === true && r.nDestaque === 1, JSON.stringify(r));
  check('"comentou": as respostas dele já vêm abertas logo abaixo', r.respostas.includes(ra.id));
  check('"comentou": caixa em "Respondendo a [nome]" com X, @nome e cursor', r.resp === `Respondendo a ${nome(C)}` && r.x && r.valor === `@${nome(C)} ` && r.foco === 'cin', JSON.stringify(r));
  /* X cancela; fechar a janela: post normal, sem destaque */
  await X.pg.click('#replybar [data-action="cancel-reply"]'); await sleep(300);
  check('X cancela a resposta', await X.pg.evaluate(() => document.getElementById('replybar').hidden));
  await X.pg.click('#cov', { position: { x: 20, y: 20 } }); await sleep(800);
  r = await tela(X.pg, false);
  check('fechar a janela: volta ao post, sem destaque', r.janela === false && r.pvAtras === true && r.nDestaque === 0, JSON.stringify(r));
  await X.pg.goto(B + '/'); await sleep(2500);
  /* 2) raio no meu comentário: só mostra */
  r = await tocaTipo(X.pg, /raio no seu comentário|curtiu seu comentário/); /* texto novo da tela de notificações: "curtiu seu comentário" */
  check('"raio no seu comentário": janela com o comentário-pai no topo e o meu destacado', r.janela === true && r.primeiro === ca.id && r.destaque === ra.id, JSON.stringify(r));
  check('"raio no seu comentário": caixa normal, sem "Respondendo a"', r.resp === '' && r.valor === '', JSON.stringify(r));
  check('pessoa comum: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
  await X.c.close();
  /* resposta */
  X = await abre(await C.c.storageState());
  r = await tocaTipo(X.pg, /respondeu/);
  check('"respondeu": comentário-pai no topo, a resposta destacada', r.janela === true && r.primeiro === ca.id && r.destaque === ra.id && r.noTopo === true, JSON.stringify(r));
  check('"respondeu": caixa em "Respondendo a [nome]"', r.resp === `Respondendo a ${nome(A)}` && r.valor === `@${nome(A)} ` && r.foco === 'cin', JSON.stringify(r));
  await X.c.close();
  /* menção: no comentário abre a janela; no texto do post, só o post */
  X = await abre(await M.c.storageState());
  await notifs(X.pg);
  const iMen = await X.pg.evaluate((pid) => [...document.querySelectorAll('.nrow .nbody[data-action="notif-cmt"]')].map((b) => /mencionou/.test(b.textContent) ? b.dataset.id : null), pm.id);
  const iC = iMen.findIndex((x, i) => x === pa.id), iP = iMen.findIndex((x) => x === pm.id);
  if (iC >= 0) { await X.pg.locator('.nrow .nbody[data-action="notif-cmt"]').nth(iC).click(); r = await tela(X.pg); } else r = {};
  check('"mencionou você" num comentário: janela com o comentário no topo e "Respondendo a"', r.janela === true && r.primeiro === mm.id && r.resp === `Respondendo a ${nome(C)}`, JSON.stringify(r) + ' ' + JSON.stringify(iMen));
  await X.pg.goto(B + '/'); await sleep(2500); await notifs(X.pg);
  if (iP >= 0) { await X.pg.locator('.nrow .nbody[data-action="notif-cmt"]').nth(iP).click(); await sleep(2500); r = await tela(X.pg, false); } else r = {};
  check('menção no texto do post: abre só o post, sem a janela', r.pvAtras === true && r.janela === false && r.nDestaque === 0, JSON.stringify(r));
  check('menção: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
  await X.c.close();

  /* 4) push */
  X = await abre(await C.c.storageState(), '/?go=' + encodeURIComponent(`post:${pa.id}:${ca.id}`), false, true);
  r = await tela(X.pg);
  check('aviso no celular: abre a janela com o comentário no topo', r.janela === true && r.primeiro === ca.id && r.destaque === ca.id && r.resp === `Respondendo a ${nome(C)}`, JSON.stringify(r));
  await X.c.close();
  X = await abre(await C.c.storageState(), '/?go=' + encodeURIComponent(`post:${pa.id}:${C1}`));
  r = await tela(X.pg, false);
  check('comentário que não existe: abre o post no topo, sem janela', r.janela === false && r.pvAtras === true && r.top === 0 && X.errs.length === 0, JSON.stringify(r));
  await X.c.close();
  X = await abre(await C.c.storageState(), '/?post=' + pa.id);
  r = await tela(X.pg, false);
  check('post aberto normalmente: sem janela e sem destaque', r.janela === false && r.nDestaque === 0 && r.top === 0, JSON.stringify(r));
  await X.c.close();

  /* 5) computador */
  X = await abre(await A.c.storageState(), '/', false, false, true);
  r = await tocaTipo(X.pg, /comentou/);
  check('computador: o comentário no topo dos comentários ao lado do post, destacado', r.primeiro === ca.id && r.destaque === ca.id && r.noTopo === true, JSON.stringify(r));
  check('computador: "Respondendo a [nome]" e cursor na caixa', r.resp === `Respondendo a ${nome(C)}` && r.foco === 'cin', JSON.stringify(r));
  check('computador: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
  await X.c.close();

  /* 3) fundador com o modo ligado */
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  X = await abre(await F.c.storageState(), '/', true);
  await notifs(X.pg); await X.pg.click('.nrow .nbody[data-action="notif-cmt"][data-nid]'); r = await tela(X.pg);
  check('aba UniRad: janela com o comentário no topo, "Respondendo a" e "Como UniRad"', r.janela === true && r.primeiro === ao.id && r.resp === `Respondendo a ${nome(A)}` && r.unirad === true, JSON.stringify(r));
  /* cada comentário aparece uma vez só (dez/2026): com o aviso, o comentário não se repete em "Últimos comentários".
     Sem o aviso (como os de antes da caixa existir), ele aparece lá */
  rows(`DELETE FROM notifications WHERE user_id = 'unirad' AND snippet LIKE 'Comentário da Ana%'`);
  await X.pg.goto(B + '/'); await sleep(2500);
  await notifs(X.pg); await sleep(300);
  await X.pg.click(`.nrow .nbody[data-action="notif-cmt"][data-cid="${ao.id}"]`); r = await tela(X.pg);
  check('"Últimos comentários nos posts do UniRad": o mesmo, com "Como UniRad"', r.janela === true && r.primeiro === ao.id && r.resp === `Respondendo a ${nome(A)}` && r.unirad === true, JSON.stringify(r));
  check('fundador: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
  await X.c.close();

  /* 4) nada novo no banco */
  const cols = rows('PRAGMA table_info(notifications)').map((c) => c.name).join(',');
  check('notificações: as mesmas colunas de sempre (sem migração)', cols === 'id,user_id,type,actor_id,actor_name,ref,snippet,n,created_at,read', cols);

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
