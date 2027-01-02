/* ANÔNIMO É ANÔNIMO TAMBÉM NO PAINEL (jan/2027): publicação ou comentário anônimo denunciado mostra "Autor oculto (anônimo)", sem nome, código,
   região nem foto. Suspender funciona pela referência interna e a pessoa não aparece com o nome em nenhuma lista de suspensos.
   Confere também que o nome e o código de quem escreveu não saem em nenhuma resposta do servidor. 
   Uso: node testes/anonimo-autor-oculto.cjs (servidor local ligado). CAPTURA=pasta salva as telas; SO=390-claro roda só um tamanho/tema */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '', SO = process.env.SO || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 500) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), st = Date.now(), OC = 'Autor oculto (anônimo)';
const sql = (q) => { const f = path.join(ROOT, `.ao-${st}-${crypto.randomUUID().slice(0, 6)}.sql`); fs.writeFileSync(f, q); try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --file "${f}"`, { cwd: ROOT, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results; } finally { fs.unlinkSync(f); } };

(async () => {
  const br = await chromium.launch(); if (CAP) fs.mkdirSync(CAP, { recursive: true }); sql('DELETE FROM pw_log');
  const conta = async (name, i, region = 5) => {
    const c = await br.newContext(), r = await c.request.post(B + '/api/signup', { data: { idade: true, name, email: `${name.toLowerCase().replace(/ /g, '')}${st}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false } });
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, ck = { name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], url: B, secure: false }; await c.clearCookies(); await c.addCookies([ck]);
    return { id: u.id, ck, name, q: async (m, p, data) => { const x = await c.request.fetch(B + p, { method: m, data }); const t = await x.text(); let d = {}; try { d = JSON.parse(t); } catch {} return { s: x.status(), d, t }; } };
  };
  const adm = await conta('Dora Exemplo', 0), colega = await conta('Caio Exemplo', 1), m2 = await conta('Enzo Exemplo', 2), m3 = await conta('Flor Exemplo', 3), nomeado = await conta('Gael Exemplo Nomeado', 4);
  /* quem escreve tudo anônimo: nome e região que não se repetem em mais ninguém */
  const A = await conta('Zuleide Exemplo Secreta', 5), A2 = await conta('Zoraide Exemplo Secreta', 6);
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${adm.id}'; UPDATE users SET verified = 1, presenca_perguntada = 1 WHERE id IN ('${adm.id}', '${colega.id}'); UPDATE users SET verified = 0 WHERE id IN ('${A.id}', '${A2.id}')`);
  const vaza = (t, p = A) => t.includes(p.id) || t.includes(p.name) || /Secreta/i.test(t);
  const pub = async (p, text, anon = true) => { const r = await p.q('POST', '/api/posts', { cat: 'geral', scope: 'brasil', text, anon }); if (r.s !== 201) throw new Error('post: ' + r.t); return r.d.id || r.d.post.id; };
  const den = (p, id, tipo = 'posts') => p.q('POST', `/api/${tipo}/${id}/report`, { reason: 'Outro' });

  const P1 = await pub(A, `Relato anônimo de exemplo https://exemplo.com @${colega.name}`), PC = await pub(colega, 'Publicação com nome para comentar', false), PN = await pub(nomeado, 'Publicação com nome denunciada', false);
  await A.q('POST', `/api/posts/${PC}/comments`, { text: 'Comentário anônimo de exemplo', anon: true });
  const cid = sql(`SELECT id FROM comments WHERE user_id = '${A.id}'`)[0].id;
  for (const p of [colega, m2, m3]) { await den(p, P1); await den(p, PN); } await den(m2, cid, 'comments');
  /* denúncia em formato antigo */
  const velha = crypto.randomUUID();
  sql(`INSERT INTO msg_reports (id, message_id, conv_id, reporter_id, reported_id, text_snapshot, created_at, handled) VALUES ('${velha}', 'comentario:${crypto.randomUUID()}', '', '${m3.id}', '${A.id}', '[Denúncia de comentário — 1 denúncia]' || char(10) || '[Apagado junto com a conta]' || char(10) || 'Autor: Profissional anônimo (conta: ${A.name})' || char(10) || 'No post: Exemplo' || char(10) || 'Comentário: Texto antigo de exemplo', ${st}, 0)`);

  /* 1) nenhuma resposta do servidor entrega quem escreveu */
  const rep = await adm.q('GET', '/api/admin/reports'), i1 = (rep.d.items || []).find((x) => x.id === P1) || {}, iN = (rep.d.items || []).find((x) => x.id === PN) || {};
  check('Painel, publicações denunciadas: o nome e o código do autor não vêm', rep.s === 200 && !!i1.id && !vaza(rep.t), i1);
  check('vem "Autor oculto (anônimo)", sem código, região ou "já suspenso"', i1.author === OC && !('authorId' in i1) && !('region' in i1) && !('suspended' in i1), i1);
  check('a hora é só a hora cheia, como no feed', i1.t % 3600000 === 0 && i1.ta === 1, i1.t);
  check('publicação com nome continua igual no Painel', iN.author === nomeado.name && iN.authorId === nomeado.id && iN.region === 5, iN);
  const mr = await adm.q('GET', '/api/admin/msg-reports'), an = (mr.d.items || []).filter((x) => x.anon);
  check('Painel, comentários denunciados (novo e antigo): sem nome nem código', mr.s === 200 && mr.d.items.length >= 2 && an.length === 2 && !vaza(mr.t), mr.d.items);
  check('o texto da denúncia fica inteiro, só o autor some', an.some((x) => /Texto antigo de exemplo/.test(x.text)) && an.every((x) => x.text.includes('Autor: ' + OC) && !/\(conta/.test(x.text) && !/junto com a conta/.test(x.text)), an.map((x) => x.text));
  check('sem o número de denúncias da pessoa (ligaria um texto ao outro)', an.every((x) => x.dtot === undefined && x.dppl === undefined && x.reportedId === undefined));
  check('o nome nem é guardado na denúncia nova', !sql(`SELECT text_snapshot AS t FROM msg_reports WHERE reported_id = '${A.id}' AND id != '${velha}'`).some((x) => /Secreta/.test(x.t)));
  const ROTAS = ['/api/posts?scope=brasil', `/api/posts?id=${P1}`, `/api/posts?id=${PC}`, `/api/posts/${PC}/comments`, `/api/posts/${P1}/comments`, '/api/search?q=relato', '/api/search?q=secreta&type=posts', '/api/trending', '/api/saved', '/api/notifications?full=1', '/api/notifications', `/api/posts/${P1}/likes`, '/api/gostos/sugestoes'];
  for (const [n, p, rs] of [['colega', colega, ROTAS], ['quem administra', adm, [...ROTAS, '/api/admin/painel/alertas', '/api/admin/painel/acao', '/api/admin/overview', '/api/admin/feedback', '/api/admin/content']]]) {
    await p.q('POST', `/api/posts/${P1}/save`); const mau = []; for (const u of rs) { const r = await p.q('GET', u); if (r.s >= 500 || vaza(r.t)) { if (/search\?q=secreta/.test(u) && !(r.d.posts || []).length && !vaza(JSON.stringify(r.d.posts || []))) continue; mau.push([u, r.s]); } }
    check(`${n}: ${rs.length} rotas sem o nome nem o código de quem publicou anônimo`, !mau.length, mau);
  }
  const s1 = await br.newContext().then((c) => c.request.get(B + `/p/${P1}`)).then((r) => r.text()).catch(() => ''); check('link público da publicação: sem o autor', !vaza(s1));

  /* 2) suspender sem nome */
  await A.q('GET', '/api/me'); const antes = (await adm.q('GET', '/api/admin/overview')).d.pending;
  const del = await adm.q('POST', `/api/admin/posts/${P1}/delete`, { suspend: true });
  check('suspender pela publicação: funciona e a resposta não diz quem é', del.s === 200 && !vaza(del.t) && sql(`SELECT suspended AS s FROM users WHERE id = '${A.id}'`)[0].s === 1, del.t);
  check('a pessoa não entra mais', (await A.q('GET', '/api/notifications')).s === 401);
  const su = await adm.q('GET', '/api/admin/users?f=suspended');
  check('Usuários › Suspensos: só a referência, sem nome', !vaza(su.t) && (su.d.ocultos || []).length === 1 && !su.t.includes(A.id), su.d);
  check('buscar pelo nome em Suspensos não entrega', !vaza((await adm.q('GET', '/api/admin/users?f=suspended&q=zuleide')).t));
  const tu = (await adm.q('GET', '/api/admin/users?f=all&q=zuleide')).d.users[0]; check('em Todos, a pessoa não aparece como suspensa', tu && tu.suspended === false, tu);
  check('Alertas: o nome não entra em "Contas suspensas"', !vaza((await adm.q('GET', '/api/admin/painel/alertas')).t));
  check('o número de cadastros a conferir não muda (não entrega quem sumiu)', (await adm.q('GET', '/api/admin/overview')).d.pending === antes, antes);
  check('gerar link de senha não diz "Conta suspensa"', (await adm.q('POST', `/api/admin/users/${A.id}/reset-link`)).s === 200);
  const rg = (su.d.ocultos || ['x'])[0]; check('reativar pela referência', (await adm.q('POST', `/api/admin/ocultos/${rg}/reativar`)).s === 200 && sql(`SELECT suspended AS s FROM users WHERE id = '${A.id}'`)[0].s === 0);
  check('reativado: sai da lista', !((await adm.q('GET', '/api/admin/users?f=suspended')).d.ocultos || []).length);
  check('quem não administra não usa essa rota', [403, 404].includes((await colega.q('POST', `/api/admin/ocultos/${rg}/reativar`)).s));
  const ms = await adm.q('POST', `/api/admin/msg-reports/${velha}/suspend`); check('suspender pelo comentário anônimo também funciona, sem nome', ms.s === 200 && !vaza(ms.t) && !vaza((await adm.q('GET', '/api/admin/users?f=suspended')).t) && sql(`SELECT suspended AS s FROM users WHERE id = '${A.id}'`)[0].s === 1, ms.t);
  const PA = await pub(adm, 'Anônimo de quem administra'); await den(colega, PA); const pa = await adm.q('POST', `/api/admin/posts/${PA}/delete`, { suspend: true });
  check('autor que não pode ser suspenso: apaga e avisa, sem dizer quem é', pa.s === 200 && pa.d.naoDeu === true, pa.t);
  await adm.q('POST', `/api/admin/users/${nomeado.id}/suspend`, { on: true }); const sn = await adm.q('GET', '/api/admin/users?f=suspended'); check('suspender com nome continua igual', sn.d.users.some((x) => x.id === nomeado.id && x.suspended) && (sn.d.ocultos || []).length === 1);
  await adm.q('POST', `/api/admin/users/${nomeado.id}/suspend`, { on: false });

  /* 3) telas */
  const cols = sql('PRAGMA table_info(posts)').map((x) => x.name);
  const roda = async ([W, H, tema], k) => {
    const n = `${W} ${tema}: `, pid = crypto.randomUUID(), txt = `Exemplo anônimo ${W} ${tema}`, mid = crypto.randomUUID();
    sql(`UPDATE users SET suspended = 0 WHERE id IN ('${A.id}', '${A2.id}'); DELETE FROM config WHERE k LIKE 'susp_anon:%'; DELETE FROM reports; UPDATE msg_reports SET handled = 1;
      INSERT INTO posts (${cols.join(',')}) SELECT ${cols.map((c) => ({ id: `'${pid}'`, user_id: `'${A2.id}'`, text: `'${txt}'`, anon: 1, author_name: 'NULL', created_at: st + k }[c] || c)).join(',')} FROM posts WHERE id = '${PC}'; INSERT INTO reports (post_id, user_id, created_at) VALUES ('${pid}', '${m2.id}', ${st}), ('${pid}', '${m3.id}', ${st}), ('${pid}', '${colega.id}', ${st});
      INSERT INTO msg_reports (id, message_id, conv_id, reporter_id, reported_id, text_snapshot, created_at, handled) VALUES ('${mid}', 'comentario:${crypto.randomUUID()}', '', '${m3.id}', '${A.id}', '[Motivo: Outro]' || char(10) || '[Denúncia de comentário]' || char(10) || 'Autor: Profissional anônimo (conta: ${A.name})' || char(10) || 'No post: Exemplo' || char(10) || 'Comentário: Comentário anônimo ${W} ${tema}', ${st}, 0)`);
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies([adm.ck]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_relatou: '1', unirad_ofc_sg: '1', unirad_feliz_visto: '2027' })) localStorage.setItem(a, v); }, tema);
    const p = await c.newPage(), erros = []; p.on('pageerror', (e) => erros.push(String(e)));
    const foto = async (nome) => { if (CAP) { await sleep(500); await p.screenshot({ path: path.join(CAP, `${nome}-${W}-${tema}.png`) }); } };
    const tela = () => p.evaluate(() => ({ t: [...document.querySelectorAll('.overlay, [role=dialog]')].map((x) => x.innerText).join(' '), vaza: document.documentElement.scrollWidth - innerWidth }));
    await p.goto(B + '/'); await p.waitForSelector('article.post', { timeout: 20000 }); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
    await p.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-admin'; document.querySelector('main').appendChild(b); b.click(); b.remove(); });
    await p.locator('[data-action=adm-tab][data-v=mod]').click(); await p.waitForSelector(`[data-action=adm-del][data-id="${pid}"]`); let j = await tela();
    const card = await p.locator('.acard', { hasText: txt }).innerText();
    check(n + 'o cartão mostra "Autor oculto (anônimo)", sem nome nem região', card.includes(OC) && !/Secreta|Região/.test(card) && j.vaza <= 0, card);
    check(n + 'o comentário anônimo também', !/Secreta/.test(j.t) && j.t.split(OC).length >= 3); await foto('1-denuncias');
    await p.locator(`[data-action=adm-del][data-id="${pid}"][data-suspend]`).click(); const ja = p.locator('button[data-why="ok"]'); await ja.waitFor(); j = await tela();
    check(n + 'pergunta antes: "Suspender o autor desta publicação anônima?"', j.t.includes('Suspender o autor desta publicação anônima?') && j.t.includes('O nome não aparece para você') && j.vaza <= 0); await foto('2-confirmar');
    await ja.click(); await p.waitForSelector(`[data-action=adm-del][data-id="${pid}"]`, { state: 'detached' }); await ja.waitFor({ state: 'detached' });
    await p.locator(`[data-action=adm-mr][data-act=suspend][data-id="${mid}"]`).click(); await ja.waitFor(); j = await tela(); check(n + 'no comentário: "Suspender o autor deste comentário anônimo?"', j.t.includes('Suspender o autor deste comentário anônimo?'));
    await ja.click(); await p.waitForSelector(`[data-action=adm-mr][data-id="${mid}"]`, { state: 'detached' }); await ja.waitFor({ state: 'detached' });
    await p.locator('[data-action=adm-tab][data-v=usr]').click(); await p.locator('[data-action=adm-f][data-v=suspended]').click(); await p.waitForSelector('#admocu').catch(() => {}); j = await tela();
    const bt = p.locator('[data-action=adm-ocreat]'); check(n + 'Suspensos: dois "Autor oculto", com Reativar, sem nome', (await bt.count()) === 2 && !/Secreta|Ninguém encontrado/.test(j.t) && j.vaza <= 0, await bt.count()); await foto('3-suspensos');
    if (await bt.count()) { await bt.first().click(); await p.waitForFunction(() => document.querySelectorAll('[data-action=adm-ocreat]').length === 1).catch(() => {}); check(n + 'Reativar tira da lista', (await bt.count()) === 1); }
    check(n + 'nenhum erro no app', !erros.length, erros); await c.close();
  };
  let k = 0; for (const T of [[390, 844, 'claro'], [390, 844, 'escuro'], [360, 780, 'claro'], [360, 780, 'escuro']]) { k++; if (!SO || SO === `${T[0]}-${T[2]}`) await roda(T, k).catch((e) => check(`${T[0]} ${T[2]}: sem erro no teste`, false, String(e).slice(0, 300))); }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
