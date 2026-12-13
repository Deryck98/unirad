// Roteiro: share
// O que testa: Compartilhar posts e status (perfil privado, ?one=, post apagado, offline, link sem login).
// Como rodar (na pasta do repositório, com o banco local já migrado):
//   1) npx wrangler d1 migrations apply unirad-db --local
//   2) npx wrangler dev --port 8787 --ip 127.0.0.1 --test-scheduled   (deixe rodando)
//   3) noutro terminal: node testes/roteiros/share.cjs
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
  const upload = (pg) => pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 80; c.height = 60; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 80, 60); const b = await new Promise((r) => c.toBlob(r, 'image/png')); return (await (await fetch('/api/upload?w=80&h=60', { method: 'POST', headers: { 'content-type': 'image/png' }, body: b })).json()).key; });
  const pid = (r) => r.d && (r.d.id || (r.d.post && r.d.post.id));

  const Bp = await mkApi(), Pp = await mkApi(), Op = await mkApi();
  const uB = await signup(Bp, 'Bruno Share Teixeira'), uP = await signup(Pp, 'Paula Privada Gomes'), uO = await signup(Op, 'Otavio Ramos Teles');
  sql(`UPDATE users SET is_admin = 0; UPDATE users SET is_admin = 1 WHERE id = '${uO.id}'`);

  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await pg.goto(B + '/api/health');
  const uA = await signup(pg, 'Ana Share Lima');

  /* conteúdo */
  const keyB = await upload(Bp);
  const pPoll = pid(await api(Bp, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `Enquete do Bruno ${stamp}`, poll: ['Manhã', 'Noite'] }));
  const pPhoto = pid(await api(Bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, image: keyB, text: `Foto do Bruno ${stamp}` }));
  const pVoted = pid(await api(Bp, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `Enquete votada ${stamp}`, poll: ['Sim', 'Não'] }));
  await api(pg, 'POST', `/api/posts/${pVoted}/vote`, { opt: 1 });
  const pDel = pid(await api(Bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Vai sumir ${stamp}` }));
  const pAnon = pid(await api(Bp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Anônimo do Bruno ${stamp}` }));
  const pOff = pid(await api(Op, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', official: true, anon: false, text: `Notícia oficial ${stamp}` }));
  const keyP = await upload(Pp);
  const pPriv = pid(await api(Pp, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, image: keyP, text: `SEGREDO da Paula ${stamp}` }));
  await api(Pp, 'PATCH', '/api/me', { private: true });
  const Zp = await mkApi();
  const uZ = (await api(Zp, 'POST', '/api/signup', { name: 'Zeca Longe Nunes', email: 'zeca' + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 9, password: 'senha12345', consent: true, fill: 5000, anon: false })).d.user;
  const pFar = pid(await api(Zp, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Post de longe ${stamp}` }));
  const cZ = (await api(Zp, 'POST', '/api/chats', { userId: uA.id })).d.id;
  await api(Zp, 'POST', `/api/chats/${cZ}/messages`, { kind: 'post', ref: pFar });
  const sB = (await api(Bp, 'POST', '/api/stories', { text: `Status do Bruno ${stamp}`, bg: 1 })).d.id;
  const sOld = (await api(Bp, 'POST', '/api/stories', { text: `Status velho ${stamp}`, bg: 2 })).d.id;
  const sP = (await api(Pp, 'POST', '/api/stories', { text: `STATUS SECRETO ${stamp}`, bg: 0 })).d.id;

  /* conversas */
  const cB = (await api(Bp, 'POST', '/api/chats', { userId: uA.id })).d.id, cP = (await api(Pp, 'POST', '/api/chats', { userId: uA.id })).d.id;
  const send = (p, c, body) => api(p, 'POST', `/api/chats/${c}/messages`, body);
  for (const id of [pPoll, pPhoto, pVoted, pDel, pAnon, pOff]) { const r = await send(Bp, cB, { kind: 'post', ref: id }); if (r.s >= 300) console.log('envio post', r.s, r.d); }
  for (const id of [sB, sOld]) { const r = await send(Bp, cB, { kind: 'story', ref: id }); if (r.s >= 300) console.log('envio status', r.s, r.d); }
  const rPriv = await send(Pp, cP, { kind: 'post', ref: pPriv }), rPs = await send(Pp, cP, { kind: 'story', ref: sP });
  check('autor de perfil privado consegue enviar o próprio post e status', rPriv.s < 300 && rPs.s < 300, `${rPriv.s}/${rPs.s}`);
  const rSendOther = await send(Bp, cB, { kind: 'post', ref: pPriv });
  check('servidor recusa enviar post de perfil privado de outra pessoa', rSendOther.s === 400, rSendOther.s);
  await api(Bp, 'DELETE', `/api/posts/${pDel}`);
  sql(`UPDATE stories SET created_at = created_at - 90000000 WHERE id = '${sOld}'`);

  /* ---- 1. servidor ---- */
  const one = await api(pg, 'GET', `/api/posts?one=${pPoll}`);
  check('1) ?one= devolve o post completo com enquete', one.s === 200 && one.d.posts.length === 1 && one.d.posts[0].poll && one.d.posts[0].poll.options.length === 2);
  const onePriv = await api(pg, 'GET', `/api/posts?one=${pPriv}`);
  check('1) ?one= de perfil privado sem seguir: 403 sem texto', onePriv.s === 403 && !JSON.stringify(onePriv.d).includes('SEGREDO'), `${onePriv.s} ${onePriv.d && onePriv.d.error}`);
  const oneDel = await api(pg, 'GET', `/api/posts?one=${pDel}`);
  check('1) ?one= apagado: 404 "apagada pelo autor"', oneDel.s === 404 && /apagada pelo autor/.test(JSON.stringify(oneDel.d)), oneDel.s);
  const oneOwn = await api(Pp, 'GET', `/api/posts?one=${pPriv}`);
  check('1) a própria autora abre o post privado', oneOwn.s === 200 && oneOwn.d.posts.length === 1);
  const rawChat = await api(pg, 'GET', `/api/chats/${cP}`);
  const rawS = JSON.stringify(rawChat.d);
  check('privado: resposta do chat não contém texto nem foto', !rawS.includes('SEGREDO') && !rawS.includes('STATUS SECRETO') && !rawS.includes(keyP), rawS.length);

  /* ---- abre a conversa com o Bruno ---- */
  await pg.goto(B + '/'); await pg.waitForSelector('main.feed', { timeout: 15000 });
  await pg.waitForTimeout(800);
  await pg.goto(B + '/?go=chat:' + cB); await pg.waitForSelector('.chmsgs .pcard', { timeout: 15000 }); await pg.waitForTimeout(800);
  const cards = await pg.$$eval('.chmsgs .pcard', (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check('cartões: chip "Ver" escondido em repouso', await pg.$$eval('.chmsgs .pcard .pgo', (a) => a.length > 0 && a.every((x) => getComputedStyle(x).opacity === '0' || getComputedStyle(x).display === 'none' || getComputedStyle(x).visibility === 'hidden')));
  check('sem as linhas antigas "Ver publicação"', !(await pg.$('.chmsgs .pcard em')));
  check('caso: post apagado', cards.some((t) => /Esta publicação foi apagada pelo autor/.test(t)));
  check('caso: anônimo sem nome', cards.some((t) => /Profissional anônimo/.test(t) && /Anônimo do Bruno/.test(t)) && !cards.some((t) => /Anônimo do Bruno/.test(t) && /Bruno Share/.test(t)));
  const offCard = await pg.$(`.chmsgs .pcard:has-text("Notícia oficial ${stamp}")`);
  check('caso: oficial "UniRad" com selo', !!offCard && /UniRad/.test(await offCard.textContent()) && !!(await offCard.$('.ochk')));
  check('caso: status expirado', cards.some((t) => /Este status não está mais no ar/.test(t)));
  check('foto do post no cartão usa miniatura', await pg.$$eval('.chmsgs .pcard img', (a) => a.some((i) => /_\d+x\d+|t=1/.test(i.src))), await pg.$$eval('.chmsgs .pcard img', (a) => a.map((i) => i.src.split('/').pop()).join(',')));
  await pg.waitForSelector('.splash', { state: 'detached', timeout: 8000 }).catch(() => {}); await pg.screenshot({ path: S + 'sh-chat.png' });

  /* toque: chip aparece */
  const cardPoll = await pg.$(`.chmsgs .pcard:has-text("Enquete do Bruno")`);
  await cardPoll.scrollIntoViewIfNeeded();
  await cardPoll.evaluate((el) => { window.__go = false; const o = new MutationObserver(() => { if (el.classList.contains('go')) { window.__go = true; o.disconnect(); } }); o.observe(el, { attributes: true }); });
  await cardPoll.tap();
  const gp = await pg.evaluate(() => window.__go);
  check('3) ao tocar o cartão a setinha aparece (.go)', await gp);
  await pg.waitForSelector('.pvov .pvpage', { timeout: 8000 });
  await pg.waitForSelector('.pvov article.post .opt', { timeout: 8000 });
  check('2) post aberto em tela cheia com cabeçalho "Publicação"', /Publicação/.test(await pg.$eval('.pvhead', (e) => e.textContent)));
  /* votar */
  await pg.click('.pvov article.post .opt[data-i="0"]'); await pg.waitForTimeout(1200);
  const pr = await pg.$$eval('.pvov article.post .opt', (a) => a.map((x) => x.className + ':' + x.textContent.trim()));
  check('enquete votável no post aberto', pr.length === 2 && pr[0].includes('mine') && /100%/.test(pr[0]), pr.join(' | '));
  const sv = await api(pg, 'GET', `/api/posts?one=${pPoll}`);
  check('voto gravado no servidor', sv.d.posts[0].poll.voted === 0);
  /* curtir e comentar */
  await pg.click('.pvov article.post .act[data-action="like"]'); await pg.waitForTimeout(900);
  check('curtir no post aberto', await pg.$eval('.pvov article.post .act[data-action="like"]', (b) => b.classList.contains('liked')));
  await pg.fill('.pvov #cin', `Comentário pelo chat ${stamp}`); await pg.press('.pvov #cin', 'Enter'); await pg.waitForTimeout(1500);
  check('comentar no post aberto', (await pg.$eval('.pvov #clist', (e) => e.textContent)).includes(`Comentário pelo chat ${stamp}`));
  await pg.screenshot({ path: S + 'sh-pview.png' });
  await pg.goBack(); await pg.waitForTimeout(700);
  check('voltar (celular) do post aberto volta ao chat', !(await pg.$('.pvov')) && !!(await pg.$('.chmsgs .pcard')));

  /* enquete já votada */
  await (await pg.$(`.chmsgs .pcard:has-text("Enquete votada")`)).tap();
  await pg.waitForSelector('.pvov article.post .opt', { timeout: 8000 });
  const pv2 = await pg.$$eval('.pvov article.post .opt', (a) => a.map((x) => x.className));
  check('caso: enquete já votada mostra resultado e meu voto', pv2.every((c) => c.includes('res')) && pv2[1].includes('mine'), pv2.join(','));
  await pg.click('.pvhead [data-action="close-modal"]'); await pg.waitForTimeout(600);
  check('voltar (seta da tela) volta ao chat', !(await pg.$('.pvov')) && !!(await pg.$('.chmsgs')));

  /* segurar o cartão ainda abre o menu da mensagem */
  const cardPh = await pg.$(`.chmsgs .pcard:has-text("Foto do Bruno")`);
  await cardPh.dispatchEvent('contextmenu');
  await pg.waitForTimeout(500);
  check('segurar o cartão abre o menu da mensagem (não abre o post)', !(await pg.$('.pvov')) && (await pg.evaluate(() => /Responder|Reagir|Copiar|Denunciar/.test(document.body.innerText))));
  await pg.goBack(); await pg.waitForTimeout(500);

  /* oficial abre */
  await (await pg.$(`.chmsgs .pcard:has-text("Notícia oficial ${stamp}")`)).tap();
  await pg.waitForSelector('.pvov article.post', { timeout: 8000 });
  check('caso: post oficial abre para todos', (await pg.$eval('.pvov article.post', (e) => e.textContent)).includes('Notícia oficial'));
  await pg.goBack(); await pg.waitForTimeout(500);

  /* status como cartão */
  const stc = await pg.$(`.chmsgs .pcard.stc:has-text("Status do Bruno")`);
  check('4) status chega como cartão', !!stc);
  await stc.tap(); await pg.waitForSelector('.overlay.stv', { timeout: 8000 }); await pg.waitForTimeout(400);
  check('4) cartão de status abre só aquele status', (await pg.$eval('.overlay.stv', (e) => e.textContent)).includes(`Status do Bruno ${stamp}`) && (await pg.$$eval('.overlay.stv .stprog > *', (a) => a.length)) === 1);
  await pg.screenshot({ path: S + 'sh-story.png' });
  await pg.goBack(); await pg.waitForTimeout(700);
  check('4) voltar do status volta ao chat', !(await pg.$('.overlay.stv')) && !!(await pg.$('.chmsgs .pcard')));

  /* sem internet com cópia já carregada: mostra o que tinha */
  await ctx.setOffline(true);
  await (await pg.$(`.chmsgs .pcard:has-text("Foto do Bruno")`)).tap();
  await pg.waitForSelector('.pvov article.post', { timeout: 8000 }).catch(() => {});
  check('sem internet + post já carregado: mostra a cópia e avisa', (await pg.$eval('.pvov', (e) => e.textContent).catch(() => '')).includes('Foto do Bruno') && /Sem internet/.test(await pg.evaluate(() => document.body.innerText)));
  await ctx.setOffline(false);
  check('ampliar a foto do post aberto usa a original', await pg.$eval('.pvov article.post .pimgwrap', (b) => !/t=1/.test(b.dataset.src)).catch(() => false));
  await pg.goBack(); await pg.waitForTimeout(500);
  await pg.goBack(); await pg.waitForTimeout(500);
  /* sem internet, post nunca carregado */
  await pg.goto(B + '/?go=chat:' + cZ); await pg.waitForSelector('.chmsgs .pcard', { timeout: 15000 }); await pg.waitForTimeout(600);
  await ctx.setOffline(true);
  await (await pg.$('.chmsgs .pcard')).tap();
  await pg.waitForSelector('.pvov .pverr', { timeout: 8000 }).catch(() => {});
  const oe = await pg.$eval('.pvov', (e) => e.textContent).catch(() => '');
  check('caso: sem internet mostra "Sem internet" e "Tentar de novo"', /Sem internet/.test(oe) && /Tentar de novo/.test(oe), oe.replace(/\s+/g, ' ').slice(0, 80));
  await pg.screenshot({ path: S + 'sh-offline.png' });
  await ctx.setOffline(false);
  await pg.click('[data-action="pv-retry"]').catch(() => {});
  await pg.waitForSelector('.pvov article.post', { timeout: 8000 }).catch(() => {});
  check('"Tentar de novo" carrega o post', (await pg.$eval('.pvov', (e) => e.textContent).catch(() => '')).includes('Post de longe'));
  await pg.goBack(); await pg.waitForTimeout(500);
  await pg.goBack(); await pg.waitForTimeout(500);

  /* ---- conversa com a Paula (privada) ---- */
  await pg.goBack(); await pg.waitForTimeout(500);
  await pg.goto(B + '/?go=chat:' + cP); await pg.waitForSelector('.chmsgs .pcard', { timeout: 15000 }); await pg.waitForTimeout(600);
  const html = await pg.$eval('.chmsgs', (e) => e.innerHTML);
  check('caso: perfil privado "Siga o perfil para ver esta publicação."', html.includes('Siga o perfil para ver esta publicação.'));
  check('caso: status de perfil privado "Siga o perfil para ver este status."', html.includes('Siga o perfil para ver este status.'));
  check('privado: tela não mostra texto nem foto', !html.includes('SEGREDO') && !html.includes('STATUS SECRETO') && !html.includes(keyP.replace(/\..*/, '')));
  await pg.waitForSelector('.splash', { state: 'detached', timeout: 8000 }).catch(() => {}); await pg.screenshot({ path: S + 'sh-privado.png' });
  await pg.goBack(); await pg.waitForTimeout(500);

  /* ---- voltar: salvos, busca, avisos ---- */
  await pg.goto(B + '/'); await pg.waitForSelector('main.feed', { timeout: 15000 }); await pg.waitForTimeout(800);
  await api(pg, 'POST', `/api/posts/${pPhoto}/save`);
  await pg.click('nav.nav [data-t="perfil"]'); await pg.waitForTimeout(700);
  await pg.evaluate(() => document.querySelector('[data-action="open-saved"]').scrollIntoView({ behavior: 'instant', block: 'center' })); await pg.waitForTimeout(300);
  await pg.click('[data-action="open-saved"]'); await pg.waitForSelector('[data-action="saved-open"]', { timeout: 8000 });
  await pg.click(`[data-action="saved-open"][data-id="${pPhoto}"]`); await pg.waitForSelector('.pvov article.post', { timeout: 8000 });
  check('salvos: abre o post completo (curtir disponível)', !!(await pg.$('.pvov article.post .act[data-action="like"]')));
  await pg.goBack(); await pg.waitForTimeout(600);
  check('salvos: voltar retorna à lista de salvos', !(await pg.$('.pvov')) && !!(await pg.$('[data-action="saved-open"]')));
  await pg.goBack(); await pg.waitForTimeout(500);

  await pg.click('nav.nav [data-t="inicio"]'); await pg.waitForTimeout(600);
  await pg.click('[data-action="open-search"]:visible'); await pg.waitForSelector('#srq');
  await pg.fill('#srq', `Foto do Bruno ${stamp}`); await pg.waitForSelector('[data-action="sr-post"]', { timeout: 8000 });
  await pg.click('[data-action="sr-post"]'); await pg.waitForSelector('.pvov article.post', { timeout: 8000 });
  check('busca: abre o post completo', (await pg.$eval('.pvov', (e) => e.textContent)).includes('Foto do Bruno'));
  await pg.goBack(); await pg.waitForTimeout(600);
  check('busca: voltar retorna à busca com o resultado', !(await pg.$('.pvov')) && !!(await pg.$('#srq')) && !!(await pg.$('[data-action="sr-post"]')));
  await pg.goBack(); await pg.waitForTimeout(500);

  const mine = pid(await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post da Ana ${stamp}` }));
  await api(Bp, 'POST', `/api/posts/${mine}/comments`, { text: 'Comentário do Bruno', anon: false });
  await pg.reload(); await pg.waitForSelector('main.feed', { timeout: 15000 }); await pg.waitForTimeout(1000);
  await pg.click('[data-action="open-notifs"]:visible'); await pg.waitForSelector(`[data-action="notif-cmt"][data-id="${mine}"]`, { timeout: 8000 });
  await pg.click(`[data-action="notif-cmt"][data-id="${mine}"]`); await pg.waitForSelector('.pvov article.post', { timeout: 8000 });
  await pg.waitForTimeout(800);
  /* como no Instagram: o post abre com a janela de comentários por cima, já no comentário */
  check('avisos: abre o post com a janela de comentários no comentário', !!(await pg.$('.pvov article.post')) && (await pg.$eval('#csheet', (e) => e.textContent)).includes('Comentário do Bruno'));
  await pg.goBack(); await pg.waitForTimeout(600);
  check('avisos: voltar fecha a janela e fica no post', !(await pg.$('#csheet')) && !!(await pg.$('.pvov article.post')));
  await pg.goBack(); await pg.waitForTimeout(600);
  check('avisos: voltar de novo retorna aos avisos', !(await pg.$('.pvov')) && !!(await pg.$('[data-action="notif-cmt"]')));
  await pg.goBack(); await pg.waitForTimeout(500);

  /* ---- 5. links ---- */
  await pg.evaluate((id) => document.querySelector(`main.feed [data-action="share-post"][data-id="${id}"]`).scrollIntoView({ behavior: 'instant', block: 'center' }), mine); await pg.waitForTimeout(300);
  await pg.click(`main.feed [data-action="share-post"][data-id="${mine}"]`); await pg.waitForSelector('[data-action="copy-link"]');
  const wa = await pg.$eval('.shrow[href*="wa.me"]', (a) => decodeURIComponent(a.href));
  check('5) WhatsApp leva o link da publicação', wa.includes(`/?post=${mine}`) || wa.includes(`/s/${mine}`), wa.slice(-60));
  await pg.click('[data-action="copy-link"]'); await pg.waitForTimeout(400);
  const clip = await pg.evaluate(() => navigator.clipboard.readText());
  check('5) "Copiar link da publicação" copia o link do post (/?post=ID ou /s/ID)', clip === `${B}/?post=${mine}` || clip === `${B}/s/${mine}`, clip);
  await pg.goto(`${B}/?post=${pPhoto}`); await pg.waitForSelector('.pvov article.post', { timeout: 15000 }).catch(() => {});
  check('5) abrir o link /?post=ID abre a publicação', (await pg.$eval('.pvov', (e) => e.textContent).catch(() => '')).includes('Foto do Bruno') && !(await pg.evaluate(() => location.search)));
  await pg.goBack(); await pg.waitForTimeout(600);
  check('5) voltar do link cai no feed', !(await pg.$('.pvov')) && !!(await pg.$('main.feed')));
  await pg.goto(`${B}/?post=${pPriv}`); await pg.waitForSelector('.pvov .pverr', { timeout: 15000 }).catch(() => {});
  const pe = await pg.$eval('.pvov', (e) => e.textContent).catch(() => '');
  check('5) link de post privado: "Siga o perfil" sem conteúdo', /Siga o perfil para ver esta publicação/.test(pe) && !pe.includes('SEGREDO'), pe.slice(0, 80));
  /* link antes de entrar: abre depois do login */
  const ctx2 = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p2 = await ctx2.newPage(); await p2.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); });
  await p2.goto(`${B}/?post=${pPhoto}`); await p2.waitForTimeout(2500);
  const email = 'anasharelima' + stamp + '@ex.com';
  await p2.waitForSelector('[data-action="go-login"]', { timeout: 10000 }).catch(() => {});
  await p2.click('[data-action="go-login"]').catch(() => {});
  await p2.waitForSelector('form[data-form="login"] input[name="email"]', { timeout: 5000 }).catch(() => {});
  await p2.fill('input[name="email"]', email); await p2.fill('input[name="password"]', 'senha12345');
  await p2.click('form[data-form="login"] button[type="submit"]');
  await p2.waitForSelector('.pvov article.post', { timeout: 15000 }).catch(() => {});
  check('5) link aberto sem estar logado: abre o post depois de entrar', (await p2.$eval('.pvov', (e) => e.textContent).catch(() => '')).includes('Foto do Bruno'));
  await p2.screenshot({ path: S + 'sh-link-login.png' });

  check('sem erros de script', errs.length === 0, errs.join(' | '));
  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
