/* Leitura e toque (lote 8, dez/2026): em cada tela, todo botão tem 44 px de área de toque (sem roubar a do vizinho), nenhum texto tem
   menos de 12 px e texto e ícone têm contraste bom; a calculadora do piso saiu. No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/leitura-toque.cjs (servidor local, migrações no banco local; CAP=pasta guarda as telas; TELA=nome roda só uma tela;
   PARTE=claro390, escuro390, claro360, escuro360 ou direitos roda só uma, e com a ou b no fim, meia; REL=arquivo guarda tudo o que foi medido) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 700) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString()).pop().results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), SENHA = 'senha12345', uid = () => crypto.randomUUID();

/* roda dentro da página: mede tudo o que está na tela aberta (na janela de cima, se houver) */
const MEDE = () => {
  const camadas = [...document.querySelectorAll('.overlay,.chatfs,.svfs')], raiz = camadas.pop() || document.body, out = { toque: [], roubo: [], letra: [], cor: [], estouro: [], n: 0 };
  for (const d of raiz.querySelectorAll('details')) d.open = true;
  const vis = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && c.display !== 'none' && !e.closest('[hidden],[inert]'); };
  const nome = (e) => { const c = (typeof e.className === 'string' ? e.className : '').trim().split(/\s+/).slice(0, 3).join('.'), a = e.dataset && e.dataset.action; return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (c ? '.' + c : '') + (a ? `[${a}]` : ''); };
  const pai = (e) => { let p = e.parentElement; while (p && !p.className) p = p.parentElement; return p ? nome(p) : ''; };
  const some = new Set(), poe = (l, k, v) => { const id = l + k; if (some.has(id)) return; some.add(id); out[l].push(v); };
  /* cor de fundo de verdade: soma as camadas até uma cheia; foto ou desenho de fundo não dá para medir */
  const cor = (s) => { const m = s.match(/[\d.]+/g); if (!m) return null; const v = m.map(Number); if (s.startsWith('color(')) return [v[0] * 255, v[1] * 255, v[2] * 255, v.length > 3 ? v[3] : 1]; return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const sobre = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const fundo = (e) => { const cs = []; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.backgroundImage !== 'none') return null; const v = cor(c.backgroundColor); if (v && v[3] > 0) { cs.push(v); if (v[3] >= 1) break; } } let r = [255, 255, 255, 1]; if (cs.length && cs[cs.length - 1][3] >= 1) r = cs.pop(); while (cs.length) r = sobre(cs.pop(), r); return r; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const opac = (e) => { let o = 1; for (let x = e; x && x !== document.documentElement; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); return o; };
  const parado = (e) => !!e.closest('[disabled],[aria-disabled="true"],.estoff,.off,.pend,[aria-hidden="true"].cover');
  const foto = (e) => !!e.closest('.stv,.sed,.sn,.pimgwrap,.zoom,.splash');
  /* letras e cores */
  const tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let t;
  while ((t = tw.nextNode())) {
    const tx = t.textContent.trim(), e = t.parentElement; if (!tx || !vis(e) || e.closest('svg,script,style,option,noscript')) continue; const c = getComputedStyle(e), fs = parseFloat(c.fontSize);
    if (opac(e) < 0.05) continue; const r0 = document.createRange(); r0.selectNodeContents(t); const q = r0.getBoundingClientRect(); if (q.width < 1) continue;
    if (fs < 11.99) poe('letra', nome(e) + fs, { e: nome(e), em: pai(e), px: fs, tx: tx.slice(0, 40) });
    if (parado(e) || foto(e) || e.closest('.g3v') || /^[\p{Extended_Pictographic}\s·•\uFE0F]+$/u.test(tx)) continue;
    const b = fundo(e); if (!b) continue; let f = cor(c.webkitTextFillColor || c.color); if (!f) continue; f = [f[0], f[1], f[2], f[3] * opac(e)]; const k = contraste(sobre(f, b), b), grande = fs >= 24 || (fs >= 18.66 && Number(c.fontWeight) >= 700);
    if (k < (grande ? 3 : 4.5) - 0.01) poe('cor', nome(e) + c.color, { e: nome(e), em: pai(e), k: +k.toFixed(2), cor: c.color, fundo: b.slice(0, 3).map(Math.round).join(), tx: tx.slice(0, 30) });
  }
  for (const s of raiz.querySelectorAll('button svg, a svg')) { const e = s.parentElement; if ((s.closest('button,a').textContent.trim() && !s.closest('.act,.yearbar')) || s.closest('.ochk,.vchk,.ring,.psheet .cclose') || !vis(s) || parado(e) || foto(e) || s.closest('.emblem,.rcfull') || s.querySelector('image')) continue; const p = s.querySelector('path,circle,line,rect,polyline,polygon,ellipse'); if (!p) continue; const c = getComputedStyle(p), x = c.stroke !== 'none' ? c.stroke : c.fill; let f = cor(x); const b = fundo(e); if (!f || !b) continue; f = [f[0], f[1], f[2], f[3] * opac(s)]; const k = contraste(sobre(f, b), b); if (k < 2.99) poe('cor', 'svg' + nome(e) + x, { e: 'ícone ' + nome(e), em: pai(e), k: +k.toFixed(2), cor: x, fundo: b.slice(0, 3).map(Math.round).join() }); }
  /* toque: anda do meio para os quatro lados enquanto o dedo ainda acerta o botão */
  const SEL = 'button,a[href],[data-action],input:not([type=hidden]),select,textarea,summary,[role=button],[role=switch]';
  for (const e0 of raiz.querySelectorAll(SEL)) {
    let e = e0; if (e === raiz || e.matches('.overlay') || !vis(e) || e.disabled || e.closest('[data-pausa]')) continue;
    if (e.matches('input') && e.closest('label')) e = e.closest('label'); /* tocar no texto do lado também marca */
    if (e.matches('a') && getComputedStyle(e).display === 'inline' && (e.closest('p,li,.body,.ctext') || {}).textContent > e.textContent) continue; /* link no meio de uma frase */
    if (e.matches('.avatar') && e.closest('.avring')) e = e.closest('.avring'); /* foto com anel: o alvo é o anel */
    if (e.matches('.sgp .avatar')) continue; /* foto dentro do cartão da pessoa: conferida com toque de verdade, mais abaixo */
    if (e.matches('.body,.pbio,.bub')) continue; /* texto e balão de conversa: conteúdo, não botão */
    if (e.matches('.htag,.mention') && e.closest('.body,.ctext,.bub')) continue; /* # e @ no meio da frase */
    if (e.matches('.ntxt2 b,.ntxt b')) continue; /* nome dentro da frase do aviso */
    if (e.matches('span,b,small,i,img') && getComputedStyle(e).display === 'inline' && e.closest('.body,.ctx,.ntx')) continue;
    const c = getComputedStyle(e); if (c.pointerEvents === 'none' || opac(e) < 0.05) continue;
    e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); if (r.right < 2 || r.left > innerWidth - 2 || r.bottom < 0 || r.top > innerHeight) continue;
    out.n++; const cx = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), cy = r.top + r.height / 2, meu = (x, y) => { const q = document.elementFromPoint(x, y); return !!q && (q === e || e.contains(q) || (q.closest('label') && q.closest('label').contains(e))); };
    if (r.width >= 44 && r.height >= 44) continue;
    if (!meu(cx, cy)) { const q = document.elementFromPoint(cx, cy); if (q && (q.closest('.stickybtns,.top,.nav,.shh,#toast,.vtabs') || q.contains(e))) continue; poe('roubo', nome(e), { e: nome(e), em: pai(e), por: q ? nome(q) : 'nada' }); continue; }
    const anda = (dx, dy) => { let k = 0; while (k < 44 && meu(cx + dx * (k + 1), cy + dy * (k + 1))) k++; const x = cx + dx * (k + 1), y = cy + dy * (k + 1); return x <= 1 || x >= innerWidth - 1 || y <= 1 || y >= innerHeight - 1 ? 44 : k; };
    const w = Math.min(99, anda(-1, 0) + anda(1, 0) + 1), h = Math.min(99, anda(0, -1) + anda(0, 1) + 1);
    if (w < 43.5 || h < 43.5) poe('toque', nome(e) + pai(e), { e: nome(e), em: pai(e), toque: w + 'x' + h, desenho: Math.round(r.width) + 'x' + Math.round(r.height), tx: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24) });
    for (const [fx, fy] of [[.12, .12], [.88, .12], [.12, .88], [.88, .88]]) { const x = r.left + r.width * fx, y = r.top + r.height * fy; if (x < 0 || x > innerWidth || meu(x, y)) continue; const q = document.elementFromPoint(x, y), o = q && q.closest(SEL); if (o && o !== e && !o.contains(e) && !e.contains(o)) poe('roubo', nome(e) + nome(o), { e: nome(e), em: pai(e), por: nome(o) }); }
  }
  /* o meio do raio tem que curtir, e não abrir "Quem reagiu" */
  for (const b of raiz.querySelectorAll('.post .act[data-action="like"]')) { const r = b.getBoundingClientRect(), y = r.top + r.height / 2; if (y < 0 || y > innerHeight) continue; const q = document.elementFromPoint(r.left + r.width / 2, y); if (q && b.contains(q) && q.closest('.qrn')) poe('roubo', 'raio', { e: 'raio', pega: 'número de reações' }); }
  /* selo, nome ou foto tocável dentro de outro botão: o meio dele tem que ser dele */
  for (const b of raiz.querySelectorAll('[data-action] [data-action]')) { const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; if (!r.width || x > innerWidth || y < 0 || y > innerHeight) continue; const q = document.elementFromPoint(x, y), d = q && q.closest('[data-action]'); if (d && d !== b && !d.matches('.overlay') && d.contains(b)) poe('roubo', nome(b) + nome(d), { e: nome(b), pega: nome(d) }); }
  /* texto de botão que passa por cima do vizinho (aba espremida, letra maior) */
  for (const b of raiz.querySelectorAll('button')) { const rb = b.getBoundingClientRect(); if (!rb.width || getComputedStyle(b).position === 'absolute') continue; const w = document.createTreeWalker(b, 4); let t; while ((t = w.nextNode())) { if (!t.textContent.trim() || t.parentElement !== b) continue; const g = document.createRange(); g.selectNodeContents(t); const rt = g.getBoundingClientRect(); if (getComputedStyle(b).overflowX === 'visible' && (rt.right > rb.right + 2 || rt.left < rb.left - 2)) poe('estouro', nome(b), { e: nome(b), tx: t.textContent.trim().slice(0, 24) }); } }
  for (const e of raiz.querySelectorAll('.atl,.nbt,.chip2,.cutag,.shmin,.tnovo,.cvb,.cvp')) if (e.clientWidth && getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) poe('estouro', nome(e) + e.textContent, { e: nome(e), cortado: e.textContent.trim().slice(0, 24) }); /* rótulo fixo cortado com "…" */
  for (const e of raiz.querySelectorAll('.cudv')) { const r = e.getBoundingClientRect(), a = e.previousElementSibling && e.previousElementSibling.getBoundingClientRect(); if (a && a.height && a.bottom > r.top + 1) poe('estouro', nome(e), { e: nome(e), cobre: 'o texto de cima' }); }
  out.corte = document.documentElement.scrollWidth > innerWidth + 1 ? document.documentElement.scrollWidth : 0;
  return out;
};

