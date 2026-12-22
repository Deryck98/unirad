/* PR 7b: votar na enquete do status, resultados do dono, aviso de marcação e hora do status anônimo.
   Servidor: voto um por pessoa (pode trocar); recusa status vencido ou apagado, dono votando, quem não pode ver (perfil
   privado sem pedido aprovado, bloqueio nos dois sentidos, anônimo de outra região) e excesso de votos por minuto; quem não
   é dono recebe só porcentagens (nunca nomes nem contagem) e só depois de votar; o dono recebe quem votou em quê; votos
   somem com o status. Marcação: aviso "Fulano marcou você num status"; anônimo sem quem marcou; sem aviso com bloqueio.
   Status anônimo de outra pessoa: só a hora cheia ("há menos de 1 h"), sem o minuto exato.
   Tela (toque de verdade, 390 e 360 px, claro e escuro): tocar numa opção vota, mostra as porcentagens e o status não passa;
   trocar o voto; o dono vê as porcentagens e, deslizando para cima, "Votantes"; o aviso aparece no sino e abre o status.
   Uso: node testes/status-votos.cjs (servidor local ligado; CAPTURA=1 salva em previas/status-votos) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const sqlJ = (q) => JSON.parse(sql(q))[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* nomes inventados */
const NOMES = ['Bruna Teles', 'Davi Rocha', 'Elisa Prado', 'Fábio Nunes', 'Gil Barros', 'Hugo Sales', 'Íris Campos'];

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v257 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 257);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region = 5) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `svt${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const AUT = await conta('Bruna Teles'), V1 = await conta('Davi Rocha'), V2 = await conta('Elisa Prado'), BLQ = await conta('Fábio Nunes'), FORA = await conta('Gil Barros', 7), PRIV = await conta('Hugo Sales'), ANO = await conta('Íris Campos');
  await api(V1.pg, 'POST', `/api/users/${AUT.id}/follow`); await api(AUT.pg, 'POST', `/api/users/${V1.id}/follow`);
  await api(AUT.pg, 'POST', `/api/users/${BLQ.id}/block`);
  sql(`UPDATE users SET is_private = 1 WHERE id = '${PRIV.id}'`);
  const foto = (pg) => pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = '#2c6e49'; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#ffd166'; x.fillRect(160, 300, 400, 300); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  const enq = (q) => ({ w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', x: 0, y: 0.1, s: 1, r: 0, q, ops: ['Sim', 'Não'] }] });
  const s1 = await api(AUT.pg, 'POST', '/api/stories', { image: await foto(AUT.pg), bg: 0, stickers: { ...enq('Plantão no domingo?'), men: [V1.id, BLQ.id, PRIV.id, FORA.id] } });
  const sp = await api(PRIV.pg, 'POST', '/api/stories', { image: await foto(PRIV.pg), bg: 0, stickers: enq('Perfil fechado?') });
  const sa = await api(ANO.pg, 'POST', '/api/stories', { image: await foto(ANO.pg), bg: 0, anon: true, stickers: { ...enq('Anônimo pergunta?'), men: [V1.id, FORA.id] } });
  check('status de teste publicados', s1.s === 201 && sp.s === 201 && sa.s === 201, [s1.tx, sp.tx, sa.tx].join(' | ').slice(0, 200));
  const S1 = s1.d.id, SP = sp.d.id, SA = sa.d.id;
  sql(`UPDATE stories SET created_at = created_at - 1800000 WHERE id = '${SA}'`); /* anônimo publicado há 30 min */

  /* ---- servidor ---- */
  let r = await api(V2.pg, 'GET', `/api/stories/${S1}/votes`);
  check('antes de votar: sem voto, sem nomes e sem contagem por opção (porcentagens e total só para a conta imediata; a tela não mostra)', r.s === 200 && r.d.my === null && !r.d.voters && !('n' in r.d), r.tx);
  r = await api(V2.pg, 'POST', `/api/stories/${S1}/vote`, { opt: 0 });
  check('quem pode ver vota e recebe só porcentagens e o total (sem nomes nem contagem por opção)', r.s === 200 && r.d.my === 0 && JSON.stringify(r.d.pct) === '[100,0]' && !('n' in r.d) && !('voters' in r.d), r.tx);
  r = await api(V1.pg, 'POST', `/api/stories/${S1}/vote`, { opt: 1 });
  check('segundo voto: 50% e 50%', r.s === 200 && JSON.stringify(r.d.pct) === '[50,50]', r.tx);
  r = await api(V2.pg, 'POST', `/api/stories/${S1}/vote`, { opt: 1 });
  check('trocar o voto: continua um voto por pessoa (0% e 100%)', r.s === 200 && JSON.stringify(r.d.pct) === '[0,100]' && sqlJ(`SELECT COUNT(*) AS n FROM story_votes WHERE story_id = '${S1}'`)[0].n === 2, r.tx);
  r = await api(V2.pg, 'GET', `/api/stories/${S1}/votes`);
  check('quem votou vê só o próprio voto e as porcentagens', r.s === 200 && r.d.my === 1 && JSON.stringify(r.d.pct) === '[0,100]' && !r.tx.includes('Davi') && !r.d.voters, r.tx);
  r = await api(AUT.pg, 'GET', `/api/stories/${S1}/votes`);
  check('o dono vê porcentagens, contagem e quem votou em quê', r.s === 200 && r.d.total === 2 && r.d.voters.length === 2 && r.d.voters.every((v) => v.opt === 1) && r.d.voters.some((v) => v.name === 'Davi Rocha'), r.tx);
  r = await api(AUT.pg, 'POST', `/api/stories/${S1}/vote`, { opt: 0 });
  check('o dono não vota', r.s === 403, r.tx);
  r = await api(V2.pg, 'POST', `/api/stories/${S1}/vote`, { opt: 5 });
  check('opção que não existe: recusada', r.s === 400, r.tx);
  r = await api(BLQ.pg, 'POST', `/api/stories/${S1}/vote`, { opt: 0 });
  const r2 = await api(BLQ.pg, 'GET', `/api/stories/${S1}/votes`);
  check('bloqueado pelo dono não vota nem vê resultado', r.s === 404 && r2.s === 404, r.tx + r2.tx);
  r = await api(V1.pg, 'POST', `/api/stories/${SP}/vote`, { opt: 0 });
  check('perfil privado: quem não segue (aprovado) não vota', r.s === 404, r.tx);
  r = await api(FORA.pg, 'POST', `/api/stories/${SA}/vote`, { opt: 0 });
  check('anônimo: quem é de outra região (não vê) não vota', r.s === 404, r.tx);
  r = await api(V1.pg, 'POST', `/api/stories/${SA}/vote`, { opt: 0 });
  check('anônimo: quem é da região vota e a resposta não revela quem publicou', r.s === 200 && !r.tx.includes(ANO.id) && !r.tx.includes('Íris'), r.tx);
  r = await api(ANO.pg, 'GET', `/api/stories/${SA}/votes`);
  check('anônimo: quem publicou vê os votantes', r.s === 200 && r.d.voters.length === 1 && r.d.voters[0].name === 'Davi Rocha', r.tx);
  /* hora do anônimo */
  let L = (await api(V1.pg, 'GET', '/api/stories')).d, an = L.groups.find((g) => g.anon), sta = an && an.stories.find((x) => x.id === SA);
  const cri = sqlJ(`SELECT created_at FROM stories WHERE id = '${SA}'`)[0].created_at;
  check('status anônimo de outra pessoa: só a hora cheia (sem o minuto exato)', sta && sta.ta === 1 && sta.t % 3600000 === 0 && sta.t <= cri && cri - sta.t < 3600000 && !JSON.stringify(an).includes(ANO.id), JSON.stringify(sta));
  const mineA = (await api(ANO.pg, 'GET', '/api/stories')).d.mine.stories.find((x) => x.id === SA);
  check('quem publicou o anônimo vê a hora exata do próprio status', mineA && mineA.t === cri && !mineA.ta, JSON.stringify(mineA));
  const s1v = L.groups.find((g) => g.userId === AUT.id).stories.find((x) => x.id === S1);
  check('a lista de status traz o meu voto (para mostrar as porcentagens ao abrir)', s1v && s1v.myVote === 1, JSON.stringify(s1v));
  /* marcação */
  const nV1 = (await api(V1.pg, 'GET', '/api/notifications?full=1')).d.items.filter((n) => n.type === 'stmention');
  const nomeado = nV1.find((n) => n.ref === S1), anonN = nV1.find((n) => n.ref === SA);
  check('marcado recebe "Fulano marcou você num status"', nomeado && nomeado.text === 'Bruna Teles marcou você num status' && nomeado.actorId === AUT.id, JSON.stringify(nomeado));
  check('marcado num status anônimo: o aviso não mostra quem marcou (nem a hora exata)', anonN && anonN.text === 'Marcaram você num status anônimo' && !anonN.actorId && !anonN.who && anonN.ta === 1 && !JSON.stringify(anonN).includes(ANO.id), JSON.stringify(anonN));
  const nB = (await api(BLQ.pg, 'GET', '/api/notifications?full=1')).d.items.filter((n) => n.type === 'stmention');
  check('sem aviso quando quem marcou bloqueou o marcado', !nB.length, JSON.stringify(nB));
  const nF = (await api(FORA.pg, 'GET', '/api/notifications?full=1')).d.items.filter((n) => n.type === 'stmention');
  check('aviso só para quem pode ver o status (perfil público: sim; anônimo de outra região: não)', nF.length === 1 && nF[0].ref === S1, JSON.stringify(nF));
  /* limite por minuto */
  let lim = null; for (let i = 0; i < 25; i++) { const x = await api(V1.pg, 'POST', `/api/stories/${S1}/vote`, { opt: i % 2 }); if (x.s === 429) { lim = i; break; } }
  check('muitos votos seguidos: o servidor limita (no máximo 20 por minuto)', lim !== null && lim <= 20, String(lim));
  /* vencido e apagado */
  const s3 = await api(AUT.pg, 'POST', '/api/stories', { image: await foto(AUT.pg), bg: 0, stickers: enq('Vai vencer?') });
  await api(V2.pg, 'POST', `/api/stories/${s3.d.id}/vote`, { opt: 0 });
  sql(`UPDATE stories SET created_at = created_at - 90000000 WHERE id = '${s3.d.id}'`);
  r = await api(V2.pg, 'POST', `/api/stories/${s3.d.id}/vote`, { opt: 1 });
  check('status vencido: voto recusado', r.s === 404, r.tx);
  const s4 = await api(AUT.pg, 'POST', '/api/stories', { image: await foto(AUT.pg), bg: 0, stickers: enq('Vai sumir?') });
  await api(V2.pg, 'POST', `/api/stories/${s4.d.id}/vote`, { opt: 0 });
  await api(AUT.pg, 'DELETE', `/api/stories/${s4.d.id}`);
  r = await api(V2.pg, 'POST', `/api/stories/${s4.d.id}/vote`, { opt: 1 });
  check('status apagado: voto recusado e os votos dele somem', r.s === 404 && sqlJ(`SELECT COUNT(*) AS n FROM story_votes WHERE story_id = '${s4.d.id}'`)[0].n === 0, r.tx);
  await fetch(B + '/__scheduled?cron=0+3+*+*+*').catch(() => {}); await sleep(1500);
  check('status vencido apagado na limpeza: os votos dele somem', sqlJ(`SELECT COUNT(*) AS n FROM story_votes WHERE story_id = '${s3.d.id}'`)[0].n === 0);

  /* ---- tela ---- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-votos'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  for (const [n, W, H, tema] of TELAS) {
    sql(`DELETE FROM story_votes WHERE story_id = '${S1}' AND user_id = '${V2.id}'`);
    const ctx = async (who) => { const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await who.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema); const pg = await c.newPage(); const av = []; pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); }); await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500); return { c, pg, av }; };
    const tapEm = async (pg, sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); };
    /* quem vê (V2: mesma região, sem seguir) */
    const A = await ctx(V2), pg = A.pg;
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Bruna Teles"]', (e) => e.click()); await pg.waitForSelector('#stv .stenq', { timeout: 8000 });
    await pg.evaluate(() => document.getElementById('stv').classList.add('paused')); await sleep(500);
    const vis = () => pg.evaluate(() => ({ ops: [...document.querySelectorAll('#stv .stenq .stvo')].map((b) => ({ tag: b.tagName, eu: b.classList.contains('eu'), pct: b.querySelector('small') && b.querySelector('small').textContent ? b.querySelector('small').textContent : null, bar: b.querySelector('.stvb') ? b.querySelector('.stvb').style.width : null })), id: document.querySelector('#stv [data-cur]') && document.querySelector('#stv .sthead b').textContent, nomes: /Davi Rocha/.test(document.getElementById('stv').innerHTML) }));
    let e = await vis();
    check(`${n}: antes de votar: opções tocáveis, sem porcentagem`, e.ops.length === 2 && e.ops.every((o) => o.tag === 'BUTTON' && o.pct === null), JSON.stringify(e));
    const head0 = e.id;
    await tapEm(pg, '#stv .stenq .stvo[data-o="0"]'); await pg.waitForFunction(() => [...document.querySelectorAll('#stv .stenq .stvo small')].filter((x) => x.textContent).length === 2, null, { timeout: 6000 }).catch(() => {}); await sleep(300);
    e = await vis();
    check(`${n}: tocar em "Sim" vota e mostra as porcentagens (50% e 50%); o status não passa`, e.ops[0].eu && e.ops[0].pct === '50%' && e.ops[1].pct === '50%' && e.ops[0].bar === '50%' && e.id === head0 && !e.nomes, JSON.stringify(e));
    if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, 'votou-390-claro.png') });
    await tapEm(pg, '#stv .stenq .stvo[data-o="1"]'); await pg.waitForFunction(() => { const s = document.querySelector('#stv .stenq .stvo[data-o="1"] small'); return s && s.textContent === '100%'; }, null, { timeout: 6000 }).catch(() => {}); await sleep(200);
    e = await vis();
    check(`${n}: trocar para "Não": 0% e 100%, sem nomes de quem votou`, e.ops[1].eu && !e.ops[0].eu && e.ops[0].pct === '0%' && e.ops[1].pct === '100%' && !e.nomes, JSON.stringify(e));
    check(`${n}: sem erro nem bloqueio de segurança (quem vota)`, !A.av.length, A.av.join(' | '));
    await A.c.close();
    /* o dono */
    const D = await ctx(AUT), pd = D.pg;
    await pd.$eval('.stbar [data-action="st-open"]', (e) => e.click()); await pd.waitForSelector('#stv .stenq', { timeout: 8000 });
    await pd.evaluate(() => document.getElementById('stv').classList.add('paused'));
    await pd.waitForFunction(() => [...document.querySelectorAll('#stv .stenq .stvo small')].filter((x) => x.textContent).length === 2, null, { timeout: 6000 }).catch(() => {});
    e = await pd.evaluate(() => [...document.querySelectorAll('#stv .stenq .stvo')].map((b) => ({ tag: b.tagName, pct: b.querySelector('small') && b.querySelector('small').textContent })));
    check(`${n}: o dono vê as porcentagens ao abrir (sem botão de votar)`, e.length === 2 && e.every((o) => o.tag === 'SPAN') && e[0].pct === '0%' && e[1].pct === '100%', JSON.stringify(e));
    /* deslizar para cima */
    const cv = await pd.$eval('#stcanvas', (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width * 0.15, r.top + r.height * 0.75]; });
    const cdp = await pd.context().newCDPSession(pd);
    const tp = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: cv[0], y }] });
    await tp('touchStart', cv[1]); for (let i = 1; i <= 8; i++) { await tp('touchMove', cv[1] - i * 20); await sleep(16); } await tp('touchEnd'); await sleep(300);
    await pd.waitForFunction(() => /Votantes/.test((document.querySelector('.stpanel') || {}).innerText || '') && document.querySelectorAll('.stpanel .stvt').length >= 2, null, { timeout: 8000 }).catch(() => {});
    e = await pd.evaluate(() => { const p = document.querySelector('.stpanel'); return p ? { txt: p.innerText, rows: [...p.querySelectorAll('.stvt')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()) } : null; });
    check(`${n}: deslizando para cima, o dono vê "Resultados da enquete" (porcentagem e votos) e "Votantes" com quem votou em quê`, e && /Resultados da enquete/.test(e.txt) && /0% · 0 votos/.test(e.txt) && /100% · 2 votos/.test(e.txt) && /Votantes/.test(e.txt) && e.rows.some((x) => /Davi Rocha.*Não/.test(x)) && e.rows.some((x) => /Elisa Prado.*Não/.test(x)), JSON.stringify(e));
    if (CAP && n === '390 escuro') await pd.screenshot({ path: path.join(PREV, 'votantes-dono-390-escuro.png') });
    check(`${n}: sem erro nem bloqueio de segurança (dono)`, !D.av.length, D.av.join(' | '));
    await D.c.close();
    /* o marcado: aviso no sino, e o status anônimo com só a hora cheia */
    if (n === '390 claro' || n === '360 escuro') {
      const M = await ctx(V1), pm = M.pg;
      await tapEm(pm, 'header [data-action="open-notifs"]'); await pm.waitForSelector('.nrow', { timeout: 10000 }); await sleep(600);
      e = await pm.evaluate(() => [...document.querySelectorAll('.nrow')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()).filter((t) => /marc/i.test(t)));
      check(`${n}: no sino: "Bruna Teles marcou você num status" e "Marcaram você num status anônimo"`, e.some((t) => /Bruna Teles marcou você num status/.test(t)) && e.some((t) => /^Marcaram você num status anônimo/.test(t)) && !e.join().includes('Íris'), JSON.stringify(e));
      if (CAP && n === '360 escuro') await pm.screenshot({ path: path.join(PREV, 'aviso-marcacao-360-escuro.png') });
      await tapEm(pm, '.nrow [data-action="notif-story"]'); await pm.waitForSelector('#stv', { timeout: 8000 }).catch(() => {}); await sleep(500);
      e = await pm.evaluate(() => document.querySelector('#stv .sthead') && document.querySelector('#stv .sthead').innerText.replace(/\s+/g, ' '));
      check(`${n}: tocar no aviso abre o status em que foi marcado`, !!e && /(Bruna Teles|Anônimo)/.test(e), String(e));
      await pm.goBack(); await sleep(600);
      if (await pm.$('#stv')) { await pm.$eval('#stv [data-action="close-modal"]', (x) => x.click()); await sleep(400); }
      if (await pm.$('.overlay [data-action="close-modal"]')) { await pm.goBack(); await sleep(500); }
      await pm.goto(B + '/'); await pm.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
      await pm.$eval('.stbar [data-action="st-open"][aria-label="Status de Anônimo"]', (x) => x.click()); await pm.waitForSelector('#stv .sthead', { timeout: 8000 }); await sleep(300);
      e = await pm.$eval('#stv .sthead', (x) => x.innerText.replace(/\s+/g, ' ').trim());
      check(`${n}: status anônimo (há 30 min) mostra "há menos de 1 h", sem o minuto exato`, /Anônimo\s*há (menos de 1 h|1 h)/.test(e) && !/min\b/.test(e), e);
      if (CAP && n === '390 claro') await pm.screenshot({ path: path.join(PREV, 'anonimo-hora-390-claro.png') });
      check(`${n}: sem erro nem bloqueio de segurança (marcado)`, !M.av.length, M.av.join(' | '));
      await M.c.close();
    }
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
