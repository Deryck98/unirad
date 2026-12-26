/* Painel do administrador com retorno em toda ação, aviso geral uma vez só, e nenhuma janela do navegador (dez/2026).
   No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/painel-retorno.cjs (servidor local, migrações no banco local; CAP=pasta guarda as telas;
   PARTE=painel1, painel2, painel3, telas, aviso, servidor, janelas ou janelas2 roda só uma) */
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
    const c = await br.newContext(), email = `pr${Math.random().toString(36).slice(2, 11)}@exemplo.com`, crtr = String(100000 + Math.floor(Math.random() * 800000)) + 'T';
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
  const estado = (p, s) => p.evaluate((s) => { const b = [...document.querySelectorAll(s)].pop(); return b ? { t: b.textContent.trim(), d: b.disabled, g: !!b.querySelector('.bspin'), w: b.scrollWidth <= b.clientWidth + 1 } : null; }, s);
  const andando = (e, tx) => !!e && e.t === tx && e.d && e.g && e.w;
  /* rede: a primeira resposta falha (500), as outras chegam devagar */
  const rede = async (p, met, re, falhas) => { const o = { n: 0 }; o.h = async (r) => { if (r.request().method() !== met) return r.fallback(); o.n++; const x = o.n; await sleep(900); if (x <= falhas) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"Erro no servidor. Tente de novo."}' }).catch(() => {}); return r.fallback().catch(() => {}); }; await p.route(re, o.h); o.fim = () => p.unroute(re, o.h); return o; };
  const admin = async () => { const q = await cria('Pessoa Gestora'); sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${q.id}'`); return q; };
  const T0 = Date.now(), DD = 864e5, U = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  /* o que o Painel lê, inventado; a linha muda depois de cada ação que dá certo */
  const pessoa = (n, m = {}) => ({ id: U(n), name: 'Pessoa ' + n, crtr: '00012' + n + 'T', region: 7, t: T0 - DD, seen: T0, verified: false, suspended: false, admin: false, avatar: '', ...m });
  const vendedor = (n, m = {}) => ({ id: U(n), name: 'Vende ' + n, cliques: 0, cursos: [], conferido: false, destaque: null, ate: null, gratis: true, ...m });
  const DADOS = () => ({
    '/admin/reports': { items: [1, 2, 3].map((n) => ({ id: U(n), author: 'Autora ' + n, region: 7, n: 1, text: 'Post denunciado ' + n })) },
    '/admin/msg-reports': { items: [4, 5].map((n) => ({ id: U(n), reported: 'Escreveu ' + n, reporter: 'Denunciou ' + n, t: T0, rtot: 1, dtot: 1, dppl: 1, text: 'Mensagem ' + n })) },
    '/admin/users': { users: [pessoa(11), pessoa(12, { verified: true }), pessoa(13, { suspended: true }), pessoa(14, { est: { mat: 'ABC1234', school: 'Escola Inventada', course: 'Técnico em Radiologia' } })], more: false, total: 4, selos: true },
    '/admin/correcoes': { itens: [21, 22, 23, 24].map((n) => ({ id: U(n), name: 'Corrige ' + n, estado: 'aberto', visto: T0, pedido: T0, dias: 5, tipo: 'crtr', motivoTxt: 'CRTR errado', nota: '', antes: { crtr: '00001T', funcao: 'Técnico em Radiologia', regiao: 7 } })) },
    '/cursos/admin': { preco: 1990, fila: [31, 32, 33].map((n) => ({ id: U(n), titulo: 'Curso ' + n, descricao: 'Um curso inventado', preco: 1000, link: 'https://exemplo.com', modalidade: 'online', vendedor: { name: 'Vende ' + n } })), vendedores: [vendedor(41), vendedor(42, { conferido: true, destaque: T0 + 3 * DD, ate: T0 + 3 * DD, gratis: false, botao: true, cursos: [{ id: U(43), titulo: 'No ar', estado: 'aprovado', cliques: 1 }, { id: U(44), titulo: 'Fora', estado: 'retirado', cliques: 0 }] })] },
    '/admin/selos': { chave: '', vence7: 0, pedidos: [51, 52].map((n) => ({ id: 'PED' + n, user: U(n), name: 'Paga ' + n, plano: 'basico', centavos: 990, pagador: 'Nome no Pix', t: T0 })), com: [{ id: U(53), name: 'Com selo', blue: true, plano: 'basico', ate: T0 + 9 * DD }], vencidos: [], marcadas: [{ id: U(54), name: 'Marcada' }] },
    '/admin/loja': { pix: true, lanc: { fase: 'sem', inicio: '', fim: '', selo: '' }, pendentes: [61, 62].map((n) => ({ id: 'LJ' + n, name: 'Compra ' + n, produto: 'p1', centavos: 990, t: T0 })), produtos: [{ id: 'p1', nome: 'Material inventado', descricao: 'Linha', vendas: 0, centavos: 990, lancamento: null, categoria: '', ativo: false }], confirmados: [] },
    '/admin/mural': { pedidos: [71, 72].map((n) => ({ id: U(n), name: 'Pede ' + n, kind: 'hospital', region: 7, created_at: T0 })), places: [{ id: U(73), name: 'Local A', n: 1 }, { id: U(74), name: 'Local B', n: 2 }], companies: [], relatos: [], itens: [], delays: [], ranking: [] },
    '/admin/agenda': { itens: [81, 82, 83].map((n) => ({ id: U(n), data: '01/01', horario: '08:00', tipo: 'texto', titulo: 'Programado ' + n, texto: 'Texto', status: 'pending', image: null, imagem: n === 83 })) },
    '/admin/pergunta-do-dia': { text: 'Pergunta inventada?', options: ['Sim', 'Não'], index: 0, total: 3 }, '/admin/backup': { keep: 14, count: 0, last: null },
    '/admin/content': { official: [{ id: U(91), text: 'Publicação oficial', t: T0, likes: 0, comments: 0, reposts: 0 }], communities: [{ id: U(92), name: 'Turma', members: 1, posts: 0, owner: 'Dona' }], events: [{ id: U(93), title: 'Encontro', kind: 'Evento', date: '2027-01-01', author: 'Autora' }] },
    '/admin/feedback': { items: [{ id: U(94), kind: 'bug', who: 'Alguém', t: T0, text: 'Um problema' }] }, '/admin/conselho': { grupos: [], ultimos: [] }, '/admin/alcance': { n: 1234 }
  });
  /* Painel com respostas inventadas: a 1ª gravação falha (500), as outras dão certo devagar */
  const painel = async (A, t) => {
    const p = await abre(A, t), g = { d: DADOS(), gets: {}, grava: [], falha: 0, resp: null, muda: null };
    await p.route(/\/api\/(events\/|admin|cursos\/(admin|vendedor|[0-9a-f-]{36}\/decisao))/, async (r) => {
      const q = r.request(), k = new URL(q.url()).pathname.replace('/api', ''), J = (s, b) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(b) }).catch(() => {});
      if (q.method() === 'GET') { g.gets[k] = (g.gets[k] || 0) + 1; return g.d[k] ? J(200, g.d[k]) : r.fallback(); }
      g.grava.push({ k, m: q.method(), b: q.postData() || '' }); await sleep(700);
      if (g.falha-- > 0) return J(500, { error: 'Algo deu errado. Tente de novo.' });
      if (g.muda) g.muda(g.d); return J(200, g.resp || { ok: true });
    });
    await act(p, 'open-admin'); await p.waitForSelector('[data-action="adm-tab"]'); p.g = g; return p;
  };
  const aba = async (p, v) => { await p.evaluate((v) => document.querySelector(`[data-action="adm-tab"][data-v="${v}"]`).click(), v); await sleep(700); };
  /* uma ação: [nome, seletor, texto andando, aviso de certo, { t: pergunta, tx, sim, rota, resp, muda, antes, le }] */
  const uma = async (p, [n, sel, anda, certo, o = {}], cap = '') => {
    const g = p.g; g.grava = []; g.falha = 1; g.resp = o.resp || null; g.muda = o.muda || null; await vazio(p); const nat = p.nativo; if (o.antes) await o.antes(p);
    const b = p.locator(sel).first(); if (!(await b.count())) return check(n + ': o botão existe', false, sel);
    await b.scrollIntoViewIfNeeded(); await b.click({ clickCount: 1 }); if (o.t) {
      await p.waitForSelector('#motivo', { timeout: 4000 }).catch(() => {}); await sleep(250);
      const j = await p.evaluate(() => { const m = document.getElementById('motivo'); if (!m) return null; const c = m.querySelector('[data-why=""]'), s = m.querySelector('[data-why="ok"]'); return { x: m.innerText, s: s.textContent.trim(), c: c && c.textContent.trim(), cor: getComputedStyle(s).backgroundColor }; });
      check(n + `: pergunta antes "${o.t}"`, !!j && j.x.includes(o.t) && (!o.tx || j.x.includes(o.tx)) && j.c === 'Cancelar' && (!o.sim || j.s === o.sim) && (o.leve || j.cor === 'rgb(198, 40, 40)') && !g.grava.length && p.nativo === nat, [j, g.grava, p.nativo - nat]); if (!j) return;
      if (cap) await foto(p, 'pergunta-' + cap); if (o.campo) { await p.click('#motivo [data-why="ok"]'); check(n + ': sem motivo não envia', !g.grava.length && await p.evaluate(() => /motivo/i.test(document.getElementById('pgErr').textContent))); await p.fill('#pgCampo', o.campo); }
      await p.click('#motivo [data-why="ok"]');
    } else await b.click({ timeout: 200, force: true }).catch(() => {}); /* segundo toque na hora */
    await sleep(o.t ? 300 : 120); const e = await estado(p, '.anda'); check(n + `: "${anda}" e trava`, !!e && e.t === anda && e.d && e.g && e.w, e); if (cap) { await sleep(320); await foto(p, 'andamento-' + cap); }
    await p.waitForFunction(() => /Não deu certo/.test((document.getElementById('motivo') || {}).innerText || ''), null, { timeout: 4000 }).catch(() => {});
    const x = await p.evaluate(() => (document.getElementById('motivo') || {}).innerText || ''); check(n + ': erro com "Tentar de novo", e um pedido só', x.includes(OUTRA) && !TECNICO.test(x) && g.grava.length === 1, [x, g.grava.length]); if (!x) return;
    const le = o.le && g.gets[o.le]; await p.click('#motivo [data-why="ok"]'); await p.waitForSelector('#motivo', { state: 'detached', timeout: 5000 }).catch(() => {});
    check(n + `: "${certo}"`, await avisou(p, certo) && g.grava.length === 2, [await p.evaluate(() => window.__t), g.grava.length]); await sleep(500); if (cap) await foto(p, 'certo-' + cap);
    if (o.le) check(n + ': a lista se atualiza sozinha', g.gets[o.le] > le, [g.gets[o.le], le]);
    if (o.mostra) check(n + ': a linha mostra o resultado', await p.evaluate(o.mostra)); check(n + ': o botão não ficou travado', !(await p.$('.anda')));
  };
  const A1 = (a, id, x = '') => `[data-action="${a}"][data-id="${id}"]${x}`;

  const P = {
    async painel1() {
      const A = await admin(), p = await painel(A);
      await aba(p, 'mod');
      await uma(p, ['manter post', A1('adm-keep', U(1)), 'Salvando…', 'Post mantido.', { mostra: () => !/Post denunciado 1/.test(document.body.innerText) }]);
      await uma(p, ['apagar post', A1('adm-del', U(2)), 'Apagando…', 'Post apagado.', { t: 'Apagar este post?', tx: 'Isso não pode ser desfeito.', sim: 'Apagar' }]);
      await uma(p, ['apagar e suspender', A1('adm-del', U(3), '[data-suspend]'), 'Apagando…', 'Apagado e autor suspenso.', { t: 'Apagar e suspender?', tx: 'não consegue mais entrar' }]);
      await uma(p, ['descartar denúncia', A1('adm-mr', U(4), '[data-act=dismiss]'), 'Salvando…', 'Denúncia descartada.']);
      await uma(p, ['suspender autor da mensagem', A1('adm-mr', U(5), '[data-act=suspend]'), 'Suspendendo…', 'Autor suspenso.', { t: 'Suspender quem escreveu?', tx: 'não consegue mais entrar', sim: 'Suspender' }]);
      await aba(p, 'usr'); const abrir = (n) => async () => { if (!(await p.$(`[data-action="adm-sel"][data-id="${U(n)}"].sel`))) { await p.click(`[data-action="adm-sel"][data-id="${U(n)}"]`); await sleep(300); } }, US = { le: '/admin/users' }, uu = (d, n) => d['/admin/users'].users.find((x) => x.id === U(n));
      await uma(p, ['verificar', A1('adm-verify', U(11)), 'Verificando…', 'CRTR verificado.', { ...US, antes: abrir(11), muda: (d) => { uu(d, 11).verified = true; }, mostra: () => /Pessoa 11[\s\S]{0,90}Verificado/.test(document.getElementById('admlist').innerText) }]);
      await uma(p, ['tirar selo azul', A1('adm-verify', U(12)), 'Tirando…', 'Selo removido.', { ...US, antes: abrir(12), t: 'Tirar o selo azul?', sim: 'Tirar selo' }]);
      await uma(p, ['marcar Cortesia', A1('adm-cortesia', U(12)), 'Salvando…', 'Cortesia marcada.', { ...US, antes: abrir(12) }]);
      await uma(p, ['reativar', A1('adm-susp', U(13)), 'Reativando…', 'Usuário reativado.', { ...US, antes: abrir(13) }]);
      await uma(p, ['suspender', A1('adm-susp', U(11)), 'Suspendendo…', 'Usuário suspenso.', { ...US, antes: abrir(11), t: 'Suspender esta conta?', tx: 'não consegue mais entrar', sim: 'Suspender', muda: (d) => { uu(d, 11).suspended = true; }, mostra: () => /Pessoa 11[\s\S]{0,90}Suspenso/.test(document.getElementById('admlist').innerText) }]);
      await uma(p, ['estudante olhado', A1('adm-review', U(14)), 'Salvando…', 'Estudante olhado.', { ...US, antes: abrir(14) }]);
      await uma(p, ['enviar aviso para a pessoa', A1('adm-notice-send', U(12)), 'Enviando…', 'Aviso enviado.', { antes: async () => { await abrir(12)(); await p.click(A1('adm-notice', U(12))); await p.fill('#admnt', 'Um aviso de exemplo'); } }]);
      check('aviso para a pessoa: a nova tentativa leva a mesma chave', p.g.grava.length === 2 && p.g.grava[0].b === p.g.grava[1].b && /"cid":"[0-9a-f-]{36}"/.test(p.g.grava[0].b), p.g.grava);
      await uma(p, ['pedir correção', A1('adm-corr-env', U(12)), 'Enviando…', 'Pedido de correção enviado.', { antes: async () => { await abrir(12)(); await p.click(A1('adm-fix', U(12))); } }]);
      await uma(p, ['gerar link de senha', A1('adm-reset', U(12)), 'Gerando…', 'Link gerado', { antes: abrir(12), resp: { link: 'https://exemplo.com/?reset=1', minutes: 120 } }]);
      check('Painel 1: sem erro na página e sem janela do navegador', !p.erros.length && !p.nativo, [p.erros, p.nativo]); await p.context().close();
    },
    async painel2() {
      const A = await admin(), p = await painel(A);
      await aba(p, 'usr'); await p.click('[data-action="adm-f"][data-v="corr"]'); await sleep(600); const CR = (ac) => `[data-action="adm-corr-acao"][data-acao="${ac}"]`, L = { le: '/admin/correcoes' };
      await uma(p, ['correção: fechar', CR('ok'), 'Salvando…', 'Pedido fechado.', { ...L, t: 'Fechar o pedido?', leve: 1 }]); await uma(p, ['correção: de novo', CR('denovo'), 'Enviando…', 'Pedido enviado de novo.', { ...L, t: 'Pedir de novo?', leve: 1 }]);
      await uma(p, ['correção: mais 7 dias', CR('mais7'), 'Salvando…', 'Mais 7 dias dados.', { ...L, t: 'Dar mais 7 dias?', leve: 1 }]); await uma(p, ['correção: suspender', CR('suspender'), 'Suspendendo…', 'Conta suspensa.', { ...L, t: 'Suspender esta conta?' }]);
      await aba(p, 'cur'); const C = { le: '/cursos/admin' };
      await uma(p, ['aprovar curso', A1('adm-cu-ok', U(31)), 'Aprovando…', 'Curso aprovado.', { ...C, muda: (d) => { d['/cursos/admin'].fila.shift(); }, mostra: () => !/Curso 31/.test(document.body.innerText) }]);
      const mot = (n, ac) => async () => { await p.click(A1('adm-cu-mot', U(n), `[data-acao=${ac}]`)); await p.fill('#cuMotTx', 'Falta a carga horária'); };
      await uma(p, ['pedir correção do curso', '[data-action="adm-cu-env"]', 'Enviando…', 'Pedido de correção enviado.', { ...C, antes: mot(32, 'corrigir') }]);
      await uma(p, ['recusar curso', '[data-action="adm-cu-env"]', 'Recusando…', 'Curso recusado.', { ...C, antes: mot(33, 'recusar'), t: 'Recusar este curso?', tx: 'recebe o motivo', sim: 'Recusar' }]);
      await uma(p, ['mês grátis do Destaque', A1('adm-cu-dest', U(41), '[data-v=ativar]'), 'Ativando…', 'Destaque ativo até', { ...C, resp: { destaque: T0 + 30 * DD, gratis: true } }]);
      await uma(p, ['tirar Destaque', '.cuvend ' + A1('adm-cu-dest', U(42), '[data-v=tirar]'), 'Tirando…', 'Destaque tirado.', { ...C, t: 'Tirar o Destaque?', sim: 'Tirar' }]);
      await uma(p, ['lembrar Destaque', A1('adm-cu-lemb', U(42)), 'Enviando…', 'Lembrete enviado']);
      await uma(p, ['dar selo de vendedor', A1('adm-cu-selo', U(41)), 'Salvando…', 'Selo Vendedor conferido dado.', C]); await uma(p, ['tirar selo de vendedor', A1('adm-cu-selo', U(42)), 'Tirando…', 'Selo tirado.', { ...C, t: 'Tirar o selo Vendedor conferido?' }]);
      await uma(p, ['botão de venda', A1('adm-cu-botao', U(42)), 'Salvando…', 'Botão de venda desligado', C]); await uma(p, ['tirar curso da vitrine', A1('adm-cu-tirar', U(43)), 'Tirando…', 'Curso tirado da vitrine.', { ...C, t: 'Tirar este curso da vitrine?' }]);
      await uma(p, ['voltar curso à vitrine', A1('adm-cu-tirar', U(44)), 'Voltando…', 'Curso de volta na vitrine.', C]); await uma(p, ['preço do Destaque', '[data-action="adm-cu-preco"]', 'Salvando…', 'Preço do plano', { ...C, resp: { preco: 1990 } }]);
      await aba(p, 'selo'); const SL = { le: '/admin/selos' };
      await uma(p, ['Pix: ativar plano', A1('adm-selo-ativar', 'PED51'), 'Ativando…', 'Pagamento confirmado.', { ...SL, muda: (d) => { d['/admin/selos'].pedidos.shift(); }, mostra: () => !/Paga 51/.test(document.body.innerText) }]);
      await uma(p, ['Pix: recusar', A1('adm-selo-recusar', 'PED52'), 'Recusando…', 'Pagamento recusado.', { ...SL, antes: async () => { await p.click(A1('adm-selo-recusa', 'PED52')); await p.fill('#selRecMot', 'Pix não encontrado'); }, t: 'Recusar este pagamento?', tx: 'recebe o motivo', sim: 'Recusar' }]);
      await uma(p, ['renovar selo', A1('adm-selo-renovar', U(53)), 'Renovando…', 'Renovado até', { ...SL, resp: { ate: T0 + 39 * DD } }]); await uma(p, ['lembrar selo', A1('adm-selo-lembrar', U(53)), 'Enviando…', 'Lembrete enviado']);
      await uma(p, ['tirar selo verde', A1('adm-selo-tirar', U(53)), 'Tirando…', 'Selo verde retirado.', { ...SL, t: 'Tirar o selo verde?', sim: 'Tirar selo' }]); await uma(p, ['desmarcar Cortesia', A1('adm-cortesia', U(54)), 'Salvando…', 'Cortesia desmarcada.', SL]);
      await uma(p, ['chave Pix', '[data-action="adm-pix"]', 'Salvando…', 'Chave Pix salva.', { ...SL, resp: { chave: 'x' } }]);
      check('Painel 2: sem erro na página e sem janela do navegador', !p.erros.length && !p.nativo, [p.erros, p.nativo]); await p.context().close();
    },
    async painel3() {
      const A = await admin(), p = await painel(A);
      await aba(p, 'loj'); const LJ = { le: '/admin/loja' };
      await uma(p, ['loja: confirmar Pix', A1('lj-adm-ok', 'LJ61'), 'Liberando…', 'Liberado.', { ...LJ, t: 'O Pix caiu na conta?', leve: 1 }]); await uma(p, ['loja: recusar', A1('lj-adm-nao', 'LJ62'), 'Recusando…', 'Recusado.', { ...LJ, t: 'Recusar este pagamento?', campo: 'Pix não encontrado' }]);
      check('loja: o motivo escrito foi o enviado', p.g.grava.length === 2 && p.g.grava.every((x) => x.b.includes('Pix não encontrado')), p.g.grava);
      await uma(p, ['loja: salvar produto', A1('lj-adm-salvar', 'p1'), 'Salvando…', 'Salvo.', LJ]); await uma(p, ['loja: salvar lançamento', '[data-action="lj-adm-lanc"]', 'Salvando…', 'Salvo.', LJ]);
      await aba(p, 'mur'); const MU = { le: '/admin/mural' };
      await uma(p, ['incluir local', A1('mur-ped', U(71), '[data-ok="1"]'), 'Incluindo…', 'Incluído na lista.', MU]); await uma(p, ['recusar local', A1('mur-ped', U(72), '[data-ok="0"]'), 'Recusando…', 'Pedido recusado.', { ...MU, t: 'Recusar este pedido?', sim: 'Recusar' }]);
      await uma(p, ['juntar nomes', '[data-action="mur-juntar"]', 'Juntando…', 'Nomes juntados.', { ...MU, antes: async () => { await p.selectOption('#murDe', U(73)); await p.selectOption('#murPara', U(74)); }, t: 'Juntar estes nomes?', tx: 'Isso não pode ser desfeito.', sim: 'Juntar' }]);
      await aba(p, 'agd'); const AG = { le: '/admin/agenda' };
      await uma(p, ['publicar programado agora', A1('adm-agd-pub', U(81)), 'Publicando…', 'Publicado.', { ...AG, t: 'Publicar este post agora, como UniRad?', tx: '1.234 pessoas que seguem o UniRad', leve: 1, resp: { publicados: 1 } }]);
      await uma(p, ['apagar programado', A1('adm-agd-del', U(82)), 'Apagando…', 'Post programado apagado.', { ...AG, t: 'Apagar este post programado?' }]);
      await aba(p, 'avi'); await p.waitForSelector('[data-action="adm-fbdone"]');
      await uma(p, ['pergunta do dia', '[data-action="adm-pq"]', 'Publicando…', 'Pergunta publicada', { le: '/admin/pergunta-do-dia' }]); check('pergunta do dia: a nova tentativa leva a mesma chave', p.g.grava.length === 2 && p.g.grava[0].b === p.g.grava[1].b && /cid/.test(p.g.grava[0].b));
      await uma(p, ['backup', '[data-action="adm-backup"]', 'Fazendo backup…', 'Backup feito.', { le: '/admin/backup' }]); await uma(p, ['sugestão resolvida', A1('adm-fbdone', U(94)), 'Salvando…', 'Resolvido.', { mostra: () => !/Um problema/.test(document.body.innerText) }]);
      await uma(p, ['apagar publicação do UniRad', A1('adm-odel', U(91)), 'Apagando…', 'Publicação do UniRad apagada.', { t: 'Apagar esta publicação do UniRad?' }]); await uma(p, ['apagar comunidade', A1('adm-delc', U(92)), 'Apagando…', 'Comunidade apagada.', { t: 'Apagar esta comunidade?', tx: 'Todos os posts dela' }]);
      await uma(p, ['apagar evento', A1('adm-dele', U(93)), 'Apagando…', 'Evento apagado.', { t: 'Apagar este evento?', mostra: () => !/Encontro/.test(document.body.innerText) }]);
      check('Painel 3: sem erro na página e sem janela do navegador', !p.erros.length && !p.nativo, [p.erros, p.nativo]); await p.context().close();
    },
    async telas() {
      const A = await admin();
      /* capturas: o andamento e a pergunta nos 4 formatos */
      for (const t of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) {
        const c = await painel(A, t), tag = `${t[0]}-${t[1]}`; await aba(c, 'cur'); await uma(c, [tag + ' aprovar curso', A1('adm-cu-ok', U(31)), 'Aprovando…', 'Curso aprovado.'], 'painel-aprovar-' + tag);
        await aba(c, 'usr'); await c.click(`[data-action="adm-sel"][data-id="${U(12)}"]`); await sleep(300); await uma(c, [tag + ' suspender', A1('adm-susp', U(12)), 'Suspendendo…', 'Usuário suspenso.', { t: 'Suspender esta conta?' }], 'painel-suspender-' + tag); await c.context().close();
      }
    },
    async aviso() {
      const A = await admin(), C = await cria('Colega Exemplo'), D = await cria('Outra Pessoa'); for (const q of [C, D]) sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${q.id}', 'unirad', 1, 'ok')`);
      const segue = sql(`SELECT COUNT(*) AS n FROM follows f JOIN users u ON u.id = f.follower_id WHERE f.followee_id = 'unirad' AND f.follower_id != '${A.id}' AND u.suspended = 0`)[0].n, total = sql('SELECT COUNT(*) AS n FROM users WHERE suspended = 0')[0].n;
      let i = 0; for (const t of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) {
        const n = `${t[0]} ${t[1]}: `, tag = `${t[0]}-${t[1]}`, p = await abre(A, t), nov = i++ % 2 === 1, tx = `${nov ? 'Novidade' : 'Aviso'} de exemplo ${tag}`, F = nov ? 'form[data-form="news"]' : 'form[data-form="post"]', bt = nov ? F + ' [type=submit]' : '#postGo';
        const manda = []; let falha = 1; await p.route('**/api/posts', async (r) => { if (r.request().method() !== 'POST') return r.fallback(); manda.push(r.request().postDataJSON()); await sleep(2200); if (falha-- > 0) { await r.fetch().catch(() => {}); return r.abort().catch(() => {}); } return r.continue().catch(() => {}); }); /* a 1ª chega ao servidor, mas a resposta se perde */
        if (nov) { await act(p, 'open-news'); await p.click('[data-action="news-kind"][data-v="novidade"]'); await p.fill(F + ' [name=cap]', tx); } else { await act(p, 'open-announce'); await p.waitForSelector(F); await p.fill(F + ' [name=text]', tx); }
        await vazio(p); const dois = () => p.evaluate((s) => { const b = document.querySelector(s); b.click(); b.click(); }, bt); await dois(); await p.waitForSelector('#motivo', { timeout: 7000 }).catch(() => {}); await sleep(300);
        const j = await p.evaluate(() => (document.getElementById('motivo') || {}).innerText || ''), q = await p.evaluate(() => document.querySelectorAll('.reasonov').length); check(n + (nov ? 'novidade' : 'aviso') + ': antes de enviar, mostra quantas pessoas recebem', j.includes(nov ? 'Enviar esta novidade?' : 'Enviar este aviso?') && j.includes((nov ? total : segue) + ' pessoas') && /não volta/.test(j) && q === 1 && !manda.length, [j, segue, total, q]); if (!j) { await p.context().close(); continue; }
        await foto(p, `aviso-geral-pergunta-${tag}`); await p.click('#motivo [data-why=""]'); await sleep(500); check(n + '"Cancelar" não envia e o texto fica', !manda.length && (await p.inputValue(F + (nov ? ' [name=cap]' : ' [name=text]'))) === tx);
        await dois(); await p.waitForSelector('#motivo'); await sleep(300); await p.evaluate(() => { const b = document.querySelector('#motivo [data-why="ok"]'); b.click(); b.click(); }); await sleep(900); const e = await estado(p, bt); check(n + 'botão mostra "Enviando…" e trava', !!e && /Enviando…$/.test(e.t) && e.d, e); await p.evaluate((s) => document.querySelector(s).click(), bt); await foto(p, `aviso-geral-enviando-${tag}`);
        await p.waitForFunction((s) => (document.querySelector(s) || {}).textContent === 'Tentar de novo', bt, { timeout: 8000 }).catch(() => {}); const f = await estado(p, bt); check(n + 'a resposta se perdeu: "Tentar de novo"', !!f && f.t === OUTRA && !f.d && manda.length === 1, [f, manda.length]);
        await p.click(bt); await sleep(400); check(n + 'tentar de novo não pergunta outra vez', !(await p.$('#motivo'))); await p.waitForSelector(F, { state: 'detached', timeout: 8000 }).catch(() => {}); check(n + 'avisou que deu certo', await avisou(p, nov ? 'Novidade publicada.' : 'Publicado!'));
        check(n + 'as duas tentativas levaram a mesma chave', manda.length === 2 && manda[0].cid && manda[0].cid === manda[1].cid, manda.length); const id = (manda[0] || {}).cid;
        const po = sql(`SELECT id FROM posts WHERE text = '${tx}'`), nt = sql(`SELECT user_id, COUNT(*) AS n, MAX(n) AS x FROM notifications WHERE ref = '${id}' AND type IN ('official', 'novidade') GROUP BY user_id`);
        check(n + 'saiu um post só, e cada pessoa recebeu um aviso só', po.length === 1 && nt.length === (nov ? total : segue) && nt.every((x) => x.n === 1), [po, nt.slice(0, 3)]); sql("DELETE FROM notifications WHERE type IN ('official', 'novidade')"); check(n + 'sem erro na página', !p.erros.length && !p.nativo, p.erros); await p.context().close();
      }
    },
    async servidor() {
      const A = await admin(), C = await cria('Colega Exemplo'), cid = crypto.randomUUID(), av = { text: 'Aviso fixo de exemplo', cid };
      const r = await Promise.all([1, 2, 3].map(() => A.q('POST', '/api/announcement', av))); await A.q('POST', '/api/announcement', av); check('aviso fixo: quatro envios da mesma tentativa, um aviso por pessoa', r.every((x) => x.s < 300) && sql(`SELECT COUNT(*) AS n FROM announcements WHERE id = '${cid}'`)[0].n === 1 && sql(`SELECT MAX(q) AS m FROM (SELECT COUNT(*) AS q FROM notifications WHERE type = 'announce' AND ref = '${cid}' GROUP BY user_id)`)[0].m === 1, r);
      const ps = { cid: crypto.randomUUID(), cat: 'novidade', scope: 'brasil', anon: false, official: true, text: 'Novidade em paralelo ' + cid }; const r2 = await Promise.all([1, 2, 3].map(() => A.q('POST', '/api/posts', ps))); check('novidade: três envios ao mesmo tempo, um post e um aviso por pessoa', r2.every((x) => x.s < 300 && x.d.id === ps.cid) && sql(`SELECT COUNT(*) AS n FROM posts WHERE text = '${ps.text}'`)[0].n === 1 && sql(`SELECT MAX(q) AS m FROM (SELECT COUNT(*) AS q FROM notifications WHERE ref = '${ps.cid}' GROUP BY user_id)`)[0].m === 1, r2);
      const n1 = { text: 'Aviso pessoal', cid: crypto.randomUUID() }; await A.q('POST', `/api/admin/users/${C.id}/notice`, n1); await A.q('POST', `/api/admin/users/${C.id}/notice`, n1); check('aviso para uma pessoa: repetido, chega um só', sql(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${C.id}' AND snippet = 'Aviso pessoal'`)[0].n === 1);
      const pq = { cid: crypto.randomUUID() }, q0 = sql("SELECT COUNT(*) AS n FROM posts WHERE text LIKE 'Pergunta do dia:%'")[0].n; await A.q('POST', '/api/admin/pergunta-do-dia', pq); await A.q('POST', '/api/admin/pergunta-do-dia', pq); check('pergunta do dia: repetida, sai uma só', sql("SELECT COUNT(*) AS n FROM posts WHERE text LIKE 'Pergunta do dia:%'")[0].n === q0 + 1);
      const ls = { csv: 'data,horario,tipo,titulo,texto,opcoes,fonte\n31/12/2027,08:00,texto,,Programado repetido ' + cid + ',,', cid: crypto.randomUUID() }, g1 = await A.q('POST', '/api/admin/agenda', ls); await A.q('POST', '/api/admin/agenda', ls); check('lista programada: repetida, agenda uma vez só', g1.s === 201 && ((await A.q('GET', '/api/admin/agenda')).d.itens || []).filter((x) => x.texto.includes(cid)).length === 1, g1);
      sql(`UPDATE users SET verified = 1 WHERE id = '${C.id}'`); const m1 = await A.q('POST', '/api/admin/selos/renovar', { id: C.id }), ate = m1.d.ate, m2 = await A.q('POST', '/api/admin/selos/renovar', { id: C.id, ate }), m3 = await A.q('POST', '/api/admin/selos/renovar', { id: C.id, ate }); check('renovar repetido: um mês só', m2.d.ate > ate && m3.d.ate === m2.d.ate && m3.d.dup === true, [m1, m2, m3]);
      const v1 = await A.q('POST', `/api/cursos/vendedor/${C.id}`, { destaque: 'ativar', ate: null }), v2 = await A.q('POST', `/api/cursos/vendedor/${C.id}`, { destaque: 'ativar', ate: null }); check('mês grátis do Destaque repetido: um mês só', v1.d.destaque > Date.now() && v2.d.destaque === v1.d.destaque, [v1, v2]);
      const al = await A.q('GET', '/api/admin/alcance?k=novidade'); check('quantas pessoas recebem: todas as contas não suspensas', al.s === 200 && al.d.n > 1, al);
      /* o acesso é conferido no servidor: quem não é administrador recebe 403 em tudo, e nada muda */
      const rotas = [['GET', '/api/admin/alcance?k=novidade'], ['GET', '/api/admin/users'], ['GET', '/api/admin/overview'], ['GET', '/api/admin/selos'], ['GET', '/api/admin/loja'], ['GET', '/api/admin/agenda'], ['GET', '/api/cursos/admin'], ['POST', `/api/admin/users/${A.id}/verify`], ['POST', `/api/admin/users/${A.id}/suspend`], ['POST', `/api/admin/users/${A.id}/notice`], ['POST', `/api/admin/users/${A.id}/reset-link`], ['POST', '/api/admin/pergunta-do-dia'], ['POST', '/api/admin/agenda'], ['POST', '/api/admin/backup'], ['POST', '/api/admin/correcao'], ['POST', '/api/admin/selos/pedido'], ['POST', '/api/admin/selos/renovar'], ['POST', '/api/admin/selos/tirar'], ['POST', '/api/admin/selos/cortesia'], ['PUT', '/api/admin/selos/pix'], ['POST', '/api/admin/loja/pedido'], ['POST', '/api/admin/mural/juntar'], ['POST', `/api/admin/posts/${ps.cid}/delete`], ['DELETE', `/api/admin/communities/${cid}`], ['DELETE', `/api/admin/events/${cid}`], ['POST', `/api/cursos/${cid}/decisao`], ['POST', `/api/cursos/vendedor/${A.id}`], ['PUT', '/api/cursos/admin/preco'], ['POST', '/api/announcement']], ruim = [];
      for (const [m, u] of rotas) { const x = await C.q(m, u, m === 'GET' ? undefined : { on: true, id: A.id, text: 'Tentativa de fora' }); if (x.s !== 403) ruim.push([m, u, x.s]); } check(`quem não é administrador: 403 nas ${rotas.length} ações do Painel`, !ruim.length, ruim); const x = await C.q('POST', '/api/posts', { ...ps, cid: crypto.randomUUID(), text: 'Novidade de fora' }); check('quem não é administrador não publica como UniRad', x.s === 403, x);
      const c = await br.newContext(); check('sem entrar na conta: 401', (await c.request.get(B + '/api/admin/users')).status() === 401);
      const cod = ['app.js', 'store.js', 'index.html', 'sw.js'].filter((f) => fs.existsSync(path.join(ROOT, f))).map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n'), sobra = cod.match(/(?<![\w.$])(?:window\.)?(confirm|alert|prompt)\(/g) || []; check('nenhum confirm, alert ou prompt do navegador no app', !sobra.length, sobra);
    },
    async janelas() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo'), D = await cria('Pessoa Membro'), E = await cria('Outro Membro');
      const cid = (await A.q('POST', '/api/communities', { cid: crypto.randomUUID(), name: 'Turma ' + A.id.slice(0, 8), description: '', color: 0 })).d.id; for (const q of [D, E]) await q.q('POST', `/api/communities/${cid}/join`);
      await C.q('POST', `/api/users/${A.id}/follow`); await A.q('POST', `/api/users/${C.id}/follow`); const cc = (await A.q('POST', '/api/chats', { userId: C.id })).d.id; for (const t of ['Primeira', 'Segunda']) await A.q('POST', `/api/chats/${cc}/messages`, { id: crypto.randomUUID(), text: t });
      const com = async (q) => { const p = await abre(q); await act(p, 'comm-open', { id: cid }); await sleep(1200); return p; }, role = (q) => (sql(`SELECT role FROM community_members WHERE community_id = '${cid}' AND user_id = '${q.id}'`)[0] || {}).role;
      let p = await com(A); await act(p, 'comm-members'); await sleep(1000); await janela(p, 'tornar administrador: ', () => abreMembro(p, D, 'comm-promote'), { t: 'Tornar Pessoa Membro administrador?', sim: 'Tornar administrador', anda: 'Salvando…', certo: 'Agora é administrador.', rota: ['POST', '**/members/*/admin'], leve: 1, feito: () => role(D) === 'admin' });
      await p.context().close(); p = await com(A); await act(p, 'comm-members'); await sleep(1000); await janela(p, 'banir membro: ', () => abreMembro(p, E, 'comm-ban'), { t: 'Banir Outro Membro?', sim: 'Banir', anda: 'Banindo…', certo: 'Pessoa banida.', rota: ['POST', '**/members/*/ban'], feito: () => role(E) === 'banned' }); await p.context().close();
      p = await com(D); await janela(p, 'sair da comunidade: ', () => act(p, 'comm-leave'), { t: 'Sair desta comunidade?', sim: 'Sair', anda: 'Saindo…', certo: 'Você saiu da comunidade.', rota: ['POST', '**/leave'], feito: () => !role(D), cap: 'sair-comunidade' }); await p.context().close();
      p = await abre(A); const conv = async () => { await act(p, 'open-inbox'); await sleep(900); await act(p, 'chat-open', { id: cc }); await p.waitForSelector('#chmsgs [data-action="chat-bub"]'); await sleep(400); }; await conv();
      const mid = ((await A.q('GET', `/api/chats/${cc}`)).d.messages || []).filter((m) => m.mine).pop().id; await janela(p, 'apagar mensagem: ', async () => { await act(p, 'chat-bub', { id: mid }); await p.waitForSelector('[data-action="cm-delete"]'); await sleep(250); await p.click('[data-action="cm-delete"]'); }, { t: 'Apagar esta mensagem?', sim: 'Apagar', anda: 'Apagando…', certo: 'Mensagem apagada.', rota: ['DELETE', '**/api/chats/*/messages/*'], feito: () => sql(`SELECT deleted_at AS d FROM messages WHERE id = '${mid}'`).every((x) => x.d) });
      check('apagar mensagem: a conversa continua aberta', !!(await p.$('#chmsgs'))); await janela(p, 'limpar conversa: ', async () => { await act(p, 'chat-conv-menu'); await p.waitForSelector('[data-action="chat-clear"]'); await sleep(250); await p.click('[data-action="chat-clear"]'); }, { t: 'Excluir a conversa com Colega Exemplo?', sim: 'Excluir', anda: 'Excluindo…', certo: 'Conversa excluída.', rota: ['POST', '**/api/chats/*/clear'], feito: () => true });
      check('janelas: sem erro na página', !p.erros.length, p.erros); await p.context().close();
    },
    async janelas2() {
      const A = await cria('Autora Exemplo'), C = await cria('Colega Exemplo'); await C.q('POST', `/api/users/${A.id}/follow`); await A.q('POST', `/api/users/${C.id}/follow`); const segue = () => sql(`SELECT 1 AS x FROM follows WHERE follower_id = '${A.id}' AND followee_id = '${C.id}'`).length === 1;
      let p = await abre(A); await act(p, 'open-notifs'); const bt = `[data-action="n-follow"][data-id="${C.id}"]`; await p.waitForSelector(bt); await sleep(500); await janela(p, 'deixar de seguir: ', () => p.click(bt), { t: 'Deixar de seguir Colega Exemplo?', sim: 'Deixar de seguir', anda: 'Salvando…', certo: 'Você deixou de seguir.', rota: ['POST', '**/api/users/*/follow'], feito: () => !segue() }); check('deixar de seguir: o botão vira "Seguir de volta"', (await p.textContent(bt)) === 'Seguir de volta');
      /* a resposta se perdeu depois de o servidor gravar: tentar de novo não volta a seguir */
      await A.q('POST', `/api/users/${C.id}/follow`); await p.context().close(); p = await abre(A); await act(p, 'open-notifs'); await p.waitForSelector(bt); await sleep(500); let k = 0; await p.route('**/api/users/*/follow', async (r) => { if (k++) return r.fallback(); await r.fetch(); return r.abort(); }); await p.click(bt); await p.waitForSelector('#motivo'); await sleep(300); await p.click('#motivo [data-why="ok"]'); await p.waitForFunction(() => /Não deu certo/.test((document.getElementById('motivo') || {}).innerText || '')); await p.click('#motivo [data-why="ok"]'); await p.waitForSelector('#motivo', { state: 'detached' }); await sleep(300); check('deixar de seguir com a resposta perdida: tentar de novo termina sem seguir', !segue()); await p.context().close();
      const id = crypto.randomUUID(); sql(`INSERT INTO agendados (id, user_id, quando, dados, created_at) VALUES ('${id}', '${A.id}', ${Date.now() + 3 * 864e5}, '${JSON.stringify({ cat: 'geral', scope: 'regiao', text: 'Agendado de exemplo', anon: false })}', ${Date.now()})`);
      p = await abre(A); await act(p, 'open-agd'); await p.waitForSelector(`[data-action="agd-cancel"][data-id="${id}"]`); await sleep(400); await janela(p, 'cancelar post agendado: ', () => p.click(`[data-action="agd-cancel"][data-id="${id}"]`), { t: 'Apagar este post agendado?', sim: 'Apagar', anda: 'Apagando…', certo: 'Post agendado cancelado.', rota: ['DELETE', '**/api/agendados/*'], feito: () => !sql(`SELECT 1 AS x FROM agendados WHERE id = '${id}'`).length }); check('janelas 2: sem erro na página', !p.erros.length, p.erros); await p.context().close();
    }
  };
  /* janela do app no lugar da do navegador: título, "Cancelar", voltar, deslizar para baixo, andamento, erro e certo */
  const abreMembro = async (p, q, a) => { await act(p, 'comm-manage', { id: q.id }); await p.waitForSelector(`[data-action="${a}"]`); await sleep(300); await p.click(`[data-action="${a}"]`); };
  const janela = async (p, n, clica, o) => {
    await vazio(p); const R = await rede(p, o.rota[0], o.rota[1], 1), nat = p.nativo, some = () => p.waitForSelector('#motivo', { state: 'detached', timeout: 3000 }).then(() => true, () => false), abreJ = async () => { await clica(); await p.waitForSelector('#motivo', { timeout: 4000 }).catch(() => {}); await sleep(350); };
    await abreJ(); const j = await p.evaluate(() => { const m = document.getElementById('motivo'); if (!m) return null; const s = m.querySelector('[data-why="ok"]'), c = m.querySelector('[data-why=""]'), b = getComputedStyle(c); return { x: m.innerText, s: s.textContent.trim(), c: c.textContent.trim(), cor: getComputedStyle(s).backgroundColor, bw: b.borderTopColor === 'rgba(0, 0, 0, 0)' || b.borderTopWidth === '0px' || b.borderTopStyle === 'none', alca: !!m.querySelector('.grab i') }; });
    check(n + `janela do app "${o.t}"`, !!j && j.x.includes(o.t) && j.s === o.sim && j.c === 'Cancelar' && j.alca && (o.leve || j.cor === 'rgb(198, 40, 40)') && !R.n && p.nativo === nat, [j, R.n, p.nativo - nat]); if (!j) { await R.fim(); return; } if (o.cap) await foto(p, 'janela-' + o.cap);
    await p.click('#motivo [data-why=""]'); check(n + '"Cancelar" fecha sem fazer nada', await some() && !R.n); await sleep(250);
    await abreJ(); await p.goBack(); check(n + 'o botão voltar fecha só a janela', await some() && !R.n); await sleep(250);
    await abreJ(); const q = await p.evaluate(() => { const r = document.getElementById('motivo').getBoundingClientRect(); return { y: r.top, w: innerWidth }; }), cdp = await p.context().newCDPSession(p), tp = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: q.w / 2, y }] });
    await tp('touchStart', q.y + 20); for (let y = 40; y <= 180; y += 20) await tp('touchMove', q.y + y); await tp('touchEnd'); check(n + 'deslizar para baixo fecha a janela', await some() && !R.n); await sleep(300);
    await abreJ(); await p.click('#motivo [data-why="ok"]'); await sleep(300); const e = await estado(p, '#motivo .anda'); check(n + `"${o.anda}" e trava`, !!e && e.t === o.anda && e.d && e.g && e.w, e);
    await p.waitForFunction(() => /Não deu certo/.test((document.getElementById('motivo') || {}).innerText || ''), null, { timeout: 4000 }).catch(() => {}); const x = await p.evaluate(() => (document.getElementById('motivo') || {}).innerText || ''); check(n + 'erro com "Tentar de novo"', x.includes(OUTRA) && !TECNICO.test(x), x);
    await p.click('#motivo [data-why="ok"]'); await some(); check(n + `"${o.certo}"`, await avisou(p, o.certo) && R.n === 2 && o.feito(), [await p.evaluate(() => window.__t), R.n]); await R.fim(); await sleep(500);
  };
  for (const [k, f] of Object.entries(P)) if (!process.env.PARTE || process.env.PARTE === k) { console.log('— ' + k); try { await f(); } catch (e) { check(k + ': terminou', false, e.stack); } }
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})();
