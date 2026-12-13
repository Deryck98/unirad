// Roteiro: feed60-longo
// O que testa: Feed: rolagem infinita sem repetir post, volta sem esqueleto, post pendente/falho, offline e chat.
// Como rodar (na pasta do repositório, com o banco local já migrado):
//   1) npx wrangler d1 migrations apply unirad-db --local
//   2) npx wrangler dev --port 8787 --ip 127.0.0.1 --test-scheduled   (deixe rodando)
//   3) noutro terminal: node testes/roteiros/feed60-longo.cjs
// Resultado na última linha: "N OK, M falhas". Só usa o servidor e o banco LOCAIS, nunca a produção.
// Capturas de tela vão para a pasta temporária do sistema (unirad-roteiros/capturas).
const { chromium } = require('playwright');
const { RAIZ, CAPTURAS, fotos } = require('./_comum.cjs');
const B = 'http://127.0.0.1:8787', S = CAPTURAS;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch();
  const stamp = Date.now();
  const mkApi = async () => { const c = await br.newContext(); const p = await c.newPage(); await p.goto(B + '/api/health'); return p; };
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  /* sorteia outro CRTR se já existir no banco local (409) */
  const signup = async (pg, name) => { for (let i = 0; i < 5; i++) { const r = await api(pg, 'POST', '/api/signup', { name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000 }); if (r.s === 201) return r.d.user; if (r.s !== 409) throw new Error('cadastro de teste falhou (' + r.s + ')'); } throw new Error('CRTR repetido 5 vezes'); };
  const Bp = await mkApi(), Cp = await mkApi();
  const uB = await signup(Bp, 'Bruna Teste Alves'), uC = await signup(Cp, 'Caio Teste Rocha');
  for (let i = 0; i < 17; i++) { await api(Bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post B${i} ${stamp}` }); await api(Cp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post C${i} ${stamp}` }); }

  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await pg.goto(B + '/api/health');
  const uA = await signup(pg, 'Ana Teste Lima');
  /* contador de pedidos */
  const reqs = []; pg.on('request', (r) => { if (r.url().includes('/api/')) reqs.push({ m: r.method(), u: r.url(), t: Date.now() }); });
  await pg.goto(B + '/'); await pg.waitForSelector('main.feed article.post');
  /* vê Brasil todo para ter muitos posts */
  const ids = () => pg.$$eval('main.feed article.post', (a) => a.map((x) => x.dataset.pid));
  const dupes = (l) => l.length - new Set(l).size;
  await pg.click('[data-action="view"][data-v="brasil"]').catch(() => {}); await pg.waitForTimeout(1500);
  let l0 = await ids(); check('feed carregou 20 posts', l0.length === 20, l0.length);
  check('sem botão "Ver mais publicações"', !(await pg.$('[data-action="load-more"]')));

  /* ---- 4. rolagem infinita ---- */
  const tapsBefore = reqs.length;
  for (let i = 0; i < 600 && (await pg.$("#feedmore")); i++) { await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await pg.waitForTimeout(700); }
  let l1 = await ids();
  check('4) rolagem infinita carregou mais sem tocar', l1.length > 30, l1.length);
  check('4) nenhum post repetido', dupes(l1) === 0, dupes(l1));
  check('4) fim: sem indicador de carregamento', !(await pg.$('#feedmore')));

  /* ---- 1. trocar de aba e voltar ---- */
  await pg.evaluate(() => window.scrollTo(0, 1800)); await pg.waitForTimeout(300);
  const y0 = await pg.evaluate(() => window.scrollY);
  await pg.click('nav.nav [data-t="perfil"]'); await pg.waitForTimeout(900);
  /* enquanto isso, B publica */
  const fr = await api(Bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Novo enquanto fora ${stamp}` });
  await pg.click('nav.nav [data-t="inicio"]');
  const skel = await pg.evaluate(() => !!document.querySelector('main.feed .loading, main.feed .skel, main.feed .sk'));
  await pg.waitForTimeout(60);
  const y1 = await pg.evaluate(() => window.scrollY), l2 = await ids();
  check('1) voltou sem esqueleto', !skel && l2.length === l1.length, `${l2.length} posts`);
  check('1) voltou no mesmo ponto', Math.abs(y1 - y0) < 5, `${y0} → ${y1}`);
  await pg.waitForSelector('#freshpill', { timeout: 5000 }).catch(() => {});
  const pillT = await pg.$eval('#freshpill', (b) => b.textContent).catch(() => '');
  check('1) botão de novidades aparece', /1 nova publicação/.test(pillT), pillT);
  await pg.screenshot({ path: S + 'f1-pill.png' });
  await pg.click('#freshpill'); await pg.waitForTimeout(900);
  const l3 = await ids(); const firstTxt = await pg.$eval('main.feed article.post .body', (e) => e.textContent);
  check('1) tocar no botão põe o novo no topo', l3[0] === fr.d.id && /Novo enquanto fora/.test(firstTxt));
  check('1) sem repetidos depois das novidades', dupes(l3) === 0 && l3.length === l2.length + 1, `${l3.length}`);
  check('1) foi para o topo', (await pg.evaluate(() => window.scrollY)) < 5);

  /* voltar com o botão voltar do celular */
  await pg.evaluate(() => window.scrollTo(0, 1200)); await pg.waitForTimeout(200);
  const y2 = await pg.evaluate(() => window.scrollY);
  await pg.click('nav.nav [data-t="direitos"]'); await pg.waitForTimeout(600);
  await pg.goBack(); await pg.waitForTimeout(400);
  check('1) botão voltar também volta no mesmo ponto', !!(await pg.$('nav.nav [data-t="inicio"].on')) && Math.abs((await pg.evaluate(() => window.scrollY)) - y2) < 5);

  /* ---- curtir continua funcionando ---- */
  await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(200);
  const lk = await pg.$('main.feed article.post .act[data-action="like"]');
  const pidL = await lk.evaluate((b) => b.dataset.id);
  await lk.click(); await pg.waitForTimeout(900);
  const liked = await pg.$eval(`main.feed .act[data-action="like"][data-id="${pidL}"]`, (b) => b.classList.contains('liked') && b.textContent.trim());
  check('curtir no feed funciona', !!liked, liked);
  /* curtir em outra aba e voltar: número atualizado */
  await pg.click('nav.nav [data-t="perfil"]'); await pg.waitForTimeout(500);
  await api(pg, 'POST', `/api/posts/${pidL}/like`); /* descurte "por fora" */
  await api(Cp, 'POST', `/api/posts/${l3[1]}/like`);
  await pg.click('nav.nav [data-t="inicio"]'); await pg.waitForTimeout(2000);
  const st = await pg.$eval(`main.feed .act[data-action="like"][data-id="${pidL}"]`, (b) => b.classList.contains('liked'));
  const n2 = await pg.$eval(`main.feed .act[data-action="like"][data-id="${l3[1]}"] span`, (b) => b.textContent);
  check('1) ao voltar, curtidas feitas fora são atualizadas', st === false && n2 === '1', `liked=${st} n=${n2}`);

  /* ---- 3. publicar ---- */
  const publish = async (txt) => { await pg.click('.navplus'); await pg.waitForSelector('form[data-form="post"] textarea'); await pg.fill('form[data-form="post"] textarea', txt); };
  const sub = () => pg.click('form[data-form="post"] [type="submit"]');
  const countText = async (t) => { const r = await api(pg, 'GET', `/api/search?q=${encodeURIComponent(t)}&type=posts`); return (r.d.posts || []).filter((p) => p.text === t).length; };
  await pg.click('[data-action="view"][data-v="mine"]'); await pg.waitForSelector('main.feed article.post'); await pg.waitForTimeout(1200);
  for (let i = 0; i < 3 && (await pg.$('#feedmore')); i++) { await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await pg.waitForTimeout(800); }
  const l3b = await ids(); console.log('     (minha região: ' + l3b.length + ' posts carregados)');
  await pg.evaluate(() => window.scrollTo(0, 900));
  const t1 = 'Publicado no teste um ' + stamp; await publish(t1);
  await pg.evaluate(() => { window.__sk = 0; const mo = new MutationObserver(() => { if (document.querySelector('main.feed .loading')) window.__sk++; }); mo.observe(document.body, { childList: true, subtree: true }); window.__mo = mo; });
  await sub(); await pg.waitForTimeout(1800); console.log('     erros:', errs.join(' | '), await pg.$eval('form[data-form="post"] .err', (e) => e.textContent).catch(() => '(sem form)')); await pg.screenshot({ path: S + 'dbg.png' });
  const l4 = await ids(); const top4 = await pg.$eval('main.feed article.post .body', (e) => e.textContent);
  check('3) post novo aparece no topo', top4 === t1, top4.slice(0, 40));
  check('3) sem esqueleto ao publicar', (await pg.evaluate(() => window.__sk)) === 0);
  check('3) feed não perdeu as páginas carregadas e sem repetidos', l4.length === l3b.length + 1 && dupes(l4) === 0, l4.length);
  check('3) animação de entrada no post novo', await pg.$eval('main.feed article.post', (e) => e.classList.contains('pnew')));
  await pg.screenshot({ path: S + 'f3-post.png' });

  /* publicar: resposta perdida (o servidor recebeu) e tentar de novo */
  const t2 = 'Publicado resposta perdida ' + stamp; await publish(t2);
  let lose = true; await pg.route('**/api/posts', async (r) => { if (r.request().method() === 'POST' && lose) { lose = false; await r.fetch(); return r.abort('internetdisconnected'); } return r.continue(); });
  await sub(); await pg.waitForTimeout(1200);
  const stillOpen = !!(await pg.$('form[data-form="post"]'));
  await sub(); await pg.waitForTimeout(1800); await pg.unroute('**/api/posts');
  check('3) resposta perdida + tentar de novo: 1 post só', stillOpen && (await countText(t2)) === 1, `${await countText(t2)}`);
  const l5 = await ids(); check('3) sem repetidos na tela', dupes(l5) === 0);
  /* sem internet e depois com internet */
  const t3 = 'Publicado sem internet ' + stamp; await publish(t3);
  await ctx.setOffline(true); await sub(); await pg.waitForTimeout(800);
  const errT = await pg.$eval('form[data-form="post"] .err, form[data-form="post"] [role="alert"]', (e) => e.textContent).catch(() => '');
  await ctx.setOffline(false); await sub(); await pg.waitForTimeout(1800);
  check('3) sem internet: avisa e depois publica 1 só', (await countText(t3)) === 1, `aviso="${errT}" n=${await countText(t3)}`);
  /* internet lenta e dois toques */
  const t4 = 'Publicado internet lenta ' + stamp; await publish(t4);
  await pg.route('**/api/posts', async (r) => { if (r.request().method() === 'POST') await sleep(2500); return r.continue(); });
  await sub(); await sub().catch(() => {}); await pg.waitForTimeout(4500); await pg.unroute('**/api/posts');
  check('3) internet lenta + dois toques: 1 só', (await countText(t4)) === 1, `${await countText(t4)}`);
  const l6 = await ids(); check('3) tela sem repetidos depois de tudo', dupes(l6) === 0, l6.length);

  /* ---- 5. comentários ---- */
  await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(300);
  const pidC = l6[3];
  const openC = async () => { await pg.click(`main.feed .act[data-action="open-comments"][data-id="${pidC}"]`); await pg.waitForSelector('#cin'); };
  const sendC = async (t) => { await pg.fill('#cin', t); await pg.click('.csend'); };
  const srvC = async (t) => { const r = await api(pg, 'GET', `/api/posts?one=${pidC}`); return r.d.posts[0].comments.filter((c) => c.text === t).length; };
  await openC();
  await pg.route('**/comments', async (r) => { if (r.request().method() === 'POST') await sleep(2500); return r.continue(); });
  const c1 = 'Comentário lento ' + stamp; await sendC(c1); await pg.waitForTimeout(200);
  const pend = await pg.$$eval('#clist .cmt.pend', (a) => a.length);
  check('5) comentário aparece na hora, clarinho', pend === 1 && (await pg.$eval('#cin', (i) => i.value)) === '');
  await pg.screenshot({ path: S + 'f5-pend.png' });
  await pg.waitForTimeout(3200); await pg.unroute('**/comments');
  check('5) depois de confirmar fica normal', (await pg.$$eval('#clist .cmt.pend', (a) => a.length)) === 0 && (await pg.$$eval('#clist .ctext', (a) => a.filter((x) => x.textContent.includes('Comentário lento')).length)) === 1);
  check('5) internet lenta: 1 comentário no servidor', (await srvC(c1)) === 1);
  const cnt = await pg.$eval(`main.feed .act[data-action="open-comments"][data-id="${pidC}"] span`, (s) => s.textContent);
  check('5) contador do feed atualizado', cnt === '1', cnt);
  /* sem internet + tentar de novo */
  const c2 = 'Comentário sem internet ' + stamp;
  await ctx.setOffline(true); await sendC(c2); await pg.waitForTimeout(800);
  const failN = await pg.$$eval('#clist .cmt.cfailed .cretry', (a) => a.length);
  check('5) sem internet: "Não enviado · Tentar de novo"', failN === 1);
  await pg.screenshot({ path: S + 'f5-fail.png' });
  await ctx.setOffline(false); await pg.click('#clist .cretry'); await pg.waitForTimeout(1500);
  check('5) tentar de novo envia 1 só', (await srvC(c2)) === 1 && (await pg.$$eval('#clist .cmt.cfailed, #clist .cmt.pend', (a) => a.length)) === 0);
  /* resposta perdida + tentar de novo */
  const c3 = 'Comentário resposta perdida ' + stamp; let lose2 = true;
  await pg.route('**/comments', async (r) => { if (r.request().method() === 'POST' && lose2) { lose2 = false; await r.fetch(); return r.abort('internetdisconnected'); } return r.continue(); });
  await sendC(c3); await pg.waitForTimeout(1200);
  const f3 = await pg.$$eval('#clist .cretry', (a) => a.length);
  await pg.click('#clist .cretry'); await pg.waitForTimeout(1500); await pg.unroute('**/comments');
  check('5) resposta perdida + tentar de novo: 1 só', f3 === 1 && (await srvC(c3)) === 1, `${await srvC(c3)}`);
  const tela = await pg.$$eval('#clist .ctext', (a) => a.map((x) => x.textContent));
  check('5) lista de comentários sem repetidos', new Set(tela).size === tela.length && tela.length === 3, tela.length);
  /* fechar e reabrir mostra os 3 */
  await pg.goBack(); await pg.waitForTimeout(400); await openC();
  check('5) reabrir: os 3 comentários continuam', (await pg.$$eval('#clist .ctext', (a) => a.length)) === 3);
  await pg.goBack(); await pg.waitForTimeout(400);

  /* ---- 4. rolagem infinita sem internet ---- */
  await pg.click('[data-action="go-home"]:visible').catch(() => {}); await pg.waitForTimeout(400);
  await pg.waitForTimeout(1500);
  await ctx.setOffline(true);
  const r0 = reqs.length;
  for (let i = 0; i < 4; i++) { await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await pg.waitForTimeout(700); }
  const tryBtn = await pg.$('#feedmore [data-action="load-more"]');
  const offReqs = reqs.slice(r0).filter((r) => r.u.includes('before=')).length;
  check('4) sem internet: "Tentar de novo" e sem repetir pedidos', !!tryBtn && offReqs <= 1, `pedidos=${offReqs}`);
  await pg.screenshot({ path: S + 'f4-off.png' });
  await ctx.setOffline(false); await pg.click('#feedmore [data-action="load-more"]'); await pg.waitForTimeout(1500);
  const l7 = await ids(); check('4) tentar de novo carrega mais, sem repetidos', l7.length > 20 && dupes(l7) === 0, l7.length);

  /* ---- chat continua funcionando ---- */
  const cv = await api(Bp, 'POST', '/api/chats', { userId: uA.id }); await api(Bp, 'POST', `/api/chats/${cv.d.id}/messages`, { text: 'Oi Ana' }); await pg.waitForTimeout(300);
  await pg.click('[data-action="open-inbox"]:visible'); await pg.waitForSelector('[data-action="chat-open"]'); await pg.click('[data-action="chat-open"]');
  await pg.waitForSelector('#chin'); const msg = 'Oi do teste ' + stamp; await pg.fill('#chin', msg); await pg.click('[data-action="chat-send"]'); await pg.waitForTimeout(1500);
  const bub = await pg.$$eval('.bub', (a) => a.filter((x) => x.textContent.includes('Oi do teste')).length); await pg.screenshot({ path: S + 'f6-chat.png' });
  const rb = await api(Bp, 'GET', `/api/chats/${cv.d.id}`);
  const gotB = JSON.stringify(rb.d || {}).includes(msg);
  check('chat: mensagem enviada aparece 1 vez e chega ao outro lado', bub === 1 && gotB, `bolhas=${bub} chegou=${gotB}`);

  check('sem erros de JavaScript na página', errs.length === 0, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falha(s)`);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
