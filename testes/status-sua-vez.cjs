/* "Sua vez" (Fase 1): corrente de status com uma pergunta.
   Servidor: lançar uma corrente cria o modelo e o cartão no status; entrar usa sempre a pergunta do modelo (a enviada é
   ignorada); a corrente continua depois das 24 horas do primeiro status, enquanto houver resposta no ar; o contador e o
   mural contam só o que está no ar e o que quem olha poderia ver (bloqueio, perfil fechado, anônimo de outra região);
   sem nada no ar: n = 0 e entrar dá 410; anônimo nunca revela quem publicou; a pergunta pode ser denunciada (vai para
   o Painel); o UniRad pode fixar "Sua vez da semana"; estudante entra também.
   Tela (toque simulado, 390 e 360 px, claro e escuro): cartão com a pergunta escapada; "+N status" abre o mural com as
   respostas; "Sua vez" abre o editor com a pergunta fixa e publica; o item "Da semana" aparece na fileira de status.
   Uso: node testes/status-sua-vez.cjs (servidor local ligado; CAPTURA=1 salva em previas/status-sua-vez) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results;
const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b, h });
const OFC = { 'x-atuar': 'unirad' };
const sid = (r) => r && r.d && (r.d.id || (r.d.story && r.d.story.id));

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  /* começa limpo: só os status deste teste na fileira */
  try { sql('DELETE FROM story_views'); sql('DELETE FROM stories'); sql('DELETE FROM story_modelos'); sql("DELETE FROM config WHERE k = 'vez:semana'"); } catch (e) { console.log('limpeza:', String(e).slice(0, 200)); }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region = 5, role = 'Técnico em Radiologia') => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `svz${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role, region, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const A = await conta('Rita Lanca'), V = await conta('Caio Responde'), BL = await conta('Otto Bloqueado'), PR = await conta('Vera Fechada'), OR = await conta('Iara Outraregiao', 9), F = await conta('Fausto Fundador');
  await api(A.pg, 'POST', `/api/users/${BL.id}/block`);
  await api(PR.pg, 'PATCH', '/api/me', { private: true });

  /* ---------- servidor ---------- */
  const Q = 'Mostre <b>o seu</b> plantão & café';
  let r = await api(A.pg, 'POST', '/api/stories', { text: 'Começando a corrente', bg: 4, vez: { q: Q } });
  const s1 = sid(r); check('lançar uma corrente publica o status', r.s === 201 && !!s1, r.tx.slice(0, 200));
  const mo = sql(`SELECT id, story_id, pergunta, fixo FROM story_modelos WHERE story_id = '${s1}'`)[0];
  check('o modelo guarda a pergunta (sem mexer no texto) e o status aponta para ele', mo && mo.pergunta === Q && mo.fixo === 0 && sql(`SELECT modelo_id FROM stories WHERE id = '${s1}'`)[0].modelo_id === mo.id, JSON.stringify(mo));
  const M = mo.id, U = `/api/stories/vez/${M}`;
  check('pergunta curta é recusada', (await api(A.pg, 'POST', '/api/stories', { text: 'x x', bg: 1, vez: { q: 'oi' } })).s === 400);
  r = await api(V.pg, 'GET', '/api/stories');
  const g1 = r.d.groups.find((g) => (g.stories || []).some((s) => s.id === s1)), st1 = g1 && g1.stories.find((s) => s.id === s1);
  const card = st1 && st1.stickers && st1.stickers.items.find((x) => x.k === 'vez');
  check('o status leva o cartão com a pergunta e a corrente', card && card.q === Q && card.m === M, JSON.stringify(st1 && st1.stickers));
  r = await api(V.pg, 'POST', '/api/stories', { text: 'Minha resposta', bg: 2, vez: { m: M, q: 'pergunta trocada' } });
  const s2 = sid(r);
  const it2 = JSON.parse(sql(`SELECT stickers FROM stories WHERE id = '${s2}'`)[0].stickers).items.find((x) => x.k === 'vez');
  check('entrar na corrente usa a pergunta do modelo (a enviada é ignorada)', r.s === 201 && it2 && it2.q === Q && it2.m === M, JSON.stringify(it2));
  check('entrar não cria outro modelo', sql(`SELECT COUNT(*) AS n FROM story_modelos`)[0].n === 1);
  /* estudante entra também */
  const ES = await conta('Leo Estudante'); sql(`UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${ES.id}'`);
  r = await api(ES.pg, 'POST', '/api/stories', { text: 'Resposta de estudante', bg: 3, vez: { m: M } });
  check('estudante pode entrar na corrente', r.s === 201, r.tx.slice(0, 160));
  const s3 = sid(r);
  /* anônimo */
  r = await api(PR.pg, 'POST', '/api/stories', { text: 'Resposta sem nome', bg: 5, anon: true, vez: { m: M } });
  const s4 = sid(r); check('dá para responder como anônimo', r.s === 201, r.tx.slice(0, 160));
  r = await api(V.pg, 'GET', U); check('contador: todos os 4 status no ar', r.s === 200 && r.d.n === 4 && r.d.q === Q, r.tx.slice(0, 160));
  r = await api(V.pg, 'GET', U + '?lista=1');
  const an = r.d.itens.find((x) => x.id === s4);
  check('mural: anônimo aparece como "Anônimo", sem id, nome, foto nem região de quem publicou', an && an.name === 'Anônimo' && !an.userId && !an.avatar && !an.region && !r.tx.includes(PR.id) && !r.tx.includes('Vera Fechada'), JSON.stringify(an));
  check('mural: lista as respostas, mais novas primeiro', r.d.itens.length === 4 && r.d.itens[0].id === s4, JSON.stringify(r.d.itens.map((x) => x.id === s1)));
  check('o texto da pergunta vai como texto (a tela escapa)', r.d.q === Q);
  /* quem não poderia ver */
  r = await api(BL.pg, 'GET', U); check('bloqueado não conta o status de quem o bloqueou', r.s === 200 && r.d.n === 3, r.tx.slice(0, 120));
  r = await api(OR.pg, 'GET', U); check('outra região não conta o anônimo', r.s === 200 && r.d.n === 3, r.tx.slice(0, 120));
  r = await api(OR.pg, 'GET', U + '?lista=1'); check('outra região não vê o anônimo no mural', r.d.itens.every((x) => x.id !== s4));
  await api(PR.pg, 'POST', '/api/stories', { text: 'Resposta com nome, perfil fechado', bg: 6, vez: { m: M } });
  r = await api(V.pg, 'GET', U); check('perfil fechado sem seguir não entra na conta', r.d.n === 4, r.tx.slice(0, 120));
  /* a corrente continua depois das 24 h do primeiro */
  sql(`UPDATE stories SET created_at = ${Date.now() - 25 * 3600000} WHERE id = '${s1}'`);
  r = await api(V.pg, 'GET', U); check('o primeiro status venceu: contador só com o que está no ar', r.d.n === 3, r.tx.slice(0, 120));
  r = await api(OR.pg, 'POST', '/api/stories', { text: 'Entrei depois', bg: 7, vez: { m: M } });
  check('a corrente continua depois das 24 h do primeiro status', r.s === 201, r.tx.slice(0, 120));
  const s5 = sid(r);
  /* sem nada no ar */
  sql(`UPDATE stories SET created_at = ${Date.now() - 25 * 3600000} WHERE modelo_id = '${M}'`);
  r = await api(V.pg, 'GET', U); check('nenhuma resposta no ar: n = 0 (o cartão deixa de aparecer)', r.s === 200 && r.d.n === 0, r.tx.slice(0, 120));
  r = await api(ES.pg, 'POST', '/api/stories', { text: 'Tarde demais', bg: 1, vez: { m: M } });
  check('entrar numa corrente sem nada no ar dá "terminou"', r.s === 410, r.tx.slice(0, 120));
  sql(`UPDATE stories SET created_at = ${Date.now() - 60000} WHERE id IN ('${s1}', '${s2}', '${s3}', '${s4}', '${s5}')`);
  /* denúncia */
  r = await api(V.pg, 'POST', U + '/denunciar');
  const fb = sql(`SELECT kind, text FROM feedback WHERE user_id = '${V.id}' AND kind = 'denuncia'`);
  check('a pergunta pode ser denunciada (vai para o Painel)', r.s === 200 && fb.length === 1 && fb[0].text.includes('plantão'), r.tx.slice(0, 160) + JSON.stringify(fb));
  /* oficial: Sua vez da semana */
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' }); await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  check('só o UniRad fixa da semana: pessoa comum não fixa', (await api(V.pg, 'POST', '/api/stories', { text: 'Tentando fixar', bg: 1, vez: { q: 'Pergunta comum', semana: true } })).s === 201 && sql("SELECT COUNT(*) AS n FROM config WHERE k = 'vez:semana'")[0].n === 0);
  r = await api(F.pg, 'POST', '/api/stories', { text: 'Sua vez da semana', bg: 1, asOfc: true, vez: { q: 'Qual exame você mais fez esta semana?', semana: true } }, OFC);
  check('o UniRad lança "Sua vez da semana"', r.s === 201, r.tx.slice(0, 160));
  r = await api(V.pg, 'GET', '/api/stories');
  check('a fileira de status traz o "Da semana"', r.d.vezSemana && r.d.vezSemana.q === 'Qual exame você mais fez esta semana?' && r.d.vezSemana.n === 1, JSON.stringify(r.d.vezSemana));
  /* limpeza: modelo sem status some depois de 8 dias */
  const MV = sql("SELECT id FROM story_modelos WHERE pergunta = 'Pergunta comum'")[0].id;
  sql(`DELETE FROM stories WHERE modelo_id = '${MV}'`); sql(`UPDATE story_modelos SET created_at = ${Date.now() - 9 * 86400000} WHERE id = '${MV}'`);
  await fetch(B + '/__scheduled?cron=' + encodeURIComponent('0 6 * * *')).catch(() => {}); await sleep(1500);
  check('modelo sem status há mais de 8 dias é apagado', sql(`SELECT COUNT(*) AS n FROM story_modelos WHERE id = '${MV}'`)[0].n === 0 && sql(`SELECT COUNT(*) AS n FROM story_modelos WHERE id = '${M}'`)[0].n === 1);

  /* ---------- tela ---------- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-sua-vez'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const abrir = async (who, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await who.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(500); };
    return { c, pg, av, tap };
  };
  const cap = async (pg, nome, n, clip) => { if (CAP) await pg.screenshot({ path: path.join(PREV, `${nome}-${n.replace(' ', '-')}.png`), ...(clip ? { clip } : {}) }); };
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    const T = await abrir(BL, W, H, tema), pg = T.pg; /* quem vê: outra pessoa da região (bloqueada só pela que lançou) */
    /* desde a v367, no celular a pergunta fixada pelo UniRad é o "Desafio da semana" (desde a v373, um cartão baixinho entre as publicações) */
    check(`${n}: a pergunta fixada pelo UniRad aparece no Desafio da semana`, !(await pg.$('.stbar [data-action="vez-semana"]')) && (await pg.evaluate(async () => { const b = document.createElement('button'); b.dataset.action = 'des-abre'; document.querySelector('.shell').appendChild(b); b.click(); b.remove(); await new Promise((r) => setTimeout(r, 900)); return (document.querySelector('.desj') || {}).textContent || ''; })).includes('Qual exame você mais fez esta semana?')); if (await pg.$('.desj')) { await pg.goBack(); await sleep(600); }
    if (n === '390 claro' || n === '360 escuro') await cap(pg, 'fileira', n, { x: 0, y: 0, width: W, height: 250 }); /* só a fileira (o feed local tem contas de outros testes) */
    /* abrir o status do Caio (resposta da corrente) */
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Caio Responde"]', (e) => e.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(900);
    await pg.waitForFunction(() => { const b = document.querySelector('#stv .stvzi small'); return !!b; }, null, { timeout: 6000 }).catch(() => {});
    const c = await pg.evaluate(() => { const e = document.querySelector('#stv .stvez'); if (!e) return null; const r = e.getBoundingClientRect(); const nb = e.querySelector('.stvzi small'); return { q: e.querySelector('b').textContent, html: !!e.querySelector('b b'), l: r.left, r: r.right, t: r.top, b: r.bottom, btn: !!e.querySelector('[data-action="st-vez"]'), n: nb && !nb.hidden ? nb.textContent : null, foot: document.querySelector('#stv .stfoot').getBoundingClientRect().top }; });
    check(`${n}: o cartão "Sua vez" aparece com a pergunta escapada`, c && c.q === Q && !c.html, JSON.stringify(c));
    check(`${n}: o cartão cabe na tela e não cobre o rodapé`, c && c.l >= 0 && c.r <= W && c.b <= c.foot, JSON.stringify(c));
    check(`${n}: "+N" (figurinha desde o PR 2) conta só o que esta pessoa pode ver no ar (4: o de quem a bloqueou e o do perfil fechado ficam de fora)`, c && c.n === '+4', JSON.stringify(c && c.n));
    if (n === '390 escuro' || n === '360 claro') await cap(pg, 'cartao', n);
    await T.tap('#stv .stvzi'); await pg.waitForSelector('.vezgrid .veztile', { timeout: 6000 }).catch(() => {}); await sleep(400);
    const mu = await pg.evaluate(() => ({ q: (document.querySelector('.vezq') || {}).textContent, n: document.querySelectorAll('.vezgrid .veztile').length, nomes: [...document.querySelectorAll('.veztile b')].map((b) => b.textContent), sw: document.documentElement.scrollWidth }));
    check(`${n}: o mural abre com a pergunta e as respostas (anônimo sem nome)`, mu.q === Q && mu.n === 4 && mu.nomes.includes('Anônimo') && !mu.nomes.includes('Rita Lanca') && mu.sw <= W, JSON.stringify(mu));
    if (n === '390 claro' || n === '360 escuro') await cap(pg, 'mural', n);
    await T.tap('.vezden'); const d1 = await pg.$eval('.vezden', (e) => e.textContent);
    check(`${n}: denunciar pede um segundo toque`, /Toque de novo/.test(d1), d1);
    /* abrir uma resposta pelo mural e voltar */
    await T.tap('.vezgrid .veztile'); await pg.waitForSelector('#stv #stcanvas', { timeout: 6000 }).catch(() => {}); await sleep(500);
    check(`${n}: tocar numa resposta do mural abre o status`, !!(await pg.$('#stv .stvez')));
    await pg.goBack(); await sleep(700);
    check(`${n}: voltar do status volta ao mural`, !!(await pg.$('.vezgrid')), await pg.evaluate(() => document.body.className + ' ' + !!document.getElementById('stv')));
    /* entrar na corrente pelo mural */
    await T.tap('[data-action="st-vez"].btn'); await pg.waitForSelector('#snew', { timeout: 6000 }).catch(() => {}); await sleep(900);
    await pg.$eval('#snew [data-action="sn-mode"][data-v="texto"]', (e) => e.click()); await sleep(400);
    const ed = await pg.evaluate(() => { const e = document.querySelector('#snew .stvez.prev'); return e && { q: e.querySelector('b').textContent, x: !!e.querySelector('.stvezx'), add: !!document.querySelector('#snew .sn-vezbtn') }; });
    check(`${n}: "Sua vez" abre o editor já com a pergunta, fixa (sem tirar nem trocar)`, ed && ed.q === Q && !ed.x && !ed.add, JSON.stringify(ed));
    if (n === '390 escuro' || n === '360 claro') await cap(pg, 'editor', n);
    await pg.goBack(); await sleep(700);
    check(`${n}: voltar do editor volta um passo (ao mural)`, !!(await pg.$('.vezgrid')) && !(await pg.$('#snew')));
    await T.tap('[data-action="st-vez"].btn'); await pg.waitForSelector('#snew', { timeout: 6000 }).catch(() => {}); await sleep(900);
    await pg.$eval('#snew [data-action="sn-mode"][data-v="texto"]', (e) => e.click()); await sleep(400);
    await pg.fill('#sntext', `Minha vez ${n}`); await T.tap('#snew [data-action="sn-pub"]'); await sleep(1500);
    check(`${n}: depois de publicar, fecha tudo`, !(await pg.$('#snew')) && !(await pg.$('.vezgrid')) && !(await pg.$('#stv')));
    const pub = sql(`SELECT modelo_id FROM stories WHERE user_id = '${BL.id}' AND text = 'Minha vez ${n}'`);
    check(`${n}: publicar entra na corrente`, pub.length === 1 && pub[0].modelo_id === M, JSON.stringify(pub));
    check(`${n}: sem erro nem bloqueio`, !T.av.length, T.av.join(' | '));
    await T.c.close();
    sql(`DELETE FROM stories WHERE user_id = '${BL.id}'`); sql('DELETE FROM pw_log');
  }
  /* lançar uma corrente pelo editor de texto (+ Sua vez) */
  {
    const T = await abrir(V, 390, 844, 'claro'), pg = T.pg;
    await pg.$eval('.stbar [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 6000 });
    await pg.$eval('#snew [data-action="sn-mode"][data-v="texto"]', (e) => e.click()); await sleep(400);
    await T.tap('#snew .sn-vezbtn'); await sleep(300);
    const foco = await pg.evaluate(() => document.activeElement && document.activeElement.id);
    check('390 claro: "+ Sua vez" abre o campo da pergunta (até 80 caracteres)', foco === 'vezQ' && (await pg.$eval('#vezQ', (e) => e.maxLength)) === 80, String(foco));
    await pg.keyboard.type('Qual foi o <i>melhor</i> momento do plantão?'); await T.tap('.vezask [data-action="sn-vez-ok"]');
    const pv = await pg.evaluate(() => { const e = document.querySelector('#snew .stvez.prev'); return e && { q: e.querySelector('b').textContent, x: !!e.querySelector('.stvezx'), i: !!e.querySelector('.stvzq i') }; });
    check('390 claro: a prévia mostra a pergunta escapada e dá para tirar', pv && pv.q.includes('<i>melhor</i>') && pv.x && !pv.i, JSON.stringify(pv));
    await pg.fill('#sntext', 'Lançando uma corrente'); await T.tap('#snew [data-action="sn-pub"]'); await sleep(1500);
    check('390 claro: publicar lança uma corrente nova', sql("SELECT COUNT(*) AS n FROM story_modelos WHERE pergunta LIKE 'Qual foi o %'")[0].n === 1);
    check('390 claro: sem erro nem bloqueio (lançar)', !T.av.length, T.av.join(' | '));
    await T.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
