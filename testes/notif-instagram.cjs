/* Notificações no estilo Instagram (dez/2026).
   Confere, na tela de notificações:
   1) foto de quem fez (2 sobrepostas nos grupos) com o raio amarelo nos avisos de curtida; texto em português com o nome
      em negrito ("Fulano, Ciclano e outras pessoas curtiram seu post", "comentou: …", "começou a seguir você") e a hora;
   2) miniatura do post à direita (foto ou começo do texto); "Responder" nos comentários (abre a janela, "Respondendo a");
   3) "Seguir de volta" segue; "Seguindo" pergunta antes de deixar de seguir (Cancelar: continua seguindo);
   4) seções "Hoje", "Esta semana" e "Anteriores"; avisos novos com o fundo amarelinho;
   5) quem curtiu aparece só para o autor: o post aberto e a lista simples (coluna do computador) continuam sem nomes,
      e o app ao abrir não pede a versão completa (?full=1);
   6) modo UniRad: a caixa do UniRad no mesmo formato, com "Últimos comentários nos posts do UniRad";
   7) nada novo no banco; sw.js v206 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/notif-instagram.cjs */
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
  check('sw.js v206 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 206);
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

  const F = await conta('Fundador Ig');
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const A = await conta('Ana Ig'), C = await conta('Carlos Ig'), M = await conta('Marina Ig'), J = await conta('Joao Ig'), Bt = await conta('Beatriz Ig'), P = await conta('Paula Ig');
  const foto = (pg) => pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 120; c.height = 90; const x = c.getContext('2d'); x.fillStyle = '#3a6ea5'; x.fillRect(0, 0, 120, 90); x.fillStyle = '#f5b301'; x.fillRect(30, 20, 60, 50); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  const post = async (u, text, img) => (await api(u.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text, ...(img ? { image: await foto(u.pg) } : {}) })).d.id;
  const cmt = async (u, pid, text) => (await api(u.pg, 'POST', `/api/posts/${pid}/comments`, { text, anon: false })).d.id;
  const p1 = await post(A, `Plantão de hoje ${tag}`, true);
  const p3 = await post(A, `Pergunta sobre insalubridade ${tag}`);
  rows(`UPDATE posts SET created_at = created_at - 7200000 WHERE id IN ('${p1}', '${p3}')`);
  await api(A.pg, 'POST', `/api/users/${P.me.id}/follow`); await api(P.pg, 'POST', `/api/users/${A.me.id}/follow`);
  await api(J.pg, 'POST', `/api/posts/${p3}/like`);
  rows(`UPDATE notifications SET read = 1, created_at = created_at - ${10 * 86400000} WHERE user_id = '${A.me.id}'`);
  const ac = await cmt(A, p3, `Vou perguntar no RH ${tag}`); await api(J.pg, 'POST', `/api/comments/${ac}/like`);
  rows(`UPDATE notifications SET read = 1, created_at = created_at - ${2 * 86400000} WHERE user_id = '${A.me.id}' AND type = 'clike'`);
  await api(Bt.pg, 'POST', `/api/users/${A.me.id}/follow`);
  await cmt(M, p1, `Que plantão puxado ${tag}`);
  for (const u of [C, M, J]) await api(u.pg, 'POST', `/api/posts/${p1}/like`);
  check('dados prontos', !!(p1 && p3 && ac));

  const X = await abre(await A.c.storageState());
  const reqs = []; X.pg.on('request', (r) => { if (r.url().includes('/api/notifications')) reqs.push(r.url()); });
  await X.pg.locator('[data-action="open-notifs"]:visible').first().click(); await sleep(2500);
  const L = await X.pg.evaluate(() => [...document.querySelectorAll('#gsheet .nrow')].map((r) => ({ txt: r.querySelector('.nmid') ? r.querySelector('.nmid').innerText.replace(/\s+/g, ' ') : r.innerText.replace(/\s+/g, ' '), novo: r.classList.contains('new'), duas: !!r.querySelector('.nav2.ndup'), raio: !!r.querySelector('.nbadge'), negrito: [...r.querySelectorAll('.ntxt2 b')].map((b) => b.textContent), img: !!r.querySelector('.nthumb.nimg img'), thumbTxt: (r.querySelector('.nthumb:not(.nimg) span') || {}).textContent || '', resp: !!r.querySelector('.nresp'), fol: (r.querySelector('.nfol') || {}).textContent || '' })));
  const secs = await X.pg.evaluate(() => [...document.querySelectorAll('#gsheet .ngrp')].map((h) => h.textContent));
  const like = L.find((r) => /curtiram seu post/.test(r.txt));
  check('curtidas: 2 fotos sobrepostas com o raio amarelo', !!like && like.duas && like.raio, JSON.stringify(like));
  check('curtidas: "Fulano, Ciclano e outras pessoas curtiram seu post", nomes em negrito', !!like && /e outras pessoas curtiram seu post/.test(like.txt) && like.negrito.length >= 2 && like.negrito.every((n) => / Ig /.test(n + ' ')), JSON.stringify(like));
  check('curtidas: miniatura da foto do post à direita', !!like && like.img);
  const com = L.find((r) => /comentou: “Que plantão puxado/.test(r.txt));
  check('comentário: "Fulano comentou: “texto”", com "Responder" e miniatura', !!com && com.resp && com.img && /^Marina Ig/.test(com.txt), JSON.stringify(com));
  const cl = L.find((r) => /curtiu seu comentário: “Vou perguntar no RH/.test(r.txt));
  check('curtida no comentário: "Fulano curtiu seu comentário", raio, miniatura com o começo do texto', !!cl && cl.raio && /Pergunta sobre insalubridade/.test(cl.thumbTxt), JSON.stringify(cl));
  const fo = L.find((r) => /Beatriz Ig.*começou a seguir você/.test(r.txt));
  check('seguir: "Fulano começou a seguir você" com "Seguir de volta"', !!fo && fo.fol === 'Seguir de volta', JSON.stringify(fo));
  const fb = L.find((r) => /Paula Ig.*seguiu você de volta/.test(r.txt));
  check('já sigo: "Seguindo"', !!fb && fb.fol === 'Seguindo', JSON.stringify(fb));
  check('seções "Hoje", "Esta semana" e "Anteriores"', secs.join('|') === 'Hoje|Esta semana|Anteriores', secs.join('|'));
  check('avisos novos com fundo amarelinho; lidos sem', !!like && like.novo && !!fb && !fb.novo);
  check('hora no fim do texto (ex.: "1 min")', !!like && /\d+ (min|h|d)$|agora$/.test(like.txt), like && like.txt);
  check('a tela de notificações pede a versão completa', reqs.some((u) => /full=1/.test(u)), reqs.join(' '));

  /* Seguir de volta, Seguindo e a pergunta */
  const segue = () => rows(`SELECT 1 AS x FROM follows WHERE follower_id = '${A.me.id}' AND followee_id = '${Bt.me.id}'`).length === 1;
  const btn = X.pg.locator(`#gsheet .nfol[data-id="${Bt.me.id}"]`);
  await btn.click(); await sleep(1200);
  check('"Seguir de volta": segue e vira "Seguindo"', segue() && (await btn.textContent()) === 'Seguindo');
  /* a pergunta agora é a janela do app */
  await btn.click(); await X.pg.waitForSelector('#motivo'); await sleep(300); const pergunta = await X.pg.textContent('#motivo'); await X.pg.click('#motivo [data-why=""]'); await sleep(1000);
  check('"Seguindo": pergunta antes; "Cancelar" continua seguindo', /Deixar de seguir Beatriz Ig/.test(pergunta) && segue() && (await btn.textContent()) === 'Seguindo', pergunta);
  await btn.click(); await X.pg.waitForSelector('#motivo [data-why="ok"]'); await sleep(300); await X.pg.click('#motivo [data-why="ok"]'); await sleep(1200);
  check('"Seguindo" + "OK": deixa de seguir e volta para "Seguir de volta"', !segue() && (await btn.textContent()) === 'Seguir de volta');
  /* Seguir de volta quando a tela estava velha (já seguia): nunca deixa de seguir */
  rows(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${A.me.id}', '${Bt.me.id}', ${Date.now()}, 'ok')`);
  await btn.click(); await sleep(1500);
  check('"Seguir de volta" com a tela desatualizada: continua seguindo', segue() && (await btn.textContent()) === 'Seguindo');
  /* Responder abre a janela de comentários */
  await X.pg.locator('#gsheet .nrow', { hasText: 'Que plantão puxado' }).locator('.nresp').click(); await X.pg.waitForSelector('#csheet .cmt.cpin', { timeout: 6000 }).catch(() => {}); await sleep(500);
  const rb = await X.pg.evaluate(() => { const r = document.getElementById('replybar'); return r && !r.hidden ? r.textContent.trim() : ''; });
  check('"Responder": abre a janela de comentários em "Respondendo a"', /^Respondendo a Marina Ig/.test(rb), rb);
  check('Ana: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
  await X.c.close();

  /* 5) privacidade: os nomes de quem curtiu só na tela de notificações do autor */
  const one = JSON.stringify((await api(C.pg, 'GET', `/api/posts?one=${p1}`)).d);
  check('post aberto (outra pessoa): sem o nome de quem só curtiu', !one.includes(`Joao Ig ${tag}`));
  const simples = (await api(A.pg, 'GET', '/api/notifications')).d.items.find((n) => n.type === 'like' && n.ref === p1);
  check('lista simples (coluna do computador): curtida continua anônima', !!simples && simples.actorName === null && !('who' in simples) && /pessoas deram raio/.test(simples.text), JSON.stringify(simples));
  const outros = (await api(C.pg, 'GET', '/api/notifications?full=1')).d.items;
  check('outra pessoa não recebe os avisos da Ana', !outros.some((n) => n.ref === p1 && n.type === 'like'));
  const Y = await abre(await A.c.storageState(), '/', false, false, true);
  const r2 = []; Y.pg.on('request', (r) => { if (r.url().includes('/api/notifications')) r2.push(r.url()); });
  await Y.pg.reload(); await sleep(1500); await Y.pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(2500);
  const col = await Y.pg.evaluate(() => [...document.querySelectorAll('.rcol .rcn')].map((b) => b.textContent));
  check('computador: abrir o app não pede a versão completa', r2.length > 0 && !r2.some((u) => /full=1/.test(u)), r2.join(' '));
  check('computador: coluna "Avisos" com o texto de sempre', col.some((t) => /pessoas deram raio no seu post/.test(t)), col.join(' | '));
  await Y.pg.locator('[data-action="open-notifs"]:visible').first().click(); await sleep(2500);
  check('computador: tela de notificações no formato novo', await Y.pg.evaluate(() => document.querySelectorAll('#gsheet .nrow.ni .nav2').length > 3));
  check('computador: sem erro de JS', Y.errs.length === 0, Y.errs.join(' | '));
  await Y.c.close();

  /* 6) modo UniRad */
  const po = (await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Oficial ig ${tag}` })).d.id;
  await cmt(C, po, `Ideia do Carlos ${tag}`); await cmt(A, po, `Ideia da Ana ${tag}`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const Z = await abre(await F.c.storageState(), '/', true);
  await Z.pg.locator('[data-action="open-notifs"]:visible').first().click(); await sleep(1500);
  await Z.pg.click('[data-action="nbox"][data-v="unirad"]'); await sleep(2500);
  const u = await Z.pg.evaluate((tag) => ({ novo: [...document.querySelectorAll('#gsheet .nrow.ni')].some((r) => new RegExp('comentaram: “Ideia da Ana ' + tag).test(r.innerText.replace(/\s+/g, ' ')) && r.querySelector('.ndup') && r.querySelector('.nthumb') && r.querySelector('.nresp')), ult: [...document.querySelectorAll('#gsheet .ngrp')].some((h) => /Últimos comentários nos posts do UniRad/.test(h.textContent)) }), tag);
  check('modo UniRad: caixa do UniRad no formato novo (2 fotos, "comentaram", miniatura, Responder)', u.novo, JSON.stringify(u));
  check('modo UniRad: "Últimos comentários nos posts do UniRad" continua', u.ult);
  check('modo UniRad: sem erro de JS', Z.errs.length === 0, Z.errs.join(' | '));
  await Z.c.close();

  const cols = rows('PRAGMA table_info(notifications)').map((c) => c.name).join(',');
  check('notificações: as mesmas colunas de sempre (sem migração)', cols === 'id,user_id,type,actor_id,actor_name,ref,snippet,n,created_at,read', cols);
  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
