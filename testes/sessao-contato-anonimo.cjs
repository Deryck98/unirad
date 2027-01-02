/* Sessão vencida, contato para quem não entra, pista do anônimo, conferência do e-mail e sair sem internet (dez/2026).
   No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/sessao-contato-anonimo.cjs (servidor local, migrações no banco local; CAP=pasta guarda as telas;
   PARTE=renova, sessao, contato, anonimo, email ou sair roda só uma) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 500) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: process.env.DBROOT || ROOT, stdio: 'pipe' }).toString()).pop().results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), SENHA = 'senha12345';
const TA = 'form[data-form="post"] [name=text]', IG = 'a[href="https://instagram.com/unirad.oficial"]', FIM = 'Sua sessão acabou. Entre de novo para continuar.', FORA = 'Esta publicação não está disponível.';
const TELAS = [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']];

(async () => {
  sql('DELETE FROM pw_log');
  const br = await chromium.launch();
  const cria = async (nome, extra = {}) => {
    const c = await br.newContext(), email = `sc${Math.random().toString(36).slice(2, 11)}@exemplo.com`, crtr = String(100000 + Math.floor(Math.random() * 800000)) + 'T'; let r;
    r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email, crtr, role: 'Técnico em Radiologia', region: 7, password: SENHA, fill: 5000, anon: false } });
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, ck = { name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], url: B, secure: false }; await c.clearCookies(); await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); return { s: x.status(), d: await x.json().catch(() => ({})) }; };
    if (extra.privado) await q('PATCH', '/api/me', { private: true });
    return { id: u.id, nome, email, crtr, ck, q };
  };
  const abre = async (q, [W, tema] = [390, 'claro'], url = '/') => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: W === 360 ? 780 : 844 }, serviceWorkers: 'block', colorScheme: tema === 'escuro' ? 'dark' : 'light' }); c.setDefaultTimeout(9000); if (q) await c.addCookies([q.ck]);
    await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_mconv_x: '1', unirad_chtip: '1', unirad_ofc_sg: '1' })) localStorage.setItem(k, v); }, tema);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('console', (m) => { if (/Content Security Policy/i.test(m.text())) p.erros.push(m.text()); });
    await p.goto(B + url); await pronto(p); return p;
  };
  const pronto = async (p) => { await p.waitForSelector('.nav, main', { timeout: 20000 }); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(800); };
  const act = (p, a, d = {}) => p.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, { a, d });
  const foto = async (p, n) => { if (!CAP) return; fs.mkdirSync(CAP, { recursive: true }); await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; }); await sleep(300); await p.screenshot({ path: path.join(CAP, n + '.png') }); };
  const vence = (q) => sql(`DELETE FROM sessions WHERE user_id = '${q.id}'`);
  const val = (p, s) => p.locator(s).first().inputValue({ timeout: 2500 }).catch(() => null);
  const login = async (p, email, senha = SENHA) => { const f = p.locator('form[data-form="login"]').last(); await f.locator('[name=email]').fill(email); await f.locator('[name=password]').fill(senha); await f.locator('[type=submit]').click(); };
  const pediu = (p) => p.waitForFunction((t) => document.querySelector('form[data-form="login"]') && document.body.innerText.includes(t), FIM, { timeout: 5000 }).then(() => true, () => false);
  const saiu = (p) => p.waitForSelector('#relog', { state: 'detached', timeout: 8000 }).then(() => sleep(700));
  const cabe = (p, s) => p.evaluate((s) => { const e = [...document.querySelectorAll(s)].pop(); if (!e) return false; const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5 && e.scrollWidth <= e.clientWidth + 1 && r.height >= 44; }, s);
  const novoPost = async (q, d) => (await q.q('POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, ...d })).d.id;

  const P = {
    async renova() {
      const D = 86400000, A = await cria('Pessoa Todo Dia'), ate = () => sql(`SELECT expires_at AS t FROM sessions WHERE user_id = '${A.id}'`)[0], poe = (d) => sql(`UPDATE sessions SET expires_at = ${Date.now() + d * D} WHERE user_id = '${A.id}'`), dias = () => Math.round((ate().t - Date.now()) / D);
      const p = await abre(A); const me = () => p.evaluate(async () => !!(await (await fetch('/api/me')).json()).user), cook = async () => Math.round(((await p.context().cookies()).find((c) => c.name === 'unirad_session').expires * 1000 - Date.now()) / D);
      poe(25); await me(); check('usou há poucos dias: nenhuma gravação a mais', dias() === 25, dias());
      poe(2); check('faltavam 2 dias e abriu o app: continua dentro', await me()); check('a sessão ganhou mais 30 dias, no servidor e no aparelho', dias() === 30 && (await cook()) === 30, [dias(), await cook()]);
      sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.id}'`); poe(2); await me(); check('administrador: renova por 7 dias', dias() === 7 && (await cook()) === 7, [dias(), await cook()]); sql(`UPDATE users SET is_admin = 0 WHERE id = '${A.id}'`);
      poe(-1); check('30 dias sem abrir: venceu e não volta sozinha', !(await me()) && dias() === -1, dias());
      poe(2); sql(`UPDATE users SET suspended = 1 WHERE id = '${A.id}'`); check('suspenso: não renova', !(await me()) && dias() === 2); sql(`UPDATE users SET suspended = 0 WHERE id = '${A.id}'`);
      const c2 = await br.newContext(), r2 = await c2.request.post(B + '/api/login', { data: { email: A.email, password: SENHA } }), v2 = /unirad_session=([^;]+)/.exec(r2.headers()['set-cookie'])[1]; await c2.clearCookies(); await c2.addCookies([{ name: 'unirad_session', value: v2, url: B }]);
      await c2.request.post(B + '/api/me/senha', { data: { atual: SENHA, nova: 'senhanova123' } }); check('trocou a senha em outro aparelho: este cai', !(await me())); await c2.close(); await p.context().close();
    },
    async sessao() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo'), Z = await cria('Outra Pessoa'), pid = await novoPost(C, { text: 'Post de exemplo para comentar' });
      for (const t of TELAS) {
        const n = `${t[0]} ${t[1]}: `, p = await abre(A, t), TX = 'Texto que não pode se perder ' + t.join(' ');
        await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, TX); await p.check('#anonChk'); vence(A); await p.click('#postGo');
        const abriu = await pediu(p); check(n + 'publicar com a sessão vencida abre o login com a explicação', abriu); if (!abriu) { await p.context().close(); continue; }
        check(n + 'sem mensagem técnica e sem erro', !/Entre para continuar/.test(await p.evaluate(() => document.body.innerText)) && !p.erros.length, p.erros); await foto(p, `sessao-login-${t.join('-')}`);
        await login(p, A.email, 'senhaerrada1'); await p.waitForFunction(() => /incorretos/.test(document.querySelector('#relog .error').textContent)); check(n + 'senha errada: o aviso aparece no login', true);
        await login(p, A.email); await saiu(p);
        check(n + 'mesma conta: volta para o formulário, com o texto e o anônimo', (await val(p, TA)) === TX && await p.isChecked('#anonChk'), await val(p, TA));
        await p.click('#postGo'); await p.waitForSelector(TA, { state: 'detached' }); check(n + 'e publica uma vez só', sql(`SELECT COUNT(*) AS n FROM posts WHERE text = '${TX}'`)[0].n === 1);
        A.ck = (await p.context().cookies()).filter((c) => c.name === 'unirad_session').map((c) => ({ name: c.name, value: c.value, url: B }))[0]; await p.context().close();
      }
      let p = await abre(A);
      /* comentar */
      await act(p, 'open-comments', { id: pid }); if (!(await p.$('#cin'))) await p.evaluate((id) => { const b = document.querySelector(`[data-action="comments"][data-id="${id}"], [data-action="toggle-comments"][data-id="${id}"]`); if (b) b.click(); }, pid);
      await p.waitForSelector('#cin'); await sleep(500); await p.fill('#cin', 'Comentário guardado'); vence(A); await p.press('#cin', 'Enter');
      check('comentar: abre o login', await pediu(p)); await login(p, A.email); await saiu(p);
      check('comentar: o texto volta no campo, sem comentário pela metade na lista', (await val(p, '#cin')) === 'Comentário guardado' && !(await p.$('.cmt.fail, .cfail')), await val(p, '#cin'));
      await p.press('#cin', 'Enter'); await sleep(900); check('comentar: agora sai, uma vez', sql(`SELECT COUNT(*) AS n FROM comments WHERE text = 'Comentário guardado' AND user_id = '${A.id}'`)[0].n === 1);
      await p.evaluate(() => history.back()); await sleep(600); check('um voltar fecha os comentários (o histórico não sobrou)', !(await p.$('#cin')) && !!(await p.$('.nav')));
      /* curtir */
      vence(A); await p.locator(`.act[data-action="like"][data-id="${pid}"]`).first().click(); check('curtir: abre o login', await pediu(p)); await login(p, A.email); await saiu(p);
      check('curtir: volta ao Início, com os posts', (await p.locator('article.post').count()) > 0 && !p.erros.length, p.erros);
      /* mensagem */
      await A.q('POST', `/api/users/${C.id}/follow`); await p.evaluate((id) => fetch(`/api/users/${id}/follow`, { method: 'POST' }), C.id); await C.q('POST', `/api/users/${A.id}/follow`); await act(p, 'chat-with', { id: C.id }); await p.waitForSelector('#chin'); await sleep(700);
      await p.fill('#chin', 'Mensagem guardada'); vence(A); await act(p, 'chat-send'); check('mensagem: abre o login', await pediu(p)); await login(p, A.email); await saiu(p);
      check('mensagem: o texto volta no campo da conversa', (await val(p, '#chin')) === 'Mensagem guardada', await val(p, '#chin'));
      /* o app fechou durante o login */
      vence(A); await p.fill('#chin', 'Mensagem guardada dois'); await act(p, 'chat-send'); await pediu(p); await p.reload(); await pronto(p); await p.click('[data-action="go-login"]'); await login(p, A.email); await p.waitForSelector('#chin').catch(() => {}); await sleep(900);
      check('fechou o app no login: ao entrar, a conversa abre com o texto', (await val(p, '#chin')) === 'Mensagem guardada dois', await val(p, '#chin'));
      await p.evaluate(() => history.back()); await sleep(600); if (await p.$('.overlay')) { await p.evaluate(() => history.back()); await sleep(600); }
      /* outra conta */
      await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, 'Segredo da primeira conta'); vence(A); await p.click('#postGo'); await pediu(p); await login(p, Z.email); await p.waitForSelector('#relog', { state: 'detached' }).catch(() => {}); await pronto(p); await p.waitForSelector('.nav');
      check('outra conta: nada da primeira na tela', !/Segredo/.test(await p.evaluate(() => document.body.innerText)) && !(await p.$(TA))); await act(p, 'new-post'); await p.waitForSelector(TA);
      check('outra conta: o formulário abre vazio', (await val(p, TA)) === '' && (await p.evaluate(async () => (await (await fetch('/api/me')).json()).user.name)) === 'Outra Pessoa', await val(p, TA)); await p.context().close();
      /* voltar desiste */
      A.ck = (await cria('Autora Dois')).ck; p = await abre(A); sql(`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE name = 'Autora Dois')`); await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, 'Vou desistir'); await p.click('#postGo'); await pediu(p);
      await p.click('#relog [data-action="go-forgot"]').catch(() => {}); await sleep(400); await p.evaluate(() => history.back()); await sleep(500); check('Esqueci minha senha e voltar: continua no login com a explicação', await pediu(p));
      await p.evaluate(() => history.back()); await p.waitForSelector('[data-action="go-login"]').catch(() => {}); await pronto(p); check('voltar do login: sai para a tela de entrada', !!(await p.$('[data-action="go-login"]')) && !(await p.$('#relog')) && !p.erros.length, p.erros); await p.context().close();
    },
    async contato() {
      const A = await cria('Pessoa Cadastrada'), S = await cria('Pessoa Suspensa'); sql(`UPDATE users SET suspended = 1 WHERE id = '${S.id}'`);
      const botao = async (p, n) => { const b = p.locator(IG).last(); const v = await b.count() ? await b.evaluate((e) => ({ t: e.innerText.trim(), alvo: e.target, rel: e.rel, bg: getComputedStyle(e).backgroundColor, tx: e.closest('.falaig').innerText })) : null;
        check(n + ': botão do Instagram, em outra aba, cinza suave, inteiro na tela', v && v.t === 'Falar com a UniRad no Instagram' && v.alvo === '_blank' && /noopener/.test(v.rel) && v.bg !== 'rgb(10, 108, 255)' && /Não consegue entrar\? Chame a UniRad no Instagram: @unirad\.oficial/.test(v.tx) && await cabe(p, IG), v);
        check(n + ': não fala mais em "equipe"', !/equipe/i.test(await p.evaluate(() => document.querySelector('main').innerText))); };
      for (const t of TELAS) {
        const n = t.join(' ') + ' ', f = t.join('-'); sql('DELETE FROM pw_log'); let p = await abre(null, t); await p.click('[data-action="go-login"]'); await p.click('[data-action="go-forgot"]'); await sleep(300); await botao(p, n + 'recuperar acesso'); await foto(p, 'instagram-recuperar-' + f);
        await p.fill('[name=email]', 'ninguem@exemplo.com'); await p.click('form [type=submit]'); await p.waitForSelector('.infocard'); await botao(p, n + 'pedido enviado'); await p.evaluate(() => history.back()); await sleep(300);
        await login(p, S.email); await p.waitForFunction(() => /suspensa/.test(document.querySelector('.error').textContent)).catch(() => {}); await sleep(200); await botao(p, n + 'conta suspensa'); await p.context().close();
        p = await abre(null, t); await p.click('[data-action="go-signup"]'); await p.fill('[name=name]', 'Pessoa Nova'); await p.fill('[name=email]', `x${Date.now()}@exemplo.com`); await p.fill('[name=password]', SENHA); await p.fill('[name=password2]', SENHA); await p.click('form [type=submit]'); await p.click('#motivo [data-why="ok"]', { timeout: 2500 }).catch(() => {});
        await p.waitForSelector('#roleSel'); await p.selectOption('#roleSel', 'Técnico em Radiologia'); await p.fill('#crtrIn', A.crtr.replace(/\D/g, '')); await p.click('#reglist [data-id="7"]'); await p.check('[name=terms]'); await sleep(2700); await p.click('form [type=submit]'); await p.waitForFunction(() => /Não foi possível criar/.test(document.querySelector('.error').textContent)); await sleep(300);
        await botao(p, n + 'CRTR já usado'); check(n + 'CRTR já usado: não diz qual dado já existe', !/já está em uso|CRTR já/.test(await p.textContent('.error'))); await p.locator(IG).last().scrollIntoViewIfNeeded().catch(() => {}); await foto(p, 'instagram-crtr-usado-' + f); check(n + 'sem erro no app', !p.erros.length, p.erros); await p.context().close();
      }
    },
    async anonimo() {
      const A = await cria('Autora Privada', { privado: true }), F = await cria('Pessoa Seguidora'), N = await cria('Pessoa de Fora'); await F.q('POST', `/api/users/${A.id}/follow`); sql(`UPDATE follows SET status = 'ok' WHERE followee_id = '${A.id}'`);
      const an = await novoPost(A, { text: 'Post anônimo de exemplo', anon: true }), nomeado = await novoPost(A, { text: 'Post com nome de exemplo' }), ap = await novoPost(A, { text: 'Post que será apagado' }); await A.q('DELETE', '/api/posts/' + ap);
      const pares = [['abrir', 'GET', (i) => `/api/posts?one=${i}`], ['curtir', 'POST', (i) => `/api/posts/${i}/like`], ['comentar', 'POST', (i) => `/api/posts/${i}/comments`, { text: 'Oi', anon: false }], ['quem deu raio', 'GET', (i) => `/api/posts/${i}/likers`], ['salvar', 'POST', (i) => `/api/posts/${i}/save`], ['denunciar', 'POST', (i) => `/api/posts/${i}/report`, { reason: 'Outro' }], ['compartilhar', 'POST', (i) => `/api/posts/${i}/repost`], ['pôr no status', 'POST', () => '/api/stories']];
      for (const [n, m, u, d] of pares) { const g = async (i) => { const r = await N.q(m, u(i), n === 'pôr no status' ? { fromPost: i, bg: 1 } : d); return JSON.stringify([r.s, r.d.error]); }, x = await g(an), y = await g(ap); check(`quem não segue, ${n}: a mesma resposta de post apagado, sem pista`, x === y && !/privad|siga/i.test(x), [x, y]); }
      const chat = async (de, i) => { await de.q('POST', `/api/users/${F.id}/follow`); await F.q('POST', `/api/users/${de.id}/follow`); const c = (await de.q('POST', '/api/chats', { userId: F.id })).d; return de.q('POST', `/api/chats/${c.id}/messages`, { id: crypto.randomUUID(), kind: 'post', ref: i, text: '' }); };
      const c1 = await chat(N, an), c2 = await chat(N, ap); check('quem não segue, mandar no chat: a mesma resposta de post apagado', c1.s >= 400 && c1.s === c2.s && c1.d.error === c2.d.error, [c1, c2]);
      const s1 = await F.q('GET', `/api/posts?one=${an}`); check('quem segue continua vendo, sem o nome do autor', s1.s === 200 && s1.d.posts[0].text === 'Post anônimo de exemplo' && !JSON.stringify(s1.d).includes('Autora Privada') && !JSON.stringify(s1.d).includes(A.id), s1);
      check('quem segue consegue curtir', (await F.q('POST', `/api/posts/${an}/like`)).s === 200); const rp = await F.q('POST', `/api/posts/${an}/repost`); check('quem segue tenta compartilhar: a resposta não conta que o autor tem perfil privado', rp.s >= 400 && !/privad/i.test(rp.d.error), rp);
      check('autor vê o próprio post', (await A.q('GET', `/api/posts?one=${an}`)).s === 200); const s2 = await N.q('GET', `/api/posts?one=${nomeado}`); check('post com nome continua pedindo para seguir', /Siga o perfil/.test(s2.d.error), s2);
      /* comunidade: os membros já veem o post no feed dela */
      const cm = (await A.q('POST', '/api/communities', { name: 'Comunidade Exemplo ' + Date.now() % 1e6, about: 'Exemplo', color: 1 })).d; if (cm.id) { await N.q('POST', `/api/communities/${cm.id}/join`); const pc = await novoPost(A, { text: 'Anônimo na comunidade', anon: true, community: cm.id }); const r1 = await N.q('GET', `/api/posts?one=${pc}`), r2 = await N.q('POST', `/api/posts/${pc}/like`); check('comunidade: membro abre e curte o anônimo que já vê no feed (sem pista)', r1.s === 200 && r2.s === 200 && !JSON.stringify(r1.d).includes(A.id), [r1, r2]); } else check('comunidade criada', false, cm);
      for (const t of TELAS) {
        const n = t.join(' ') + ': ', f = t.join('-'); let p = await abre(N, t, '/?post=' + an); await p.waitForSelector('.pverr').catch(() => {}); const e = await p.evaluate(() => { const o = document.querySelector('.pverr'); return o && { t: o.innerText, b: o.querySelectorAll('button').length }; });
        check(n + 'link aberto por quem não segue: "Esta publicação não está disponível.", sem botão', e && e.t.includes(FORA) && !/siga|privad|seguir/i.test(e.t) && !e.b, e); await foto(p, 'post-indisponivel-' + f); await p.context().close();
        p = await abre(A, t); const TX = 'Anônimo com perfil privado ' + f; await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, TX); await p.check('#anonChk'); await p.click('#postGo'); await p.waitForSelector('#motivo', { timeout: 3000 }).catch(() => {});
        const j = await p.evaluate(() => { const m = document.getElementById('motivo'); return m && { t: m.innerText, b: [...m.querySelectorAll('button')].map((x) => x.textContent.trim()).join(), cor: getComputedStyle(m.querySelector('button')).backgroundColor }; });
        check(n + 'publicar anônimo com perfil privado avisa antes', j && j.t.includes('Seu perfil é privado: só seus seguidores verão esta publicação e podem adivinhar que é sua.') && j.b === 'Publicar mesmo assim,Cancelar' && j.cor === 'rgb(10, 108, 255)', j); await foto(p, 'aviso-anonimo-' + f);
        if (j) { await p.click('#motivo [data-why=""]'); await sleep(500); check(n + '"Cancelar" não publica e mantém o texto', (await val(p, TA)) === TX && sql(`SELECT COUNT(*) AS n FROM posts WHERE text = '${TX}'`)[0].n === 0); await p.click('#postGo'); await p.click('#motivo [data-why="ok"]'); await p.waitForSelector(TA, { state: 'detached' }); await sleep(500); check(n + '"Publicar mesmo assim" publica uma vez, anônimo', JSON.stringify(sql(`SELECT anon, author_name FROM posts WHERE text = '${TX}'`)) === '[{"anon":1,"author_name":null}]', sql(`SELECT anon, author_name FROM posts WHERE text = '${TX}'`)); }
        await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, TX + ' com nome'); if (await p.isChecked('#anonChk')) await p.uncheck('#anonChk'); await p.click('#postGo'); await p.waitForSelector(TA, { state: 'detached', timeout: 6000 }).catch(() => {}); check(n + 'com o nome: publica direto, sem aviso', !(await p.$('#motivo')) && !(await p.$(TA)) && !p.erros.length, p.erros); await p.context().close();
      }
      const p = await abre(F); await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, 'Anônimo de perfil aberto'); await p.check('#anonChk'); await p.click('#postGo'); await p.waitForSelector(TA, { state: 'detached', timeout: 6000 }).catch(() => {}); check('perfil aberto: anônimo publica direto, sem aviso', !(await p.$('#motivo')) && !(await p.$(TA))); await p.context().close();
    },
    async email() {
      for (const t of TELAS) {
        const n = t.join(' ') + ': ', p = await abre(null, t), em = `pessoa.de.nome.bem.comprido.exemplo${Date.now()}@exemplo.com`; await p.click('[data-action="go-signup"]'); await p.fill('[name=name]', 'Pessoa Nova'); await p.fill('[name=email]', em); await p.fill('[name=password]', SENHA); await p.fill('[name=password2]', SENHA); await p.click('form [type=submit]'); await p.waitForSelector('#motivo', { timeout: 3000 }).catch(() => {});
        const j = await p.evaluate(() => { const m = document.getElementById('motivo'), g = m && m.querySelector('.mailg'); return g && { e: g.textContent, tam: parseFloat(getComputedStyle(g).fontSize), cabe: g.scrollWidth <= g.clientWidth + 1, t: m.innerText, b: [...m.querySelectorAll('button')].map((x) => x.textContent.trim()).join(), cor: getComputedStyle(m.querySelector('button')).backgroundColor }; });
        check(n + 'mostra o e-mail grande, com o aviso e os dois botões', j && j.e === em && j.tam >= 20 && j.cabe && j.t.includes('Confira seu e-mail. Se errar uma letra, você não consegue recuperar a senha.') && j.b === 'Está certo,Corrigir' && j.cor === 'rgb(10, 108, 255)', j); await foto(p, 'confira-email-' + t.join('-')); if (!j) { await p.context().close(); continue; }
        await p.click('#motivo [data-why=""]'); await sleep(500); check(n + '"Corrigir" volta ao campo do e-mail, com tudo preenchido', (await p.evaluate(() => document.activeElement.name)) === 'email' && (await val(p, '[name=password]')) === SENHA); await p.fill('[name=email]', 'a' + em); await p.click('form [type=submit]'); await p.waitForSelector('#motivo'); check(n + 'corrigiu: mostra o e-mail novo', (await p.textContent('.mailg')) === 'a' + em); await p.click('#motivo [data-why="ok"]'); await p.waitForSelector('#roleSel');
        await p.selectOption('#roleSel', 'Técnico em Radiologia'); await p.fill('#crtrIn', String(100000 + Math.floor(Math.random() * 800000))); await p.click('#reglist [data-id="7"]'); await p.check('[name=terms]'); await sleep(2700); await p.click('form [type=submit]'); await p.waitForSelector('.nav', { timeout: 15000 }); await sleep(1200); check(n + '"Está certo" segue e a conta é criada com esse e-mail', sql(`SELECT COUNT(*) AS n FROM users WHERE email = 'a${em}'`)[0].n === 1 && !p.erros.length, p.erros); await p.context().close();
      }
    },
    async sair() {
      const A = await cria('Pessoa que Sai'), Z = await cria('Pessoa que Entra'), n = (q) => sql(`SELECT COUNT(*) AS n FROM sessions WHERE user_id = '${q.id}'`)[0].n;
      let p = await abre(A); await act(p, 'new-post'); await p.waitForSelector(TA); await p.fill(TA, 'Rascunho de exemplo'); await p.click('#gsheet .shh [data-action="close-modal"]'); await sleep(400);
      await p.context().setOffline(true); await act(p, 'logout'); const foi = await p.waitForSelector('[data-action="go-login"]', { timeout: 3000 }).then(() => true, () => false); check('sem internet: sai na hora', foi);
      const g = await p.evaluate(() => ({ r: Object.keys(localStorage).some((k) => k.startsWith('unirad_post_rasc')), s: localStorage.getItem('unirad_sair'), t: (document.getElementById('toast') || {}).textContent || '', tudo: JSON.stringify(localStorage) })); check('sem internet: rascunho apagado, sem mensagem de erro, só o recado guardado (sem senha)', !g.r && g.s === '1' && !/conex|internet|erro/i.test(g.t) && !/senha12345/.test(g.tudo), g);
      check('a sessão ainda existe no servidor', n(A) === 1);
      /* fechou e abriu com o servidor falhando no sair: não entra de novo sozinho */
      if (foi) { await p.route('**/api/logout', (r) => r.fulfill({ status: 503, body: '{}' })); await p.context().setOffline(false); await p.reload(); await pronto(p); check('abriu o app antes de encerrar no servidor: continua fora da conta', !!(await p.$('[data-action="go-login"]')) && !(await p.$('.nav'))); await p.unroute('**/api/logout'); }
      await p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(1500); check('a internet voltou: a sessão é encerrada no servidor', n(A) === 0 && (await p.evaluate(() => localStorage.getItem('unirad_sair'))) === null, n(A)); await p.context().close();
      /* entrar logo depois não derruba a sessão nova */
      p = await abre(Z); await p.route('**/api/logout', (r) => r.abort()); await act(p, 'logout'); await p.waitForSelector('[data-action="go-login"]', { timeout: 3000 }).catch(() => {}); await sleep(400); if (await p.$('[data-action="go-login"]')) { await p.click('[data-action="go-login"]'); await login(p, Z.email); await p.waitForSelector('.nav').catch(() => {}); await p.unroute('**/api/logout'); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(1200); await p.reload(); await pronto(p); }
      check('entrou de novo antes de encerrar a antiga: continua dentro', !!(await p.$('.nav')) && !p.erros.length, p.erros); await act(p, 'logout'); await p.waitForSelector('[data-action="go-login"]'); await sleep(900); const zc = await p.context().cookies(); check('com internet: sai e encerra no servidor', !zc.some((c) => c.name === 'unirad_session' && c.value), zc); await p.context().close();
    }
  };
  for (const k of process.env.PARTE ? process.env.PARTE.split(',') : Object.keys(P)) { console.log('— ' + k); try { await P[k](); } catch (e) { check(k + ': terminou', false, String(e.stack || e)); } }
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
