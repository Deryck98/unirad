/* Retorno dos botões: andamento, aviso de certo, erro com "Tentar de novo", perguntas antes de apagar, foto de perfil, formato de foto
   e nenhum texto técnico (dez/2026). No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/retorno-botoes.cjs (servidor local, migrações no banco local; CAP=pasta guarda as telas;
   PARTE=entrada, formularios, acoes, acoes2, confirma, confirma2, foto ou tecnico roda só uma) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 400) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString()).pop().results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), SENHA = 'senha12345', OUTRA = 'Tentar de novo', ALGO = 'Algo deu errado. Tente de novo.';
const TECNICO = /undefined|not a function|cannot read|is not|failed|error|null|unexpected|exception/i;
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

(async () => {
  sql('DELETE FROM pw_log');
  const br = await chromium.launch();
  const cria = async (nome) => {
    const c = await br.newContext(), email = `rb${Math.random().toString(36).slice(2, 11)}@exemplo.com`, crtr = String(100000 + Math.floor(Math.random() * 800000)) + 'T';
    const r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email, crtr, role: 'Técnico em Radiologia', region: 7, password: SENHA, fill: 5000, anon: false } });
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, ck = { name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], url: B, secure: false }; await c.clearCookies(); await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); return { s: x.status(), d: await x.json().catch(() => ({})) }; };
    return { id: u.id, nome, email, ck, q };
  };
  const abre = async (q, [W, tema] = [390, 'claro']) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: W === 360 ? 780 : 844 }, serviceWorkers: 'block', colorScheme: tema === 'escuro' ? 'dark' : 'light' }); c.setDefaultTimeout(9000); if (q) await c.addCookies([q.ck]);
    await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_mconv_x: '1', unirad_chtip: '1', unirad_ofc_sg: '1' })) localStorage.setItem(k, v); }, tema);
    const p = await c.newPage(); p.erros = []; p.nativo = 0; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('dialog', (d) => { p.nativo++; d.accept(); });
    await p.goto(B + '/'); await p.waitForSelector('.nav, main', { timeout: 20000 }); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(700);
    /* guarda todo aviso que passar pela tela */
    await p.evaluate(() => { window.__t = []; new MutationObserver(() => { const t = document.getElementById('toast'); if (t && t.textContent && window.__t[window.__t.length - 1] !== t.textContent) window.__t.push(t.textContent); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    return p;
  };
  const act = (p, a, d = {}) => p.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, { a, d });
  const foto = async (p, n) => { if (!CAP) return; fs.mkdirSync(CAP, { recursive: true }); await p.screenshot({ path: path.join(CAP, n + '.png') }); };
  const vazio = (p) => p.evaluate(() => { window.__t.length = 0; const t = document.getElementById('toast'); if (t) t.textContent = ''; });
  const avisou = (p, tx) => p.waitForFunction((t) => window.__t.some((x) => x.includes(t)), tx, { timeout: 6000 }).then(() => true, () => false);
  /* rede: a primeira resposta falha (500), as outras chegam devagar */
  const rede = async (p, met, re, falhas) => { const o = { n: 0 }; o.h = async (r) => { if (r.request().method() !== met) return r.fallback(); o.n++; const x = o.n; await sleep(900); if (x <= falhas) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Erro no servidor. Tente de novo."}' }).catch(() => {}); return r.fallback().catch(() => {}); }; await p.route(re, o.h); o.fim = () => p.unroute(re, o.h); return o; };
  const estado = (p, s) => p.evaluate((s) => { const b = [...document.querySelectorAll(s)].pop(); return b ? { t: b.textContent.trim(), d: b.disabled, g: !!b.querySelector('.bspin'), w: b.scrollWidth <= b.clientWidth + 1 } : null; }, s);
  const andando = (e, tx) => !!e && e.t === tx && e.d && e.g && e.w;
  /* ação sem pergunta: falha uma vez, "Tentar de novo" na janela, dá certo e avisa */
  const semPergunta = async (p, n, { met, re, clica, bt, anda, certo, cap }) => {
    await vazio(p); const R = await rede(p, met, re, 1); await clica(); await sleep(350);
    if (bt) { const e = await estado(p, bt); check(n + `botão mostra "${anda}" e trava`, andando(e, anda), e); if (cap) { await sleep(300); await foto(p, cap); } await clica(true).catch(() => {}); }
    const j = await p.waitForSelector('#motivo', { timeout: 4000 }).then(() => p.evaluate(() => document.getElementById('motivo').innerText), () => '');
    check(n + 'erro: mensagem simples e "Tentar de novo"', /Não deu certo/.test(j) && j.includes(OUTRA) && !TECNICO.test(j) && R.n === 1, [j, R.n]);
    if (!j) { await R.fim(); return false; }
    await p.click('#motivo [data-why="ok"]'); await sleep(300); const e2 = await estado(p, '#motivo .anda'); check(n + '"Tentar de novo" também mostra o andamento', !!e2 && e2.d && e2.g, e2);
    await p.waitForSelector('#motivo', { state: 'detached', timeout: 5000 }).catch(() => {}); check(n + (certo ? `deu certo: "${certo}"` : 'deu certo'), (!certo || await avisou(p, certo)) && R.n === 2, [await p.evaluate(() => window.__t), R.n]); await R.fim(); await sleep(400); return true;
  };
  /* ação que pergunta antes: nada vai ao servidor antes do sim; cancelar não faz nada; erro e nova tentativa na mesma janela */
  const comPergunta = async (p, n, { met, re, clica, t, tx, sim = 'Apagar', anda = 'Apagando…', certo, cap, perigo = true }) => {
    await vazio(p); const nat = p.nativo, R = await rede(p, met, re, 1); await clica(); await sleep(900);
    const j = await p.evaluate(() => { const m = document.getElementById('motivo'); if (!m) return null; const b = m.querySelector('[data-why="ok"]'), c = m.querySelector('[data-why=""]'), r = m.getBoundingClientRect(); return { x: m.innerText, sim: b.textContent.trim(), cor: getComputedStyle(b).backgroundColor, nao: c.textContent.trim(), cabe: r.left >= 0 && r.right <= innerWidth && b.offsetHeight >= 44 && c.offsetHeight >= 44 }; });
    check(n + `pergunta antes: "${t}"`, !!j && j.x.includes(t) && j.x.includes(tx) && j.sim === sim && j.nao === 'Cancelar' && j.cabe && (!perigo || j.cor === 'rgb(198, 40, 40)') && R.n === 0 && p.nativo === nat, [j, R.n, p.nativo - nat]);
    if (!j) { await R.fim(); return false; }
    if (cap) await foto(p, 'confirma-' + cap);
    await p.click('#motivo [data-why=""]'); await sleep(600); check(n + '"Cancelar" não faz nada', R.n === 0 && !(await p.$('#motivo'))); await clica(); await sleep(900);
    await p.click('#motivo [data-why="ok"]'); await sleep(350); const e = await estado(p, '#motivo .anda'); check(n + `mostra "${anda}" e trava`, andando(e, anda) && await p.evaluate(() => [...document.querySelectorAll('#motivo button')].every((b) => b.disabled)), e);
    if (cap) { await sleep(300); await foto(p, 'andamento-' + cap); }
    await p.waitForFunction(() => /Não deu certo/.test((document.getElementById('motivo') || {}).innerText || ''), null, { timeout: 4000 }).catch(() => {});
    const x = await p.evaluate(() => (document.getElementById('motivo') || {}).innerText || ''); check(n + 'erro: mensagem simples e "Tentar de novo"', x.includes(OUTRA) && !TECNICO.test(x), x); if (cap) await foto(p, 'erro-' + cap);
    await p.click('#motivo [data-why="ok"]'); await p.waitForSelector('#motivo', { state: 'detached', timeout: 5000 }).catch(() => {}); check(n + `deu certo: "${certo}"`, await avisou(p, certo) && R.n === 2, [await p.evaluate(() => window.__t), R.n]);
    if (cap) { await sleep(400); await foto(p, 'certo-' + cap); } await R.fim(); await sleep(500); return true;
  };
  /* formulário: "…ndo" no botão, erro deixa "Tentar de novo", mexer no campo devolve o texto */
  const formulario = async (p, n, { met = 'POST', re, form, anda, certo, cap, fim }) => {
    await vazio(p); const s = `form[data-form="${form}"] button[type=submit]`, R = await rede(p, met, re, 1); await p.locator(s).last().click(); await sleep(350);
    const e = await estado(p, s); check(n + `botão mostra "${anda}" e trava`, andando(e, anda), e); if (cap) { await sleep(300); await foto(p, cap); }
    await sleep(1000); const f = await estado(p, s), m = await p.evaluate(() => [...document.querySelectorAll('#formError')].map((x) => x.textContent).join(' ')); check(n + 'erro: mensagem simples e botão "Tentar de novo"', !!f && f.t === OUTRA && !f.d && m.trim() && !TECNICO.test(m), [f, m]);
    if (f) { await p.locator(s).last().click({ timeout: 3000 }).catch(() => {}); } await sleep(1500); check(n + 'tentar de novo dá certo' + (certo ? `: "${certo}"` : ''), (certo ? await avisou(p, certo) : await fim()) && R.n === 2, [await p.evaluate(() => window.__t), R.n]); await R.fim(); await sleep(400);
  };
  const post = async (q, d) => (await q.q('POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, ...d })).d.id;
  const recarrega = async (p) => { await p.goto(B + '/'); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(900); await p.evaluate(() => { window.__t = []; new MutationObserver(() => { const t = document.getElementById('toast'); if (t && t.textContent && window.__t[window.__t.length - 1] !== t.textContent) window.__t.push(t.textContent); }).observe(document.body, { childList: true, subtree: true, characterData: true }); }); };

  const P = {
    async entrada() {
      const A = await cria('Pessoa Exemplo');
      for (const t of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) {
        const n = `${t[0]} ${t[1]}: `, p = await abre(null, t);
        await act(p, 'go-login'); await p.waitForSelector('form[data-form="login"]'); await act(p, 'go-forgot'); await p.waitForSelector('form[data-form="forgot"]'); await p.fill('form[data-form="forgot"] [name=email]', 'ninguem@exemplo.com');
        await formulario(p, n + 'recuperar acesso: ', { re: '**/api/password/request', form: 'forgot', anda: 'Enviando…', fim: () => p.evaluate(() => !document.querySelector('form[data-form="forgot"] button[type=submit]') || /Confira|enviamos|Se houver|mandamos/i.test(document.body.innerText)) });
        await p.goBack(); await p.waitForSelector('form[data-form="login"]'); await p.fill('form[data-form="login"] [name=email]', A.email); await p.fill('form[data-form="login"] [name=password]', 'senhaerrada'); await p.click('form[data-form="login"] [type=submit]'); await sleep(1500);
        const s = 'form[data-form="login"] [type=submit]', e1 = await estado(p, s); await p.fill('form[data-form="login"] [name=password]', SENHA); const e2 = await estado(p, s); check(n + 'senha errada: "Tentar de novo"; ao digitar, volta "Entrar"', !!e1 && e1.t === OUTRA && e2.t === 'Entrar' && !e2.d, [e1, e2]);
        await formulario(p, n + 'entrar: ', { re: '**/api/login', form: 'login', anda: 'Entrando…', cap: `entrando-${t[0]}-${t[1]}`, fim: () => p.waitForSelector('.nav').then(() => true, () => false) });
        check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close();
      }
      /* cadastro pela tela */
      const p = await abre(null), g = (c) => `form [name=${c}]`; await act(p, 'go-signup'); await p.fill(g('name'), 'Pessoa Inventada'); await p.fill(g('email'), `rb${Date.now()}@exemplo.com`); await p.fill(g('password'), SENHA); await p.fill(g('password2'), SENHA);
      await p.click('form button[type=submit]'); await p.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); await p.waitForSelector('#crtrIn'); await p.fill('#crtrIn', String(100000 + Math.floor(Math.random() * 800000))); await p.selectOption('#roleSel', { index: 1 }); await p.click('#reglist [data-action]'); await p.check('[name=terms]'); const id = await p.$('[name=idade]'); if (id) await id.check(); await sleep(5500);
      await formulario(p, 'cadastro: ', { re: '**/api/signup', form: 'signup', anda: 'Criando sua conta…', fim: () => p.waitForFunction(() => !document.querySelector('form[data-form="signup"]')).then(() => true, () => false) }); await p.context().close();
    },
    async formularios() {
      const A = await cria('Autora Exemplo'), p = await abre(A), F = (f, c) => `form[data-form="${f}"] [name=${c}]`;
      const vai = async (a, f) => { await act(p, a); await p.waitForSelector(`form[data-form="${f}"]`); await sleep(400); };
      await vai('open-fb', 'fb'); await p.fill(F('fb', 'text'), 'Uma sugestão de exemplo.'); await formulario(p, 'sugestão: ', { re: '**/api/feedback', form: 'fb', anda: 'Enviando…', certo: 'Enviado.' });
      await act(p, 'open-agenda'); await sleep(900); await vai('ev-new', 'evnew'); await p.fill(F('evnew', 'title'), 'Encontro de exemplo'); await p.fill(F('evnew', 'date'), new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)); await formulario(p, 'evento: ', { re: '**/api/events', form: 'evnew', anda: 'Publicando…', certo: 'Evento divulgado.' });
      await recarrega(p); await act(p, 'open-comms'); await sleep(900); await vai('comm-new', 'commnew'); await p.fill(F('commnew', 'name'), 'Grupo ' + A.id.slice(0, 8)); await formulario(p, 'comunidade: ', { re: '**/api/communities', form: 'commnew', anda: 'Criando…', certo: 'Comunidade criada.' });
      await recarrega(p); await p.click('nav [data-t="perfil"]'); await sleep(900); await vai('edit-profile', 'profile'); await p.fill(F('profile', 'dname'), 'Autora Nova'); await formulario(p, 'editar perfil: ', { met: 'PATCH', re: '**/api/me', form: 'profile', anda: 'Salvando…', certo: 'Perfil salvo.' });
      await vai('senha-open', 'senha'); await p.fill(F('senha', 'atual'), SENHA); await p.fill(F('senha', 'nova'), 'senhanova123'); await p.fill(F('senha', 'nova2'), 'senhanova123'); await formulario(p, 'trocar senha: ', { re: '**/api/me/senha', form: 'senha', anda: 'Salvando…', certo: 'Senha trocada.' });
      /* a lista de locais vem de fora: um local inventado, e o envio do relato respondido aqui mesmo */
      await p.route('**/api/mural/opcoes', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ places: [{ id: 'local-exemplo', name: 'Local de exemplo', kind: 'hospital' }], companies: [] }) }));
      await p.route('**/api/delays', (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }) : r.fallback()));
      await vai('new-delay', 'delay'); await p.click('[data-action="mo-pick"]'); await p.locator('#mgrid button:not([disabled])').first().click(); await sleep(300);
      await formulario(p, 'relato de atraso: ', { re: '**/api/delays', form: 'delay', anda: 'Enviando…', fim: () => p.evaluate(() => !document.querySelector('form[data-form="delay"]')) });
      await recarrega(p); await vai('ask-delete', 'delete'); await p.fill(F('delete', 'password'), 'senhanova123'); await formulario(p, 'apagar conta: ', { met: 'DELETE', re: '**/api/me', form: 'delete', anda: 'Apagando…', certo: 'Conta apagada.' });
      check('formulários: sem erro na página', !p.erros.length, p.erros); await p.context().close();
    },
    async acoes() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo'), D = await cria('Pessoa Curiosa'), p = await abre(A);
      await A.q('PATCH', '/api/me', { private: true }); for (const q of [C, D]) await q.q('POST', `/api/users/${A.id}/follow`);
      await act(p, 'open-followers'); await p.waitForSelector(`[data-act="approve"][data-id="${C.id}"]`); const b1 = `[data-act="approve"][data-id="${C.id}"]`;
      await semPergunta(p, 'aceitar seguidor: ', { met: 'POST', re: '**/api/follow-requests/*', clica: () => p.click(b1, { timeout: 500 }), bt: b1, anda: 'Aprovando…', certo: 'Pedido aprovado.' });
      const b2 = `[data-act="remove"][data-id="${C.id}"]`; await p.waitForSelector(b2);
      await semPergunta(p, 'remover seguidor: ', { met: 'POST', re: '**/api/follow-requests/*', clica: () => p.click(b2, { timeout: 500 }), bt: b2, anda: 'Removendo…', certo: 'Seguidor removido.' });
      check('seguidor removido saiu da lista', !(await p.$(b2)));
      /* pedido de mensagem */
      const cc = (await C.q('POST', '/api/chats', { userId: A.id })).d.id; await C.q('POST', `/api/chats/${cc}/messages`, { id: crypto.randomUUID(), text: 'Oi, tudo bem?' });
      const dc = (await D.q('POST', '/api/chats', { userId: A.id })).d.id; await D.q('POST', `/api/chats/${dc}/messages`, { id: crypto.randomUUID(), text: 'Olá!' });
      await recarrega(p); await act(p, 'open-inbox'); await sleep(1200); await act(p, 'chat-open', { id: cc }); const pa = '[data-action="ped-aceitar"]';
      if (await p.waitForSelector(pa, { timeout: 5000 }).then(() => true, () => false)) {
        await semPergunta(p, 'aceitar pedido de mensagem: ', { met: 'POST', re: '**/api/chats/*/aceitar', clica: () => p.click(pa, { timeout: 500 }), bt: pa, anda: 'Aceitando…', certo: 'Pedido aceito.' });
      } else check('aceitar pedido de mensagem: o pedido aparece', false);
      /* editar mensagem */
      await A.q('POST', `/api/chats/${cc}/messages`, { id: crypto.randomUUID(), text: 'Mensagem com erro' }); await act(p, 'chat-back'); await sleep(800); await act(p, 'chat-open', { id: cc }); await sleep(1500);
      const ed = ((await A.q('GET', `/api/chats/${cc}`)).d.messages || []).filter((m) => m.mine).pop().id;
      await act(p, 'chat-bub', { id: ed }); await sleep(900); if (await p.$('[data-action="cm-edit"]')) await p.click('[data-action="cm-edit"]'); await sleep(700); await p.fill('#chin', 'Mensagem certa').catch(() => {});
      await semPergunta(p, 'editar mensagem: ', { met: 'PATCH', re: '**/api/chats/*/messages/*', clica: () => p.click('[data-action="chat-send"]', { timeout: 500 }), certo: 'Mensagem editada.' });
      check('editar mensagem: o texto novo está na conversa', await p.evaluate(() => /Mensagem certa/.test((document.getElementById('chmsgs') || {}).innerText || '')));
      /* apagar pedido */
      await recarrega(p); await act(p, 'open-inbox'); await sleep(1000); await act(p, 'chat-open', { id: dc }); await p.waitForSelector('[data-action="ped-apagar"]');
      await comPergunta(p, 'apagar pedido de mensagem: ', { met: 'POST', re: '**/api/chats/*/clear', clica: () => p.click('[data-action="ped-apagar"]'), t: 'Apagar este pedido?', tx: 'só para você', certo: 'Pedido apagado.' });
      /* abrir conversa pelo perfil */
      await recarrega(p); await act(p, 'view-user', { id: C.id }); const cw = '[data-action="chat-with"]'; await p.waitForSelector(cw);
      await semPergunta(p, 'abrir conversa: ', { met: 'POST', re: '**/api/chats', clica: () => p.click(cw, { timeout: 500 }), bt: cw, anda: 'Abrindo…' }); check('abrir conversa: a conversa abriu', await p.waitForSelector('#chmsgs').then(() => true, () => false));
      await recarrega(p); await act(p, 'open-inbox'); await sleep(1000); await semPergunta(p, 'conversa que não carrega: ', { met: 'GET', re: /\/api\/chats\/[0-9a-f-]{8,}(\?.*)?$/, clica: (de2) => (de2 ? Promise.resolve() : act(p, 'chat-open', { id: cc })) }); check('conversa que não carrega: depois abre', await p.evaluate(() => /Oi, tudo bem/.test((document.getElementById('chmsgs') || {}).innerText || '')));
      check('ações: sem erro na página', !p.erros.length, p.erros); await p.context().close();
    },
    async acoes2() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo'), D = await cria('Pessoa Curiosa'), p = await abre(A), pid = await post(C, { text: 'Post de exemplo para denunciar' });
      /* denunciar: o motivo mostra o andamento */
      await recarrega(p); await vazio(p); const R = await rede(p, 'POST', '**/api/posts/*/report', 1); await act(p, 'report', { id: pid }); await p.waitForSelector('#motivo'); await p.click('#motivo [data-why="Outro"]'); await sleep(350);
      const dn = await estado(p, '#motivo .anda'); check('denunciar: o motivo mostra "Enviando…" e trava', andando(dn, 'Enviando…'), dn); await sleep(900); const dx = await p.evaluate(() => (document.getElementById('motivo') || {}).innerText || ''); check('denunciar: erro com "Tentar de novo"', dx.includes(OUTRA) && !TECNICO.test(dx), dx);
      await p.click('#motivo [data-why="ok"]').catch(() => {}); check('denunciar: "Denúncia enviada."', await avisou(p, 'Denúncia enviada.') && R.n === 2, R.n); await R.fim();
      check('denunciar: o motivo escolhido foi o que chegou', sql(`SELECT text_snapshot AS t FROM msg_reports WHERE message_id LIKE '%${pid}%' OR text_snapshot LIKE '%Outro%' ORDER BY created_at DESC LIMIT 1`).some((x) => /Outro/.test(x.t)));
      /* bloquear e desbloquear */
      await recarrega(p); await act(p, 'view-user', { id: D.id }); await p.waitForSelector('[data-action="block-user"]', { state: 'attached' });
      await comPergunta(p, 'bloquear: ', { met: 'POST', re: '**/api/users/*/block', clica: () => p.evaluate(() => document.querySelector('[data-action="block-user"]').click()), t: 'Bloquear Pessoa Curiosa?', tx: 'deixam de se seguir', sim: 'Bloquear', anda: 'Bloqueando…', certo: 'Pessoa bloqueada.' });
      const ub = '[data-action="unblock-user"]'; await p.waitForSelector(ub); await semPergunta(p, 'desbloquear: ', { met: 'DELETE', re: '**/api/users/*/block', clica: () => p.click(ub, { timeout: 500 }), bt: ub, anda: 'Desbloqueando…', certo: 'Pessoa desbloqueada.' });
      /* apagar status */
      const st = await A.q('POST', '/api/stories', { cid: crypto.randomUUID(), text: 'Status de exemplo', bg: 1 }); await recarrega(p); await p.click('[aria-label="Ver seu status"]').catch(() => {}); await sleep(1500); const sd = '[data-action="st-del"]';
      if (await p.$(sd)) { await p.click(sd); await sleep(500); await semPergunta(p, 'apagar status: ', { met: 'DELETE', re: '**/api/stories/*', clica: () => p.click(sd, { timeout: 500 }), bt: sd, anda: 'Apagando…', certo: 'Status apagado.' }); } else check('apagar status: o status abre', false, st);
      /* começar avaliação de local */
      await recarrega(p); await act(p, 'pick-place'); await p.waitForSelector('#pickName'); await act(p, 'pick-emp', { v: 'direct' }); await sleep(300); await p.fill('#pickName', 'Local Exemplo ' + A.id.slice(0, 6)); const pg = '[data-action="pick-go"]';
      await semPergunta(p, 'começar avaliação: ', { met: 'POST', re: '**/api/places', clica: () => p.click(pg, { timeout: 500 }), bt: pg, anda: 'Abrindo…' }); check('começar avaliação: a primeira pergunta abre', await p.waitForSelector('[data-action="rstep"]', { timeout: 5000 }).then(() => true, () => false));
      check('ações: sem erro na página', !p.erros.length, p.erros); await p.context().close();
    },
    async confirma() {
      const A = await cria('Autora Exemplo');
      for (const t of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) {
        const n = `${t[0]} ${t[1]}: `, tag = `${t[0]}-${t[1]}`, tx = 'Post para apagar ' + tag, id = await post(A, { text: tx }), p = await abre(A, t);
        const menu = async (a, d) => { await act(p, a, d); await p.waitForSelector('[data-action="menu-delete"]'); await sleep(300); await p.click('[data-action="menu-delete"]'); };
        await comPergunta(p, n + 'apagar post: ', { met: 'DELETE', re: '**/api/posts/*', clica: () => menu('menu-post', { id }), t: 'Apagar este post?', tx: 'Isso não pode ser desfeito.', certo: 'Post apagado.', cap: 'apagar-post-' + tag });
        check(n + 'apagar post: saiu do Início', !(await p.evaluate((x) => document.body.innerText.includes(x), tx)));
        await p.click('nav [data-t="perfil"]'); await sleep(700); await act(p, 'cfg-open'); await sleep(900); const era = await p.evaluate(() => document.querySelector('[data-action="toggle-anon"]').checked);
        await comPergunta(p, n + 'modo anônimo: ', { met: 'PATCH', re: '**/api/me', clica: () => p.evaluate(() => document.querySelector('[data-action="toggle-anon"]').click()), t: era ? 'Desligar o modo anônimo?' : 'Ligar o modo anônimo?', tx: 'próximos posts, comentários e status', sim: era ? 'Desligar' : 'Ligar', anda: 'Salvando…', certo: era ? 'Modo anônimo desligado.' : 'Modo anônimo ligado.', perigo: false, cap: t[0] === 390 ? 'modo-anonimo-' + tag : '' });
        check(n + 'modo anônimo: a chave e o servidor mudaram', (await p.evaluate(() => (document.querySelector('[data-action="toggle-anon"]') || {}).checked)) === !era && (await A.q('GET', '/api/me')).d.user.anon === !era);
        check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close();
      }
    },
    async confirma2() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo');
      const cid = (await A.q('POST', '/api/communities', { cid: crypto.randomUUID(), name: 'Turma ' + A.id.slice(0, 8), description: '', color: 0 })).d.id; await C.q('POST', `/api/communities/${cid}/join`);
      const p = await abre(A), pid = await post(A, { text: 'Post com comentário' }); await A.q('POST', `/api/posts/${pid}/comments`, { id: crypto.randomUUID(), text: 'Comentário de exemplo', anon: false }); const cm = sql(`SELECT id FROM comments WHERE post_id = '${pid}'`)[0].id;
      await recarrega(p); await act(p, 'open-comments', { id: pid }); await sleep(1500);
      await comPergunta(p, 'apagar comentário: ', { met: 'DELETE', re: '**/api/comments/*', clica: async () => { await act(p, 'menu-comment', { id: cm, pid }); await p.waitForSelector('[data-action="menu-delete"]'); await sleep(300); await p.click('[data-action="menu-delete"]'); }, t: 'Apagar este comentário?', tx: 'Isso não pode ser desfeito.', certo: 'Comentário apagado.' });
      const ev = (await A.q('POST', '/api/events', { cid: crypto.randomUUID(), title: 'Evento de exemplo', kind: 'Curso', date: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), time: '', place: '', description: '', scope: 'regiao' })); await recarrega(p); await act(p, 'open-agenda'); const evb = '[data-action="ev-del"]';
      if (await p.waitForSelector(evb, { timeout: 5000 }).then(() => true, () => false)) await comPergunta(p, 'apagar evento: ', { met: 'DELETE', re: '**/api/events/*', clica: () => p.click(evb), t: 'Apagar este evento?', tx: 'Isso não pode ser desfeito.', certo: 'Evento apagado.' }); else check('apagar evento: aparece na agenda', false, ev);
      await recarrega(p); await act(p, 'comm-open', { id: cid }); await sleep(1200); await act(p, 'comm-members'); await sleep(1200);
      await comPergunta(p, 'tirar membro: ', { met: 'DELETE', re: '**/api/communities/*/members/*', clica: () => act(p, 'comm-kick', { id: C.id }), t: 'Remover este membro?', tx: 'pode entrar de novo', sim: 'Remover', anda: 'Removendo…', certo: 'Membro removido.' });
      await recarrega(p); await act(p, 'comm-open', { id: cid }); await sleep(1200); await comPergunta(p, 'apagar comunidade: ', { met: 'DELETE', re: '**/api/communities/*', clica: () => act(p, 'comm-delete'), t: 'Apagar esta comunidade?', tx: 'Isso não pode ser desfeito.', certo: 'Comunidade apagada.' });
      /* o voltar e o deslizar fecham a pergunta, sem apagar */
      await recarrega(p); await act(p, 'delete-post', { id: pid }); await p.waitForSelector('#motivo'); await p.goBack(); await sleep(500); check('o voltar fecha só a pergunta', !(await p.$('#motivo')) && sql(`SELECT id FROM posts WHERE id = '${pid}'`).length === 1);
      check('perguntas: sem erro na página', !p.erros.length, p.erros); await p.context().close();
    },
    async foto() {
      const A = await cria('Autora Exemplo');
      for (const t of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) {
        const n = `${t[0]} ${t[1]}: `, tag = `${t[0]}-${t[1]}`, p = await abre(A, t); await p.click('nav [data-t="perfil"]'); await p.waitForSelector('#avatarIn', { state: 'attached' }); await sleep(500);
        const poe = () => p.setInputFiles('#avatarIn', { name: 'foto.png', mimeType: 'image/png', buffer: FOTO });
        await vazio(p); let R = await rede(p, 'POST', '**/api/upload**', 1); await poe(); await sleep(500); const c = await p.evaluate(() => { const a = document.querySelector('.avwrap .avst'); if (!a) return null; const r = a.getBoundingClientRect(), v = a.parentElement.getBoundingClientRect(); return { t: a.textContent.trim(), dentro: r.width <= v.width + 1 && a.scrollWidth <= a.clientWidth + 1 }; });
        check(n + 'trocar foto: "Enviando…" no próprio círculo', !!c && c.t === 'Enviando…' && c.dentro, c); await sleep(200); await foto(p, 'foto-enviando-' + tag);
        const j = await p.waitForSelector('#motivo', { timeout: 4000 }).then(() => p.evaluate(() => document.getElementById('motivo').innerText), () => ''); check(n + 'trocar foto: erro com "Tentar de novo"', j.includes(OUTRA) && !TECNICO.test(j), j);
        if (j) await p.click('#motivo [data-why="ok"]'); check(n + 'trocar foto: "Foto atualizada."', await avisou(p, 'Foto atualizada.') && R.n === 2 && !(await p.$('.avst')), R.n); await R.fim(); await sleep(500); check(n + 'a foto ficou salva', !!(await A.q('GET', '/api/me')).d.user.avatar);
        await act(p, 'edit-profile'); await sleep(700); const rm = '[data-action="remove-avatar"]'; const tem = !!(await p.$(rm)); check(n + 'Editar perfil tem "Remover" ao lado de "Trocar foto"', tem && await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.right <= innerWidth && r.height >= 36 && Math.abs(r.top - document.querySelector('.edav [data-action="change-avatar"]').getBoundingClientRect().top) < 1; }, rm)); await sleep(1500); await foto(p, 'editar-perfil-' + tag); await p.fill('form[data-form="profile"] [name=bio]', 'Bio digitada');
        if (tem) await comPergunta(p, n + 'remover foto: ', { met: 'PATCH', re: '**/api/me', clica: () => p.click(rm), t: 'Remover sua foto de perfil?', tx: 'letras do seu nome', sim: 'Remover', anda: 'Removendo…', certo: 'Foto removida.', cap: 'remover-foto-' + tag });
        check(n + 'remover foto: saiu, e o que estava digitado ficou', !(await A.q('GET', '/api/me')).d.user.avatar && !(await p.$(rm)) && (await p.inputValue('form[data-form="profile"] [name=bio]')) === 'Bio digitada'); check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close();
      }
      /* foto de iPhone (HEIC) num aparelho que não abre; vídeo e PDF onde só entra foto */
      const p = await abre(A), HE = { name: 'IMG_0001.heic', mimeType: 'image/heic', buffer: Buffer.from('0000001866747970686569630000000068656963', 'hex') }, NAO = 'Este formato não abre aqui. Tire um print ou escolha outra foto.', VI = { name: 'v.mp4', mimeType: 'video/mp4', buffer: Buffer.from('00') };
      await p.click('nav [data-t="perfil"]'); await p.waitForSelector('#avatarIn', { state: 'attached' }); await sleep(400); await p.setInputFiles('#avatarIn', HE); check('foto de perfil: formato que não abre', await avisou(p, NAO) && !(await p.$('.avst')) && !(await p.$('#motivo')));
      await vazio(p); await act(p, 'new-post'); await p.waitForSelector('#photoIn', { state: 'attached' }); await p.setInputFiles('#photoIn', HE); check('post: formato que não abre', await avisou(p, NAO)); await vazio(p); await p.setInputFiles('#photoIn', VI); check('post: vídeo diz que ali só entra foto', await avisou(p, 'Aqui só entra foto. Escolha uma foto.'));
      await recarrega(p); await act(p, 'new-story'); await p.waitForSelector('#snFile', { state: 'attached' }); await p.setInputFiles('#snFile', HE); check('status: formato que não abre', await avisou(p, NAO));
      const C = await cria('Colega Exemplo'), cc = (await A.q('POST', '/api/chats', { userId: C.id })).d.id; await C.q('POST', `/api/users/${A.id}/follow`); await A.q('POST', `/api/users/${C.id}/follow`); await A.q('POST', `/api/chats/${cc}/messages`, { id: crypto.randomUUID(), text: 'Oi' }); await C.q('POST', `/api/chats/${cc}/messages`, { id: crypto.randomUUID(), text: 'Oi!' }); await A.q('POST', `/api/chats/${cc}/aceitar`); await C.q('POST', `/api/chats/${cc}/aceitar`);
      await recarrega(p); await act(p, 'open-inbox'); await sleep(900); await act(p, 'chat-open', { id: cc }); await p.waitForSelector('#chmsgs [data-action="chat-bub"]'); await sleep(600); await p.waitForSelector('#chfile', { state: 'attached' }); await p.setInputFiles('#chfile', HE); check('mensagem: formato que não abre', await avisou(p, NAO), await p.evaluate(() => [window.__t, document.body.innerText.slice(0, 300)])); await p.context().close();
    },
    async tecnico() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo'), pid = await post(C, { text: 'Post de exemplo' }), p = await abre(A);
      const quebra = (met, re, corpo) => p.route(re, (r) => (r.request().method() === met ? r.fulfill({ status: 200, contentType: 'application/json', body: corpo }) : r.fallback()));
      /* resposta torta faz o código do botão quebrar por dentro */
      await quebra('POST', '**/api/posts/*/save', 'null'); await act(p, 'save-post', { id: pid }); await sleep(900); let T = await p.evaluate(() => window.__t); check('salvar post com falha interna: só a frase simples', T.includes(ALGO) && !T.some((x) => TECNICO.test(x)), T);
      await vazio(p); await quebra('POST', '**/api/chats', 'null'); await act(p, 'view-user', { id: C.id }); await p.waitForSelector('[data-action="chat-with"]'); await p.click('[data-action="chat-with"]'); await sleep(1200); let x = await p.evaluate(() => window.__t.join(' ') + ' ' + ((document.getElementById('motivo') || {}).innerText || '')); check('abrir conversa com falha interna: só a frase simples', x.includes(ALGO) && !TECNICO.test(x), x);
      await recarrega(p); await quebra('POST', '**/api/communities', 'null'); await act(p, 'open-comms'); await sleep(800); await act(p, 'comm-new'); await p.fill('form[data-form="commnew"] [name=name]', 'Grupo de exemplo'); await p.click('form[data-form="commnew"] [type=submit]'); await sleep(900); x = await p.evaluate(() => window.__t.join(' ') + ' ' + document.getElementById('formError').textContent); check('formulário com falha interna: só a frase simples', x.includes(ALGO) && !TECNICO.test(x), x);
      /* no código: nenhum aviso usa a mensagem crua do erro */
      const cod = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'); const cru = cod.split('\n').filter((l) => /(toast|\berr)\((d\.e|e|er|x|err)\.message|textContent = (e|err)\.message/.test(l) && !/e\.cancelado/.test(l)); check('nenhum aviso mostra a mensagem crua do erro', !cru.length, cru.length + ' lugares');
      await p.context().close();
    }
  };
  for (const [k, f] of Object.entries(P)) if (!process.env.PARTE || process.env.PARTE === k) { console.log('— ' + k); try { await f(); } catch (e) { check(k + ': terminou', false, e.stack); } }
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
