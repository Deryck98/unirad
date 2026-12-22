/* Tudo como UniRad (atuar como UniRad, parte 3 — dez/2026): com o modo "Atuando como UniRad" ligado, o app inteiro
   passa a ser o UniRad, e não a conta pessoal do fundador.
   Confere:
   1) status: a bolinha "Seu status" é a do UniRad (logo); os status pessoais ficam escondidos; o status novo já sai
      "Como UniRad" (sem a escolha Eu / UniRad) e é gravado em nome de 'unirad';
   2) caixa "Compartilhe algo…": logo do UniRad e "Publicar como UniRad" já marcado;
   3) mensagens: o avião abre "Mensagens do UniRad" (as conversas da conta oficial e a linha "Fale com o UniRad", que abre o
      que chegou por lá, com "Resolvido"); as conversas pessoais e o número de não lidas pessoais ficam escondidos;
      "Mensagem" no perfil de alguém abre a conversa COMO UniRad (nada sai pela conta pessoal);
   4) sininho: com o modo ligado, só o número do UniRad; ao sair, só o pessoal;
   5) seguir: "Saia do modo para seguir." e nada é gravado; repostar, Atrasos, Direitos, Comunidades, avaliar e "Vou"
      na Agenda: "Saia do modo UniRad para fazer isso." e nada é gravado; ler continua liberado;
   6) ver o status de alguém com o modo ligado NÃO grava a visita (fora do modo grava, como hoje);
   7) computador: cartão de baixo com "UniRad", "Mensagens" do menu abre as Mensagens do UniRad, coluna da direita sem
      "Colegas que você pode conhecer";
   8) pessoa comum (mesmo forçando o modo): tudo como antes; sw.js v202 ou mais nova; sem estouro e sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/tudo-unirad.cjs */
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
const n1 = (q) => (rows(q)[0] || {}).n;

