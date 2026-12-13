// Roteiro: stpost
// O que testa: Status com post: balão escondido até o 1º toque, pausa e barra de progresso.
// Como rodar (na pasta do repositório, com o banco local já migrado):
//   1) npx wrangler d1 migrations apply unirad-db --local
//   2) npx wrangler dev --port 8787 --ip 127.0.0.1 --test-scheduled   (deixe rodando)
//   3) noutro terminal: node testes/roteiros/stpost.cjs
// Resultado na última linha: "N OK, M falhas". Só usa o servidor e o banco LOCAIS, nunca a produção.
// Capturas de tela vão para a pasta temporária do sistema (unirad-roteiros/capturas).
const { chromium } = require('playwright');
const { RAIZ, CAPTURAS, fotos } = require('./_comum.cjs');
const B = 'http://127.0.0.1:8787', S = CAPTURAS;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  /* sorteia outro CRTR se já existir no banco local (409) */
  const signup = async (pg, name) => { for (let i = 0; i < 5; i++) { const r = await api(pg, 'POST', '/api/signup', { name, email: name.replace(/\s/g, '').toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) return r.d.user; if (r.s !== 409) throw new Error('cadastro de teste falhou (' + r.s + ')'); } throw new Error('CRTR repetido 5 vezes'); };
  /* sobrenome único por rodada (nomes não aceitam números): o status certo, mesmo com status de rodadas antigas no banco local */
  const tag = 'A' + String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const cb = await br.newContext(); const Bp = await cb.newPage(); await Bp.goto(B + '/api/health');
  const uB = await signup(Bp, 'Bruno Status ' + tag);
  const key = await Bp.evaluate(async () => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#2563eb'; x.fillRect(0, 0, 400, 300); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg')); return (await (await fetch('/api/upload?w=400&h=300', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b })).json()).key; });
  const pPhoto = (await api(Bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, image: key, text: `Foto no status ${stamp}` })).d.id;
  const pPoll = (await api(Bp, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `Enquete no status ${stamp}`, poll: ['Manhã', 'Noite'] })).d.id;
  const pDel = (await api(Bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Vai sumir ${stamp}` })).d.id;
  for (const id of [pPhoto, pPoll, pDel]) await api(Bp, 'POST', '/api/stories', { fromPost: id, bg: 1, anon: false });
  await api(Bp, 'POST', '/api/stories', { text: `Texto puro ${stamp}`, bg: 2 });
  await api(Bp, 'DELETE', `/api/posts/${pDel}`);

  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await pg.goto(B + '/api/health'); await signup(pg, 'Ana Status Lima');
  await api(pg, 'POST', `/api/users/${uB.id}/follow`);
  await pg.goto(B + '/'); await pg.waitForSelector('main.feed', { timeout: 15000 }); await pg.waitForSelector('.splash', { state: 'detached' }).catch(() => {});
  await pg.waitForTimeout(800);
  const ring = await pg.waitForSelector(`[data-action="st-open"][aria-label="Status de Bruno Status ${tag}"]`, { timeout: 10000 });
  await ring.tap(); await pg.waitForSelector('.overlay.stv .stcard', { timeout: 8000 }); await pg.waitForTimeout(300);
  const idx = () => pg.$$eval('.stv .stprog i', (a) => a.findIndex((x) => x.classList.contains('cur')));
  const vis = () => pg.$eval('.stv .stvp', (b) => getComputedStyle(b).visibility === 'visible' && Number(getComputedStyle(b).opacity) > 0.5).catch(() => false);
  const paused = () => pg.$eval('#stv', (e) => e.classList.contains('paused'));
  check('status com post: balão escondido sem tocar', (await idx()) === 0 && !(await vis()));
  check('balão escondido não recebe toque nem Tab', await pg.$eval('.stv .stvp', (b) => getComputedStyle(b).visibility === 'hidden' && b.tabIndex === -1));
  await pg.screenshot({ path: S + 'stp-0.png' });

  /* 1º toque no cartão */
  await pg.tap('.stv .sthit'); await pg.waitForTimeout(250);
  check('1º toque no cartão: balão aparece', await vis());
  check('1º toque no cartão: não avança nem volta', (await idx()) === 0);
  check('balão visível: status pausado', await paused());
  await pg.screenshot({ path: S + 'stp-1.png' });
  const w0 = await pg.$eval('.stv .stprog i.cur b', (b) => b.getBoundingClientRect().width); await pg.waitForTimeout(1200);
  const w1 = await pg.$eval('.stv .stprog i.cur b', (b) => b.getBoundingClientRect().width);
  check('barra de progresso parada enquanto o balão aparece', Math.abs(w1 - w0) < 1, `${w0.toFixed(1)} → ${w1.toFixed(1)}`);
  /* some sozinho */
  await pg.waitForTimeout(3200);
  check('balão some sozinho em ~4 s e o status continua', !(await vis()) && !(await paused()) && (await idx()) === 0);

  /* toque fora fecha o balão sem navegar */
  await pg.tap('.stv .sthit'); await pg.waitForTimeout(200);
  await pg.touchscreen.tap(375, 420); await pg.waitForTimeout(250);
  check('toque fora com balão aberto: só fecha, não avança', !(await vis()) && (await idx()) === 0);
  await pg.touchscreen.tap(15, 420); await pg.waitForTimeout(250);
  await pg.tap('.stv .sthit'); await pg.waitForTimeout(200);
  await pg.tap('.stv .sthit'); await pg.waitForTimeout(250);
  check('tocar de novo no cartão esconde o balão', !(await vis()) && (await idx()) === 0);
  /* Esc */
  await pg.tap('.stv .sthit'); await pg.waitForTimeout(200); await pg.keyboard.press('Escape'); await pg.waitForTimeout(250);
  check('Esc esconde o balão', !(await vis()) && !!(await pg.$('.overlay.stv')));

  /* 2º toque no balão abre o post */
  await pg.tap('.stv .sthit'); await pg.waitForTimeout(250);
  await pg.tap('.stv .stvp'); await pg.waitForSelector('.pvov article.post', { timeout: 8000 });
  check('2º toque (no balão) abre a publicação completa', (await pg.$eval('.pvov', (e) => e.textContent)).includes(`Foto no status ${stamp}`) && !!(await pg.$('.pvov article.post .act[data-action="like"]')));
  await pg.goBack(); await pg.waitForTimeout(700);
  check('voltar retorna ao mesmo status, com balão escondido', !!(await pg.$('.overlay.stv .stcard')) && (await idx()) === 0 && !(await vis()) && !(await pg.$('.pvov')));

  /* fora do cartão: navegação normal */
  await pg.touchscreen.tap(375, 420); await pg.waitForTimeout(400);
  check('toque fora do cartão (sem balão) avança normalmente', (await idx()) === 1);
  check('enquete no status: mostra "Enquete" e as opções', /Enquete/.test(await pg.$eval('.stv .stpoll', (e) => e.textContent).catch(() => '')) && (await pg.$$('.stv .stpoll i')).length === 2);
  check('enquete: balão escondido sem tocar', !(await vis()));
  await pg.screenshot({ path: S + 'stp-poll.png' });
  await pg.tap('.stv .sthit'); await pg.waitForTimeout(200); await pg.tap('.stv .stvp'); await pg.waitForSelector('.pvov article.post .opt', { timeout: 8000 });
  await pg.click('.pvov article.post .opt[data-i="1"]'); await pg.waitForTimeout(1000);
  check('enquete: abre o post e dá para votar', (await pg.$$eval('.pvov article.post .opt', (a) => a.map((x) => x.className))).some((c) => c.includes('mine')));
  await pg.goBack(); await pg.waitForTimeout(700);
  check('voltar da enquete retorna ao status da enquete', (await idx()) === 1);
  await pg.touchscreen.tap(375, 420); await pg.waitForTimeout(400);
  check('post apagado: "não está mais disponível" e sem botão', (await idx()) === 2 && /não está mais disponível/.test(await pg.$eval('.stv .stgone', (e) => e.textContent).catch(() => '')) && !(await pg.$('.stv .stvp')) && !(await pg.$('.stv .stpost')));
  await pg.screenshot({ path: S + 'stp-gone.png' });
  await pg.touchscreen.tap(195, 420); await pg.waitForTimeout(400);
  check('post apagado: tocar no meio navega normalmente', (await idx()) === 3);
  check('status de texto: sem cartão nem balão', !(await pg.$('.stv .stcw')) && (await pg.$eval('.stv', (e) => e.textContent)).includes(`Texto puro ${stamp}`));
  await pg.touchscreen.tap(15, 420); await pg.waitForTimeout(400);
  check('voltar (toque à esquerda) funciona', (await idx()) === 2);
  /* botão voltar do celular fecha o status */
  await pg.goBack(); await pg.waitForTimeout(600);
  check('botão voltar do celular fecha o status', !(await pg.$('.overlay.stv')) && !!(await pg.$('main.feed')));

  /* chat: cartão de post continua abrindo com 1 toque */
  const cid = (await api(Bp, 'POST', '/api/chats', { userId: (await api(pg, 'GET', '/api/me')).d.user.id })).d.id;
  await api(Bp, 'POST', `/api/chats/${cid}/messages`, { kind: 'post', ref: pPhoto });
  await pg.goto(B + '/?go=chat:' + cid); await pg.waitForSelector('.chmsgs .pcard', { timeout: 15000 }); await pg.waitForTimeout(600);
  await pg.tap('.chmsgs .pcard'); await pg.waitForSelector('.pvov article.post', { timeout: 8000 }).catch(() => {});
  check('chat: cartão de post abre com 1 toque (como nas mensagens do Instagram)', !!(await pg.$('.pvov article.post')));

  check('sem erros de script', errs.length === 0, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