(async () => {
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(), REL = {};
  const cria = async (nome, ex = {}) => {
    const c = await br.newContext(), r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `lt${Math.random().toString(36).slice(2, 11)}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: SENHA, fill: 5000, anon: false, ...ex } });
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, ck = { name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], url: B, secure: false }; await c.clearCookies(); await c.addCookies([ck]);
    return { id: u.id, nome, ck, q: async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); return { s: x.status(), d: await x.json().catch(() => ({})) }; } };
  };
  const abre = async (q, [W, tema]) => {
    const c = await br.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, viewport: { width: W, height: W === 360 ? 780 : 844 }, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: tema === 'escuro' ? 'dark' : 'light' }); c.setDefaultTimeout(9000); if (q) await c.addCookies([q.ck]);
    await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_mconv_x: '1', unirad_chtip: '1', unirad_ofc_sg: '1' })) localStorage.setItem(k, v); }, tema);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message));
    await p.goto(B + '/'); await p.waitForSelector('.nav, main', { timeout: 20000 }); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(600); return p;
  };
  const act = (p, a, d = {}) => p.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, { a, d });
  /* dados inventados */
  const G = await cria('Pessoa Gestora'), C = await cria('Colega Exemplo'), D = await cria('Outra Colega'), T0 = Date.now(), DD = 864e5, id = {};
  for (const k of ['p1', 'p2', 'p3', 'p4', 'p5', 'c1', 'c2', 'c3', 'pl', 'co', 'cm', 'cv', 'cu', 'dm', 'ev']) id[k] = uid();
  sql([`UPDATE users SET is_admin = 1, verified = 1, selo_plano = 'plus', selo_ate = ${T0 + 20 * DD}, trainings = 'Tomografia', bio = 'Uma bio de exemplo' WHERE id = '${G.id}'`, `UPDATE users SET verified = 1 WHERE id = '${C.id}'`,
    ...[['p1', C, 'geral', 'Um texto de exemplo com #radiologia para ver o cartão inteiro.', "''", "''", 'NULL', 0], ['p2', C, 'enquete', 'Qual plantão você prefere?', "''", "''", `'["De dia","De noite","Tanto faz"]'`, 0], ['p3', D, 'vagas', 'Vaga de exemplo para tomografia', "'Clínica inventada'", "'A combinar'", 'NULL', 0], ['p4', G, 'geral', 'Uma publicação minha de exemplo', "''", "''", 'NULL', 0], ['p5', D, 'geral', 'Uma publicação anônima de exemplo', "''", "''", 'NULL', 1]].map(([k, u, cat, tx, pl, sa, poll, an], i) => `INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, place, salary, created_at, poll) VALUES ('${id[k]}', '${u.id}', '${cat}', 'brasil', 7, ${an}, '${u.nome}', '${tx}', ${pl}, ${sa}, ${T0 - i * 6e4}, ${poll})`),
    `INSERT INTO comments (id, post_id, user_id, anon, author_name, text, created_at, parent_id) VALUES ('${id.c1}', '${id.p1}', '${D.id}', 0, 'Outra Colega', 'Um comentário de exemplo', ${T0 - 5e4}, NULL), ('${id.c2}', '${id.p1}', '${G.id}', 0, 'Pessoa Gestora', 'Uma resposta de exemplo', ${T0 - 4e4}, '${id.c1}'), ('${id.c3}', '${id.p4}', '${C.id}', 0, 'Colega Exemplo', 'Outro comentário', ${T0 - 4e4}, NULL)`,
    `INSERT INTO likes (post_id, user_id) VALUES ('${id.p1}', '${D.id}'), ('${id.p4}', '${C.id}'), ('${id.p1}', '${G.id}')`, `INSERT INTO saves (user_id, post_id, created_at) VALUES ('${G.id}', '${id.p1}', ${T0})`,
    `INSERT OR REPLACE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${G.id}', '${C.id}', ${T0}, 'ok'), ('${C.id}', '${G.id}', ${T0}, 'ok'), ('${D.id}', '${G.id}', ${T0}, 'pendente')`,
    `INSERT INTO stories (id, user_id, text, bg, region, created_at) VALUES ('${uid()}', '${C.id}', 'Status de exemplo', 1, 7, ${T0 - 6e4}), ('${uid()}', '${G.id}', 'Meu status', 2, 7, ${T0 - 6e4})`,
    `INSERT INTO places (id, name, name_key, kind, region, user_id, created_at) VALUES ('${id.pl}', 'Hospital Inventado ${id.pl.slice(0, 4)}', 'k${id.pl}', 'hospital', 7, '${C.id}', ${T0})`, `INSERT INTO companies (id, name, name_key, user_id, created_at) VALUES ('${id.co}', 'Empresa Inventada ${id.co.slice(0, 4)}', 'k${id.co}', '${C.id}', ${T0})`,
    `INSERT INTO place_rates (place_id, user_id, topic, value, created_at) VALUES ('${id.pl}', '${C.id}', 'estrutura', 4, ${T0}), ('${id.pl}', '${D.id}', 'estrutura', 2, ${T0})`,
    `INSERT INTO delays (id, user_id, region, hospital, type, month, days, created_at, batch_id, place_id, company_id) VALUES ('${uid()}', '${C.id}', 7, 'Hospital Inventado', 'Salário atrasado', '2026-11', 12, ${T0}, '${uid()}', '${id.pl}', '${id.co}'), ('${uid()}', '${D.id}', 7, 'Hospital Inventado', 'Salário atrasado', '2026-10', 5, ${T0}, '${uid()}', '${id.pl}', '${id.co}')`,
    `INSERT INTO communities (id, name, name_key, description, color, owner_id, created_at) VALUES ('${id.cm}', 'Turma ${id.cm.slice(0, 4)}', 'k${id.cm}', 'Uma turma de exemplo', 1, '${G.id}', ${T0})`, `INSERT INTO community_members (community_id, user_id, role, created_at) VALUES ('${id.cm}', '${G.id}', 'owner', ${T0}), ('${id.cm}', '${C.id}', 'member', ${T0})`,
    `INSERT INTO events (id, user_id, title, kind, date, time, place, description, scope, region, created_at) VALUES ('${id.ev}', '${G.id}', 'Encontro de exemplo', 'Palestra', '${new Date(T0 + 9 * DD).toISOString().slice(0, 10)}', '19:00', 'Auditório', 'Uma descrição', 'brasil', 7, ${T0})`,
    `INSERT INTO demands (id, body, user_id, text, created_at) VALUES ('${id.dm}', 'crtr', '${C.id}', 'Cobrança de exemplo para o conselho', ${T0})`,
    `INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at) VALUES ('${id.cu}', 'lt-${id.cu.slice(0, 8)}', '${G.id}', 'Curso de exemplo', 'Aulas curtas de exemplo.', 'online', 9700, 'https://exemplo.com.br/a', 'aprovado', ${T0}, ${T0})`,
    `INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) VALUES ('${uid()}', '${G.id}', 'like', '${C.id}', 'Colega Exemplo', '${id.p4}', 'Uma publicação', 1, ${T0}, 0), ('${uid()}', '${G.id}', 'follow', '${C.id}', 'Colega Exemplo', '${C.id}', '', 1, ${T0 - 1e3}, 0), ('${uid()}', '${G.id}', 'freq', '${D.id}', 'Outra Colega', '${D.id}', '', 1, ${T0 - 2e3}, 0), ('${uid()}', '${G.id}', 'comment', '${C.id}', 'Colega Exemplo', '${id.p4}', 'Outro comentário', 1, ${T0 - 3e3}, 1)`,
    `INSERT INTO blocks (blocker_id, blocked_id, created_at) SELECT '${G.id}', '${uid()}', ${T0} WHERE 0`].join('; '));
  sql("DELETE FROM quiz_perguntas WHERE id LIKE 'lt-%'; DELETE FROM config WHERE k = 'quiz:dia'");
  for (let i = 1; i <= 8; i++) sql(`INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, tipo, tema, enunciado) VALUES ('lt-${i}', '', '["Um","Dois","Tres","Quatro"]', 1, 'Explicacao', '', '', '', 1, ${T0}, 'texto', 'Tema', 'Pergunta ${i}?')`);
  const conv = (await G.q('POST', '/api/chats', { userId: C.id })).d.id; for (const [u, t] of [[C, 'Oi, tudo bem?'], [G, 'Tudo, e você?'], [C, 'Uma mensagem maior de exemplo, para quebrar em mais de uma linha na tela.']]) await u.q('POST', `/api/chats/${conv}/messages`, { text: t });

  const a = (n, d = {}) => async (p) => { await act(p, n, d); await sleep(800); }, tab = (t) => a('tab', { t }), f = (...l) => async (p) => { for (const x of l) await x(p); };
  const aqui = (s) => async (p) => { await p.locator(s).first().click(); await sleep(600); };
  /* telas principais: [nome, conta, como abrir] */
  const TELAS = [['entrada', null, null], ['entrar', null, a('go-login')], ['cadastro', null, a('go-signup')],
    ['inicio', G, a('view', { v: 'brasil' })], ['cursos', G, aqui('.pill[data-c="cursos"]')], ['atrasos', G, tab('atrasos')], ['avaliacoes', G, f(tab('atrasos'), a('atab', { v: 'aval' }))], ['direitos', G, tab('direitos')], ['perfil', G, tab('perfil')],
    ['comentarios', G, a('open-comments', { id: id.p1 })], ['post', G, a('saved-open', { id: id.p1 })], ['menu do post', G, a('menu-post', { id: id.p1 })], ['avisos', G, a('open-notifs')], ['salvos', G, a('open-saved')], ['pessoas', G, a('open-people')], ['seguidores', G, a('open-followers')],
    ['comunidades', G, a('open-comms')], ['comunidade', G, a('comm-open', { id: id.cm })], ['nova comunidade', G, a('comm-new')], ['agenda', G, a('open-agenda')], ['novo evento', G, a('ev-new')], ['cobrancas', G, a('open-demands')], ['conselhos', G, a('open-cons')], ['conselho', G, a('open-council', { id: 'crtr-7' })], ['local', G, a('open-place', { id: id.pl })], ['empresa', G, a('open-company', { id: id.co })], ['avaliar local', G, a('pick-place')],
    ['busca', G, a('open-search')], ['mensagens', G, a('open-inbox')], ['conversa', G, a('chat-with', { id: C.id })], ['status', G, async (p) => { await p.locator('[data-action="st-open"]').last().click(); await sleep(600); }], ['novo status', G, a('new-story')],
    ['publicar', G, a('new-post')], ['publicar enquete', G, a('new-poll')], ['relatar atraso', G, a('new-delay')], ['configuracoes', G, a('cfg-open')], ['editar perfil', G, a('edit-profile')], ['perfil de colega', G, a('view-user', { id: C.id })], ['perfil do UniRad', G, a('view-user', { id: 'unirad' })], ['curso', G, a('cu-abrir', { s: 'lt-' + id.cu.slice(0, 8) })], ['novo curso', G, a('cu-novo')], ['meus cursos', G, a('cu-meus')], ['compartilhar post', G, a('share-post', { id: id.p1 })], ['compartilhar fora', G, a('share-out', { id: id.p1 })], ['quem reagiu', G, a('likers', { id: id.p1 })], ['convidar', G, a('invite')], ['plano basico', C, a('pg-basico')], ['plano plus', C, a('pg-plus')], ['plano destaque', G, a('pg-destaque')],
    ['curriculo', G, a('cv-meu')], ['atuar como', G, a('atu-open')], ['hobbies', G, a('gostos-edit')], ['links', G, a('links-edit', { k: 'me' })], ['retrospectiva', G, a('retro-open')], ['menu do comentario', G, f(a('open-comments', { id: id.p1 }), a('menu-comment', { pid: id.p1, id: id.c1 }))], ['menu da conversa', G, f(a('chat-with', { id: C.id }), a('chat-conv-menu'))], ['figurinhas', G, f(a('chat-with', { id: C.id }), a('chat-fig'))], ['buscar gente', G, f(a('open-search'), async (p) => { await p.fill('#srq', 'Exemplo'); await sleep(900); })],
    ['status texto', G, f(a('new-story'), a('sn-mode', { v: 'texto' }))], ['relatar conselho', G, a('crel-new')], ['nova cobranca', G, a('new-demand')], ['comentar respostas', G, f(a('open-comments', { id: id.p1 }), async (p) => { await p.locator('.cacts button').last().click(); await sleep(400); })], ['trocar senha', G, a('senha-open')], ['sugestao', G, a('open-fb')], ['guia', G, a('open-guide')], ['bloqueados', G, a('open-blocked')], ['programados', G, a('open-agd')], ['quiz', G, a('qz-abrir')],
    ...['vis', 'mod', 'usr', 'selo', 'loj', 'agd', 'avi'].map((v) => ['painel ' + v, G, f(a('open-admin'), a('adm-tab', { v }))])];
  const roda = async (W, tema) => {
    const n0 = `${W} ${tema}: `, meta = (process.env.PARTE || '').match(/[ab]$/), fila = TELAS.filter((x, i) => (!meta || i % 2 === 'ab'.indexOf(meta[0])) && (!process.env.TELA || process.env.TELA.split(',').includes(x[0])));
    await Promise.all([0, 1, 2].map(async () => { let x; while ((x = fila.shift())) {
      const [nome, q, vai] = x, n = `${n0}${nome}: `; let p; try {
        p = await abre(q, [W, tema]); if (vai) await vai(p); await sleep(700); if (CAP) { fs.mkdirSync(CAP, { recursive: true }); await p.screenshot({ path: path.join(CAP, `${nome.replace(/ /g, '-')}-${W}-${tema}.png`) }); }
        const m = await p.evaluate(MEDE); REL[n0 + nome] = m;
        check(n + `44 px de toque (${m.n} botões)`, !m.toque.length, m.toque.map((z) => `${z.e} ${z.toque}`)); check(n + 'nenhum botão por cima do vizinho', !m.roubo.length, m.roubo); check(n + 'nenhum texto menor que 12 px', !m.letra.length, m.letra); check(n + 'contraste', !m.cor.length, m.cor); check(n + 'nada passa da largura', !m.corte && !m.estouro.length, m.corte || m.estouro); if (p.erros.length) check(n + 'sem erro na página', false, p.erros);
      } catch (e) { check(n + 'abriu', false, String(e).slice(0, 200)); } if (p) await p.context().close();
    } }));
  };
  const P = { claro390: () => roda(390, 'claro'), escuro390: () => roda(390, 'escuro'), claro360: () => roda(360, 'claro'), escuro360: () => roda(360, 'escuro'),
    async direitos() {
      const ap = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
      check('calculadora do piso fora do código', !/calculadora do piso|modalCalc|calcResult|open-calc|calc-mode/i.test(ap) && !/\.calccard|\.cres\b|\.chora\b/.test(css));
      for (const t of [[390, 'claro'], [360, 'escuro']]) { const n = `${t[0]} ${t[1]}: `, p = await abre(G, t); await act(p, 'tab', { t: 'direitos' }); await p.waitForSelector('main'); await sleep(700); const tx = await p.innerText('main'); check(n + 'Direitos abre inteira', /jornada/i.test(tx) && tx.length > 800, tx.slice(0, 120));
        for (const x of await p.$$eval('main details', (l) => l.map((_, i) => i))) await p.evaluate((i) => { document.querySelectorAll('main details')[i].open = true; }, x); check(n + 'Direitos não fala da calculadora', !/calculadora/i.test(await p.innerText('main')));
        await act(p, 'open-calc'); await sleep(500); check(n + 'um botão antigo não abre nada nem quebra', !(await p.$('.overlay')) && !p.erros.length, p.erros);
        await act(p, 'open-guide'); await p.waitForSelector('.gitem'); check(n + 'o guia não aponta para a calculadora', !/calculadora/i.test(await p.innerText('#gsheet'))); check(n + 'sem erro na página', !p.erros.length, p.erros); await p.context().close(); }
    } };
  for (const [k, fn] of Object.entries(P)) if (!process.env.PARTE || process.env.PARTE.replace(/[ab]$/, '') === k) { console.log('— ' + k); try { await fn(); } catch (e) { check(k + ': terminou', false, e.stack); } }
  if (process.env.REL) fs.writeFileSync(process.env.REL, JSON.stringify(REL)); await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FALHA terminou — ' + e.stack); process.exit(1); });
