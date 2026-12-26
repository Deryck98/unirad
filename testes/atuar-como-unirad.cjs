/* Atuar como UniRad, parte 1 (dez/2026): comentar e responder como UniRad + caixa do UniRad.
   Confere:
   1) só o fundador atua como UniRad, e só depois de confirmar a senha (vale 24 h; uma linha no máximo por fundador);
      pessoa comum que manda o cabeçalho "como UniRad" recebe 403; sem a senha, 401;
   2) comentário e resposta como UniRad: gravados em nome de 'unirad', nunca anônimos, aparecem como "UniRad" com selo,
      e o aviso para quem recebe a resposta sai como UniRad, sem o nome, a foto ou o id de quem administra;
   3) caixa do UniRad: comentários em posts do UniRad e respostas a comentários do UniRad vão para lá
      (comentários seguidos no mesmo post viram um aviso só); o número soma no sininho do fundador;
      pessoa comum não vê a caixa; a aba lista também os últimos comentários nos posts do UniRad (lidos na hora);
   4) editar e apagar comentário do UniRad: só com o modo ligado; sair da conta apaga a confirmação da senha;
   5) app (iPhone 13): seta ao lado do nome no Perfil (só o fundador), folha "Atuar como", senha, faixa verde,
      "Como UniRad" na caixa de comentário, "Sair" desliga; o modo não passa para outra aba (desliga ao fechar o app);
      separador Você / UniRad; pessoa comum não vê nada disso; computador: cartão "Atuando como" e faixa na coluna do meio;
   6) sw.js v200 ou mais nova; sem estouro e sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/atuar-como-unirad.cjs */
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
  check('sw.js v200 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 200);
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b, h });
  const OFC = { 'x-atuar': 'unirad' };
  let n = 0;
  const prep = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); };
  const conta = async (nome, region, dev) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript(prep, 'claro');
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `atu${n++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me, errs };
  };
  const boot = async (pg, url = B + '/') => { await pg.goto(url); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(600); };

  const F = await conta('Fundador Atuar', 19, devices['iPhone 13']);
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const A = await conta('Ana Atuar', 19, devices['iPhone 13']);
  const C = await conta('Carlos Atuar', 7);
  const po = await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Post oficial ${tag}` });
  const pid = po.d && po.d.id;
  check('post oficial criado', po.s === 201 && !!pid, String(po.s));
  const ac = await api(A.pg, 'POST', `/api/posts/${pid}/comments`, { text: `Pergunta da Ana ${tag}`, anon: false });

  /* 1) quem pode atuar como UniRad */
  const x1 = await api(A.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'tentativa', anon: false }, OFC);
  check('pessoa comum com "como UniRad": 403', x1.s === 403, String(x1.s));
  check('pessoa comum não confirma senha de UniRad: 403', (await api(A.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' })).s === 403);
  const x2 = await api(F.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'sem senha', anon: false }, OFC);
  check('fundador sem confirmar a senha: 401 "Confirme a sua senha"', x2.s === 401 && /Confirme a sua senha/.test(x2.d && x2.d.error), String(x2.s));
  check('status antes da senha: não liberado', (await api(F.pg, 'GET', '/api/ofc/unlock')).d.unlocked === false);
  check('senha errada: 401', (await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'errada000' })).s === 401);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const ul = await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const ck = (await F.c.cookies()).find((x) => x.name === 'unirad_ofc');
  check('senha certa: liberado por 24 h, cookie protegido (HttpOnly)', ul.s === 200 && ul.d.unlocked && Math.abs(ul.d.until - Date.now() - 86400000) < 60000 && ck && ck.httpOnly, JSON.stringify(ul.d));
  check('no máximo 1 linha de confirmação por fundador', rows(`SELECT COUNT(*) AS n FROM sessions WHERE user_id = 'ofc:${F.me.id}'`)[0].n === 1);
  check('a confirmação não serve para entrar no app (não é usuário)', rows(`SELECT COUNT(*) AS n FROM users WHERE id = 'ofc:${F.me.id}'`)[0].n === 0);

  /* 2) responder como UniRad */
  const rp = await api(F.pg, 'POST', `/api/posts/${pid}/comments`, { text: `Resposta oficial ${tag}`, anon: true, parent: ac.d.id }, OFC);
  check('resposta como UniRad: 201', rp.s === 201, String(rp.s));
  const cr = rows(`SELECT user_id, anon, author_name FROM comments WHERE id = '${rp.d && rp.d.id}'`)[0] || {};
  check('gravada em nome do UniRad, nunca anônima (mesmo pedindo anônimo)', cr.user_id === 'unirad' && cr.anon === 0 && cr.author_name === 'UniRad', JSON.stringify(cr));
  const top = await api(F.pg, 'POST', `/api/posts/${pid}/comments`, { text: `Comentário oficial ${tag}`, anon: false }, OFC);
  const pv = (await api(A.pg, 'GET', `/api/posts?one=${pid}`)).d;
  const cms = (pv && pv.posts && pv.posts[0] && pv.posts[0].comments) || [];
  const oc = cms.find((c) => c.id === rp.d.id) || {};
  check('para os outros: aparece como "UniRad", com selo, perfil do UniRad', oc.author === 'UniRad' && oc.official === true && oc.authorId === 'unirad', JSON.stringify(oc));
  check('nada do fundador no comentário (nome nem id)', !JSON.stringify(cms.filter((c) => c.official)).includes(F.me.id) && !JSON.stringify(cms.filter((c) => c.official)).includes('Fundador Atuar'));
  const na = rows(`SELECT actor_id, actor_name, type FROM notifications WHERE user_id = '${A.me.id}' AND type = 'reply'`)[0] || {};
  check('aviso da resposta para a Ana sai como UniRad (sem o fundador)', na.actor_id === 'unirad' && na.actor_name === 'UniRad', JSON.stringify(na));
  const an = (await api(A.pg, 'GET', '/api/notifications')).d.items.find((x) => x.type === 'reply') || {};
  check('na tela da Ana: "UniRad respondeu", sem nome do fundador', an.actorName === 'UniRad' && an.actorId === 'unirad' && !JSON.stringify(an).includes('Fundador'), JSON.stringify(an));

  /* 3) caixa do UniRad */
  rows("DELETE FROM notifications WHERE user_id = 'unirad'");
  await api(A.pg, 'POST', `/api/posts/${pid}/comments`, { text: `Outro comentário ${tag}`, anon: false });
  await api(C.pg, 'POST', `/api/posts/${pid}/comments`, { text: `Comentário do Carlos ${tag}`, anon: false });
  const bx = rows(`SELECT type, n, actor_name FROM notifications WHERE user_id = 'unirad' AND ref = '${pid}' AND type = 'comment'`);
  check('comentários no post do UniRad vão para a caixa do UniRad, num aviso só', bx.length === 1 && bx[0].n === 2, JSON.stringify(bx));
  await api(A.pg, 'POST', `/api/posts/${pid}/comments`, { text: `Respondendo ao UniRad ${tag}`, anon: false, parent: top.d.id });
  check('resposta a comentário do UniRad: vai para a caixa do UniRad', rows(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = 'unirad' AND type = 'reply'`)[0].n === 1);
  check('nada disso vai para a caixa pessoal do fundador', rows(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${F.me.id}' AND type IN ('comment','reply')`)[0].n === 0);
  const fm = (await api(F.pg, 'GET', '/api/me')).d.user, am = (await api(A.pg, 'GET', '/api/me')).d.user;
  check('fundador: número da caixa do UniRad no /me', fm.ofcUnread === 2, String(fm.ofcUnread));
  check('pessoa comum: sem número do UniRad', !am.ofcUnread, String(am.ofcUnread));
  check('pessoa comum não abre a caixa do UniRad: 403', (await api(A.pg, 'GET', '/api/notifications?box=unirad')).s === 403);
  const fb = (await api(F.pg, 'GET', '/api/notifications?box=unirad')).d;
  check('caixa do UniRad: avisos + últimos comentários nos posts do UniRad', fb.items.length === 2 && fb.older.some((c) => c.text === `Pergunta da Ana ${tag}`) && !fb.older.some((c) => c.text === `Resposta oficial ${tag}` || c.text === `Comentário oficial ${tag}`), JSON.stringify({ i: fb.items.length, o: (fb.older || []).length }));
  const cnt = (await api(F.pg, 'GET', '/api/notifications?count=1')).d;
  check('contagem do sininho separa pessoal e UniRad', cnt.ofcUnread === 2, JSON.stringify(cnt));
  await api(F.pg, 'POST', '/api/notifications/read?box=unirad');
  check('ler a caixa do UniRad zera só ela', rows("SELECT COUNT(*) AS n FROM notifications WHERE user_id = 'unirad' AND read = 0")[0].n === 0);

  /* 4) editar e apagar */
  check('editar comentário do UniRad sem o modo: não deixa', (await api(F.pg, 'PATCH', `/api/comments/${top.d.id}`, { text: 'x' })).s === 404);
  check('pessoa comum não edita comentário do UniRad', (await api(A.pg, 'PATCH', `/api/comments/${top.d.id}`, { text: 'x' }, OFC)).s === 403);
  check('editar com o modo ligado: ok', (await api(F.pg, 'PATCH', `/api/comments/${top.d.id}`, { text: `Editado ${tag}` }, OFC)).s === 200 && rows(`SELECT text FROM comments WHERE id = '${top.d.id}'`)[0].text === `Editado ${tag}`);
  check('apagar com o modo ligado: ok (com as respostas)', (await api(F.pg, 'DELETE', `/api/comments/${top.d.id}`, null, OFC)).s === 200 && rows(`SELECT COUNT(*) AS n FROM comments WHERE id = '${top.d.id}' OR parent_id = '${top.d.id}'`)[0].n === 0);

  /* 5) app no celular */
  const dlg = async (pg, label) => { await pg.screenshot({ path: '/dev/null' }).catch(() => {}); const ov = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth); check(`${label}: sem estouro`, !ov); };
  /* pessoa comum: nada de novo */
  await boot(A.pg);
  await A.pg.click('[data-action="tab"][data-t="perfil"]'); await sleep(900);
  check('pessoa comum: sem seta no nome, sem faixa', !(await A.pg.$('.atusel')) && !(await A.pg.$('.atubar')));
  await A.pg.click('.top [data-action="open-notifs"]'); await sleep(900);
  check('pessoa comum: Notificações sem separador Você / UniRad', !(await A.pg.$('.ntabs')));
  check('pessoa comum: sem erro de JS', A.errs.length === 0, A.errs.join(' | '));
  /* fundador sem confirmação: pede a senha */
  await F.c.clearCookies({ name: 'unirad_ofc' });
  await boot(F.pg);
  await F.pg.click('[data-action="tab"][data-t="perfil"]'); await sleep(900);
  check('fundador: seta ⌄ ao lado do nome no Perfil', !!(await F.pg.$('.pname .atusel')));
  await F.pg.click('.atusel'); await sleep(500);
  check('folha "Atuar como" com as duas opções', (await F.pg.$$('.atuopt')).length === 2);
  await F.pg.click('[data-action="atu-pick"][data-v="ofc"]'); await sleep(700);
  check('sem a confirmação das 24 h: pede a senha', !!(await F.pg.$('form[data-form="atupw"]')));
  await F.pg.fill('form[data-form="atupw"] input[name=password]', 'errada000'); await F.pg.click('form[data-form="atupw"] button[type=submit]'); await sleep(700);
  check('senha errada: mostra o erro e não liga o modo', /Senha incorreta/.test(await F.pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '))) && !(await F.pg.$('.atubar')));
  await F.pg.fill('form[data-form="atupw"] input[name=password]', 'senha12345'); await F.pg.click('form[data-form="atupw"] button[type=submit]'); await sleep(900);
  check('senha certa: faixa verde "Atuando como UniRad"', !!(await F.pg.$('.atubar')) && /Atuando como UniRad/.test(await F.pg.textContent('.atubar')));
  await dlg(F.pg, 'modo ligado');
  /* comentar pelo app */
  await boot(F.pg, B + '/?post=' + pid); await sleep(1200);
  check('faixa também no post aberto', !!(await F.pg.$('.pvpage .atubar')));
  check('caixa de comentário: "Como UniRad" no lugar de "anônimo"', !!(await F.pg.$('.canon.cofc')) && !(await F.pg.$('#canon')));
  await F.pg.fill('#cin', `Pelo app ${tag}`); await F.pg.click('.csend'); await sleep(1500);
  const ap = rows(`SELECT user_id, anon FROM comments WHERE text = 'Pelo app ${tag}'`)[0] || {};
  check('comentário pelo app sai como UniRad', ap.user_id === 'unirad' && ap.anon === 0, JSON.stringify(ap));
  /* outra aba = app aberto de novo: modo desligado */
  const p2 = await F.c.newPage(); await boot(p2);
  check('abrir o app de novo: modo desligado (sem faixa)', !(await p2.$('.atubar')));
  await p2.close();
  /* separador */
  await boot(F.pg);
  check('o modo continua na mesma aba', !!(await F.pg.$('.atubar')));
  await F.pg.click('.top [data-action="open-notifs"]'); await sleep(1200);
  check('Notificações do fundador: separador Você / UniRad, abre na aba UniRad com o modo ligado', !!(await F.pg.$('.ntabs')) && /UniRad/.test(await F.pg.textContent('.ntabs button.on')));
  check('aba UniRad: últimos comentários nos posts do UniRad', /Últimos comentários nos posts do UniRad/.test(await F.pg.textContent('#gsheet')));
  await F.pg.click('.ntabs [data-v="eu"]'); await sleep(900);
  check('aba Você: as notificações pessoais', !(/Últimos comentários/.test(await F.pg.textContent('#gsheet'))));
  await F.pg.keyboard.press('Escape'); await F.pg.goBack().catch(() => {}); await sleep(500);
  await boot(F.pg);
  await F.pg.click('.atubar [data-action="atu-off"]'); await sleep(600);
  check('"Sair" na faixa desliga o modo', !(await F.pg.$('.atubar')));
  /* sem o modo, o app manda pedidos pessoais */
  await boot(F.pg, B + '/?post=' + pid); await sleep(1200);
  check('modo desligado: caixa de comentário normal ("anônimo")', !!(await F.pg.$('#canon')) && !(await F.pg.$('.canon.cofc')));
  check('fundador: sem erro de JS', F.errs.length === 0, F.errs.join(' | '));
  /* computador */
  const D = await br.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', storageState: await F.c.storageState() });
  await D.addInitScript(prep, 'claro'); await D.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
  const dp = await D.newPage(); const de = []; dp.on('pageerror', (e) => de.push(e.message));
  await boot(dp);
  const dk = await dp.evaluate(() => { const v = (s) => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().width > 0; }; return { card: v('.nav .navatu'), faixa: v('main .atubar.d'), mob: v('.col>.atubar.m') }; });
  check('computador: cartão "Atuando como" na coluna da esquerda e faixa no topo da coluna do meio', dk.card && dk.faixa && !dk.mob, JSON.stringify(dk));
  check('computador: sem estouro e sem erro de JS', !(await dp.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && de.length === 0, de.join(' | '));
  await D.close();
  /* sair da conta apaga a confirmação */
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  await api(F.pg, 'POST', '/api/logout');
  check('sair da conta apaga a confirmação da senha', rows(`SELECT COUNT(*) AS n FROM sessions WHERE user_id = 'ofc:${F.me.id}'`)[0].n === 0);

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
