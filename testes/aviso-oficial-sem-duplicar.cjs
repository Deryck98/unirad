/* A) Tipo "Aviso" só da conta oficial UniRad (tela e servidor); avisos antigos de pessoas continuam.
   B) Não duplicar nem desfazer: status, cobrança e chat reenviados não saem duas vezes; toque duplo não desfaz; voto que falha volta.
   Antes: falha. Depois: passa. Precisa do wrangler dev --test-scheduled em :8787. Uso: node testes/aviso-oficial-sem-duplicar.cjs
   Com CAP=pasta, guarda as capturas (iPhone 13 simulado, 390 e 360, claro e escuro). */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sql = (q) => { for (let i = 0; ; i++) try { return JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString())[0].results; } catch (e) { if (i > 3) throw e; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tag = [...Array(6)].map(() => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
const uuid = () => crypto.randomUUID(), POST = 'form[data-form="post"]', AV = POST + ' [data-for="catSel"][data-v="aviso"]';

/* sem PARTE: roda os 5 blocos, 3 por vez, cada um no seu processo (a consulta ao banco para o processo por 1 a 2 s) */
if (!process.env.PARTE) {
  const fila = [...'ABCDE']; let ruim = 0;
  const um = () => { const p = fila.shift(); if (!p) return Promise.resolve(); return new Promise((ok) => require('child_process').execFile(process.execPath, [__filename], { env: { ...process.env, PARTE: p }, maxBuffer: 1e7 }, (e, out, er) => { console.log(`— bloco ${p}\n${out}${e ? er : ''}`); if (e) ruim++; ok(); })).then(um); };
  Promise.all([um(), um(), um()]).then(() => { console.log(ruim ? `${ruim} bloco(s) com falha` : 'Tudo OK'); process.exit(ruim ? 1 : 0); });
} else (async () => {
  sql('DELETE FROM pw_log');
  const br = await chromium.launch();
  const api = (pg, m, u, b, h) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, d: await r.json().catch(() => null) }; }, { m, u, b, h });
  const inicio = async (pg) => { await pg.goto(B + '/'); await pg.waitForSelector('.nav', { timeout: 20000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(900); };
  const conta = async (nome, w = 390, tema = 'claro', role = 'Técnico em Radiologia') => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: w === 360 ? 640 : 664 }, serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', '9e15'); }, tema);
    const pg = await c.newPage(); pg.erros = []; pg.on('pageerror', (e) => pg.erros.push(e.message)); pg.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) pg.erros.push(m.text()); }); pg.on('dialog', (d) => d.accept());
    await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `ao${Math.random().toString(36).slice(2, 10)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role, region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (r.s !== 201) throw new Error('cadastro ' + r.s + JSON.stringify(r.d));
    await inicio(pg); return { c, pg, id: r.d.user.id };
  };
  const act = (pg, a, d = {}, n = 1) => pg.evaluate(({ a, d, n }) => { for (let i = 0; i < n; i++) { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); } }, { a, d, n });
  /* dois toques de verdade no botão que está na tela (o segundo no botão que estiver lá depois do primeiro), com o servidor lento */
  const dois = (pg, s) => pg.evaluate(async (s) => { const t = () => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }; const a = t(); await new Promise((r) => setTimeout(r, 120)); t(); return a; }, s);
  const toast = (pg) => pg.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
  const foto = async (pg, nome) => { if (CAP) { fs.mkdirSync(CAP, { recursive: true }); await pg.evaluate(() => { const t = document.getElementById('toast'); if (t) t.classList.remove('show'); }); await sleep(450); await pg.screenshot({ path: path.join(CAP, nome + '.png') }); } };

  const A = await conta('Autora Exemplo'), C = await conta('Aaa Colega Exemplo') /* a lista do chat vem por ordem de nome */, F = await conta('Fundadora Exemplo');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.id}'`); await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });

  const parteA = async () => {
    const pg = F.pg;
    /* servidor */
    let r = await api(A.pg, 'POST', '/api/posts', { cat: 'aviso', scope: 'brasil', anon: false, text: 'Aviso de pessoa ' + tag });
    check('servidor recusa Aviso de pessoa, com mensagem simples', r.s === 403 && /só da conta oficial/.test(r.d.error), JSON.stringify(r));
    r = await api(A.pg, 'POST', '/api/posts', { cat: 'aviso', scope: 'brasil', anon: true, official: true, text: 'Aviso de pessoa ' + tag }); check('servidor recusa Aviso de pessoa que se diz oficial', r.s === 403);
    r = await api(pg, 'POST', '/api/posts', { cat: 'aviso', scope: 'brasil', anon: false, text: 'Aviso pessoal da fundadora ' + tag }); check('servidor recusa Aviso da fundadora em nome próprio', r.s === 403);
    r = await api(pg, 'POST', '/api/posts', { cat: 'aviso', scope: 'brasil', official: true, text: 'Aviso oficial ' + tag }); check('servidor aceita Aviso da conta oficial', r.s === 201, JSON.stringify(r));
    /* tela */
    for (const [n, P] of [['conta comum', A], ['fundadora na conta pessoal', F]]) {
      await inicio(P.pg); await act(P.pg, 'new-post'); await P.pg.waitForSelector(POST);
      check(`${n}: "Nova publicação" sem o tipo Aviso`, !(await P.pg.locator(AV).count()) && !(await P.pg.locator('#catSel option[value=aviso]').count()) && (await P.pg.locator(POST + ' [data-for="catSel"]').count()) >= 4);
    }
    /* botão do fundador */
    await inicio(pg); await act(pg, 'open-announce'); await pg.waitForSelector(POST);
    check('"Publicar aviso do UniRad" abre com Aviso marcado', await pg.evaluate(() => document.getElementById('catSel').value === 'aviso' && document.getElementById('ofcChk').checked));
    await pg.uncheck('#ofcChk'); check('desligou "como UniRad": Aviso some e o tipo vira Geral', await pg.evaluate(() => document.getElementById('catSel').value === 'geral' && document.querySelector('[data-for=catSel][data-v=aviso]').hidden));
    /* aviso antigo de pessoa */
    r = await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Aviso antigo ' + tag }); const id = r.d.id; sql(`UPDATE posts SET cat = 'aviso' WHERE id = '${id}'`);
    await inicio(A.pg); const vi = () => A.pg.locator(`article.post[data-pid="${id}"] .avbox`).count();
    check('aviso antigo de pessoa continua no feed, no quadro de destaque', (await vi()) === 1);
    await act(A.pg, 'menu-post', { id }); await sleep(300); await act(A.pg, 'menu-edit'); await A.pg.fill('[data-form=edit] [name=text]', 'Aviso antigo editado ' + tag); await A.pg.click('[data-form=edit] [type=submit]'); await sleep(900);
    const e = sql(`SELECT text, cat FROM posts WHERE id = '${id}'`)[0]; check('editar um aviso antigo funciona e ele continua Aviso', e.text === 'Aviso antigo editado ' + tag && e.cat === 'aviso' && (await vi()) === 1, JSON.stringify(e));
    /* rascunho antigo */
    await A.pg.evaluate((id) => localStorage.setItem('unirad_post_rasc:' + id, JSON.stringify({ v: { text: 'Rascunho de aviso', cat: 'aviso', scope: 'brasil', anon: false } })), A.id);
    await act(A.pg, 'new-post'); await A.pg.waitForSelector(POST);
    check('rascunho antigo de Aviso abre como Geral, com o texto', await A.pg.evaluate(() => { const f = document.querySelector('form[data-form=post]').elements; return f.cat.value === 'geral' && f.text.value === 'Rascunho de aviso' && document.querySelector('[data-for=catSel].on').dataset.v === 'geral' && f.scope.value === 'brasil'; }));
    /* agendado antigo */
    const ag = uuid(); sql(`INSERT INTO agendados (id, user_id, quando, dados, created_at) VALUES ('${ag}', '${A.id}', 1, '${JSON.stringify({ cat: 'aviso', scope: 'regiao', text: 'Agendado antigo ' + tag, anon: false })}', 1)`);
    await A.pg.evaluate((u) => fetch(u), '/__scheduled?cron=*/10+*+*+*+*'); await sleep(1500);
    let pa = []; for (let i = 0; i < 6 && !pa.length; i++) { await sleep(700); pa = sql(`SELECT cat FROM posts WHERE id = '${ag}'`); } check('Aviso que já estava agendado por uma pessoa não se perde: sai como Geral', pa.length === 1 && pa[0].cat === 'geral', JSON.stringify(pa));
    /* capturas e modo UniRad */
    for (const w of [390, 360]) for (const t of ['claro', 'escuro']) {
      for (const P of [A, F]) { await P.pg.setViewportSize({ width: w, height: w === 360 ? 640 : 664 }); await P.c.addInitScript((t) => localStorage.setItem('unirad-tema', t), t); await P.pg.evaluate((o) => { Object.keys(localStorage).filter((k) => k.startsWith('unirad_post_rasc')).forEach((k) => localStorage.removeItem(k)); if (o) sessionStorage.setItem('unirad-atuar', '1'); }, P === F); await inicio(P.pg); await act(P.pg, 'new-post'); await P.pg.waitForSelector(POST); }
      check(`${w} ${t}: comum sem Aviso; UniRad com Aviso, sem passar da tela`, !(await A.pg.locator(AV).count()) && (await F.pg.locator(AV).isVisible()) && (await F.pg.evaluate(() => document.querySelector('#gsheet').scrollWidth <= innerWidth)));
      await foto(A.pg, `sem-aviso-conta-comum-${w}-${t}`); await foto(F.pg, `com-aviso-unirad-${w}-${t}`);
    }
    await F.pg.click(AV); await F.pg.fill(POST + ' [name=text]', 'Aviso pela tela ' + tag); await F.pg.click('#postGo'); /* antes de enviar, mostra quantas pessoas recebem */ await F.pg.waitForSelector('#motivo [data-why="ok"]'); await sleep(300); await F.pg.click('#motivo [data-why="ok"]'); await sleep(2000);
    const o = sql(`SELECT cat, official FROM posts WHERE text = 'Aviso pela tela ${tag}'`); check('UniRad publica Aviso pela tela', o.length === 1 && o[0].cat === 'aviso' && o[0].official === 1, JSON.stringify(o));
  };

  const parteB = async (bl) => {
    const D = await conta('Dupla Exemplo'), pg = D.pg, c = (await api(C.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post da colega ' + tag })).d.id;
    const cm = (await api(C.pg, 'POST', `/api/posts/${c}/comments`, { text: 'Comentário da colega', anon: false })).d.id;
    const enq = (await api(C.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'regiao', anon: false, text: 'Enquete ' + tag, poll: ['Manhã', 'Noite'] })).d.id;
    const cob = (await api(C.pg, 'POST', '/api/demands', { body: 'crtr', text: 'Cobrança da colega ' + bl + tag })).d.id;
    const com = (await api(C.pg, 'POST', '/api/communities', { name: 'Grupo ' + bl + tag, description: 'Teste', color: 1 })).d.id;
    const evr = await api(C.pg, 'POST', '/api/events', { kind: 'Evento', title: 'Encontro ' + tag, date: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), place: 'Online', scope: 'regiao' });
    /* servidor lento: cada gravação demora 0,9 s; conta quantas saíram */
    let n = {}, lento = 900, cai = null;
    await pg.route('**/api/**', async (r) => {
      const q = r.request(), u = new URL(q.url()).pathname; if (q.method() === 'GET') return r.continue();
      n[u] = (n[u] || 0) + 1; await sleep(lento);
      if (cai && u.includes(cai)) { const resp = await r.fetch().catch(() => null); cai = null; void resp; return r.abort(); } /* gravou e a internet caiu antes da resposta */
      return r.continue().catch(() => {});
    });
    const uma = (s) => { const k = Object.keys(n).filter((x) => x.includes(s)); return k.length === 1 && n[k[0]] === 1; };
    const testa = async (nome, abre, sel, rota, q, texto) => {
      await inicio(pg); await abre(); await pg.waitForSelector(sel, { timeout: 8000 }).catch(() => {}); await sleep(300); n = {};
      const foi = await dois(pg, sel); await sleep(350); const esp = await pg.evaluate(() => [...document.querySelectorAll('.espera,.envgira')].length); await sleep(1500);
      let v = 0; for (let i = 0; i < 6 && !v; i++) { v = sql(q)[0].v; if (!v) await sleep(700); } await pg.waitForFunction(() => !document.querySelector('.espera'), null, { timeout: 6000 }).catch(() => {}); check(`${nome}: dois toques valem um só`, foi && uma(rota) && v === 1, JSON.stringify({ foi, n, v }));
      if (nome === 'seguir') check('seguir: muda na hora, sem "carregando" (pedido do fundador, ver seguir-na-hora.cjs)', esp === 0, String(esp));
      else if (!texto) check(`${nome}: mostra "carregando" enquanto espera e depois some`, esp > 0 && !(await pg.locator('.espera').count()), String(esp));
    };
    if (bl === 'B') {
    const art = `article.post[data-pid="${c}"] `, nada = async () => {};
    await testa('salvar', nada, art + '[data-action="save-post"]', '/save', `SELECT COUNT(*) AS v FROM saves WHERE user_id = '${D.id}'`);
    await testa('republicar', () => act(pg, 'share-post', { id: c }), '#gsheet [data-action="repost"]', '/repost', `SELECT COUNT(*) AS v FROM reposts WHERE user_id = '${D.id}'`);
    await testa('seguir', () => act(pg, 'view-user', { id: C.id }), '[data-action="follow"]', '/follow', `SELECT COUNT(*) AS v FROM follows WHERE follower_id = '${D.id}' AND followee_id = '${C.id}'`);
    /* o raio não entra aqui: acende na hora, sem "carregando", e tocar de novo apaga (ver raio-na-hora.cjs) */
    await testa('apoiar cobrança', () => act(pg, 'open-demands'), `[data-action="support-demand"][data-id="${cob}"]`, '/support', `SELECT COUNT(*) AS v FROM demand_support WHERE user_id = '${D.id}'`);
    if (evr.s !== 201) console.log('evento', JSON.stringify(evr));
    await testa('Eu vou', async () => { await act(pg, 'open-agenda'); }, '[data-action="ev-going"]', '/going', `SELECT COUNT(*) AS v FROM event_going WHERE user_id = '${D.id}'`);
    await testa('entrar na comunidade', () => act(pg, 'comm-open', { id: com }), '[data-action="comm-join"]', '/join', `SELECT COUNT(*) AS v FROM community_members WHERE user_id = '${D.id}'`);
    await inicio(pg); await act(pg, 'comm-open', { id: com }); await sleep(1200); n = {}; await act(pg, 'comm-leave', {}, 2); /* a pergunta agora é a janela do app */ await pg.waitForSelector('#motivo [data-why="ok"]'); await sleep(300); await pg.click('#motivo [data-why="ok"]'); await sleep(2000); check('sair da comunidade: dois toques, um pedido', uma('/leave') && sql(`SELECT COUNT(*) AS v FROM community_members WHERE user_id = '${D.id}'`)[0].v === 0, JSON.stringify(n));
    const lg = (await api(C.pg, 'POST', '/api/places', { name: 'Local Inventado ' + tag, kind: 'hospital' })).d.id;
    await testa('acompanhar', () => act(pg, 'open-place', { id: lg }), '[data-action="watch"]', '/watch', `SELECT COUNT(*) AS v FROM watch WHERE user_id = '${D.id}'`);
    }
    if (bl === 'C') {
    /* enquete */
    const op = (i) => `article.post[data-pid="${enq}"] [data-action="vote"][data-i="${i}"]`, vot = () => pg.evaluate((s) => [...document.querySelectorAll(s)].map((b) => b.getAttribute('aria-pressed') + b.textContent).join('|'), `article.post[data-pid="${enq}"] [data-action="vote"]`);
    await inicio(pg); const v0 = await vot(); await pg.route('**/vote', (r) => r.abort()); await pg.click(op(0)); await sleep(500);
    check('voto sem internet: volta ao que era e avisa', v0 !== '' && (await vot()) === v0 && (await toast(pg)) === 'Não deu certo', JSON.stringify([v0, await vot(), await toast(pg)]));
    await pg.unroute('**/vote'); await sleep(500); n = {}; await dois(pg, op(0)); await sleep(2200); check('votar: vale o último toque (dois toques = pôs e tirou)', (await vot()) === v0 && sql(`SELECT COUNT(*) AS v FROM poll_votes WHERE user_id = '${D.id}'`)[0].v === 0, JSON.stringify(n)); await pg.click(op(0)); await sleep(1200);
    const v1 = await vot(); await pg.route('**/vote', (r) => r.abort()); await pg.click(op(1)); await sleep(700); check('trocar o voto sem internet: continua no voto anterior', v1 !== v0 && (await vot()) === v1, JSON.stringify([v1, await vot()])); await pg.unroute('**/vote');
    /* cobrança */
    const cobs = () => sql(`SELECT COUNT(*) AS v FROM demands WHERE user_id = '${D.id}'`)[0].v, SD = '[data-action="send-demand"]';
    await inicio(pg); await act(pg, 'open-demands'); await sleep(500); await act(pg, 'new-demand'); await pg.fill('#dtext', 'curta'); await pg.click(SD); await pg.waitForFunction(() => /letras/.test([...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' ')), null, { timeout: 8000 }).catch(() => {});
    check('cobrança com erro: mensagem clara e o botão volta', /10 letras/.test(await pg.locator('.cpmsg').innerText()) && (await pg.locator(SD).innerText()) === 'Publicar cobrança' && await pg.locator(SD).isEnabled());
    await sleep(1000); await pg.fill('#dtext', 'Fiscalizar a carga horária ' + tag); n = {}; lento = 3000; cai = '/demands'; await dois(pg, SD);
    const bt = await pg.evaluate((s) => { const b = document.querySelector(s); return [b.disabled, b.textContent]; }, SD); await foto(pg, 'cobranca-enviando-390-claro');
    check('cobrança: o botão trava e mostra "Enviando…"', bt[0] && bt[1] === 'Enviando…', JSON.stringify(bt)); await pg.waitForFunction(() => /Sem conexão/.test((document.getElementById('formError') || {}).textContent), null, { timeout: 15000 }).catch(() => {});
    check('cobrança: dois toques criam uma só; a internet caiu depois de gravar e a pessoa vê o erro', uma('/demands') && cobs() === 1 && /Sem conexão/.test(await pg.locator('#formError').innerText().catch(() => '')), JSON.stringify([n, cobs()]));
    await pg.click(SD); await pg.waitForSelector('#dtext', { state: 'detached', timeout: 15000 }).catch(() => {}); check('cobrança: tentar de novo não cria outra e fecha', cobs() === 1 && !(await pg.locator('#dtext').count()), String(cobs()));
    }
    if (bl === 'D') {
    const manda = () => pg.evaluate(() => document.querySelector('[data-action="stedit-send"]').click()); /* a mensagem de erro pode estar por cima por uns segundos */
    const caiu = () => pg.waitForFunction(() => /Sem conexão/.test((document.getElementById('toast') || {}).textContent), null, { timeout: 20000 }).catch(() => {}), fechou = () => pg.waitForSelector('[data-action="stedit-send"]', { state: 'detached', timeout: 20000 }).catch(() => {});
    /* status: servidor e tela */
    const sts = () => sql(`SELECT COUNT(*) AS v FROM stories WHERE user_id = '${D.id}'`)[0].v, k = uuid();
    const r1 = await api(C.pg, 'POST', '/api/stories', { cid: k, text: 'Status repetido', bg: 1, anon: true }), r2 = await api(C.pg, 'POST', '/api/stories', { cid: k, text: 'Status repetido', bg: 1, anon: true }), r3 = await api(A.pg, 'POST', '/api/stories', { cid: k, text: 'Outra pessoa', bg: 1 });
    check('servidor: o mesmo status enviado duas vezes é um só, e o id de outra pessoa não revela nada', r1.s === 201 && r2.s === 200 && r2.d.id === k && r3.s === 201 && r3.d.id !== k && !r3.d.dup, JSON.stringify([r1, r2, r3]));
    await inicio(pg); await act(pg, 'new-story'); await sleep(500); await pg.setInputFiles('#snFile', { name: 'f.png', mimeType: 'image/png', buffer: await pg.locator('.nav').screenshot() }); await pg.waitForSelector('[data-action="stedit-send"]', { timeout: 10000 }); await sleep(900);
    n = {}; cai = '/api/stories'; await dois(pg, '[data-action="stedit-send"]'); await caiu(); check('status com foto: gravou, a internet caiu, a tela continua aberta', sts() === 1 && (await pg.locator('[data-action="stedit-send"]').count()) > 0, JSON.stringify([n, sts()]));
    await manda(); await fechou(); check('status com foto: tentar de novo não publica duas vezes', sts() === 1 && !(await pg.locator('[data-action="stedit-send"]').count()), String(sts()));
    await inicio(pg); const comp = async () => { await act(pg, 'share-post', { id: c }); await sleep(400); await act(pg, 'post-to-status', { id: c }); await pg.waitForSelector('[data-action="stedit-send"]', { timeout: 8000 }); await sleep(700); };
    await comp(); cai = '/api/stories'; await manda(); await caiu(); const s2 = sts(); await manda(); await fechou();
    check('post no status: tentar de novo não publica duas vezes', s2 === 2 && sts() === 2, JSON.stringify([s2, sts()]));
    await inicio(pg); await comp(); await manda(); await fechou(); check('compartilhar de novo de propósito publica outro', sts() === 3, String(sts()));
    }
    if (bl === 'E') {
    /* chat: perfil e publicação */
    sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, status, created_at) VALUES ('${C.id}', '${D.id}', 'ok', 1), ('${D.id}', '${C.id}', 'ok', 1)`);
    const msgs = (kd) => sql(`SELECT COUNT(*) AS v FROM messages WHERE sender_id = '${D.id}' AND kind = '${kd}'`)[0].v;
    await inicio(pg); await act(pg, 'share-profile', { id: A.id, name: 'Autora Exemplo' }); const row = `#sharelist [data-action="shareto-send"][data-id="${C.id}"]`; await pg.waitForSelector(row, { timeout: 8000 });
    n = {}; cai = '/messages'; await dois(pg, row); await sleep(1000); const env = await pg.evaluate((s) => [document.querySelector(s).disabled, document.querySelector(s).textContent.includes('Enviando…')], row); await foto(pg, 'chat-enviando-390-claro'); await sleep(2500);
    check('perfil no chat: o botão trava, mostra "Enviando…" e dois toques mandam uma vez', env[0] && env[1] && msgs('profile') === 1 && uma('/messages'), JSON.stringify([env, n, msgs('profile')]));
    if (await pg.locator(row).count()) await pg.click(row); await pg.waitForSelector(row, { state: 'detached', timeout: 15000 }).catch(() => {}); check('perfil no chat: tentar de novo não manda repetido e fecha', msgs('profile') === 1 && !(await pg.locator(row).count()), String(msgs('profile')));
    await inicio(pg); await act(pg, 'share-post', { id: c }); await sleep(400); await act(pg, 'post-to-chat'); const pes = `#shgrade [data-id="${C.id}"]`; await pg.waitForSelector(pes, { timeout: 8000 }); await pg.click(pes); await sleep(300);
    n = {}; cai = '/messages'; await dois(pg, '#shpe [data-action="cpt-envia"]'); await sleep(3200); await pg.click('#shpe [data-action="cpt-envia"]').catch(() => {}); await sleep(3200); check('publicação no chat: dois toques, queda e nova tentativa mandam uma só', msgs('post') === 1, JSON.stringify([n, msgs('post')]));
    }
    check(`bloco ${bl}: nenhum erro na página`, !pg.erros.length, pg.erros.join(' | '));
  };
  const so = process.env.PARTE; const rs = await Promise.allSettled([so.includes('A') && parteA(), ...['B', 'C', 'D', 'E'].filter((x) => so.includes(x)).map(parteB)]);
  for (const r of rs) if (r.status === 'rejected') check('rodou até o fim', false, String(r.reason).slice(0, 500));
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
