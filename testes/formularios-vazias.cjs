/* Formulários, telas vazias, contato e Avisos (lote 7, dez/2026). No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/formularios-vazias.cjs (servidor local, migrações no banco local; CAP=pasta guarda as telas;
   PARTE=cadastro, forms, forms1, forms2, vazias, contato, avisos, avisos2 ou avisos3 roda só uma) */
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
    const c = await br.newContext(), email = `fv${Math.random().toString(36).slice(2, 11)}@exemplo.com`, crtr = String(100000 + Math.floor(Math.random() * 800000)) + 'T';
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
  const TEMAS = [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']], bate = (x, re) => re.test(x || '');
  /* o campo está marcado, a frase está logo embaixo dele e os dois estão à vista (nada por cima) */
  const campo = (p, s) => p.evaluate((s) => {
    const e = document.querySelector(s); if (!e) return null; const m = document.getElementById(e.getAttribute('aria-describedby') || '-');
    if (!m) return { marcado: false }; const cx = e.type === 'checkbox' ? e.closest('label') : e.closest('.crtrbox,.search') || e, a = cx.getBoundingClientRect(), b = m.getBoundingClientRect(), vis = (r) => { const t = document.elementFromPoint(r.left + Math.min(20, r.width / 2), r.top + r.height / 2); return !!t && (t === m || t === e || cx.contains(t) || (e.closest('label') || cx).contains(t)); };
    const cor = getComputedStyle(cx.classList.contains('search') || e.type === 'checkbox' ? e : cx); return { marcado: e.getAttribute('aria-invalid') === 'true', tx: m.textContent, perto: b.top >= a.bottom - 2 && b.top - a.bottom < 24, vista: a.top >= 0 && b.bottom <= innerHeight && vis(a) && vis(b), borda: cor.borderTopColor, contorno: cor.outlineColor, foco: document.activeElement === e };
  }, s);
  const certo = (c, re, foco = true) => !!c && c.marcado && c.perto && re.test(c.tx) && (!foco || c.vista) && [c.borda, c.contorno].some((x) => /^rgb\((198|255|2[0-9]{2}|1[89][0-9]), /.test(x));
  const marcados = (p) => p.evaluate(() => document.querySelectorAll('[aria-invalid="true"]').length);
  const fim = (p) => p.evaluate(() => (document.getElementById('formError') || {}).textContent || '');
  const envia = async (p, s) => { await p.evaluate((s) => document.querySelector(s).click(), s); await sleep(350); };
  const abreF = async (p, a, s) => { await act(p, a); await p.waitForSelector(s); await sleep(300); };

  const avisos = async (temas, resto) => {
      const A = await cria('Autora Exemplo'), lidas = () => sql(`SELECT SUM(read = 0) AS n FROM notifications WHERE user_id = '${A.id}'`)[0].n | 0, nova = (n, dif = 0) => sql(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) VALUES ('${crypto.randomUUID()}', '${A.id}', 'notice', NULL, 'UniRad', '${crypto.randomUUID()}', 'Aviso novo ${n}', 1, ${Date.now() + dif}, 0)`);
      sql(`UPDATE notifications SET read = 1 WHERE user_id = '${A.id}'`);
      const vis = (p) => p.evaluate(() => ({ novos: document.querySelectorAll('#gsheet .nrow.new').length, todos: document.querySelectorAll('#gsheet .nrow').length, bola: (() => { const n = document.querySelector('#gsheet .nrow.new'); return n ? getComputedStyle(n, '::before').width + ' ' + getComputedStyle(n).backgroundColor : ''; })() })), raio = (p) => p.evaluate(() => { const b = document.getElementById('bbadge') || document.getElementById('bbadge2'); return b && !b.hidden ? b.textContent : ''; });
      for (const t of temas) {
        const n = `${t[0]} ${t[1]}: avisos: `; sql(`DELETE FROM notifications WHERE user_id = '${A.id}'`); nova('antigo', -9e6); sql(`UPDATE notifications SET read = 1 WHERE user_id = '${A.id}'`); nova('um'); nova('dois');
        const p = await abre(A, t); check(n + 'raio mostra 2', (await raio(p)) === '2', await raio(p)); await act(p, 'open-notifs'); await p.waitForSelector('#gsheet .nrow'); await sleep(700); const v = await vis(p); check(n + 'os 2 novos aparecem em destaque, o antigo não', v.novos === 2 && v.todos === 3 && /^8px/.test(v.bola), v); check(n + 'o raio zera ao abrir', (await raio(p)) === ''); check(n + 'ainda não foram marcados como lidos no servidor', lidas() === 2, lidas()); await foto(p, `avisos-novos-${t[0]}-${t[1]}`);
        await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(900); check(n + 'a conferência automática não acende o raio de novo', (await raio(p)) === '' && (await vis(p)).novos === 2, await raio(p));
        nova('três', 3000); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(900); check(n + 'chegou outro com a tela aberta: o raio conta só ele', (await raio(p)) === '1', await raio(p));
        await p.goBack(); await sleep(1200); check(n + 'saiu: os vistos ficam lidos e o que chegou depois continua novo', lidas() === 1, lidas()); sql(`UPDATE notifications SET created_at = ${Date.now() - 1000} WHERE user_id = '${A.id}' AND read = 0`);
        await act(p, 'open-notifs'); await p.waitForSelector('#gsheet .nrow'); await sleep(700); const w = await vis(p); check(n + 'abriu de novo: só o último em destaque', w.novos === 1 && w.todos === 4, w); await p.click('[data-action="close-modal"][aria-label="Fechar"]'); await sleep(1000); check(n + 'fechou no X: tudo lido', lidas() === 0, lidas()); await act(p, 'open-notifs'); await p.waitForSelector('#gsheet .nrow'); await sleep(600); check(n + 'na visita seguinte, nenhum em destaque', (await vis(p)).novos === 0); check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close();
      }
      if (!resto) return;
      /* fechar o app com a tela aberta também conta como sair */
      nova('fim', -1000); const p = await abre(A); await act(p, 'open-notifs'); await p.waitForSelector('#gsheet .nrow.new'); await sleep(500); await p.goto('about:blank'); await sleep(1500); check('fechou o app com Avisos aberto: marca como lido', lidas() === 0, lidas()); await p.context().close();
      /* caixas separadas: ler a pessoal não mexe na do UniRad */
      sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.id}'`); nova('pessoal', -1000); sql(`UPDATE notifications SET read = 1 WHERE user_id = 'unirad'`); const ou = crypto.randomUUID(); sql(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) VALUES ('${ou}', 'unirad', 'notice', NULL, 'UniRad', '${ou}', 'Para o UniRad', 1, ${Date.now() - 1000}, 0)`); const ofc = () => sql(`SELECT read FROM notifications WHERE id = '${ou}'`)[0].read;
      const q = await abre(A); await act(q, 'open-notifs'); await q.waitForSelector('#gsheet .nrow.new'); await sleep(500); await q.click('[data-action="nbox"][data-v="unirad"]'); await sleep(1300); check('trocou de caixa: a pessoal fica lida, a do UniRad ainda em destaque', lidas() === 0 && ofc() === 0 && (await vis(q)).novos >= 1, [lidas(), ofc(), await vis(q)]); await q.goBack(); await sleep(1000); check('saiu: a do UniRad fica lida', ofc() === 1); sql(`DELETE FROM notifications WHERE id = '${ou}'`); await q.context().close();
  };
  const forms = async (temas) => {
      const A = await cria('Autora Exemplo'), casos = [
        ['relato de atraso', 'new-delay', 'form[data-form=delay]', '#moQ, form[data-form=delay] [name=hospital]', /local|hospital/, 2, null], ['evento', 'ev-new', 'form[data-form=evnew]', 'form[data-form=evnew] [name=title]', /título/, 2, 'Encontro de exemplo'], ['comunidade', 'comm-new', 'form[data-form=commnew]', 'form[data-form=commnew] [name=name]', /3 letras/, 1, 'Turma'],
        ['sugestão', 'open-fb', 'form[data-form=fb]', 'form[data-form=fb] [name=text]', /uma frase/, 1, 'Um texto de exemplo'], ['editar perfil', 'edit-profile', 'form[data-form=profile]', 'form[data-form=profile] [name=dname]', /2 letras/, 1, 'Pessoa'], ['trocar senha', 'senha-open', 'form[data-form=senha]', '[name=atual]', /senha atual/, 3, 'x']];
      for (const t of temas) for (const [nome, a, F, s, re, k, bom] of casos) {
        const p = await abre(A, t), n = `${t[0]} ${t[1]}: ${nome}: `; await abreF(p, a, F); if (nome === 'editar perfil') await p.fill(s, ''); let n0 = 0; p.on('request', (r) => { if (r.method() !== 'GET' && /\/api\//.test(r.url()) && !/notifications|presen/.test(r.url())) n0++; });
        await p.evaluate(() => { const h = document.querySelector('.overlay .sheet'); h.scrollTop = h.scrollHeight; }); await envia(p, F + ' [type=submit]'); const c = await campo(p, s);
        check(n + `marca ${k}, frase embaixo do campo e à vista`, (await marcados(p)) === k && certo(c, re), [await marcados(p), c]); check(n + 'não envia e não repete no fim', !n0 && (await fim(p)) === '', [n0, await fim(p)]); await foto(p, `erro-${a}-${t[0]}-${t[1]}`);
        if (bom) { await p.fill(s, bom); await sleep(80); check(n + 'corrigiu: some', (await campo(p, s)).marcado === false); }
        if (nome === 'trocar senha') { await p.fill('[name=atual]', 'senhaerrada9'); await p.fill('[name=nova]', 'senhanova12'); await p.fill('[name=nova2]', 'senhanova12'); await envia(p, F + ' [type=submit]'); await sleep(1500); check(n + 'senha atual recusada pelo servidor: a frase fica no campo', certo(await campo(p, '[name=atual]'), /errada/), await campo(p, '[name=atual]')); sql('DELETE FROM pw_log'); }
        check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close();
      }
  };
  const P = {
    async cadastro() {
      for (const t of TEMAS) {
        const n = `${t[0]} ${t[1]}: cadastro: `, tag = `${t[0]}-${t[1]}`, p = await abre(null, t), F = 'form[data-form="signup1"]';
        await p.click('[data-action="go-signup"]'); await p.waitForSelector(F); await p.evaluate(() => scrollTo(0, 9999)); await envia(p, F + ' [type=submit]');
        check(n + 'vazio marca os 4 campos de uma vez', (await marcados(p)) === 4, await marcados(p)); const a = await campo(p, '[name=name]'); check(n + 'frase embaixo do 1º campo, à vista e com o cursor nele', certo(a, /nome completo/) && a.foco, a);
        check(n + 'nada repetido no fim', (await fim(p)) === ''); await foto(p, 'erro-cadastro-' + tag);
        await p.fill('[name=name]', 'Ana'); await sleep(80); check(n + 'ainda errado: a frase continua', (await campo(p, '[name=name]')).marcado === true); await p.fill('[name=name]', 'Pessoa Exemplo'); await sleep(80); check(n + 'corrigiu: a frase some, as outras ficam', (await campo(p, '[name=name]')).marcado === false && (await marcados(p)) === 3);
        await p.fill('[name=email]', 'pessoa@'); await p.fill('[name=password]', SENHA); await p.fill('[name=password2]', 'outra'); await envia(p, F + ' [type=submit]'); check(n + 'e-mail errado e senhas diferentes: rola até o e-mail', certo(await campo(p, '[name=email]'), /e-mail válido/) && certo(await campo(p, '[name=password2]'), /não são iguais/, false), [await campo(p, '[name=email]'), await campo(p, '[name=password2]')]);
        await p.fill('[name=email]', `x${Date.now()}@exemplo.com`); await p.fill('[name=password2]', SENHA); await sleep(80); check(n + 'tudo certo: nenhuma marca', (await marcados(p)) === 0); await envia(p, F + ' [type=submit]'); await p.click('#motivo [data-why="ok"]'); await p.waitForSelector('#crtrIn');
        /* teclado aberto: sobra pouca tela */
        await p.setViewportSize({ width: t[0], height: 420 }); await p.evaluate(() => scrollTo(0, 9999)); await envia(p, 'form[data-form="signup"] [type=submit]'); const c = await campo(p, '#roleSel'); check(n + 'passo 2 com pouca tela (teclado): marca os 4 e mostra a função', (await marcados(p)) === 4 && certo(c, /função/), [await marcados(p), c]);
        await p.selectOption('#roleSel', { index: 1 }); await sleep(80); await envia(p, 'form[data-form="signup"] [type=submit]'); check(n + 'depois mostra o CRTR', certo(await campo(p, '#crtrIn'), /número do CRTR/), await campo(p, '#crtrIn')); await p.fill('#crtrIn', '12345'); await envia(p, 'form[data-form="signup"] [type=submit]'); check(n + 'depois a região', certo(await campo(p, '#regionSearch'), /região/), await campo(p, '#regionSearch'));
        await p.click('#reglist [data-action]'); await sleep(80); check(n + 'escolheu a região: some', (await campo(p, '#regionSearch')).marcado === false); await envia(p, 'form[data-form="signup"] [type=submit]'); check(n + 'depois a caixinha', certo(await campo(p, '[name=terms]'), /caixinha/), await campo(p, '[name=terms]'));
        await p.check('[name=terms]'); await sleep(80); check(n + 'marcou: some', (await marcados(p)) === 0); check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close();
      }
      const p = await abre(null); await p.click('[data-action="go-login"]'); await p.waitForSelector('form[data-form=login]'); await envia(p, 'form[data-form=login] [type=submit]'); check('entrar vazio: marca e-mail e senha', (await marcados(p)) === 2 && certo(await campo(p, '[name=email]'), /e-mail válido/), await campo(p, '[name=email]'));
      await p.fill('[name=email]', 'ninguem@exemplo.com'); await p.fill('[name=password]', 'senhaerrada1'); await envia(p, 'form[data-form=login] [type=submit]'); await sleep(1500); check('entrar recusado pelo servidor: aviso geral no fim, nenhum campo marcado', (await fim(p)).length > 5 && (await marcados(p)) === 0, await fim(p)); await p.context().close();
    },
    async forms() { await forms(TEMAS.slice(0, 1)); },
    async forms1() { await forms([TEMAS[1], TEMAS[3]]); },
    async forms2() {
      const A = await cria('Autora Exemplo');
      for (const t of [[390, 'claro'], [360, 'escuro']]) {
        const n = `${t[0]} ${t[1]}: `, p = await abre(A, t), F = 'form[data-form=post]', chip = (v) => p.click(`${F} [data-for=catSel][data-v=${v}]`), vai = () => envia(p, '#postGo'); await abreF(p, 'new-post', F);
        await chip('vagas'); await vai(); check(n + 'vaga sem texto: frase embaixo do texto', certo(await campo(p, F + ' [name=text]'), /Escreva algo/) && (await marcados(p)) === 1, await campo(p, F + ' [name=text]')); await foto(p, `erro-vaga-${t[0]}-${t[1]}`); await p.fill(F + ' [name=text]', 'Vaga de exemplo para técnico'); await sleep(80); check(n + 'vaga: escreveu, some', (await marcados(p)) === 0);
        await chip('enquete'); await vai(); check(n + 'enquete sem opções: marca as 2 e rola até a 1ª', (await marcados(p)) === 2 && certo(await campo(p, '[name=poll1]'), /opção/), await campo(p, '[name=poll1]')); await p.fill('[name=poll1]', 'Sim'); await p.fill('[name=poll2]', 'Não'); await sleep(80); check(n + 'enquete: preencheu, some', (await marcados(p)) === 0);
        await chip('concursos'); await vai(); check(n + 'concurso: marca os 4 obrigatórios', (await marcados(p)) === 4 && certo(await campo(p, '[name=cc_nome]'), /nome do concurso/), [await marcados(p), await campo(p, '[name=cc_nome]')]); await p.context().close();
        const q = await abre(A, t); await act(q, 'open-demands'); await sleep(700); await act(q, 'new-demand'); await q.waitForSelector('#dtext'); await q.fill('#dtext', 'curta'); await envia(q, '[data-action="send-demand"]'); check(n + 'cobrança curta: frase embaixo do texto', certo(await campo(q, '#dtext'), /10 letras/), await campo(q, '#dtext')); await q.fill('#dtext', 'Cobrança de exemplo bem escrita'); await sleep(80); check(n + 'cobrança: corrigiu, some', (await campo(q, '#dtext')).marcado === false); check(n + 'sem erro na página', !p.erros.length && !q.erros.length, [p.erros, q.erros]); await q.context().close();
      }
      /* internet: o erro geral continua junto do botão */
      const p = await abre(A); await act(p, 'open-comms'); await sleep(600); await abreF(p, 'comm-new', 'form[data-form=commnew]'); await p.fill('form[data-form=commnew] [name=name]', 'Turma de exemplo'); await p.route('**/api/communities', (r) => (r.request().method() === 'POST' ? r.abort() : r.fallback())); await envia(p, 'form[data-form=commnew] [type=submit]'); await sleep(1200); check('sem internet: erro geral no fim, "Tentar de novo" e nenhum campo marcado', (await fim(p)).length > 5 && (await marcados(p)) === 0 && /Tentar de novo/.test(await p.textContent('form[data-form=commnew] [type=submit]')), await fim(p)); await p.context().close();
    },
    async vazias() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo'); sql(`DELETE FROM follows WHERE follower_id IN ('${A.id}', '${C.id}') OR followee_id IN ('${A.id}', '${C.id}')`);
      const bot = (p, r) => p.evaluate((r) => [...document.querySelectorAll(r + ' [data-action="busca-pessoas"]')].map((b) => ({ t: b.textContent.trim(), c: getComputedStyle(b).backgroundColor, h: b.getBoundingClientRect().height })), r), amarelo = (x) => x.t === 'Buscar colegas' && /^rgb\(245, 179, 1\)/.test(x.c);
      for (const t of TEMAS) {
        const n = `${t[0]} ${t[1]}: `, p = await abre(A, t); await act(p, 'open-followers'); await p.waitForSelector('#folFollowing'); await sleep(500); const b = await bot(p, '#gsheet'); check(n + 'Pedidos, Seguidores e Seguindo vazios: "Buscar colegas" amarelo em cada um', b.length === 3 && b.every(amarelo), b); await foto(p, `vazia-seguidores-${t[0]}-${t[1]}`);
        await p.locator('[data-action="busca-pessoas"]').first().click(); await sleep(600); check(n + 'o botão abre a busca, em Pessoas', await p.evaluate(() => !!document.getElementById('srres'))); await p.goBack(); await sleep(500); check(n + 'voltar volta para a lista', !!(await p.$('#folFollowing'))); await p.goBack(); await sleep(400);
        for (const k of ['followers', 'following']) { await act(p, 'u-list', { id: A.id, t: k }); await p.waitForSelector('.ulist'); await sleep(300); const l = await bot(p, '.ulist'); check(n + `lista ${k} vazia: "Buscar colegas"`, l.length === 1 && amarelo(l[0]), l); await p.goBack(); await sleep(400); }
        await act(p, 'view', { v: 'seguindo' }); await p.waitForSelector('main .empty'); await sleep(300); const v = await p.innerText('main .empty'); check(n + 'Seguindo sem seguir ninguém', /Você ainda não segue ninguém/.test(v) && (await bot(p, 'main .empty')).every(amarelo), v); await foto(p, `vazia-seguindo-ninguem-${t[0]}-${t[1]}`);
        sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${A.id}', '${C.id}', 1, 'ok')`); await act(p, 'view', { v: 'brasil' }); await sleep(600); await act(p, 'view', { v: 'seguindo' }); await p.waitForSelector('main .empty'); await sleep(300); const w = await p.innerText('main .empty'); check(n + 'Seguindo sem posts: outro texto', /Quem você segue ainda não publicou/.test(w) && /Brasil todo/.test(w) && !/não segue ninguém/.test(w), w); await foto(p, `vazia-seguindo-sem-posts-${t[0]}-${t[1]}`);
        await p.click('main .empty .btn'); await sleep(800); check(n + 'o botão leva ao Brasil todo', await p.evaluate(() => !!document.querySelector('[data-action="view"][data-v="brasil"].on'))); sql(`DELETE FROM follows WHERE follower_id = '${A.id}'`); check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close();
      }
    },
    async contato() {
      const D = await cria('Pessoa Curriculo'), R = await cria('Recrutadora Exemplo'); sql(`UPDATE users SET verified = 1, selo_plano = 'plus', selo_ate = ${Date.now() + 9e8} WHERE id = '${D.id}'`);
      const g0 = await D.q('GET', '/api/cv/meu'), sv = await D.q('PUT', '/api/cv/meu', { mostrar: g0.d.mostrar, resumo: 'Resumo de exemplo.', disponivel: true }), slug = ((await D.q('GET', '/api/cv/meu')).d.slug || sv.d.slug || '').split('/').pop(); if (!slug) return check('currículo de teste', false, [g0, sv]);
      const F = 'form[data-form=cvint]'; let i = 0; for (const t of TEMAS) {
        sql('DELETE FROM pw_log');
        const n = `${t[0]} ${t[1]}: contato: `, p = await abre(null, t); await p.goto(`${B}/cv/${slug}`); await p.waitForSelector('[data-action="cv-int-abrir"]', { timeout: 15000 }); await sleep(500); await p.click('[data-action="cv-int-abrir"]'); await p.waitForSelector(F); await sleep(400);
        const k = await p.evaluate(() => { const z = document.querySelector('[name=zap]'), m = document.querySelector('[name=mail]'); return z && m ? { z: [z.type, z.inputMode, z.offsetHeight > 0], m: [m.type, m.inputMode, m.offsetHeight > 0], b: [...document.querySelectorAll('[data-action="ctt"]')].map((x) => x.textContent) } : null; }); check(n + 'escolha WhatsApp / E-mail, WhatsApp com teclado de números', !!k && k.b.join() === 'WhatsApp,E-mail' && k.z.join() === 'tel,numeric,true' && k.m[2] === false, k); if (!k) { await p.context().close(); continue; }
        await foto(p, `contato-whatsapp-${t[0]}-${t[1]}`); await p.fill('[name=nome]', 'Recrutadora Exemplo'); await p.fill('[name=msg]', 'Temos uma vaga de exemplo ' + i); await p.locator('[name=zap]').pressSequentially('99b99-0000'); check(n + 'WhatsApp: só entram números', (await p.inputValue('[name=zap]')) === '99990000'); await envia(p, F + ' [type=submit]'); check(n + 'WhatsApp sem DDD: frase embaixo', certo(await campo(p, '[name=zap]'), /DDD/), await campo(p, '[name=zap]')); await foto(p, `contato-erro-${t[0]}-${t[1]}`);
        await p.click('[data-action="ctt"][data-v="mail"]'); await sleep(150); const m = await p.evaluate(() => { const m = document.querySelector('[name=mail]'); return [m.type, m.inputMode, m.offsetHeight > 0, document.querySelector('[name=zap]').offsetHeight, document.querySelectorAll('[aria-invalid="true"]').length].join(); }); check(n + 'E-mail: teclado de e-mail, e o erro do WhatsApp some', m === 'email,email,true,0,0', m); await foto(p, `contato-email-${t[0]}-${t[1]}`);
        await p.fill('[name=mail]', 'pessoa@exemplo'); await envia(p, F + ' [type=submit]'); check(n + 'e-mail errado: frase embaixo', certo(await campo(p, '[name=mail]'), /e-mail válido/), await campo(p, '[name=mail]')); const zap = i++ % 2 === 0; if (zap) { await p.click('[data-action="ctt"][data-v="zap"]'); await p.fill('[name=zap]', '+55 92 99999-0000'); } else await p.fill('[name=mail]', 'recrutadora@exemplo.com');
        if (zap) { let falha = 1; await p.route('**/interesse', (r) => (falha-- > 0 ? r.abort() : r.fallback())); await envia(p, F + ' [type=submit]'); await sleep(1200); check(n + 'sem internet: nada do que foi escrito se perde', (await p.inputValue('[name=zap]')) === '92999990000' && (await p.inputValue('[name=nome]')) === 'Recrutadora Exemplo'); }
        await envia(p, F + ' [type=submit]'); await p.waitForSelector('.dlyok', { timeout: 6000 }).catch(() => {}); const x = sql(`SELECT contato FROM cv_interesses WHERE dono_id = '${D.id}' ORDER BY criado_em DESC LIMIT 1`)[0]; check(n + 'chega na mesma coluna de sempre', !!x && x.contato === (zap ? '(92) 99999-0000' : 'recrutadora@exemplo.com'), x); check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close(); sql(`DELETE FROM cv_interesses WHERE dono_id = '${D.id}'`);
      }
      /* contato antigo e vaga antiga continuam abrindo como estavam */
      const id = crypto.randomUUID(); sql(`INSERT INTO cv_interesses (id, dono_id, de_user_id, nome, contato, msg, situacao, criado_em) VALUES ('${id}', '${D.id}', NULL, 'Contato Antigo', 'fone 3333-0000 ramal 2 ou rh@exemplo.com', 'Mensagem antiga', 0, 1)`);
      const vg = crypto.randomUUID(); sql(`INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, place, salary, created_at) VALUES ('${vg}', '${R.id}', 'vagas', 'brasil', 7, 0, 'Recrutadora Exemplo', 'Vaga antiga: fale no 3333-0000', 'Clínica inventada', 'A combinar', ${Date.now() - 864e5})`);
      const p = await abre(D); await act(p, 'cv-ped-abrir', { id }); await p.waitForSelector('.cvped'); check('contato antigo aparece igual', (await p.innerText('.cvped')).includes('fone 3333-0000 ramal 2 ou rh@exemplo.com')); await p.context().close();
      const q = await abre(R); await act(q, 'view', { v: 'brasil' }); await q.waitForSelector(`article.post[data-pid="${vg}"]`); const vt = await q.innerText(`article.post[data-pid="${vg}"]`); check('vaga antiga abre com texto, local e salário', /fale no 3333-0000/.test(vt) && /Clínica inventada/.test(vt) && /A combinar/.test(vt), vt); await q.context().close();
    },
    async avisos() { await avisos(TEMAS.slice(0, 2), false); },
    async avisos2() { await avisos(TEMAS.slice(2), false); },
    async avisos3() { await avisos([], true); }
  };
  for (const [k, f] of Object.entries(P)) if (!process.env.PARTE || process.env.PARTE === k) { console.log('— ' + k); try { await f(); } catch (e) { check(k + ': terminou', false, e.stack); } }
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
