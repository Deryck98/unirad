// Roteiro: pres
// O que testa: Presença online: começa desligada, interruptor no perfil, quem vê quem. Usa o banco LOCAL.
// Como rodar (na pasta do repositório, com o banco local já migrado):
//   1) npx wrangler d1 migrations apply unirad-db --local
//   2) npx wrangler dev --port 8787 --ip 127.0.0.1 --test-scheduled   (deixe rodando)
//   3) noutro terminal: node testes/roteiros/pres.cjs
// Resultado na última linha: "N OK, M falhas". Só usa o servidor e o banco LOCAIS, nunca a produção.
// Capturas de tela vão para a pasta temporária do sistema (unirad-roteiros/capturas).
const { chromium } = require('playwright');
const { RAIZ, CAPTURAS, fotos } = require('./_comum.cjs');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787', S = CAPTURAS;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: RAIZ, stdio: 'ignore' });
(async () => {
  const br = await chromium.launch();
  const stamp = Date.now();
  const mkApi = async () => { const c = await br.newContext(); const p = await c.newPage(); await p.goto(B + '/api/health'); return p; };
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  /* sorteia outro CRTR se já existir no banco local (409) */
  const signup = async (pg, name) => { for (let i = 0; i < 5; i++) { const r = await api(pg, 'POST', '/api/signup', { name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) return r.d.user; if (r.s !== 409) throw new Error('cadastro de teste falhou (' + r.s + ')'); } throw new Error('CRTR repetido 5 vezes'); };

  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await pg.goto(B + '/api/health');
  const uA = await signup(pg, 'Ana Presenca Lima');
  const P = {}; const U = {};
  for (const [k, n] of [['b', 'Bruno Presenca Alves'], ['r', 'Rita Publica Santos'], ['p', 'Paula Privada Gomes'], ['q', 'Quim Privado Faria'], ['k', 'Kleber Bloqueia Dias'], ['x', 'Xavier Bloqueado Reis'], ['o', 'Olga Desligada Melo']]) { P[k] = await mkApi(); U[k] = await signup(P[k], n); }
  check('padrão: presença começa desligada', (await api(pg, 'GET', '/api/me')).d.user.presence === false && (await api(P.b, 'GET', '/api/me')).d.user.presence === false);
  /* todos menos Olga ligam; Ana liga depois, pela tela */
  for (const k of ['b', 'r', 'p', 'q', 'k', 'x']) await api(P[k], 'PATCH', '/api/me', { presence: true });
  await api(P.p, 'PATCH', '/api/me', { private: true }); await api(P.q, 'PATCH', '/api/me', { private: true });
  /* Ana segue Bruno (público) e Quim (privado, aprovado); não segue Rita nem Paula */
  await api(pg, 'POST', `/api/users/${U.b.id}/follow`); await api(pg, 'POST', `/api/users/${U.q.id}/follow`);
  await api(P.q, 'POST', `/api/follow-requests/${uA.id}`, { action: 'approve' });
  /* conversas com todos */
  const C = {};
  for (const k of Object.keys(P)) { C[k] = (await api(P[k], 'POST', '/api/chats', { userId: uA.id })).d.id; await api(P[k], 'POST', `/api/chats/${C[k]}/messages`, { text: `Oi Ana, aqui é ${U[k].name}` }); }
  await api(pg, 'POST', `/api/chats/${C.x}/messages`, { text: 'oi' });
  /* bloqueios: Kleber bloqueia Ana; Ana bloqueia Xavier */
  await api(P.k, 'POST', `/api/chats/${C.k}/block`); await api(pg, 'POST', `/api/chats/${C.x}/block`);

  const inbox = async (p) => Object.fromEntries((await api(p, 'GET', '/api/chats')).d.chats.map((c) => [c.other.id, c.other.presence]));
  let ib = await inbox(pg);
  check('Ana desligada: não vê a presença de ninguém', Object.values(ib).every((v) => !v), JSON.stringify(ib));
  const bView0 = await inbox(P.b);
  check('Ana desligada: Bruno não vê a da Ana', !bView0[uA.id]);

  /* ---- Ana liga pelo interruptor (tela) ---- */
  await pg.goto(B + '/'); await pg.waitForSelector('main.feed', { timeout: 15000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
  await pg.click('nav.nav [data-t="perfil"]'); await pg.waitForTimeout(700);
  const sw = await pg.$('input[data-action="toggle-presence"]');
  check('interruptor "Mostrar quando estou online" existe e vem desligado', !!sw && !(await sw.isChecked()) && /Mostrar quando estou online/.test(await pg.evaluate(() => document.body.innerText)));
  await sw.scrollIntoViewIfNeeded(); await pg.screenshot({ path: S + 'pr-switch.png' });
  await sw.evaluate((e) => e.click()); await pg.waitForTimeout(900);
  check('ligar pelo interruptor grava no servidor', (await api(pg, 'GET', '/api/me')).d.user.presence === true);

  ib = await inbox(pg);
  check('online: Bruno aparece "online"', ib[U.b.id] && ib[U.b.id].on === true, JSON.stringify(ib[U.b.id]));
  check('público com conversa (Rita) aparece na lista', ib[U.r.id] && ib[U.r.id].on === true);
  check('perfil privado que Ana não segue (Paula): nada', !ib[U.p.id]);
  check('perfil privado que Ana segue (Quim): aparece', ib[U.q.id] && ib[U.q.id].on === true);
  check('bloqueio (Kleber bloqueou Ana): nada', !ib[U.k.id]);
  check('bloqueio (Ana bloqueou Xavier): nada', !ib[U.x.id]);
  check('quem não ligou (Olga): nada', !ib[U.o.id]);
  const vk = await inbox(P.k), vx = await inbox(P.x), vp = await inbox(P.p), vo = await inbox(P.o);
  check('bloqueio nos dois sentidos: Kleber e Xavier não veem a Ana', !vk[uA.id] && !vx[uA.id]);
  check('Paula (privada) vê a Ana (Ana é pública e tem conversa)', vp[uA.id] && vp[uA.id].on === true);
  check('Olga (desligada) não vê a Ana', !vo[uA.id]);

  /* conversa aberta */
  const cvB = await api(pg, 'GET', `/api/chats/${C.b}`), cvP = await api(pg, 'GET', `/api/chats/${C.p}`), cvK = await api(pg, 'GET', `/api/chats/${C.k}`);
  check('conversa: presença do Bruno', cvB.d.other.presence && cvB.d.other.presence.on);
  check('conversa: Paula privada sem presença; Kleber bloqueou sem presença', !cvP.d.other.presence && !cvK.d.other.presence);
  /* perfil: só de quem eu sigo */
  const prB = (await api(pg, 'GET', `/api/users/${U.b.id}`)).d.user, prR = (await api(pg, 'GET', `/api/users/${U.r.id}`)).d.user, prP = (await api(pg, 'GET', `/api/users/${U.p.id}`)).d.user, prQ = (await api(pg, 'GET', `/api/users/${U.q.id}`)).d.user;
  check('perfil: Bruno (sigo) mostra', prB.presence && prB.presence.on);
  check('perfil: Rita (não sigo) não mostra', !prR.presence);
  check('perfil: Paula privada não mostra nem dados', !prP.presence && prP.restricted);
  check('perfil: Quim privado que sigo mostra', prQ.presence && prQ.presence.on);
  check('meu próprio perfil não traz presença', !(await api(pg, 'GET', `/api/users/${uA.id}`)).d.user.presence);

  /* tempos arredondados */
  const setSeen = (k, ms) => sql(`UPDATE users SET last_seen = ${Date.now() - ms} WHERE id = '${U[k].id}'`);
  setSeen('b', 17 * 60000); ib = await inbox(pg);
  check('17 min → "há 15 min" (arredondado)', ib[U.b.id] && ib[U.b.id].min === 15, JSON.stringify(ib[U.b.id]));
  setSeen('b', 3.5 * 3600000); ib = await inbox(pg);
  check('3 h 30 → "há 3 h"', ib[U.b.id] && ib[U.b.id].h === 3, JSON.stringify(ib[U.b.id]));
  setSeen('b', 25 * 3600000); ib = await inbox(pg);
  check('mais de 24 h → nada', !ib[U.b.id]);
  check('servidor não manda horário exato (last_seen) em lugar nenhum', !JSON.stringify(await api(pg, 'GET', '/api/chats')).includes('last_seen') && !JSON.stringify(cvB.d).includes('last_seen'));

  /* anônimo: nada de presença ligado a conteúdo anônimo */
  const anonP = (await api(P.b, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Anônimo ${stamp}` })).d.id;
  await api(P.b, 'POST', `/api/posts/${anonP}/comments`, { text: 'comentário anônimo', anon: true });
  const feed = JSON.stringify((await api(pg, 'GET', '/api/posts?scope=brasil')).d);
  const one = JSON.stringify((await api(pg, 'GET', `/api/posts?one=${anonP}`)).d);
  const st = JSON.stringify((await api(pg, 'GET', '/api/stories')).d);
  check('anônimo: feed, post aberto e status sem presença nem quem está por trás', !/presence|last_seen/.test(feed + one + st) && !one.includes(U.b.id), `${one.length}`);
  /* volta Bruno online (ele usa o app) */
  sql(`UPDATE users SET last_seen = 0 WHERE id = '${U.b.id}'`); await api(P.b, 'GET', '/api/me');
  check('usar o app atualiza para "online"', (await inbox(pg))[U.b.id].on === true);

  /* ---- tela: lista, conversa e perfil ---- */
  setSeen('r', 17 * 60000);
  await pg.goto(B + '/'); await pg.waitForSelector('main.feed'); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
  await pg.click('[data-action="open-inbox"]:visible'); await pg.waitForSelector('.chrow[data-action="chat-open"]'); await pg.waitForTimeout(800);
  const rowB = await pg.$(`.chrow[data-uid="${U.b.id}"]`), rowR = await pg.$(`.chrow[data-uid="${U.r.id}"]`), rowP = await pg.$(`.chrow[data-uid="${U.p.id}"]`);
  check('lista: bolinha verde do Bruno', !!(await rowB.$('.prdot.on')));
  check('lista: Rita com bolinha apagada (há 15 min)', !!(await rowR.$('.prdot')) && !(await rowR.$('.prdot.on')));
  check('lista: Paula privada sem bolinha', !(await rowP.$('.prdot')));
  await pg.screenshot({ path: S + 'pr-inbox.png' });
  await rowB.click(); await pg.waitForSelector('.chat .chwho'); await pg.waitForTimeout(600);
  check('conversa: "Online agora" no topo', /Online agora/.test(await pg.$eval('.chat .chwho', (e) => e.textContent)) && !!(await pg.$('.chat .chwho .prdot.on')));
  await pg.screenshot({ path: S + 'pr-chat.png' });
  /* Bruno sai: em até ~4 s a conversa atualiza sozinha */
  setSeen('b', 40 * 60000); await pg.waitForTimeout(5500);
  check('conversa atualiza sozinha para "Ativo há 40 min"', /Ativo há 40 min/.test(await pg.$eval('.chat .chwho', (e) => e.textContent)), await pg.$eval('.chat .chwho', (e) => e.textContent));
  await pg.click('.chat .chwho'); await pg.waitForSelector('.upres', { timeout: 6000 }).catch(() => {});
  check('perfil de quem sigo: "Ativo há 40 min"', /Ativo há 40 min/.test(await pg.$eval('.upres', (e) => e.textContent).catch(() => '')));
  await pg.screenshot({ path: S + 'pr-perfil.png' });

  /* desligar: some dos dois lados */
  await api(pg, 'PATCH', '/api/me', { presence: false });
  check('Ana desliga: não vê ninguém', Object.values(await inbox(pg)).every((v) => !v));
  check('Ana desliga: Bruno não vê a Ana', !(await inbox(P.b))[uA.id]);

  /* notebook 1280 */
  await api(pg, 'PATCH', '/api/me', { presence: true });
  const ctx2 = await br.newContext({ viewport: { width: 1280, height: 800 }, storageState: await ctx.storageState() });
  const p2 = await ctx2.newPage(); await p2.goto(B + '/?go=chat:' + C.b); await p2.waitForSelector('.chat .chwho', { timeout: 15000 }); await p2.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await p2.waitForTimeout(600);
  check('notebook: presença aparece na conversa', !!(await p2.$('.chat .chwho .prdot')));
  await p2.screenshot({ path: S + 'pr-desk.png' });

  check('sem erros de script', errs.length === 0, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
