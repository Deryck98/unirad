/* Etapa 3 (chat): conversa aberta pergunta só "mudou algo?", lista de conversas numa consulta,
   mensagens antigas (acima das 150 últimas) e bloqueio nos cartões de perfil/post/status.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/chat-leve.cjs */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const su = async (f) => { for (let i = 0; i < 5; i++) { const r = await f(); if (r.s === 201) return r; if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d || '')}`); } throw new Error('cadastro de teste falhou: CRTR repetido 5 vezes'); };
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { stdio: 'pipe' });
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const tag = String(stamp).slice(-6).replace(/\d/g, (d) => 'abcdefghij'[d]);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch {} return { s: r.status, d, len: t.length }; }, { m, u, b });
  const mk = async (name) => { const c = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); const pg = await c.newPage(); await pg.goto(B + '/api/health'); const u = (await su(() => api(pg, 'POST', '/api/signup', { idade: true, name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }))).d.user; return { pg, u, c }; };
  const A = await mk(`Ana Chat ${tag}`), Bo = await mk(`Bruno Chat ${tag}`), C = await mk(`Carla Chat ${tag}`);
  /* desde os pedidos de mensagem, quem não se segue manda só um pedido: aqui as três contas se seguem (conversa normal) */
  { const ids = [A.u.id, Bo.u.id, C.u.id], v = []; for (const x of ids) for (const y of ids) if (x !== y) v.push(`('${x}','${y}',${Date.now()},'ok')`); sql(`INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ${v.join(',')}`); }
  const cab = (await api(A.pg, 'POST', '/api/chats', { userId: Bo.u.id })).d.id;

  /* 1) nada mudou: a checagem a cada 4 s devolve só o carimbo, sem mensagens */
  for (let i = 0; i < 3; i++) await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { text: `oi ${i} ` + 'x'.repeat(200) });
  const f1 = await api(Bo.pg, 'GET', `/api/chats/${cab}`);
  check('abrir a conversa traz as mensagens e um carimbo', f1.s === 200 && f1.d.messages.length === 3 && !!f1.d.v, `v=${f1.d && f1.d.v}`);
  const f2 = await api(Bo.pg, 'GET', `/api/chats/${cab}?v=${encodeURIComponent((f1.d && f1.d.v) || 'x')}`);
  check('sem novidade: resposta "nada mudou", sem mensagens', f2.s === 200 && f2.d.same === true && !f2.d.messages, `${f2.len} bytes (completa: ${f1.len})`);
  check('resposta "nada mudou" é pequena (< 600 bytes)', f2.len < 600, `${f2.len} bytes`);
  /* cada tipo de mudança troca o carimbo */
  const vNow = async () => (await api(Bo.pg, 'GET', `/api/chats/${cab}?peek=1`)).d.v;
  let v0 = await vNow();
  const s4 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { text: 'nova' });
  let v1 = await vNow(); check('mensagem nova muda o carimbo', v1 && v1 !== v0);
  await api(Bo.pg, 'POST', `/api/chats/${cab}/messages/${s4.d.id}/react`, { emoji: '👍' });
  let v2 = await vNow(); check('reação muda o carimbo', v2 !== v1);
  await api(Bo.pg, 'POST', `/api/chats/${cab}/messages/${s4.d.id}/react`, { emoji: '' });
  let v3 = await vNow(); check('tirar a reação muda o carimbo', v3 !== v2);
  await new Promise((r) => setTimeout(r, 5));
  await api(A.pg, 'PATCH', `/api/chats/${cab}/messages/${s4.d.id}`, { text: 'nova editada' });
  let v4 = await vNow(); check('editar muda o carimbo', v4 !== v3);
  await new Promise((r) => setTimeout(r, 5));
  await api(A.pg, 'DELETE', `/api/chats/${cab}/messages/${s4.d.id}`);
  let v5 = await vNow(); check('apagar muda o carimbo', v5 !== v4);
  /* "visto": checagem com carimbo igual ainda marca como lida quando chega algo novo */
  const s5 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { text: 'você viu?' });
  const before = (await api(Bo.pg, 'GET', '/api/chats')).d.chats.find((x) => x.id === cab);
  check('Bruno tem 1 não lida antes de abrir', before && before.unread === 1, before && before.unread);
  await api(Bo.pg, 'GET', `/api/chats/${cab}?v=${encodeURIComponent(v5)}`);
  const after = (await api(Bo.pg, 'GET', '/api/chats')).d.chats.find((x) => x.id === cab);
  check('depois da checagem, 0 não lidas', after && after.unread === 0, after && after.unread);
  const av = await api(A.pg, 'GET', `/api/chats/${cab}?peek=1`);
  check('Ana vê "visto" na última mensagem', av.d.otherRead >= s5.d.t, `${av.d.otherRead} >= ${s5.d.t}`);

  /* 2) lista de conversas: mesmos dados de antes (última mensagem, não lidas, bloqueio, silenciar) */
  const cac = (await api(A.pg, 'POST', '/api/chats', { userId: C.u.id })).d.id;
  await api(C.pg, 'POST', `/api/chats/${cac}/messages`, { text: 'olá Ana' });
  await api(C.pg, 'POST', `/api/chats/${cac}/messages`, { text: 'tudo bem?' });
  await api(A.pg, 'POST', `/api/chats/${cac}/mute`);
  const L = (await api(A.pg, 'GET', '/api/chats')).d;
  const lc = L.chats.find((x) => x.id === cac), lb = L.chats.find((x) => x.id === cab);
  check('lista: ordem pela mais recente', L.chats[0].id === cac);
  check('lista: última mensagem e quem mandou', lc && lc.last.text === 'tudo bem?' && lc.last.mine === false && lb.last.text === 'você viu?' && lb.last.mine === true);
  check('lista: não lidas e silenciada', lc.unread === 2 && lc.muted === true && lb.unread === 0 && lb.muted === false, `${lc.unread} ${lc.muted}`);
  check('lista: nome da outra pessoa e total', lc.other.name === C.u.name && L.unread >= 2);

  /* 3) mensagens antigas: 160 mensagens, abre com 150 e busca as 10 mais antigas sem pular nem repetir */
  const cbc = (await api(Bo.pg, 'POST', '/api/chats', { userId: C.u.id })).d.id;
  const base = stamp - 1000000, vals = [], hx = (stamp % 0xffffffff).toString(16).padStart(8, '0');
  /* duas mensagens por milissegundo: testa o desempate na virada da página */
  for (let i = 0; i < 160; i++) vals.push(`('${hx}-0000-4000-8000-${String(i).padStart(12, '0')}', '${cbc}', '${i % 2 ? C.u.id : Bo.u.id}', 'm${i}', ${base + Math.floor(i / 2)})`);
  sql(`INSERT INTO messages (id, conv_id, sender_id, text, created_at) VALUES ${vals.join(',')}`);
  const o0 = await api(Bo.pg, 'GET', `/api/chats/${cbc}?peek=1`);
  check('chat econômico: abrir traz só as 30 mais novas', o0.d.messages.length === 30 && o0.d.more === true, `${o0.d.messages.length}`);
  const o1 = await api(Bo.pg, 'GET', `/api/chats/${cbc}?n=150`);
  check('pedindo 150 (página maior), traz as 150 mais novas e avisa que há mais', o1.d.messages.length === 150 && o1.d.more === true, `${o1.d.messages.length} more=${o1.d.more}`);
  const o2 = await api(Bo.pg, 'GET', `/api/chats/${cbc}?peek=1&before=${o1.d.messages[0].id}`);
  const all = (o2.d.messages || []).concat(o1.d.messages).map((m) => m.text);
  check('"anteriores" traz as 10 que faltavam e avisa que acabou', o2.s === 200 && (o2.d.messages || []).length === 10 && o2.d.more === false, `${(o2.d.messages || []).length} more=${o2.d.more}`);
  check('160 mensagens, na ordem, sem pular nem repetir (inclusive no mesmo milissegundo)', all.length === 160 && all.every((t, i) => t === 'm' + i), all.slice(0, 3).join(','));

  /* 4) bloqueio nos cartões: Ana manda para Bruno o perfil, um post e um status da Carla; depois Carla bloqueia Bruno */
  const post = await api(C.pg, 'POST', '/api/posts', { cat: 'geral', text: 'Post da Carla para compartilhar ' + tag, anon: false });
  const st = await api(C.pg, 'POST', '/api/stories', { text: 'Status da Carla ' + tag, bg: 0 });
  const r1 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { kind: 'profile', ref: C.u.id });
  const r2 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { kind: 'post', ref: post.d && post.d.id });
  const r3 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { kind: 'story', ref: st.d && (st.d.id || (st.d.story && st.d.story.id)) });
  check('cartões enviados', r1.s === 201 && r2.s === 201 && r3.s === 201, `${r1.s} ${r2.s} ${r3.s} ${JSON.stringify(st.d).slice(0, 80)}`);
  const cards = async () => { const m = (await api(Bo.pg, 'GET', `/api/chats/${cab}?peek=1`)).d.messages; return { p: (m.find((x) => x.card) || {}).card, po: (m.find((x) => x.post) || {}).post, s: (m.find((x) => x.story) || {}).story }; };
  let k = await cards();
  check('sem bloqueio: Bruno vê os 3 cartões', k.p && !k.p.gone && k.po && !k.po.gone && k.s && !k.s.gone);
  const ccb = (await api(C.pg, 'POST', '/api/chats', { userId: Bo.u.id })).d.id;
  await api(C.pg, 'POST', `/api/chats/${ccb}/block`);
  k = await cards();
  check('Carla bloqueou Bruno: cartão de perfil some', k.p && k.p.gone === true, String(JSON.stringify(k.p)).slice(0, 80));
  check('Carla bloqueou Bruno: cartão do post some', k.po && k.po.gone === true, String(JSON.stringify(k.po)).slice(0, 80));
  check('Carla bloqueou Bruno: cartão do status some', k.s && k.s.gone === true, String(JSON.stringify(k.s)).slice(0, 80));
  const ka = await api(A.pg, 'GET', `/api/chats/${cab}?peek=1`);
  check('Ana (sem bloqueio) continua vendo os cartões', ka.d.messages.some((x) => x.card && !x.card.gone) && ka.d.messages.some((x) => x.post && !x.post.gone));
  const anon = await api(C.pg, 'POST', '/api/posts', { cat: 'geral', text: 'Post anônimo da Carla ' + tag, anon: true });
  await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { kind: 'post', ref: anon.d && anon.d.id });
  const kn = (await api(Bo.pg, 'GET', `/api/chats/${cab}?peek=1`)).d.messages.filter((x) => x.post).pop();
  check('post anônimo continua aparecendo (não revela quem escreveu)', kn && kn.post && !kn.post.gone, String(JSON.stringify(kn && kn.post)).slice(0, 80));
  const r4 = await api(Bo.pg, 'POST', `/api/chats/${cab}/messages`, { kind: 'profile', ref: C.u.id });
  const r5 = await api(Bo.pg, 'POST', `/api/chats/${cab}/messages`, { kind: 'post', ref: post.d && post.d.id });
  check('Bruno não consegue enviar perfil/post de quem o bloqueou', r4.s === 400 && r5.s === 400, `${r4.s} ${r5.s}`);

  /* 5) na tela: abre com 30; ao rolar para cima, as antigas vêm sozinhas (50 por vez) e a leitura fica no lugar */
  await Bo.pg.goto(B + `/?go=chat:${cbc}`); await Bo.pg.waitForSelector('#chmsgs .bub', { timeout: 15000 }).catch(() => {}); await Bo.pg.waitForTimeout(800);
  const n0 = await Bo.pg.$$eval('#chmsgs .bub', (x) => x.length);
  check('tela: abre com as 30 mais novas e o botão "Ver mensagens anteriores"', n0 === 30 && !!(await Bo.pg.$('.chmore button')), n0);
  const top0 = await Bo.pg.evaluate(() => { const b = document.querySelector('#chmsgs'); b.scrollTop = 0; const e = [...b.querySelectorAll('.bub .bt')].find((x) => x.textContent === 'm130'); return e.getBoundingClientRect().top; });
  await Bo.pg.waitForTimeout(1800);
  const n1 = await Bo.pg.$$eval('#chmsgs .bub', (x) => x.length);
  const top1 = await Bo.pg.evaluate(() => { const e = [...document.querySelectorAll('#chmsgs .bub .bt')].find((x) => x.textContent === 'm130'); return e.getBoundingClientRect().top; });
  check('tela: rolar até o topo traz mais 50 sozinho', n1 === 80, `${n0} → ${n1}`);
  check('tela: a mensagem que estava lendo fica no mesmo lugar', Math.abs(top1 - top0) < 30, `${Math.round(top0)} → ${Math.round(top1)}`);
  for (let i = 0; i < 3; i++) { await Bo.pg.$eval('#chmsgs', (b) => { b.scrollTop = 0; }); await Bo.pg.waitForTimeout(1500); }
  const n2 = await Bo.pg.$$eval('#chmsgs .bub', (x) => x.length);
  const ordem = await Bo.pg.$$eval('#chmsgs .bub .bt', (x) => x.map((e) => e.textContent));
  check('tela: as 160, na ordem, e o botão some', n2 === 160 && ordem.every((t, i) => t === 'm' + i) && !(await Bo.pg.$('.chmore button')), `${n2}`);
  await Bo.pg.waitForTimeout(9000);
  check('tela: as antigas continuam depois das checagens automáticas', (await Bo.pg.$$eval('#chmsgs .bub', (x) => x.length)) === 160);
  /* 6) dados e leituras por hora com a conversa aberta, nada mudando: "tem novidade?" no ritmo 4/8/15/30/60 s (~82 por hora)
     + conferência do carimbo a cada 5 min (12 por hora) */
  const lq = (await api(Bo.pg, 'GET', `/api/chats/${cbc}?q=1`)), ls = await api(Bo.pg, 'GET', `/api/chats/${cbc}?v=${encodeURIComponent(o1.d.v || 'x')}&n=150`);
  check('"tem novidade?" é uma resposta mínima (< 150 bytes), sem mensagens', lq.d.q === 1 && !lq.d.messages && lq.len < 150, `${lq.len} bytes`);
  const bytes = lq.len * 82 + ls.len * 12;
  check('conversa aberta 1 hora sem novidade: menos de 0,05 MB', bytes < 50000, `${(bytes / 1e6).toFixed(3)} MB/h (antes desta mudança: ${(ls.len * 900 / 1e6).toFixed(2)} MB/h)`);
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
