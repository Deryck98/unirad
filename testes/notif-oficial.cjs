/* Notificações das publicações oficiais (pedido de 08/12/2026).
   1) Aviso fixo do Início: notificação para TODOS os usuários ativos, inclusive quem publicou; push para quem ativou;
      tocar leva ao topo do Início (sem faixa fixa desde o Pacote A, dez/2026). Aviso novo troca o anterior ainda não lido.
   2) Novidade do UniRad: notificação para todos (inclusive quem publicou) + push; tocar abre o post.
   3) Notícia e posts programados: só para quem segue o UniRad.
   4) No máximo 1 notificação oficial por pessoa a cada 24 h (o aviso fixo fica fora): a mesma linha é atualizada,
      sem novo push; a Novidade tem prioridade (um post comum depois dela só soma na contagem).
   5) Sem duplicar: editar o post não avisa de novo. Status oficial não avisa. Conta suspensa não recebe.
   6) Na lista: "UniRad" com o selo verde.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/notif-oficial.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const http = require('http');
const crypto = require('crypto');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const num = (q) => Number((sql(q).match(/"n":\s*(\d+)/) || [])[1]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
(async () => {
  /* "celular" de teste: recebe os alertas (push) do servidor local e conta por pessoa */
  const pushes = {};
  const srv = http.createServer((req, res) => { const who = req.url.split('/').pop(); pushes[who] = (pushes[who] || 0) + 1; req.resume(); res.writeHead(201); res.end(); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const PP = srv.address().port;
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, { segue = true, push = false } = {}) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); pg.setDefaultTimeout(5000); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `no${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    const st = await api(pg, 'GET', '/api/users/unirad');
    const segueJa = st.d && st.d.user && st.d.user.state === 'ok';
    if (segueJa !== segue) await api(pg, 'POST', '/api/users/unirad/follow');
    if (push) { const e = crypto.createECDH('prime256v1'); e.generateKeys(); sql(`INSERT INTO push_subs (endpoint, user_id, p256dh, auth, created_at) VALUES ('http://127.0.0.1:${PP}/p/${me.id}', '${me.id}', '${b64u(e.getPublicKey())}', '${b64u(crypto.randomBytes(16))}', ${Date.now()})`); }
    await api(pg, 'POST', '/api/notifications/read');
    return { c, pg, me };
  };
  const lista = async (X) => ((await api(X.pg, 'GET', '/api/notifications')).d.items || []);
  const ofc = async (X) => (await lista(X)).filter((x) => ['announce', 'official', 'novidade'].includes(x.type));

  const F = await conta('Fundadora Notif', { push: true }); sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const S = await conta('Sofia Segue', { segue: true, push: true });
  const N = await conta('Nao Segue', { segue: false, push: true });
  const X = await conta('Suspensa Conta', { segue: true }); sql(`UPDATE users SET suspended = 1 WHERE id = '${X.me.id}'`);
  const espera = async () => { await sleep(2500); };

  /* ---------- 1. aviso fixo ---------- */
  try {
    for (const k of Object.keys(pushes)) delete pushes[k];
    await api(F.pg, 'POST', '/api/announcement', { text: `Aviso ${tag}: atualize o app e confira seu perfil.` }); await espera();
    const fa = (await ofc(F)).filter((x) => x.type === 'announce'), sa = (await ofc(S)).filter((x) => x.type === 'announce'), na = (await ofc(N)).filter((x) => x.type === 'announce');
    check('aviso fixo: quem publicou também recebe a notificação', fa.length === 1 && fa[0].snippet.includes(tag), JSON.stringify(fa.map((x) => x.snippet)));
    check('aviso fixo: quem segue e quem não segue recebem', sa.length === 1 && na.length === 1);
    check('aviso fixo: conta suspensa não recebe', num(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${X.me.id}' AND type = 'announce'`) === 0);
    check('aviso fixo: push para quem ativou (fundador, quem segue e quem não segue)', pushes[F.me.id] === 1 && pushes[S.me.id] === 1 && pushes[N.me.id] === 1, JSON.stringify(pushes));
    await api(F.pg, 'POST', '/api/announcement', { text: `Segundo aviso ${tag}.` }); await espera();
    const sa2 = (await ofc(S)).filter((x) => x.type === 'announce');
    check('aviso novo troca o anterior ainda não lido (não acumula)', sa2.length === 1 && sa2[0].snippet.startsWith('Segundo aviso'), JSON.stringify(sa2.map((x) => x.snippet)));
    /* na tela: "UniRad" com selo; tocar leva ao topo do Início e o aviso pisca */
    await S.pg.goto(B + '/'); await sleep(3500);
    await S.pg.evaluate(() => window.scrollTo(0, 600)); await sleep(300);
    await S.pg.evaluate(() => document.querySelector('[data-action=open-notifs]').click()); await sleep(1800);
    const row = await S.pg.evaluate(() => { const r = [...document.querySelectorAll('.nrow')].find((x) => x.textContent.includes('Segundo aviso')); return r ? { uni: !!r.querySelector('.nofc .ochk') && r.querySelector('.nofc').textContent.includes('UniRad'), btn: !!r.querySelector('[data-action="notif-aviso"]') } : null; });
    check('lista: "UniRad" com o selo verde e a linha do aviso é tocável', !!row && row.uni && row.btn, JSON.stringify(row));
    await S.pg.locator('[data-action="notif-aviso"]').first().tap(); await sleep(1200);
    const fim = await S.pg.evaluate(() => ({ modal: !!document.querySelector('#gsheet'), y: Math.round(window.scrollY), faixa: !!document.querySelector('.annc'), inicio: !!document.querySelector('[data-action="tab"][data-t="inicio"].on') }));
    /* Pacote A (dez/2026): não existe mais faixa fixa no topo; o texto do aviso antigo fica na própria notificação */
    check('tocar no aviso antigo: fecha a lista e vai ao topo do Início, sem faixa fixa', !fim.modal && fim.y < 5 && !fim.faixa && fim.inicio, JSON.stringify(fim));
  } catch (e) { check('aviso fixo: parou com erro', false, String(e.message).split('\n')[0]); }

  /* ---------- 2 a 5. posts oficiais ---------- */
  try {
    for (const X2 of [F, S, N]) await api(X2.pg, 'POST', '/api/notifications/read');
    sql(`UPDATE notifications SET created_at = created_at - 90000000 WHERE type IN ('official', 'novidade') AND user_id IN ('${F.me.id}', '${S.me.id}', '${N.me.id}')`); /* local: começa um dia novo */
    for (const k of Object.keys(pushes)) delete pushes[k];
    const nv = await api(F.pg, 'POST', '/api/posts', { cat: 'novidade', scope: 'brasil', anon: false, official: true, text: `Novidade ${tag}: foto nas conversas.` }); await espera();
    const fN = (await ofc(F)).filter((x) => x.type === 'novidade' && x.ref === nv.d.id), nN = (await ofc(N)).filter((x) => x.type === 'novidade' && x.ref === nv.d.id), sN = (await ofc(S)).filter((x) => x.type === 'novidade' && x.ref === nv.d.id);
    check('Novidade: todos recebem (quem publicou, quem segue e quem não segue)', fN.length === 1 && nN.length === 1 && sN.length === 1, `${fN.length}/${sN.length}/${nN.length}`);
    check('Novidade: push para todos que ativaram', pushes[F.me.id] === 1 && pushes[S.me.id] === 1 && pushes[N.me.id] === 1, JSON.stringify(pushes));
    check('Novidade: conta suspensa não recebe', num(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${X.me.id}' AND type IN ('novidade', 'official')`) === 0);
    /* post comum (notícia) no mesmo dia: soma na mesma linha, sem push; a Novidade continua sendo o destino */
    const pc = await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Notícia ${tag}: post comum do UniRad.` }); await espera();
    const sO = await ofc(S); const sRow = sO.filter((x) => x.type === 'novidade' || x.type === 'official');
    check('limite de 1 por dia: quem segue fica com 1 linha só, "O UniRad fez 2 novas publicações"', sRow.length === 1 && sRow[0].n === 2 && /2 novas publicações/.test(sRow[0].text), JSON.stringify(sRow.map((x) => [x.type, x.n, x.text])));
    check('a Novidade tem prioridade: o toque continua abrindo a Novidade', sRow.length === 1 && sRow[0].ref === nv.d.id);
    check('sem novo push no mesmo dia', pushes[S.me.id] === 1, JSON.stringify(pushes));
    const nO = (await ofc(N)).filter((x) => x.type !== 'announce');
    check('Notícia: quem não segue o UniRad não recebe', nO.length === 1 && nO[0].n === 1 && nO[0].ref === nv.d.id, JSON.stringify(nO.map((x) => [x.type, x.n])));
    /* editar o post não avisa de novo */
    await api(F.pg, 'PATCH', `/api/posts/${pc.d.id}`, { text: `Notícia ${tag}: texto editado.` }); await espera();
    const sE = (await ofc(S)).filter((x) => x.type !== 'announce');
    check('editar o post não gera notificação nova', sE.length === 1 && sE[0].n === 2, JSON.stringify(sE.map((x) => [x.type, x.n])));
    /* dia seguinte: post comum para quem segue volta a avisar (com push) */
    sql(`UPDATE notifications SET created_at = created_at - 90000000 WHERE type IN ('official', 'novidade') AND user_id IN ('${F.me.id}', '${S.me.id}', '${N.me.id}')`);
    const p2 = await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Notícia do dia seguinte ${tag}.` }); await espera();
    const sD = (await ofc(S)).filter((x) => x.ref === p2.d.id);
    check('no dia seguinte, Notícia avisa quem segue, com push', sD.length === 1 && sD[0].type === 'official' && pushes[S.me.id] === 2, JSON.stringify(pushes));
    check('no dia seguinte, Notícia não avisa quem não segue', !(await ofc(N)).some((x) => x.ref === p2.d.id) && (pushes[N.me.id] || 0) === 1);
    /* tocar na Novidade abre o post */
    await N.pg.goto(B + '/'); await sleep(3500);
    await N.pg.evaluate(() => document.querySelector('[data-action=open-notifs]').click()); await sleep(1800);
    await N.pg.evaluate((id) => { const b = document.querySelector(`.nrow [data-action="st-post"][data-id="${id}"]`); if (b) b.click(); }, nv.d.id); await sleep(1800);
    const aberto = await N.pg.evaluate((tg) => document.body.innerText.includes(`Novidade ${tg}: foto nas conversas.`) && !!document.querySelector('.pview, [aria-label="Publicação"], .pv'), tag);
    check('tocar na Novidade abre o post', aberto);
  } catch (e) { check('posts oficiais: parou com erro', false, String(e.message).split('\n')[0]); }

  /* ---------- status oficial não avisa ---------- */
  try {
    const antes = num(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${S.me.id}'`);
    const k = await F.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 400; c.getContext('2d').fillRect(0, 0, 400, 400); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8)); const r = await fetch('/api/upload?w=400&h=400', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }).catch(() => null);
    const st = await api(F.pg, 'POST', '/api/stories', { asOfc: true, text: `Status oficial ${tag}`, bg: 1, image: k || undefined }); await espera();
    check('status oficial não gera notificação', st.s === 201 && num(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${S.me.id}'`) === antes, String(st.s));
  } catch (e) { check('status: parou com erro', false, String(e.message).split('\n')[0]); }

  sql(`UPDATE users SET is_admin = 0 WHERE id = '${F.me.id}'`); sql(`UPDATE users SET suspended = 0 WHERE id = '${X.me.id}'`);
  sql(`DELETE FROM push_subs WHERE endpoint LIKE 'http://127.0.0.1:${PP}/%'`);
  await br.close(); srv.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
