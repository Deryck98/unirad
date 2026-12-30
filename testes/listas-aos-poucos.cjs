/* Listas que carregam aos poucos (dez/2026): seguidores, seguindo, pedidos, salvos, bloqueados, membros, quem deu raio, comentários e
   escolha de pessoas (enviar perfil, publicação, mensagem nova, desafio, marcar no status). Ninguém fica de fora em silêncio:
   página de 30 com "Ver mais", "Carregando…", "Tentar de novo", sem repetir, sem pular a rolagem. No código antigo falha. Só nomes inventados.
   Uso: node testes/listas-aos-poucos.cjs (servidor local, migrações no banco local; CAP=pasta guarda as telas;
   PARTE=servidor, ou listas/conversa + 390/360 + -claro/-escuro, como listas390-claro, roda só uma) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '', PARTE = process.env.PARTE || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 400) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results;
/* os dados de teste entram num comando só (cada chamada do wrangler demora) */
const fila = [], poe = (q) => fila.push(q), grava = () => sql(fila.splice(0).join('; '));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), PAG = 30, MARCA = Math.random().toString(16).slice(2, 10).padEnd(8, '0');

(async () => {
  sql('DELETE FROM pw_log');
  const br = await chromium.launch();
  const cria = async (nome) => {
    const c = await br.newContext(), email = `lp${Math.random().toString(36).slice(2, 11)}@exemplo.com`, crtr = String(100000 + Math.floor(Math.random() * 800000)) + 'T';
    const r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email, crtr, role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false } });
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, ck = { name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], url: B, secure: false }; await c.clearCookies(); await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); return { s: x.status(), d: await x.json().catch(() => ({})) }; };
    return { id: u.id, nome, ck, q };
  };
  /* gente inventada em quantidade: grupo (letra), quantas, nome */
  const uid = (g, n) => `${MARCA}-0000-4000-8${g.charCodeAt(0).toString(16).padStart(3, '0')}-${String(n).padStart(12, '0')}`;
  const uidSql = (g) => `'${MARCA}-0000-4000-8${g.charCodeAt(0).toString(16).padStart(3, '0')}-' || printf('%012d', n)`;
  const N = (q) => `WITH RECURSIVE s(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM s WHERE n < ${q})`;
  const T0 = Date.now() - 40 * 864e5;
  const temBusca = (() => { try { sql('SELECT palavra FROM busca_pessoas LIMIT 1'); return true; } catch { return false; } })(); /* gente gravada direto no banco não passa pelo cadastro: as palavras da busca entram aqui */
  const gente = (g, q, nome) => { poe(`${N(q)} INSERT INTO users (id, name, email, crtr, role, region, anon_default, pass_hash, pass_salt, created_at) SELECT ${uidSql(g)}, '${nome} ' || printf('%03d', n), '${MARCA}${g}' || n || '@exemplo.com', '${MARCA}${g}' || n, 'Técnico em Radiologia', 7, 0, 'x', 'x', ${T0} + n * 1000 FROM s`); if (temBusca) poe(`INSERT OR IGNORE INTO busca_pessoas (palavra, user_id, tipo) SELECT j.value, u.id, 'n' FROM users u, json_each('["' || replace(lower(u.name), ' ', '","') || '"]') j WHERE u.id LIKE '${MARCA}-0000-4000-8${g.charCodeAt(0).toString(16).padStart(3, '0')}-%'`); };

  /* a pessoa do fim do alfabeto entra antes de todas: sem busca, só apareceria na última página */
  gente('z', 1, 'Zuzu Zimbro Final'); grava();
  const EU = await cria('Eva Exemplo'), AM = await cria('Amiga Exemplo'), PO = await cria('Pouca Gente');
  gente('s', 120, 'Seguidor Teste'); gente('p', 65, 'Pedido Teste'); gente('b', 65, 'Bloqueio Teste'); gente('g', 95, 'Seguindo Teste');
  poe(`${N(120)} INSERT INTO follows (follower_id, followee_id, created_at, status) SELECT ${uidSql('s')}, '${EU.id}', ${T0} + n * 1000, 'ok' FROM s`);
  poe(`${N(65)} INSERT INTO follows (follower_id, followee_id, created_at, status) SELECT ${uidSql('p')}, '${EU.id}', ${T0} + n * 1000, 'pending' FROM s`);
  poe(`${N(95)} INSERT INTO follows (follower_id, followee_id, created_at, status) SELECT '${EU.id}', ${uidSql('g')}, ${T0} + n * 1000, 'ok' FROM s`);
  poe(`${N(65)} INSERT INTO blocks (blocker_id, blocked_id, created_at) SELECT '${EU.id}', ${uidSql('b')}, ${T0} + n * 1000 FROM s`);
  /* na lista de seguidores: um que me bloqueou, um suspenso e um de conta privada */
  poe(`INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES ('${uid('s', 100)}', '${EU.id}', 1)`);
  poe(`UPDATE users SET suspended = 1 WHERE id = '${uid('s', 50)}'`); poe(`UPDATE users SET is_private = 1 WHERE id IN ('${uid('s', 7)}', '${uid('p', 3)}')`);
  grava();
  for (const n of [1, 2, 3]) { await PO.q('POST', `/api/users/${uid('g', n)}/follow`); poe(`INSERT INTO follows (follower_id, followee_id, created_at, status) VALUES ('${uid('s', n)}', '${PO.id}', 1, 'ok')`); }
  const post = async (q, text) => (await q.q('POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, text })).d.id;
  const P1 = await post(AM, 'Publicação de teste com muitos comentários.'), P2 = await post(PO, 'Publicação de teste com poucos comentários.');
  /* 150 comentários (o 40º é anônimo, o 41º de quem me bloqueou) e 6 respostas: 5 no 1º e uma no 95º */
  poe(`${N(150)} INSERT INTO comments (id, post_id, user_id, anon, author_name, text, created_at, parent_id) SELECT ${uidSql('c')}, '${P1}', CASE n WHEN 41 THEN '${uid('s', 100)}' ELSE '${MARCA}-0000-4000-8073-' || printf('%012d', 1 + n % 40) END, n = 40, CASE WHEN n = 40 THEN NULL ELSE 'Seguidor Teste' END, 'Comentário de teste ' || printf('%03d', n), ${T0} + n * 1000, NULL FROM s`);
  poe(`${N(6)} INSERT INTO comments (id, post_id, user_id, anon, author_name, text, created_at, parent_id) SELECT ${uidSql('r')}, '${P1}', '${AM.id}', 0, 'Amiga Exemplo', 'Resposta de teste ' || n, ${T0} + 500000 + n, CASE WHEN n = 6 THEN '${uid('c', 95)}' ELSE '${uid('c', 1)}' END FROM s`);
  poe(`${N(3)} INSERT INTO comments (id, post_id, user_id, anon, author_name, text, created_at, parent_id) SELECT ${uidSql('d')}, '${P2}', '${AM.id}', 0, 'Amiga Exemplo', 'Comentário curto ' || n, ${T0} + n, NULL FROM s`);
  poe(`${N(75)} INSERT INTO likes (post_id, user_id) SELECT '${P1}', ${uidSql('s')} FROM s`);
  /* 75 salvos; o de quem me bloqueou não aparece */
  poe(`${N(75)} INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, created_at) SELECT ${uidSql('v')}, CASE n WHEN 60 THEN '${uid('s', 100)}' ELSE '${AM.id}' END, 'geral', 'regiao', 7, 0, 'Amiga Exemplo', 'Salvo de teste ' || printf('%03d', n), 1000 + n FROM s`);
  poe(`${N(75)} INSERT INTO saves (user_id, post_id, created_at) SELECT '${EU.id}', ${uidSql('v')}, ${T0} + n / 2 FROM s`);
  const CO = (await EU.q('POST', '/api/communities', { name: 'Grupo de Teste ' + MARCA, description: 'Só para o teste.' })).d.id;
  poe(`${N(80)} INSERT INTO community_members (community_id, user_id, role, created_at) SELECT '${CO}', ${uidSql('g')}, CASE WHEN n IN (5, 6) THEN 'banned' ELSE 'member' END, ${T0} + n / 3 FROM s`);
  poe(`INSERT INTO community_members (community_id, user_id, role, created_at) VALUES ('${CO}', '${uid('s', 9)}', 'admin', ${Date.now()})`);
  grava();

  const parte = async (n, f) => { if (PARTE && PARTE !== n) return; try { await f(); } catch (e) { check(`${n}: sem erro no teste`, false, String(e.stack || e).slice(0, 380)); } };
  /* segue as páginas até o fim */
  const tudo = async (q, url, campo, k = '', nx = (d) => d.next, par = 'antes') => { const l = [], tam = []; let n = '', voltas = 0; do { const r = await q.q('GET', url + (url.includes('?') ? '&' : '?') + (n ? `${par}=${encodeURIComponent(n)}` : '')); if (r.s !== 200) return { erro: [r.s, r.d] }; l.push(...(r.d[campo] || [])); tam.push((r.d[campo] || []).length); n = nx(r.d); } while (n && ++voltas < 40); return { l, tam, unicos: new Set(l.map((x) => x.id)).size, ids: new Set(l.map((x) => x.id)) }; };

  await parte('servidor', async () => {
    const certo = (n, r, total, max = PAG) => check(`servidor, ${n}: ${total} em páginas de até ${max}, sem repetir`, !r.erro && r.l.length === total && r.unicos === total && r.tam.every((x) => x <= max) && r.tam.slice(0, -1).every((x) => x === max), r.erro || [r.l.length, r.unicos, r.tam]);
    let r = await tudo(EU, '/api/follow-requests?lista=followers', 'followers', '', (d) => d.next && d.next.followers); certo('meus seguidores', r, 119); check('servidor, seguidores: os mais novos primeiro e quem me bloqueou não aparece', r.l[0].id === uid('s', 120) && !r.ids.has(uid('s', 100)));
    r = await tudo(EU, '/api/follow-requests?lista=requests', 'requests', '', (d) => d.next && d.next.requests); certo('pedidos', r, 65);
    r = await tudo(EU, '/api/follow-requests?lista=following', 'following', '', (d) => d.next && d.next.following); certo('seguindo', r, 95);
    const j = (await EU.q('GET', '/api/follow-requests')).d; check('servidor: abrir a janela traz a primeira página das três', j.requests.length === PAG && j.followers.length === PAG && j.following.length === PAG && !!j.next && !!j.next.requests && !!j.next.followers && !!j.next.following, [j.requests.length, j.followers.length, j.following.length]);
    r = await tudo(AM, `/api/users/${EU.id}/followers`, 'people'); certo('seguidores de um perfil (sem a conta suspensa)', r, 119); check('servidor: conta suspensa fora da lista do perfil', !r.ids.has(uid('s', 50)));
    r = await tudo(AM, `/api/users/${EU.id}/following`, 'people'); certo('seguindo de um perfil', r, 95);
    r = await tudo(EU, '/api/saved', 'posts'); certo('salvos (sem o de quem me bloqueou)', r, 74);
    r = await tudo(EU, '/api/blocks', 'people'); certo('bloqueados', r, 65);
    r = await tudo(EU, `/api/communities/${CO}/members`, 'members'); certo('membros', r, 82); check('servidor, membros: quem administra primeiro, banidos no fim', r.l[0].role === 'admin' && r.l[1].role === 'admin' && r.l.slice(-2).every((x) => x.role === 'banned') && r.l.slice(2, -2).every((x) => x.role === 'member'));
    check('servidor: só quem administra vê os membros', (await AM.q('GET', `/api/communities/${CO}/members?antes=1.1.1`)).s === 403);
    /* comentários */
    const um = (await EU.q('GET', `/api/posts?one=${P1}`)).d.posts[0]; check('servidor: post aberto traz 30 comentários com as respostas, e o total', um.comments.filter((c) => !c.parent).length === PAG && um.comments.filter((c) => c.parent === uid('c', 1)).length === 5 && um.comments.length + um.cmore === 155 && !!um.cnext, [um.comments.length, um.cmore, um.cnext]);
    r = await tudo(EU, `/api/posts/${P1}/comments`, 'comments', '', (d) => d.next, 'depois'); const tp = (r.l || []).filter((c) => !c.parent); check('servidor, comentários: todos, em ordem, sem repetir, com a resposta junto do comentário dela', !r.erro && r.l.length === 155 && r.unicos === 155 && tp.length === 149 && tp.every((c, i) => !i || c.text > tp[i - 1].text) && r.ids.has(uid('r', 6)), r.erro || [r.l.length, r.unicos, tp.length]);
    const an = (r.l || []).find((c) => c.id === uid('c', 40)); check('servidor: comentário anônimo não revela nome, id, foto nem hora exata; quem me bloqueou não aparece', !!an && an.authorId === null && /anônimo/.test(an.author) && !an.avatar && an.t !== T0 + 40000 && !r.ids.has(uid('c', 41)), an);
    const p40 = await EU.q('GET', `/api/posts/${P1}/comments?n=39`); check('servidor: o ponto de partida é só o id do comentário (nunca a hora)', p40.d.next === uid('c', 39) || p40.d.next === uid('c', 40), p40.d.next);
    check('servidor: no máximo 100 comentários por pedido', ((await EU.q('GET', `/api/posts/${P1}/comments?n=5000`)).d.comments || []).filter((c) => !c.parent).length === 100);
    sql(`UPDATE users SET is_private = 1 WHERE id = '${PO.id}'`); check('servidor: comentários de perfil fechado não abrem para quem não segue', (await EU.q('GET', `/api/posts/${P2}/comments`)).s === 403); sql(`UPDATE users SET is_private = 0 WHERE id = '${PO.id}'`);
    check('servidor: ponto de partida estranho não quebra', (await EU.q('GET', '/api/saved?antes=abc;--')).s === 200 && (await EU.q('GET', '/api/chats/people?antes=o1.x')).s === 200 && (await EU.q('GET', '/api/follow-requests?lista=constructor')).s === 400);
    /* escolher pessoas */
    const cv = (await EU.q('POST', '/api/chats', { userId: AM.id })).d.id; await EU.q('POST', `/api/chats/${cv}/messages`, { text: 'Oi, tudo bem?' }); sql(`UPDATE convs SET pedido = 0 WHERE id = '${cv}'`);
    r = await tudo(EU, '/api/chats/people?todos=1', 'people'); const l = r.l || [], pos = (id) => l.findIndex((x) => x.id === id);
    check('servidor, enviar perfil: primeiro com quem converso, depois quem sigo, depois quem me segue, depois os outros; sem repetir', !r.erro && r.unicos === l.length && pos(AM.id) === 0 && l.slice(1, 96).every((x) => /^Seguindo/.test(x.name)) && l.slice(96, 96 + 118).every((x) => /^Seguidor/.test(x.name)) && pos(uid('z', 1)) > 214, [l.length, r.unicos, pos(AM.id), pos(uid('z', 1))]);
    check('servidor, enviar perfil: nunca eu, bloqueio, conta suspensa nem conta privada sem ligação comigo', ![EU.id, uid('b', 1), uid('s', 100), uid('s', 50), uid('p', 3)].some((x) => r.ids.has(x)) && r.ids.has(uid('s', 7)));
    r = await tudo(EU, '/api/chats/people?rel=1&todos=1', 'people'); check('servidor, enviar publicação: só com quem converso, quem sigo e quem me segue', !r.erro && r.l.length === 1 + 95 + 118 && !r.ids.has(uid('z', 1)), r.erro || r.l.length);
    r = await tudo(EU, '/api/chats/people?todos=1&q=seguidor teste', 'people'); check('servidor, busca: todos os que têm o nome, 20 por vez, sem repetir', !r.erro && r.tam[0] === 20 && r.l.filter((x) => x.id.startsWith(MARCA)).length === 118 && r.unicos === r.l.length, r.erro || [r.tam, r.unicos]);
    r = await EU.q('GET', '/api/chats/people?q=seguidor teste 007'); check('servidor, marcar: conta privada que eu não sigo continua fora', !(r.d.people || []).some((x) => x.id === uid('s', 7)));
  });

  const abre = async (q, [W, tema]) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: W === 360 ? 780 : 844 }, serviceWorkers: 'block', colorScheme: tema === 'escuro' ? 'dark' : 'light' }); c.setDefaultTimeout(9000); await c.addCookies([q.ck]);
    await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_mconv_x: '1', unirad_chtip: '1', unirad_ofc_sg: '1' })) localStorage.setItem(k, v); }, tema);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message));
    await p.goto(B + '/'); await p.waitForSelector('.nav, main', { timeout: 20000 }); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(700); return p;
  };
  const act = (p, a, d = {}) => p.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, { a, d });
  const foto = async (p, n) => { if (!CAP) return; fs.mkdirSync(CAP, { recursive: true }); await sleep(250); await p.screenshot({ path: path.join(CAP, n + '.png') }); };
  const fecha = async (p) => { for (let i = 0; i < 5 && await p.$('.overlay, .chatfs'); i++) { await p.goBack(); await sleep(400); } };
  /* estado da lista: linhas, repetidos, botão e rolagem (o que rola: a janela ou a lista de comentários) */
  const ve = (p, [cx, linha, k, rola]) => p.evaluate(([cx, linha, k, rola]) => {
    const c = document.querySelector(cx), ls = c ? [...c.querySelectorAll(linha)] : [], ids = ls.map((x) => x.dataset.id || x.dataset.cid || (x.querySelector('[data-id]') || { dataset: {} }).dataset.id), v = c && [...c.querySelectorAll('[data-action="ver-mais"]')].find((b) => !k || b.dataset.k === k), s = v && getComputedStyle(v), r = v && v.getBoundingClientRect();
    return { n: ls.length, rep: ids.length - new Set(ids).size, b: v ? v.textContent.trim() : null, trava: !!v && v.disabled, erro: v ? (v.parentNode.querySelector('p') || {}).textContent || '' : '', cor: s && s.backgroundColor, h: r && r.height, larg: r && r.width > 200 && r.right <= innerWidth, y: Math.round((document.querySelector(rola) || {}).scrollTop || 0), sobra: document.documentElement.scrollWidth - innerWidth, tx: c ? c.innerText : '' };
  }, [cx, linha, k, rola]);
  const CINZA = { claro: 'rgb(238, 240, 244)', escuro: '' };
  /* confere uma lista do começo ao fim: N na primeira, "Ver mais", Carregando…, toque duplo, sem repetir, rolagem parada, erro e fim */
  const lista = async (p, nome, alvo, re, total, { rot = 'Ver mais', cap, pag = PAG } = {}) => {
    const n = p.nome + nome + ': ', clica = () => p.evaluate(([cx, k]) => { const b = [...document.querySelectorAll(cx + ' [data-action="ver-mais"]')].find((x) => !k || x.dataset.k === k); b.scrollIntoView({ block: 'end' }); b.click(); b.click(); }, [alvo[0], alvo[2]]);
    const rolou = () => p.evaluate(([cx, k]) => { const b = [...document.querySelectorAll(cx + ' [data-action="ver-mais"]')].find((x) => !k || x.dataset.k === k); if (b) b.scrollIntoView({ block: 'end' }); }, [alvo[0], alvo[2]]);
    await p.waitForFunction(([cx, l, q]) => document.querySelectorAll(`${cx} ${l}`).length >= q, [alvo[0], alvo[1], Math.min(total, pag)], { timeout: 7000 }).catch(() => {}); await sleep(300);
    const a = await ve(p, alvo); check(n + `primeira página com ${pag} e "${rot}" (cinza suave, 44 px, inteiro na tela)`, a.n === pag && a.rep === 0 && a.b === rot && a.h >= 44 && a.larg && a.sobra <= 0 && !/rgb\(245, 179, 1\)|rgb\(11, 37, 69\)/.test(a.cor), { ...a, tx: '' }); if (!a.b) return;
    await rolou(); if (cap) await foto(p, cap); const y0 = (await ve(p, alvo)).y;
    /* erro de rede: o que está na tela fica, e o botão vira "Tentar de novo" */
    let q = 0; const cai = (r) => { q++; r.abort(); }; await p.route(re, cai); await clica(); await sleep(500); let e = await ve(p, alvo);
    check(n + 'sem internet: "Não carregou" com "Tentar de novo", sem perder a lista, um pedido só', e.n === pag && e.b === 'Tentar de novo' && /Não carregou/.test(e.erro) && !e.trava && q === 1, { ...e, tx: '', q }); if (cap) { await rolou(); await foto(p, cap + '-erro'); } await p.unroute(re, cai);
    /* resposta devagar: Carregando…, toque duplo faz um pedido só */
    q = 0; const lento = async (r) => { q++; await sleep(700); await r.continue().catch(() => {}); }; await p.route(re, lento); await clica(); await sleep(250); e = await ve(p, alvo); check(n + 'carregando: "Carregando…" e botão travado', e.b === 'Carregando…' && e.trava && e.n === pag, { ...e, tx: '' }); if (cap) await foto(p, cap + '-carregando');
    await p.waitForFunction(([cx, l, q]) => document.querySelectorAll(`${cx} ${l}`).length > q, [alvo[0], alvo[1], pag], { timeout: 7000 }).catch(() => {}); await sleep(200); e = await ve(p, alvo); await p.unroute(re, lento);
    check(n + 'segunda página traz os seguintes, sem repetir, sem pular a rolagem', e.n === Math.min(total, pag * 2) && e.rep === 0 && q === 1 && Math.abs(e.y - y0) <= 130 && (y0 < 50 || e.y > 50), { ...e, tx: '', q, y0 });
    for (let i = 0; i < 12 && (await ve(p, alvo)).b; i++) { const t = (await ve(p, alvo)).n; await clica(); await p.waitForFunction(([cx, l, q]) => document.querySelectorAll(`${cx} ${l}`).length > q, [alvo[0], alvo[1], t], { timeout: 6000 }).catch(() => {}); await sleep(120); }
    e = await ve(p, alvo); check(n + `no fim, ${total} sem repetir e sem botão`, e.n === total && e.rep === 0 && e.b === null, { ...e, tx: '' });
  };
  const digita = async (p, id, t) => { await p.fill('#' + id, ''); await p.type('#' + id, t, { delay: 25 }); };

  for (const W of [390, 360]) {
    for (const tema of ['claro', 'escuro']) {
      await parte(`listas${W}-${tema}`, async () => {
        const s = `${W}-${tema}`; let p = await abre(EU, [W, tema]); p.nome = `${W} ${tema}, `; const G = '#gsheet';
        await act(p, 'open-followers'); await p.waitForSelector('#folFollowing'); const cab = await p.evaluate(() => [...document.querySelectorAll('#gsheet .usec')].map((x) => x.textContent)); check(p.nome + 'cabeçalhos com o total, e não só o que já carregou', cab.join() === 'Pedidos (65),Seguidores (120),Seguindo (95)', cab);
        await lista(p, 'pedidos', [G, '.frow:has([data-act="approve"])', 'fol-requests', G], /follow-requests\?/, 65, { cap: 'pedidos-' + s });
        await lista(p, 'seguidores', [G, '.frow:has([data-act="remove"])', 'fol-followers', G], /follow-requests\?/, 119);
        await lista(p, 'seguindo', [G, '.frow:has([data-action="fol-unfollow"])', 'fol-following', G], /follow-requests\?/, 95); await fecha(p);
        await act(p, 'u-list', { id: EU.id, t: 'followers' }); await p.waitForSelector('.ulist'); await sleep(500); check(p.nome + 'seguidores do perfil: mostra o total', /120 seguidores/.test(await p.textContent(G))); await foto(p, 'seguidores-topo-' + s);
        await lista(p, 'seguidores do perfil', [G, '.ulrow', 'ulist', G], /\/followers/, 118, { cap: 'seguidores-' + s }); await fecha(p);
        await act(p, 'open-saved'); await lista(p, 'salvos', [G, '.svrow', 'saved', G], /\/api\/saved/, 74); await fecha(p);
        await act(p, 'open-blocked'); await lista(p, 'bloqueados', [G, '.frow', 'blocked', G], /\/api\/blocks/, 65); await fecha(p);
        await act(p, 'comm-open', { id: CO }); await p.waitForSelector('[data-action="comm-members"]'); await act(p, 'comm-members'); await lista(p, 'membros', [G, '.frow', 'commmem', G], /\/members/, 82); await fecha(p);
        /* quem deu raio: carrega sozinha ao chegar no fim; a internet cai e volta */
        const cai = (r) => (/before=/.test(r.request().url()) ? r.abort() : r.continue()); await p.route(/\/likers/, cai); await act(p, 'likers', { id: P1 }); await p.waitForSelector('#qrlist .qrrow'); await p.evaluate(() => { const g = document.getElementById('gsheet'); g.scrollTop = g.scrollHeight; }); await sleep(900);
        let e = await ve(p, [G, '.qrrow', 'likers', G]); check(p.nome + 'quem deu raio: sem internet no meio da lista, "Tentar de novo" (não corta em silêncio)', e.n === PAG && e.b === 'Tentar de novo', { ...e, tx: '' }); await p.unroute(/\/likers/, cai);
        if (e.b) await act(p, 'ver-mais', { k: 'likers' }); for (let i = 0; i < 8; i++) { await sleep(450); await p.evaluate(() => { const g = document.getElementById('gsheet'); g.scrollTop = g.scrollHeight; }); } e = await ve(p, [G, '.qrrow', 'likers', G]); check(p.nome + 'quem deu raio: chega ao fim com todos, sem repetir', e.n === 74 && e.rep === 0 && !e.b, { ...e, tx: '' }); await fecha(p);
        check(p.nome + 'sem erro de JavaScript', !p.erros.length, p.erros); await p.context().close();
        /* pouca gente: nada de "Ver mais" */
        p = await abre(PO, [W, tema]); let tem = []; for (const [a, d] of [['open-followers', {}], ['u-list', { id: PO.id, t: 'followers' }], ['open-saved', {}], ['open-blocked', {}], ['likers', { id: P2 }], ['open-comments', { id: P2 }]]) { await act(p, a, d); await sleep(900); if (await p.$('[data-action="ver-mais"]')) tem.push(a); await fecha(p); }
        check(`${W} ${tema}, listas pequenas não mostram "Ver mais"`, !tem.length, tem); await p.context().close();
      });
      await parte(`conversa${W}-${tema}`, async () => {
        const s = `${W}-${tema}`, p = await abre(EU, [W, tema]); p.nome = `${W} ${tema}, `;
        /* comentários: janela do feed e post aberto */
        await p.waitForSelector(`article.post[data-pid="${P1}"]`, { timeout: 9000 }).catch(() => {});
        await act(p, 'open-comments', { id: P1 }); await lista(p, 'comentários', ['#clist', '.cmt:not(.rep)', 'com:' + P1, '#clist'], /\/comments\?/, 149, { rot: 'Ver mais comentários', cap: 'comentarios-' + s });
        await act(p, 'toggle-replies', { id: uid('c', 95) }); await sleep(200); check(p.nome + 'comentários: a resposta continua dentro do comentário dela', await p.evaluate((id) => { const c = document.querySelector(`#clist [data-cid="${id}"]`); return !!c && /Resposta de teste 6/.test((c.nextElementSibling || {}).textContent || ''); }, uid('c', 95))); await fecha(p);
        await p.evaluate((id) => { const a = document.querySelector(`article.post[data-pid="${id}"]`); return a && a.scrollIntoView(); }, P1);
        await act(p, 'saved-open', { id: P1 }); await lista(p, 'post aberto', ['#pvbody', '.cmt:not(.rep)', 'com:' + P1, '#pvbody'], /\/comments\?/, 149, { rot: 'Ver mais comentários' }); await fecha(p);
        /* enviar perfil */
        await act(p, 'share-profile', { id: AM.id, name: 'Amiga Exemplo' }); await p.waitForSelector('#sharelist .chrow'); await foto(p, 'enviar-perfil-' + s); const L = ['#sharelist', '.chrow', 'shareto', '#gsheet']; let e = await ve(p, L); check(p.nome + 'enviar perfil: 30 pessoas, quem você segue e conversa primeiro, campo de busca e "Ver mais"', e.n >= PAG - 1 && e.b === 'Ver mais' && /^Quem você segue e conversa/.test(e.tx.trim()) && !!(await p.$('#qdBusca')), { ...e, tx: e.tx.slice(0, 80) });
        const n1 = e.n; if (e.b) { await act(p, 'ver-mais', { k: 'shareto' }); await sleep(900); e = await ve(p, L); check(p.nome + 'enviar perfil: "Ver mais" traz os seguintes sem repetir', e.n === n1 + PAG && e.rep === 0, { ...e, tx: '' }); }
        if (await p.$('#qdBusca')) {
          await digita(p, 'qdBusca', 'zimbro'); await p.waitForFunction(() => /Zuzu Zimbro Final/.test(document.getElementById('sharelist').innerText), null, { timeout: 5000 }).catch(() => {}); await sleep(300); e = await ve(p, ['#sharelist', '.chrow', '', '#gsheet']); check(p.nome + 'enviar perfil: a busca acha quem está no fim do alfabeto', e.n >= 1 && /Zuzu Zimbro Final 001/.test(e.tx) && !/Seguindo Teste/.test(e.tx), e.tx.slice(0, 200)); await foto(p, 'enviar-perfil-busca-' + s);
          const cai = (r) => r.abort(); await p.route(/chats\/people/, cai); await digita(p, 'qdBusca', 'zuzu final'); await sleep(900); e = await ve(p, ['#sharelist', '.chrow', '', '#gsheet']); check(p.nome + 'enviar perfil: busca sem internet mostra "Tentar de novo"', e.b === 'Tentar de novo', { ...e, tx: '' }); await p.unroute(/chats\/people/, cai);
          await digita(p, 'qdBusca', 'xyzw nada'); await sleep(1100); check(p.nome + 'enviar perfil: ninguém com o nome', /Ninguém com esse nome/.test(await p.textContent('#sharelist')));
          await digita(p, 'qdBusca', 'seguidor teste'); await sleep(1300); e = await ve(p, ['#sharelist', '.chrow', 'shareto-q', '#gsheet']); check(p.nome + 'enviar perfil: busca com muita gente também tem "Ver mais"', e.b === 'Ver mais' && e.n >= 20, { ...e, tx: '' });
          await digita(p, 'qdBusca', 'teste 002'); const alvo = `#sharelist [data-id="${uid('s', 2)}"]`; await p.waitForSelector(alvo).catch(() => {}); await p.click(alvo).catch(() => {});
          check(p.nome + 'enviar perfil: envia para quem a busca achou', await p.waitForFunction(() => /Perfil enviado/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 6000 }).then(() => true, () => false), await p.textContent('#toast').catch(() => ''));
          poe(`DELETE FROM messages WHERE conv_id IN (SELECT id FROM convs WHERE '${uid('s', 2)}' IN (user_a, user_b))`); poe(`DELETE FROM convs WHERE '${uid('s', 2)}' IN (user_a, user_b)`); grava();
        }
        await fecha(p);
        /* publicação para pessoas (grade): só quem conheço, com páginas e busca */
        await act(p, 'cpt-fwd', { id: P1 }); await p.waitForSelector('#shgrade .shp:not(.esq)').catch(() => {}); await sleep(300); const S = ['#shgrade', '.shp', 'shareto', '#shgrade']; e = await ve(p, S); check(p.nome + 'enviar publicação: grade com "Ver mais"', e.n >= PAG - 1 && e.b === 'Ver mais', { ...e, tx: '' }); if (e.b) { const g = e.n; await act(p, 'ver-mais', { k: 'shareto' }); await sleep(900); e = await ve(p, S); check(p.nome + 'enviar publicação: página seguinte sem repetir', e.n === g + PAG && e.rep === 0, { ...e, tx: '' }); }
        await digita(p, 'shBusca', 'teste 002'); await sleep(1200); e = await ve(p, S); check(p.nome + 'enviar publicação: a busca acha seguidor antigo que ainda não carregou', /Seguidor Teste 002/.test(e.tx), e.tx.slice(0, 200)); await fecha(p);
        /* mensagem nova */
        await act(p, 'open-inbox'); await sleep(500); await act(p, 'chat-new'); await p.waitForSelector('#chlist [data-action="chat-start"]'); const M = ['#chlist', '.chrow', 'chnova', '#chlist']; e = await ve(p, M); check(p.nome + 'mensagem nova: 30 pessoas e "Ver mais"', e.n === PAG && e.b === 'Ver mais', { ...e, tx: '' });
        await digita(p, 'chq', 'zimbro'); await sleep(1100); e = await ve(p, M); check(p.nome + 'mensagem nova: a busca acha quem está no fim do alfabeto', /Zuzu Zimbro Final/.test(e.tx), e.tx.slice(0, 160)); await foto(p, 'mensagem-nova-busca-' + s); await fecha(p);
        check(p.nome + 'sem erro de JavaScript', !p.erros.length, p.erros); await p.context().close();
      });
    }
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falhas`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