(async () => {
  check('sw.js v202 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 202);
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const prep = (t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); };
  const conta = async (nome, region) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `tdu${k++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const abre = async (st, dev, on) => {
    const c = await br.newContext({ ...dev, serviceWorkers: 'block', storageState: st });
    await c.addInitScript(prep, 'claro'); if (on) await c.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    return { c, pg, errs };
  };
  /* aperta um botão de ação mesmo que ele não esteja na tela (como se a pessoa tocasse nele) */
  const aperta = (pg, action, id) => pg.evaluate(({ action, id }) => { const t = document.getElementById('toast'); if (t) t.textContent = ''; const b = document.createElement('button'); b.dataset.action = action; if (id) b.dataset.id = id; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, { action, id });
  const toastTxt = async (pg) => { await sleep(700); return pg.evaluate(() => (document.getElementById('toast') || {}).textContent || ''); };
  const vis = (pg, s) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);

  const F = await conta('Fundador Tudo', 19);
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const A = await conta('Ana Tudo', 19);
  const C = await conta('Carlos Tudo', 19);
  /* dados: post oficial, post da Ana, status pessoal do fundador e da Ana, conversa e "Fale com o UniRad" */
  const po = await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Oficial tudo ${tag}` });
  const pa = await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post da Ana ${tag}` });
  await api(F.pg, 'POST', `/api/users/${A.me.id}/follow`);
  await api(A.pg, 'POST', `/api/users/${F.me.id}/follow`); /* aviso pessoal para o fundador */
  await api(A.pg, 'POST', `/api/posts/${po.d.id}/comments`, { text: `Comentário da Ana ${tag}`, anon: false }); /* caixa do UniRad */
  await api(F.pg, 'POST', '/api/stories', { text: `Status pessoal ${tag}`, bg: 2 });
  const sa = await api(A.pg, 'POST', '/api/stories', { text: `Status da Ana ${tag}`, bg: 1 });
  const cv = (await api(A.pg, 'POST', '/api/chats', { userId: F.me.id })).d;
  await api(A.pg, 'POST', `/api/chats/${cv.id}/messages`, { text: `Oi pessoal ${tag}` });
  try { sql('DELETE FROM pw_log'); } catch {}
  await api(A.pg, 'POST', '/api/feedback', { kind: 'sugestao', text: `Sugestão da Ana ${tag}` });
  const meF = (await api(F.pg, 'GET', '/api/me')).d.user;
  check('dados prontos (aviso pessoal, caixa do UniRad, conversa não lida)', po.s === 201 && pa.s === 201 && sa.s === 201 && meF.unread > 0 && meF.ofcUnread > 0 && meF.dms > 0, `${meF.unread} ${meF.ofcUnread} ${meF.dms}`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const stF = await F.c.storageState();

  /* ---- celular, fundador com o modo ligado ---- */
  const M = await abre(stF, devices['iPhone 13'], true);
  const pg = M.pg;
  const sb = await pg.evaluate((tag) => { const it = document.querySelector('.stbar .stitem'); const names = [...document.querySelectorAll('.stbar .stname')].map((e) => e.textContent); return { logo: !!(it && it.querySelector('.avofc')), nome: it ? it.querySelector('.stname').textContent : '', names, unirad2: names.filter((x) => /UniRad/.test(x)).length }; }, tag);
  check('1) bolinha "Seu status" com a logo do UniRad', sb.logo && sb.nome === 'Seu status', JSON.stringify(sb));
  check('1) sem o UniRad repetido na barra de status', sb.unirad2 === 0, sb.names.join(','));
  await pg.click('.stbar .stitem [data-action="new-story"]'); await sleep(900);
  await pg.click('[data-action="sn-mode"][data-v="texto"]'); await sleep(400);
  check('1) status novo: "Como UniRad", sem a escolha Eu / UniRad', !!(await pg.$('.sn-asofc')) && !(await pg.$('.sn-who')));
  await pg.fill('#sntext', `Status como UniRad ${tag}`); await pg.click('[data-action="sn-pub"]'); await sleep(2000);
  const so = rows(`SELECT user_id, anon FROM stories WHERE text = 'Status como UniRad ${tag}'`)[0] || {};
  check('1) status publicado em nome do UniRad', so.user_id === 'unirad' && so.anon === 0, JSON.stringify(so));
  await pg.goto(B + '/'); await sleep(2500);
  check('1) status pessoal escondido no modo', !(await pg.$('.stbar [aria-label="Ver seu status"]')) && !!(await pg.$('.stbar [aria-label="Ver status do UniRad"]')));
  check('2) caixa de publicar com a logo do UniRad', !!(await pg.$('.composer .avofc')));
  await pg.click('.composer [data-action="new-post"]'); await sleep(900);
  check('2) "Publicar como UniRad" já marcado', await pg.evaluate(() => !!(document.getElementById('ofcChk') || {}).checked));
  await pg.keyboard.press('Escape'); await pg.goto(B + '/'); await sleep(2500);
  /* 4) sininho */
  const bell = await pg.evaluate(() => { const b = document.getElementById('bbadge'); return b && !b.hidden ? b.textContent : ''; });
  check('4) sininho com o modo ligado: só o número do UniRad', bell === (meF.ofcUnread > 9 ? '9+' : String(meF.ofcUnread)), `${bell} (UniRad ${meF.ofcUnread}, pessoal ${meF.unread})`);
  /* 3) mensagens */
  check('3) número de não lidas pessoais escondido no avião', !(await vis(pg, '#dmbadge')));
  await pg.click('.top [data-action="open-inbox"]'); await sleep(1500);
  const om = await pg.evaluate(() => ({ t: document.body.innerText, fb: !!document.querySelector('[data-action="ofc-fb"]') }));
  check('3) conversas pessoais escondidas', !new RegExp(`Oi pessoal ${tag}`).test(om.t));
  await pg.click('[data-action="ofc-fb"]').catch(() => {}); await sleep(1200);
  const omf = await pg.evaluate(() => (document.getElementById('gsheet') || {}).textContent || '');
  check('3) avião abre "Mensagens do UniRad" com o "Fale com o UniRad"', /Mensagens do UniRad/.test(om.t) && om.fb && new RegExp(`Sugestão da Ana ${tag}`).test(omf), omf.slice(0, 80));
  const fid = (rows(`SELECT id FROM feedback WHERE text = 'Sugestão da Ana ${tag}'`)[0] || {}).id;
  await pg.click(`[data-action="adm-fbdone"][data-id="${fid}"]`); await sleep(1000);
  check('3) "Resolvido" marca a mensagem', n1(`SELECT done AS n FROM feedback WHERE id = '${fid}'`) === 1 && !new RegExp(`Sugestão da Ana ${tag}`).test(await pg.textContent('#gsheet')));
  await pg.keyboard.press('Escape'); await pg.goto(B + '/'); await sleep(2000);
  const convs0 = n1(`SELECT COUNT(*) AS n FROM convs WHERE (user_a = '${F.me.id}' OR user_b = '${F.me.id}')`);
  await aperta(pg, 'chat-with', C.me.id);
  await sleep(1200);
  check('3) "Mensagem" no perfil de alguém: conversa como UniRad, nada pela conta pessoal', n1(`SELECT COUNT(*) AS n FROM convs WHERE (user_a = '${F.me.id}' OR user_b = '${F.me.id}')`) === convs0 && n1(`SELECT COUNT(*) AS n FROM convs WHERE (user_a = 'unirad' AND user_b = '${C.me.id}') OR (user_b = 'unirad' AND user_a = '${C.me.id}')`) === 1);
  await pg.goto(B + '/'); await sleep(2000);
  /* 5) seguir e ações pessoais */
  await aperta(pg, 'follow', C.me.id);
  check('5) seguir: "Saia do modo para seguir." e nada gravado', (await toastTxt(pg)) === 'Saia do modo para seguir.' && n1(`SELECT COUNT(*) AS n FROM follows WHERE follower_id = '${F.me.id}' AND followee_id = '${C.me.id}'`) === 0);
  await aperta(pg, 'repost', pa.d.id);
  check('5) repostar: aviso e nada gravado', (await toastTxt(pg)) === 'Saia do modo UniRad para fazer isso.' && n1(`SELECT COUNT(*) AS n FROM reposts WHERE user_id = '${F.me.id}'`) === 0);
  for (const a of ['new-delay', 'pick-place', 'new-demand', 'comm-new', 'comm-join', 'ev-new', 'ev-going']) {
    await aperta(pg, a, 'x');
    const t = await toastTxt(pg);
    check(`5) ação "${a}": "Saia do modo UniRad para fazer isso."`, t === 'Saia do modo UniRad para fazer isso.' && !(await pg.evaluate(() => !!document.querySelector('.overlay .sheet form'))), t);
  }
  await pg.locator('[data-action="tab"][data-t="atrasos"]:visible').first().click(); await sleep(1500);
  check('5) leitura continua: aba Atrasos abre', /Atrasos|atraso/i.test(await pg.textContent('main')));
  await pg.locator('[data-action="tab"][data-t="inicio"]:visible').first().click(); await sleep(1500);
  /* 6) ver status sem gravar a visita */
  const idxAna = await pg.evaluate((tag) => [...document.querySelectorAll('.stbar [data-action="st-open"]')].find((b) => /Ana/.test(b.getAttribute('aria-label') || '')).dataset.g, tag);
  await pg.click(`.stbar [data-action="st-open"][data-g="${idxAna}"]`); await sleep(1500);
  check('6) modo ligado: o status da Ana abre', /Status da Ana/.test(await pg.evaluate(() => document.body.textContent)));
  check('6) nenhuma linha em "quem viu" para o fundador', n1(`SELECT COUNT(*) AS n FROM story_views WHERE story_id = '${sa.d.id}' AND user_id = '${F.me.id}'`) === 0);
  await pg.keyboard.press('Escape'); await sleep(500);
  check('celular: sem estouro', !(await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  check('celular (modo ligado): sem erro de JS', M.errs.length === 0, M.errs.join(' | '));
  /* sair do modo: tudo pessoal de novo */
  await pg.goto(B + '/'); await sleep(2000);
  await pg.click('.atubar [data-action="atu-off"]'); await sleep(1500);
  const off = await pg.evaluate(() => { const b = document.getElementById('bbadge'); const d = document.getElementById('dmbadge'); return { bell: b && !b.hidden ? b.textContent : '', dm: d && !d.hidden ? d.textContent : '', logo: !!document.querySelector('.stbar .stitem:first-child .avofc'), cmp: !!document.querySelector('.composer .avofc') }; });
  const meF2 = (await api(F.pg, 'GET', '/api/me')).d.user;
  check('4) ao sair: o sininho volta a ser o pessoal', off.bell === String(meF2.unread > 9 ? '9+' : meF2.unread), `${off.bell} (pessoal ${meF2.unread})`);
  check('ao sair: avião com as não lidas pessoais, status e caixa de publicar pessoais', off.dm !== '' && !off.logo && !off.cmp, JSON.stringify(off));
  await pg.click('.top [data-action="open-inbox"]'); await sleep(1800);
  check('ao sair: avião abre as conversas pessoais', (await pg.$$('.chrow')).length >= 1);
  await M.c.close();

  /* ---- computador, modo ligado ---- */
  const D = await abre(stF, { viewport: { width: 1280, height: 800 } }, true);
  await sleep(1500);
  const dk = await D.pg.evaluate(() => ({ me: (document.querySelector('.nav .navme b') || {}).textContent, col: (document.querySelector('.rcol') || {}).textContent || '', dm: (document.querySelector('#dmbadge2:not([hidden])') || {}).textContent || '' }));
  const dmsD = (await api(D.pg, 'GET', '/api/me')).d.user;
  check('7) computador: cartão de baixo com "UniRad"', dk.me === 'UniRad', dk.me);
  check('7) computador: coluna da direita sem "Colegas que você pode conhecer"', dk.col && !/Colegas que você pode conhecer/.test(dk.col), dk.col.slice(0, 60));
  check('7) computador: número do avião é o do UniRad, não o pessoal', dk.dm === (dmsD.ofcDms ? String(dmsD.ofcDms > 9 ? '9+' : dmsD.ofcDms) : ''), `${dk.dm} (UniRad ${dmsD.ofcDms}, pessoal ${dmsD.dms})`);
  await D.pg.click('.nav [data-action="open-inbox"]'); await sleep(1500);
  const dkt = await D.pg.evaluate(() => document.body.innerText);
  check('7) computador: "Mensagens" abre as Mensagens do UniRad, sem as pessoais', /Mensagens do UniRad/.test(dkt) && !new RegExp(`Oi pessoal ${tag}`).test(dkt), dkt.slice(0, 80));
  check('7) computador: sem estouro e sem erro de JS', !(await D.pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && D.errs.length === 0, D.errs.join(' | '));
  await D.c.close();

  /* ---- fora do modo, a visita ao status grava como hoje ---- */
  const O = await abre(stF, devices['iPhone 13'], false);
  const ia = await O.pg.evaluate(() => { const b = [...document.querySelectorAll('.stbar [data-action="st-open"]')].find((x) => /Ana/.test(x.getAttribute('aria-label') || '')); return b ? b.dataset.g : null; });
  if (ia !== null) { await O.pg.click(`.stbar [data-action="st-open"][data-g="${ia}"]`); await sleep(1800); }
  check('6) fora do modo: ver o status grava a visita, como hoje', n1(`SELECT COUNT(*) AS n FROM story_views WHERE story_id = '${sa.d.id}' AND user_id = '${F.me.id}'`) === 1);
  await O.c.close();

  /* ---- 8) pessoa comum, mesmo forçando o modo ---- */
  const P = await abre(await C.c.storageState(), devices['iPhone 13'], true);
  const pv = await P.pg.evaluate(() => ({ logo: !!document.querySelector('.stbar .stitem:first-child .avofc, .composer .avofc'), faixa: !!document.querySelector('.atubar') }));
  check('8) pessoa comum: status e caixa de publicar pessoais, sem faixa', !pv.logo && !pv.faixa, JSON.stringify(pv));
  await aperta(P.pg, 'view-user', A.me.id); await sleep(2500); await P.pg.evaluate(() => { const b = document.getElementById('ufollow'); if (b) b.click(); }); await sleep(1500);
  check('8) pessoa comum: seguir funciona', n1(`SELECT COUNT(*) AS n FROM follows WHERE follower_id = '${C.me.id}' AND followee_id = '${A.me.id}'`) === 1);
  await P.pg.goto(B + '/'); await sleep(2500); await P.pg.click('.top [data-action="open-inbox"]'); await sleep(1500);
  check('8) pessoa comum: avião abre as conversas', !/Mensagens do UniRad/.test(await P.pg.evaluate(() => document.body.textContent)) && (await P.pg.$('.chrow, [data-action="chat-new"]')) !== null);
  check('8) pessoa comum: sem erro de JS', P.errs.length === 0, P.errs.join(' | '));
  await P.c.close();

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
