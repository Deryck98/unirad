/* Dois ajustes. Toque de verdade pela tela de toque do navegador.
   1. Pedido para seguir pelo sino: o aviso "pediu para seguir você" tem Aprovar (com a cor do "Seguir de volta" do UniRad) e Recusar
      (contorno) à direita da linha. Aprovar: vira "começou a seguir você" com "Seguir de volta". Recusar: só o resultado.
      Pedido tratado em outra tela: só o resultado, sem botões. Em 390 e 360 px os dois botões cabem (ou empilham) sem
      encolher o texto. iPhone 13 claro e escuro e 360 px.
   2. Status para o Brasil todo: na visão "Brasil todo" aparecem também status com nome de perfis públicos de outras regiões;
      em "Minha região", não. Perfil privado (sem seguir aprovado), bloqueado e anônimo de outra região nunca aparecem.
      Ordem: de quem eu sigo, da minha região, do resto do Brasil.
   Uso: node testes/sino-pedido-status-brasil.cjs (servidor local ligado; CAPTURA=1 salva em previas/sino-pedido-status-brasil) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const linhas = (q) => JSON.parse(sql(q))[0].results;
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* nomes inventados */
const NOMES = ['Helena Duarte', 'Otávio Reis', 'Bruna Sales', 'Igor Peixoto', 'Paula Nunes', 'Renan Lobo', 'Sílvia Mota', 'Tiago Assis', 'Vera Campos', 'Davi Falcão', 'Elisa Rocha', 'Fábio Prates', 'Gisele Lima', 'Hugo Barros', 'Iara Fontes', 'Júlio Tavares'];

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v254 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 254);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  /* banco local: tira os status das contas de rodadas anteriores deste teste (mesmos nomes inventados) */
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region = 5) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `spb${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'sino-pedido-status-brasil'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const pagina = async (P, tema, opt) => {
    const c = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const avisos = [];
    pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) avisos.push(m.text().slice(0, 140)); });
    pg.on('pageerror', (e) => avisos.push(String(e)));
    const tap = async (sel) => { await pg.$eval(sel, (x) => x.scrollIntoView({ block: 'center' })); await sleep(150); const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(700); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    return { c, pg, avisos, tap };
  };

  /* ---------- 1. pedido para seguir pelo sino ---------- */
  const DONO = await conta('Helena Duarte');
  sql(`UPDATE users SET is_private = 1 WHERE id = '${DONO.id}'`);
  const JA_OK = await conta('Otávio Reis'), JA_NAO = await conta('Bruna Sales');
  for (const x of [JA_OK, JA_NAO]) await api(x.pg, 'POST', `/api/users/${DONO.id}/follow`);
  /* tratados em outra tela (Perfil › Seguidores e seguindo › Pedidos): só o resultado no aviso */
  await api(DONO.pg, 'POST', `/api/follow-requests/${JA_OK.id}`, { action: 'approve' });
  await api(DONO.pg, 'POST', `/api/follow-requests/${JA_NAO.id}`, { action: 'decline' });
  const TELAS = [['iPhone 13 claro', 'claro', devices['iPhone 13']], ['iPhone 13 escuro', 'escuro', devices['iPhone 13']], ['360 px claro', 'claro', { ...devices['iPhone 13'], viewport: { width: 360, height: 780 }, screen: { width: 360, height: 780 } }]];
  const ped = ['Igor Peixoto', 'Paula Nunes', 'Renan Lobo', 'Sílvia Mota', 'Tiago Assis', 'Vera Campos'];
  for (const [n, tema, opt] of process.env.PARTE === '2' ? [] : TELAS) { /* PARTE=2 roda só a parte dos status */
    const A = await conta(ped.shift()), R = await conta(ped.shift());
    for (const x of [A, R]) await api(x.pg, 'POST', `/api/users/${DONO.id}/follow`);
    const V = await pagina(DONO, tema, opt); const pg = V.pg;
    await V.tap('header [data-action="open-notifs"]'); await pg.waitForSelector('.nrow', { timeout: 10000 }); await sleep(600);
    const linha = (nome) => pg.evaluate((nome) => {
      const r = [...document.querySelectorAll('.nrow')].find((x) => x.querySelector('.ntxt2') && x.querySelector('.ntxt2').textContent.includes(nome)); if (!r) return null;
      const t = r.querySelector('.ntxt2'), bs = [...r.querySelectorAll('button.nfol')], R = r.getBoundingClientRect();
      return { txt: t.textContent.replace(/\s+/g, ' ').trim(), fs: getComputedStyle(t).fontSize, tw: t.getBoundingClientRect().width, bts: bs.map((b) => { const q = b.getBoundingClientRect(); return { t: b.textContent, top: Math.round(q.top), l: q.left, r: q.right, h: q.height, w: Math.round(q.width), cor: getComputedStyle(b).backgroundColor, quebra: q.height > 48 }; }), dentro: R.right <= innerWidth + 0.5 && bs.every((b) => b.getBoundingClientRect().right <= innerWidth), dir: bs.length ? bs[0].getBoundingClientRect().left > t.getBoundingClientRect().right - 1 : null };
    }, nome);
    const fsRef = await pg.evaluate(() => getComputedStyle(document.querySelector('.ntxt2')).fontSize);
    const corSeg = ((((await linha(JA_OK.nome)) || {}).bts || [])[0] || {}).cor; /* a cor do "Seguir de volta" que já existe */
    let a = await linha(A.nome);
    check(`${n}: o aviso do pedido mostra Aprovar (com a cor do "Seguir de volta") e Recusar à direita da linha`, a && /pediu para seguir você/.test(a.txt) && a.bts.map((b) => b.t).join() === 'Aprovar,Recusar' && a.bts[0].cor === corSeg && a.bts[1].h === a.bts[0].h && a.dir, JSON.stringify(a));
    const juntos = a && a.bts.length === 2 && a.bts[0].top === a.bts[1].top, empilhados = a && a.bts.length === 2 && a.bts[1].top >= a.bts[0].top + a.bts[0].h;
    check(`${n}: os dois botões cabem na tela sem quebrar a palavra (lado a lado ou empilhados) e o texto não encolhe`, a && a.dentro && (juntos || empilhados) && !a.bts.some((b) => b.quebra) && a.fs === fsRef && a.tw >= 110, JSON.stringify(a));
    const s = await linha(JA_OK.nome), d = await linha(JA_NAO.nome);
    check(`${n}: pedido já aprovado em outra tela: "começou a seguir você" com "Seguir de volta", sem Aprovar`, s && /começou a seguir você/.test(s.txt) && s.bts.map((b) => b.t).join() === 'Seguir de volta' && s.bts[0].cor === corSeg, JSON.stringify(s));
    check(`${n}: pedido já recusado em outra tela: só o resultado, sem botões`, d && /Recusado/.test(d.txt) && !d.bts.length, JSON.stringify(d));
    if (CAP) await pg.screenshot({ path: path.join(PREV, `sino-${n.replace(/\W+/g, '-')}.png`) });
    /* aprovar pelo sino */
    const marca = (nome, v) => pg.evaluate(({ nome, v }) => { document.querySelectorAll('[data-teste]').forEach((x) => x.removeAttribute('data-teste')); const r = [...document.querySelectorAll('.nrow')].find((x) => x.querySelector('.ntxt2') && x.querySelector('.ntxt2').textContent.includes(nome)); const b = r && r.querySelector(`.nreqb [data-v="${v}"]`); if (b) b.setAttribute('data-teste', '1'); return !!b; }, { nome, v });
    const espera = (nome, re) => pg.waitForFunction(({ nome, re }) => [...document.querySelectorAll('.nrow .ntxt2')].some((t) => t.textContent.includes(nome) && new RegExp(re).test(t.textContent)), { nome, re }, { timeout: 5000 }).catch(() => {});
    await marca(A.nome, 'approve'); await V.tap('[data-teste="1"]'); await espera(A.nome, 'começou a seguir');
    a = await linha(A.nome);
    const fa = linhas(`SELECT status FROM follows WHERE follower_id = '${A.id}' AND followee_id = '${DONO.id}'`);
    check(`${n}: Aprovar no sino: aceita o pedido e o aviso vira "começou a seguir você" com "Seguir de volta"`, a && /começou a seguir você/.test(a.txt) && a.bts.map((b) => b.t).join() === 'Seguir de volta' && fa.length === 1 && fa[0].status === 'ok', JSON.stringify({ a, fa }));
    /* recusar pelo sino */
    await marca(R.nome, 'decline'); await V.tap('[data-teste="1"]'); await espera(R.nome, 'Recusado');
    const rr = await linha(R.nome), fr = linhas(`SELECT status FROM follows WHERE follower_id = '${R.id}' AND followee_id = '${DONO.id}'`);
    check(`${n}: Recusar no sino: apaga o pedido e o aviso mostra só "Recusado"`, rr && /Recusado/.test(rr.txt) && !rr.bts.length && !fr.length, JSON.stringify({ rr, fr }));
    if (CAP && n === 'iPhone 13 claro') await pg.screenshot({ path: path.join(PREV, 'sino-depois-de-aprovar-e-recusar.png') });
    /* reabrir o sino: o servidor confirma o resultado */
    await pg.goBack(); await sleep(500); await V.tap('header [data-action="open-notifs"]'); await pg.waitForSelector('.nrow', { timeout: 10000 }); await sleep(600);
    const a2 = await linha(A.nome), r2 = await linha(R.nome);
    check(`${n}: ao abrir o sino de novo, o aprovado continua "começou a seguir você" e o recusado "Recusado"`, a2 && /começou a seguir você/.test(a2.txt) && r2 && /Recusado/.test(r2.txt) && !r2.bts.length, JSON.stringify({ a2, r2 }));
    check(`${n}: sem erro nem bloqueio de segurança`, !V.avisos.length, V.avisos.join(' | '));
    await V.c.close();
  }

  /* ---------- 2. status para o Brasil todo ---------- */
  try { sql('DELETE FROM pw_log'); } catch { /* ok: limite de cadastros do banco local */ }
  const EU = await conta('Davi Falcão', 5);
  const SIGO = await conta('Elisa Rocha', 7), REG = await conta('Fábio Prates', 5), PUB = await conta('Gisele Lima', 7);
  const PRIV = await conta('Hugo Barros', 7), BLQ = await conta('Iara Fontes', 7), ANO = await conta('Júlio Tavares', 7);
  sql(`UPDATE users SET is_private = 1 WHERE id = '${PRIV.id}'`);
  await api(EU.pg, 'POST', `/api/users/${SIGO.id}/follow`);
  await api(EU.pg, 'POST', `/api/users/${PRIV.id}/follow`); /* pedido pendente: privado continua de fora */
  await api(EU.pg, 'POST', `/api/users/${BLQ.id}/block`);
  const ids = {};
  for (const P of [SIGO, REG, PUB, PRIV, BLQ]) ids[P.nome] = (await api(P.pg, 'POST', '/api/stories', { text: `Status de teste ${P.nome}`, bg: 1 })).d.id;
  check('contas do teste criadas', [EU, SIGO, REG, PUB, PRIV, BLQ, ANO].every((x) => x.id));
  ids.anon = (await api(ANO.pg, 'POST', '/api/stories', { text: 'Status anônimo de outra região', bg: 2, anon: true })).d.id;
  const doApi = async (v) => { const d = (await api(EU.pg, 'GET', '/api/stories' + (v ? '?v=brasil' : ''))).d; return { nomes: d.groups.map((g) => g.name), todos: d.groups.flatMap((g) => g.stories.map((s) => s.id)) }; };
  const mr = await doApi(false), bt = await doApi(true);
  check('Minha região: de quem eu sigo e da minha região aparecem; perfil público de outra região não', mr.nomes.includes('Elisa Rocha') && mr.nomes.includes('Fábio Prates') && !mr.nomes.includes('Gisele Lima'), JSON.stringify(mr.nomes));
  check('Brasil todo: aparece também o perfil público de outra região', bt.nomes.includes('Gisele Lima'), JSON.stringify(bt.nomes));
  check('Brasil todo: perfil privado (pedido ainda não aprovado) não aparece', !bt.nomes.includes('Hugo Barros') && !bt.todos.includes(ids['Hugo Barros']), JSON.stringify(bt.nomes));
  check('Brasil todo: bloqueado não aparece', !bt.nomes.includes('Iara Fontes') && !bt.todos.includes(ids['Iara Fontes']), JSON.stringify(bt.nomes));
  check('Brasil todo: anônimo de outra região continua de fora (regra de hoje)', !bt.todos.includes(ids.anon));
  const pos = (n) => bt.nomes.indexOf(n);
  check('Brasil todo: ordem de quem eu sigo, da minha região e por último do resto do Brasil', pos('Elisa Rocha') < pos('Fábio Prates') && pos('Fábio Prates') < pos('Gisele Lima') && bt.nomes.slice(pos('Gisele Lima')).every((x) => !['Elisa Rocha', 'Fábio Prates'].includes(x)), JSON.stringify(bt.nomes));
  /* "quem viu" agora só é contado nos meus status (e nos do UniRad): o dono continua vendo o número; quem vê não recebe */
  await api(EU.pg, 'POST', `/api/stories/${ids['Gisele Lima']}/view`);
  const dono = ((await api(PUB.pg, 'GET', '/api/stories')).d.mine.stories || [])[0] || {};
  const outro = ((await api(EU.pg, 'GET', '/api/stories?v=brasil')).d.groups.find((g) => g.name === 'Gisele Lima') || { stories: [{}] }).stories[0];
  check('o dono continua vendo quantas pessoas viram; quem vê não recebe o número', dono.views === 1 && !('views' in outro), JSON.stringify({ dono: dono.views, outro: outro.views }));
  /* a mesma coisa na tela, trocando a chave do feed com o dedo */
  {
    const V = await pagina(EU, 'claro', devices['iPhone 13']); const pg = V.pg;
    const barra = () => pg.$$eval('.stbar [data-action="st-open"]', (bs) => bs.map((b) => b.getAttribute('aria-label').replace('Status de ', '')));
    const b1 = await barra();
    check('na tela, Minha região: sem o status de outra região', b1.includes('Elisa Rocha') && b1.includes('Fábio Prates') && !b1.includes('Gisele Lima'), JSON.stringify(b1));
    const sel = await pg.evaluate(() => { const v = [...document.querySelectorAll('[data-action="view"][data-v="brasil"]')].find((b) => b.offsetParent); if (v) v.setAttribute('data-teste', '1'); return !!v; });
    if (!sel) { await V.tap('[data-action="view-menu"], .vsel, .feedtabs'); await pg.evaluate(() => { const v = [...document.querySelectorAll('[data-action="view"][data-v="brasil"]')].find((b) => b.offsetParent); if (v) v.setAttribute('data-teste', '1'); }); }
    await V.tap('[data-teste="1"]'); await pg.waitForFunction(() => [...document.querySelectorAll('.stbar [data-action="st-open"]')].some((b) => /Gisele Lima/.test(b.getAttribute('aria-label'))), null, { timeout: 10000 }).catch(() => {});
    const b2 = await barra();
    check('na tela, depois de tocar em "Brasil todo": o status de outra região aparece por último, sem privado e sem bloqueado', b2.includes('Gisele Lima') && b2.indexOf('Elisa Rocha') < b2.indexOf('Fábio Prates') && b2.indexOf('Fábio Prates') < b2.indexOf('Gisele Lima') && !b2.includes('Hugo Barros') && !b2.includes('Iara Fontes'), JSON.stringify(b2));
    check('status: sem erro nem bloqueio de segurança', !V.avisos.length, V.avisos.join(' | '));
    if (CAP) await pg.screenshot({ path: path.join(PREV, 'status-brasil-todo.png') });
    await V.c.close();
  }
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
