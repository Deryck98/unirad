/* Presença online (bolinha verde) + "Online agora" no Painel + proteção do anônimo (migração 0041, só acrescenta).
   Servidor: último uso gravado no máximo 1 vez a cada 5 min, "online" até 6 min; publicar como anônimo (post, comentário)
   não conta como uso; qualquer pessoa logada vê a presença de perfil público; perfil privado só para seguidor aprovado;
   bloqueio esconde nos dois sentidos; chave desligada: não aparece e não vê; nunca a própria; presença à parte só para
   até 30 pessoas; post e comentário anônimos chegam só com a hora cheia (o minuto nunca sai do servidor), inclusive no
   aviso de comentário; a virada de página do feed continua certa; convite "Mostrar quando estou online?" uma vez só;
   conta nova já nasce com a chave ligada; Painel com 3 números, só para a equipe, guardados 1 minuto.
   Celular (iPhone 13): bolinha na busca, em seguidores e no cartão; tamanho menor no avatar pequeno; texto novo da chave;
   convite com "Ativar" e "Agora não" que não volta; Painel › Visão com os 3 números; post anônimo "há menos de 1 h".
   sw.js v226 ou mais nova. Sem erro de JS.
   Antes: falha (regras antigas, rotas e telas não existem). Depois: passa.
   Precisa do wrangler dev em :8787 e da migração 0041 aplicada no banco LOCAL. Uso: node testes/presenca.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const MIN = 60000, H = 3600000;

(async () => {
  check('sw.js v226 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 226);
  const migF = path.join(ROOT, 'migrations/0041_presenca.sql');
  const mig = fs.existsSync(migF) ? fs.readFileSync(migF, 'utf8').replace(/--.*$/gm, '') : '';
  check('migração 0041 só acrescenta a coluna presenca_perguntada', /ADD COLUMN presenca_perguntada INTEGER NOT NULL DEFAULT 0/.test(mig) && !/\b(DROP|UPDATE|DELETE|INSERT|RENAME)\b/i.test(mig));
  let P = {};
  try { P = await import(pathToFileURL(path.join(ROOT, 'worker/presence.js')).href); } catch { P = {}; }
  check('grava o último uso no máximo 1 vez a cada 5 min', P.SEEN_EVERY === 5 * MIN, String(P.SEEN_EVERY));
  check('"online" vai um pouco além do intervalo (6 min), para a bolinha não piscar', P.ONLINE_MS === 6 * MIN, String(P.ONLINE_MS));
  const now0 = Date.now();
  check('5 min e meio depois ainda é "online"', !!P.presenceLabel && !!(P.presenceLabel(now0 - 5.5 * MIN, now0) || {}).on);
  check('"Ativo há" arredondado (12 min vira 10 min)', !!P.presenceLabel && JSON.stringify(P.presenceLabel(now0 - 12 * MIN, now0)) === '{"min":10}');
  check('"Ativo há" some depois de 24 h', !!P.presenceLabel && P.presenceLabel(now0 - 25 * H, now0) === null);
  check('hora cheia do anônimo (sem minutos)', !!P.tAnon && P.tAnon(now0) % H === 0 && P.tAnon(now0) <= now0 && now0 - P.tAnon(now0) < H);
  const plano = rows("EXPLAIN QUERY PLAN SELECT u.id, u.last_seen FROM users u WHERE u.id IN ('a','b','c')").map((r) => r.detail).join(' | ');
  check('presença da tela lê pela chave do cadastro (sem varrer)', /USING (INDEX|PRIMARY KEY|COVERING INDEX)/.test(plano) && !/SCAN/.test(plano), plano);

  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0; const erros = [];
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `ps${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 9, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, me: me && me.user };
  };
  /* nomes inventados */
  const A = await conta('Teodoro Pires'), Bp = await conta('Ana Quintela'), Cp = await conta('Caio Rezende'), Dp = await conta('Dora Falcão');
  const Ep = await conta('Elias Moura'), Fp = await conta('Fábio Sena'), Gp = await conta('Glória Paiva');
  check('conta nova já nasce com "Mostrar quando estou online" ligada', !!(A.me && A.me.presence), JSON.stringify(A.me && { p: A.me.presence }));
  check('conta nova não recebe o convite', !!A.me && !A.me.presencaConvite);
  const ids = (xs) => xs.map((x) => `'${x.id}'`).join(',');
  sql(`UPDATE users SET show_presence = 1, verified = 1 WHERE id IN (${ids([A, Bp, Cp, Dp, Ep, Fp, Gp])})`);
  sql(`UPDATE users SET is_private = 1 WHERE id IN (${ids([Cp, Dp])})`);
  sql(`UPDATE users SET show_presence = 0 WHERE id = '${Gp.id}'`);
  await api(A.pg, 'POST', `/api/users/${Dp.id}/follow`); await api(Dp.pg, 'POST', `/api/users/${A.id}/follow`);
  const pend = rows(`SELECT status FROM follows WHERE follower_id = '${A.id}' AND followee_id = '${Dp.id}'`);
  if (pend[0] && pend[0].status !== 'ok') sql(`UPDATE follows SET status = 'ok' WHERE follower_id = '${A.id}' AND followee_id = '${Dp.id}'`);
  await api(A.pg, 'POST', `/api/users/${Ep.id}/block`); await api(Fp.pg, 'POST', `/api/users/${A.id}/block`);
  await api(Bp.pg, 'POST', `/api/users/${A.id}/follow`);
  const agora = Date.now();
  sql(`UPDATE users SET last_seen = ${agora - MIN} WHERE id IN (${ids([Bp, Cp, Dp, Ep, Fp, Gp])})`);

  /* ---------- quem vê a bolinha ---------- */
  const lista = await api(A.pg, 'GET', '/api/presenca?ids=' + [Bp, Cp, Dp, Ep, Fp, Gp, A].map((x) => x.id).join(','));
  const pr = (lista.d && lista.d.p) || {};
  check('perfil público: qualquer pessoa logada vê "online" (sem seguir)', !!(pr[Bp.id] && pr[Bp.id].on), JSON.stringify(lista.d));
  check('perfil privado: quem não segue não vê', !pr[Cp.id]);
  check('perfil privado: seguidor aprovado vê', !!(pr[Dp.id] && pr[Dp.id].on));
  check('bloqueio (eu bloqueei): não vejo', !pr[Ep.id]);
  check('bloqueio (me bloquearam): não vejo', !pr[Fp.id]);
  check('quem desligou a chave não aparece para ninguém', !pr[Gp.id]);
  check('nunca a própria presença', !pr[A.id]);
  const perfB = await api(A.pg, 'GET', `/api/users/${Bp.id}`);
  check('perfil de outra pessoa (pública, sem seguir) mostra a presença', !!(perfB.d && perfB.d.user && perfB.d.user.presence && perfB.d.user.presence.on), JSON.stringify(perfB.d && perfB.d.user && perfB.d.user.presence));
  const muitos = Array.from({ length: 40 }, (_, i) => `x${i}`).concat([Bp.id]);
  const l40 = await api(A.pg, 'GET', '/api/presenca?ids=' + muitos.join(','));
  check('no máximo 30 pessoas por vez (só quem está na tela)', l40.s === 200 && !(l40.d.p || {})[Bp.id], JSON.stringify(l40.d));
  const visG = await api(Gp.pg, 'GET', '/api/presenca?ids=' + Bp.id);
  check('chave desligada: também não vê a dos outros', visG.s === 200 && !Object.keys((visG.d && visG.d.p) || {}).length);
  sql(`UPDATE users SET last_seen = ${Date.now() - 2 * H - 5 * MIN} WHERE id = '${Bp.id}'`);
  const l2h = await api(A.pg, 'GET', '/api/presenca?ids=' + Bp.id);
  check('offline: "Ativo há 2 h"', JSON.stringify((l2h.d.p || {})[Bp.id]) === '{"h":2}', JSON.stringify(l2h.d));

  /* ---------- gravação do último uso ---------- */
  const ls = (x) => Number((rows(`SELECT last_seen FROM users WHERE id = '${x.id}'`)[0] || {}).last_seen || 0);
  let t4 = Date.now() - 4 * MIN; sql(`UPDATE users SET last_seen = ${t4} WHERE id = '${A.id}'`);
  await api(A.pg, 'GET', '/api/me');
  check('usou há 4 min: não grava de novo (máx. 1 vez a cada 5 min)', ls(A) === t4, `${ls(A) - t4}`);
  t4 = Date.now() - 6 * MIN; sql(`UPDATE users SET last_seen = ${t4} WHERE id = '${A.id}'`);
  await api(A.pg, 'GET', '/api/me');
  check('usou há 6 min: grava agora', ls(A) > t4 + 5 * MIN);
  /* publicar como anônimo não conta como uso */
  const t20 = Date.now() - 20 * MIN; sql(`UPDATE users SET last_seen = ${t20} WHERE id = '${Bp.id}'`);
  const pAnon = await api(Bp.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: true, text: 'Post anônimo de teste da presença ' + stamp });
  check('post anônimo publicado', pAnon.s === 201 || pAnon.s === 200, pAnon.tx.slice(0, 120));
  check('publicar post anônimo NÃO conta como uso', ls(Bp) === t20, `${ls(Bp) - t20}`);
  const pNom = await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post com nome de teste da presença ' + stamp });
  sql(`UPDATE users SET last_seen = ${t20} WHERE id = '${Bp.id}'`);
  const cAnon = await api(Bp.pg, 'POST', `/api/posts/${pNom.d && pNom.d.id}/comments`, { text: 'Comentário anônimo ' + stamp, anon: true });
  check('comentário anônimo publicado', cAnon.s === 201 || cAnon.s === 200, cAnon.tx.slice(0, 120));
  check('comentar como anônimo NÃO conta como uso', ls(Bp) === t20, `${ls(Bp) - t20}`);
  const cNom = await api(Bp.pg, 'POST', `/api/posts/${pNom.d && pNom.d.id}/comments`, { text: 'Comentário com nome ' + stamp, anon: false });
  check('comentar com nome conta como uso', cNom.s < 300 && ls(Bp) > t20 + 10 * MIN);

  /* ---------- horário do anônimo nunca sai exato ---------- */
  const exA = Number((rows(`SELECT created_at FROM posts WHERE id = '${pAnon.d && pAnon.d.id}'`)[0] || {}).created_at || 0);
  const exC = Number((rows(`SELECT created_at FROM comments WHERE id = '${cAnon.d && cAnon.d.id}'`)[0] || {}).created_at || 0);
  const feed = await api(A.pg, 'GET', '/api/posts?scope=9&cat=tudo');
  const fa = ((feed.d && feed.d.posts) || []).find((x) => x.id === (pAnon.d && pAnon.d.id));
  const fn = ((feed.d && feed.d.posts) || []).find((x) => x.id === (pNom.d && pNom.d.id));
  check('feed: post anônimo chega só com a hora cheia', !!fa && fa.ta === 1 && fa.t % H === 0 && fa.t <= exA && exA - fa.t < H, JSON.stringify(fa && { t: fa.t, ta: fa.ta }));
  check('feed: post com nome continua com o horário de sempre', !!fn && !fn.ta && fn.t % H !== 0);
  const fc = fn && (fn.comments || []).find((c) => c.id === (cAnon.d && cAnon.d.id));
  check('feed: comentário anônimo chega só com a hora cheia', !!fc && fc.ta === 1 && fc.t % H === 0, JSON.stringify(fc && { t: fc.t, ta: fc.ta }));
  check('o horário exato do post e do comentário anônimos não aparece em lugar nenhum da resposta', !!exA && !!exC && !feed.tx.includes(String(exA)) && !feed.tx.includes(String(exC)));
  const busca = await api(A.pg, 'GET', '/api/search?q=' + encodeURIComponent('anônimo de teste da presença ' + stamp) + '&type=posts');
  check('busca: post anônimo sem o horário exato', busca.s === 200 && !busca.tx.includes(String(exA)) && ((busca.d.posts || []).find((x) => x.id === pAnon.d.id) || {}).ta === 1, busca.tx.slice(0, 160));
  const avisos = await api(A.pg, 'GET', '/api/notifications?full=1');
  check('aviso do comentário anônimo: sem o horário exato', avisos.s === 200 && !avisos.tx.includes(String(exC)));
  /* virada de página: o app manda a hora cheia + a chave; o servidor acha o horário exato */
  const hNow = Math.floor(Date.now() / H) * H;
  if (Math.floor(Number((rows(`SELECT created_at FROM posts WHERE id = '${pNom.d.id}'`)[0] || {}).created_at) / H) * H === hNow) {
    const pg2 = await api(A.pg, 'GET', `/api/posts?scope=9&cat=tudo&before=${encodeURIComponent(`${fa ? fa.t : hNow}~${pAnon.d.id}|`)}`);
    const ids2 = ((pg2.d && pg2.d.posts) || []).map((x) => x.id);
    check('virada de página depois de um post anônimo: não pula nem repete', !ids2.includes(pAnon.d.id) && ids2.includes(pNom.d.id) === (exA > Number(rows(`SELECT created_at FROM posts WHERE id = '${pNom.d.id}'`)[0].created_at)), JSON.stringify(ids2.slice(0, 3)));
  } else check('virada de página depois de um post anônimo (virou a hora no meio; conferido na próxima rodada)', true);

  /* ---------- convite de uma vez só ---------- */
  sql(`UPDATE users SET show_presence = 0, presenca_perguntada = 0 WHERE id = '${Ep.id}'`);
  sql(`UPDATE users SET show_presence = 1, presenca_perguntada = 0 WHERE id = '${Fp.id}'`);
  const meE = await api(Ep.pg, 'GET', '/api/me');
  check('conta antiga com a chave desligada recebe o convite', !!(meE.d && meE.d.user.presencaConvite));
  const meF = await api(Fp.pg, 'GET', '/api/me');
  check('quem já tinha ligado a chave não recebe o convite', !!meF.d && !meF.d.user.presencaConvite);
  await api(Ep.pg, 'PATCH', '/api/me', { presencaVista: true });
  const meE2 = await api(Ep.pg, 'GET', '/api/me');
  check('depois de ver o convite, não aparece de novo (e a chave continua desligada)', !!meE2.d && !meE2.d.user.presencaConvite && !meE2.d.user.presence);

  /* ---------- Painel ---------- */
  const nAdm = await api(Bp.pg, 'GET', '/api/admin/online');
  check('números do Painel: só para a equipe', nAdm.s === 403);
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.id}'`);
  const o1 = await api(A.pg, 'GET', '/api/admin/online'); const o2 = await api(A.pg, 'GET', '/api/admin/online');
  check('Painel: "Online agora", "Ativos hoje" e "Últimas 24 horas" (só números)', o1.s === 200 && ['online', 'hoje', 'h24'].every((x) => Number.isInteger(o1.d[x])) && o1.d.h24 >= o1.d.online && !/name|nome|"id"/.test(o1.tx), o1.tx.slice(0, 120));
  check('Painel: conta guardada 1 minuto no servidor', o1.d && o2.d && o1.d.em === o2.d.em);

  /* ---------- celular ---------- */
  sql(`UPDATE users SET last_seen = ${Date.now() - MIN} WHERE id IN (${ids([Bp, Dp])})`);
  sql(`UPDATE users SET last_seen = ${Date.now() - 12 * MIN} WHERE id = '${Cp.id}'`);
  sql(`UPDATE users SET is_private = 0 WHERE id = '${Cp.id}'`);
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' });
    await c.addCookies(await A.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    if (tema === 'claro') {
      const card = await pg.evaluate((id) => { const a = [...document.querySelectorAll('main.feed article.post')].find((x) => x.querySelector(`[data-id="${id}"]`) || /Post anônimo de teste da presença/.test(x.textContent)); return a ? a.querySelector('.pmeta') && a.querySelector('.pmeta').textContent : null; }, pAnon.d.id);
      check('post anônimo no Início: "há menos de 1 h", nunca minutos', !!card && /há menos de 1 h/.test(card) && !/min/.test(card), String(card));
    }
    await pg.click('.top [data-action="open-search"]'); await pg.waitForSelector('#srq'); await pg.fill('#srq', 'Quintela'); await pg.waitForSelector(`.srp[data-id="${Bp.id}"]`, { timeout: 10000 }); await sleep(1500);
    const sb = await pg.evaluate((id) => { const b = document.querySelector(`.srp[data-id="${id}"]`); const d = b && b.querySelector('[data-pres] .prdot'); const r = d && d.getBoundingClientRect(); return { on: !!(d && d.classList.contains('on')), w: r ? Math.round(r.width) : 0, t: (b.querySelector('[data-presl]') || {}).textContent || '' }; }, Bp.id);
    check(`busca (${tema}): bolinha verde e "Online agora"`, sb.on && sb.t === 'Online agora', JSON.stringify(sb));
    check(`busca (${tema}): bolinha do tamanho do avatar pequeno`, sb.w > 0 && sb.w <= 12, JSON.stringify(sb));
    await pg.goBack(); await sleep(700);
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.click('main.prof [data-action="open-followers"]'); await pg.waitForSelector('.frow', { timeout: 10000 }); await sleep(1500);
    const fl = await pg.evaluate((ids) => ids.map((id) => { const n = document.querySelector(`.frow .fname[data-id="${id}"]`); const r = n && n.closest('.frow'); const d = r && r.querySelector('[data-pres] .prdot'); return { d: d ? d.className : '', t: (r && r.querySelector('[data-presl]') || {}).textContent || '' }; }), [Bp.id, Dp.id]);
    check(`seguidores e seguindo (${tema}): bolinha e texto`, fl[0].d.includes('on') && fl[0].t === 'Online agora' && fl[1].d.includes('on'), JSON.stringify(fl));
    check(`seguidores (${tema}): o botão continua à direita`, await pg.evaluate(() => { const r = [...document.querySelectorAll('.frow')].find((x) => x.querySelector('[data-presl]')); if (!r) return false; const b = r.querySelector('.btn'); return Math.abs(b.getBoundingClientRect().right - r.getBoundingClientRect().right) <= 2; }));
    await pg.goBack(); await sleep(700);
    await pg.evaluate(() => document.querySelector('.phero .pmenu')?.click()); await sleep(700); /* celular: Configurações no ☰ */
    const txt = await pg.evaluate(() => { const l = [...document.querySelectorAll('label.lrow')].find((x) => /Mostrar quando estou online/.test(x.textContent)); return l ? l.textContent : ''; });
    check(`Configurações (${tema}): texto novo da chave, com o aviso do Painel`, /Os números do Painel do UniRad contam todas as pessoas, sem mostrar nomes/.test(txt) && /bolinha verde/.test(txt), txt.slice(0, 80));
    await pg.evaluate(() => { if (document.getElementById('cfgBusca')) history.back(); }); await sleep(700); /* fecha o ☰ */
    check(`meu perfil (${tema}): nunca bolinha no próprio avatar`, await pg.evaluate(() => !document.querySelector('main.prof .pig .prdot, main.prof .avwrap .prdot')));
    await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('#aonl', { timeout: 15000 }); await sleep(800);
    const pa = await pg.evaluate(() => { const c = document.getElementById('aonl'); return c ? { t: c.textContent, n: c.querySelectorAll('.astat').length, b: !!c.querySelector('[data-action="adm-onl"]') } : null; });
    check(`Painel › Visão (${tema}): 3 números e o botão Atualizar`, !!pa && pa.n === 3 && /Online agora/.test(pa.t) && /Ativos hoje/.test(pa.t) && /Últimas 24 horas/.test(pa.t) && pa.b, JSON.stringify(pa));
    await pg.click('#aonl [data-action="adm-onl"]'); await sleep(800);
    check(`Painel (${tema}): "Atualizar" redesenha só o cartão`, await pg.evaluate(() => !!document.getElementById('aonl')));
    await c.close();
  }
  /* convite: aparece uma vez, com "Ativar" e "Agora não"; o botão voltar fecha; não volta */
  sql(`UPDATE users SET show_presence = 0, presenca_perguntada = 0 WHERE id = '${Gp.id}'`);
  for (const passo of [1, 2]) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies(await Gp.c.cookies());
    const pg = await c.newPage(); pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(3500);
    const cv = await pg.evaluate(() => { const s = [...document.querySelectorAll('#gsheet')].pop(); return s && /Mostrar quando você está online/.test(s.textContent) ? { at: !!s.querySelector('[data-action="pres-conv-on"]'), nao: /Agora não/.test(s.textContent) } : null; });
    if (passo === 1) {
      check('convite aparece uma vez, com "Ativar" e "Agora não"', !!cv && cv.at && cv.nao, JSON.stringify(cv));
      await pg.goBack(); await sleep(800);
      check('botão voltar fecha o convite (igual às outras janelas)', await pg.evaluate(() => !document.querySelector('[data-action="pres-conv-on"]')));
    } else check('fechou sem responder: o convite não aparece de novo', !cv);
    await c.close();
  }
  check('sem erro de JS', !erros.length, erros.slice(0, 3).join(' | '));
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FALHA parou com erro:', String(e && e.stack || e).slice(0, 400)); console.log(`\n${ok} ok, ${fail + 1} falhas`); process.exit(1); });
