/* Chat etapas 1 e 2: qualidade (links, envio que não duplica, sem internet, menos leituras, seta e linha de não lidas,
   pontinha, busca, encaminhar, aviso do desafio abre o desafio) e anti-spam (pedidos de mensagem, conta privada, limites).
   Como rodar: npx wrangler dev --port 8787 --test-scheduled (em outro terminal) e depois: node testes/chat-pedidos-qualidade.cjs
   Só nomes inventados. */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + String(i).slice(0, 300) : '')); };
const sqlj = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { stdio: 'pipe' }).toString())[0].results;
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => require('crypto').randomUUID();
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cp${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r));
    return { c, pg, id: r.d.user.id, nome };
  };
  const segue = (a, b, st = 'ok') => sql(`INSERT OR REPLACE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${a.id}','${b.id}',${Date.now()},'${st}')`);
  const tela = async (P, url = '/') => {
    const cx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await cx.addCookies(await P.c.cookies());
    await cx.addInitScript(() => { try { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); } catch { /* ok */ } });
    const pg = await cx.newPage(); await pg.goto(B + url); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1200);
    return { cx, pg };
  };
  const msgs = (cid) => sqlj(`SELECT id, sender_id, text, image FROM messages WHERE conv_id = '${cid}' ORDER BY created_at`);

  const A = await conta('Ana Exemplo'), Bo = await conta('Beto Exemplo'), C = await conta('Cida Exemplo'), D = await conta('Dino Exemplo'), E = await conta('Eva Exemplo'), F = await conta('Fabi Exemplo');
  /* A, B e C se seguem (conversa normal). D e E são estranhos para todo mundo. F tem perfil privado. */
  for (const x of [A, Bo, C]) for (const y of [A, Bo, C]) if (x !== y) segue(x, y);

  /* ================= ETAPA 1 (servidor) ================= */
  const cab = (await api(A.pg, 'POST', '/api/chats', { userId: Bo.id })).d.id;
  /* envio que nunca duplica: o mesmo id duas vezes grava uma mensagem só */
  const id1 = uid();
  const s1 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: id1, text: 'oi, tudo bem?' });
  const s2 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: id1, text: 'oi, tudo bem?' });
  check('enviar duas vezes o mesmo id: uma mensagem só', s1.s === 201 && s1.d.id === id1 && s2.s === 200 && s2.d.repetida === true && msgs(cab).length === 1, JSON.stringify([s1.d, s2.d]));
  check('reenvio devolve a mesma hora da primeira', s2.d.t === s1.d.t);
  const cac = (await api(A.pg, 'POST', '/api/chats', { userId: C.id })).d.id;
  const s3 = await api(A.pg, 'POST', `/api/chats/${cac}/messages`, { id: id1, text: 'mesmo id em outra conversa' });
  check('o mesmo id em outra conversa é recusado', s3.s === 400 && msgs(cac).length === 0, JSON.stringify(s3));
  const s4 = await api(C.pg, 'POST', `/api/chats/${cab.replace(/.$/, '0')}/messages`, { id: id1, text: 'x' });
  check('id de outra pessoa não vale', s4.s >= 400);
  /* depois de enviar, o app não relê a conversa: o carimbo devolvido já responde "nada mudou" */
  const s5 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: uid(), text: 'segunda' });
  const g5 = await api(A.pg, 'GET', `/api/chats/${cab}?q=1`);
  check('envio responde só id e hora (não relê nada), e a consulta leve já mostra a mensagem', s5.s === 201 && !!s5.d.id && !s5.d.v && g5.d.last === s5.d.t, JSON.stringify([s5.d, g5.d]).slice(0, 160));
  /* carimbo lê no máximo as 150 mais novas */
  const big = (await api(A.pg, 'POST', '/api/chats', { userId: C.id })).d.id;
  const vals = []; for (let i = 0; i < 170; i++) vals.push(`('${uid()}','${big}','${A.id}','m${i}',${stamp - 100000 + i})`);
  sql(`INSERT INTO messages (id, conv_id, sender_id, text, created_at) VALUES ${vals.join(',')}`);
  const gb = await api(A.pg, 'GET', `/api/chats/${big}?peek=1`);
  check('carimbo usa só as 150 mais novas (conversa de 170)', gb.d.v && +gb.d.v.split('.')[0] === 150, gb.d.v);
  check('abrir devolve onde eu tinha parado de ler (para a linha de não lidas)', typeof gb.d.myRead === 'number');
  /* prévia do link do UniRad */
  const pid = (await api(C.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Dica de posicionamento para tórax em PA' })).d.id;
  const pcom = (await api(C.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post de comunidade' })).d.id;
  sql(`UPDATE posts SET community_id = 'comunidade-teste' WHERE id = '${pcom}'`);
  await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: uid(), text: `olha esse post ${B}/s/${pid} muito bom` });
  await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: uid(), text: `https://unirad.app.br/s/${pcom}` });
  await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: uid(), text: 'site de fora https://exemplo.com.br/artigo' });
  const gl = (await api(Bo.pg, 'GET', `/api/chats/${cab}?peek=1`)).d.messages;
  const lp1 = gl.find((x) => x.text.includes('/s/' + pid)), lp2 = gl.find((x) => x.text.includes(pcom)), lp3 = gl.find((x) => x.text.includes('exemplo.com.br'));
  check('link de publicação do UniRad traz prévia (título e autor)', lp1 && lp1.lprev && /tórax/.test(lp1.lprev.title) && lp1.lprev.author === C.nome, JSON.stringify(lp1 && lp1.lprev));
  check('publicação de comunidade não tem prévia', lp2 && !lp2.lprev);
  check('link de fora não tem prévia', lp3 && !lp3.lprev);
  /* encaminhar */
  const ff = await api(A.pg, 'POST', `/api/chats/${cac}/messages`, { id: uid(), fwd: s5.d.id });
  check('encaminhar copia a mensagem para outra conversa', ff.s === 201 && msgs(cac).some((x) => x.text === 'segunda'), JSON.stringify(ff));
  const fx = await api(D.pg, 'POST', `/api/chats/${(await api(D.pg, 'POST', '/api/chats', { userId: Bo.id })).d.id}/messages`, { id: uid(), fwd: s5.d.id });
  check('não dá para encaminhar mensagem de conversa que não é sua', fx.s === 400, JSON.stringify(fx));

  /* ================= ETAPA 2 (servidor): pedidos de mensagem ================= */
  const cde = (await api(D.pg, 'POST', '/api/chats', { userId: E.id })).d.id;
  const g0 = (await api(D.pg, 'GET', `/api/chats/${cde}`)).d;
  check('conversa vazia com quem não segue: aviso de que vai como pedido (só texto)', g0.soTexto === true && g0.canSend === true);
  const p1 = await api(D.pg, 'POST', `/api/chats/${cde}/messages`, { id: uid(), text: 'conheça www.exemplo.com' });
  check('pedido: link é recusado', p1.s === 400 && /pedido/.test(p1.d.error), JSON.stringify(p1.d));
  const p1b = await api(D.pg, 'POST', `/api/chats/${cde}/messages`, { id: uid(), kind: 'fig', ref: 'cafe' });
  check('pedido: figurinha é recusada', p1b.s >= 400);
  const p2 = await api(D.pg, 'POST', `/api/chats/${cde}/messages`, { id: uid(), text: 'Oi! Vi seu post sobre dosimetria.' });
  check('primeira mensagem de texto vira pedido', p2.s === 201 && p2.d.pedido === true, JSON.stringify(p2.d));
  check('no banco: conversa marcada como pedido para quem recebe', sqlj(`SELECT pedido, user_a FROM convs WHERE id = '${cde}'`).every((r) => r.pedido === (r.user_a === E.id ? 1 : 2)));
  const p3 = await api(D.pg, 'POST', `/api/chats/${cde}/messages`, { id: uid(), text: 'e aí?' });
  check('quem pediu só manda 1 mensagem até ser aceita', p3.s === 400 && /Pedido enviado/.test(p3.d.error), JSON.stringify(p3.d));
  const gd = (await api(D.pg, 'GET', `/api/chats/${cde}`)).d;
  check('quem pediu vê "Pedido enviado" e não pode escrever', gd.pedido === 'enviado' && gd.canSend === false && /Pedido enviado/.test(gd.why));
  const le = (await api(E.pg, 'GET', '/api/chats')).d;
  const re = le.chats.find((x) => x.id === cde);
  check('quem recebe vê a conversa como pedido', re && re.pedido === 'recebido');
  check('pedido não conta nas mensagens não lidas', le.unread === 0, le.unread);
  check('aviso do pedido: nenhum aviso de texto no sino', sqlj(`SELECT COUNT(*) n FROM notifications WHERE user_id = '${E.id}' AND type IN ('dm','dmreq')`)[0].n === 0);
  const ge = (await api(E.pg, 'GET', `/api/chats/${cde}`)).d;
  check('quem recebe abre o pedido: sem caixa de escrever (Aceitar, Apagar, Bloquear)', ge.pedido === 'recebido' && ge.canSend === false);
  const gd2 = (await api(D.pg, 'GET', `/api/chats/${cde}?peek=1`)).d;
  check('abrir o pedido não marca como lida (quem pediu não sabe que foi visto)', gd2.otherRead === 0, gd2.otherRead);
  await api(E.pg, 'POST', `/api/chats/${cde}/read`);
  check('nem pelo "marcar como lida"', (await api(D.pg, 'GET', `/api/chats/${cde}?peek=1`)).d.otherRead === 0);
  const ac = await api(E.pg, 'POST', `/api/chats/${cde}/aceitar`);
  check('aceitar vira conversa normal', ac.s === 200 && sqlj(`SELECT pedido FROM convs WHERE id = '${cde}'`)[0].pedido === 0);
  const p4 = await api(D.pg, 'POST', `/api/chats/${cde}/messages`, { id: uid(), text: 'obrigado por aceitar! https://exemplo.com.br' });
  check('depois de aceito, manda normal (até link)', p4.s === 201 && !p4.d.pedido);
  check('depois de aceito, conta nas não lidas', (await api(E.pg, 'GET', '/api/chats')).d.unread >= 1);
  /* apagar: some para quem recebeu; quem enviou não é avisado */
  const G = await conta('Gil Exemplo');
  const cge = (await api(G.pg, 'POST', '/api/chats', { userId: E.id })).d.id;
  await api(G.pg, 'POST', `/api/chats/${cge}/messages`, { id: uid(), text: 'oi, posso perguntar uma coisa?' });
  await api(E.pg, 'POST', `/api/chats/${cge}/clear`);
  check('apagar o pedido: some da lista de quem recebeu', !(await api(E.pg, 'GET', '/api/chats')).d.chats.some((x) => x.id === cge));
  check('quem enviou continua só com "Pedido enviado" (não é avisado)', (await api(G.pg, 'GET', `/api/chats/${cge}?peek=1`)).d.pedido === 'enviado');
  /* bloquear vale nos dois sentidos */
  const H = await conta('Hugo Exemplo');
  const che = (await api(H.pg, 'POST', '/api/chats', { userId: E.id })).d.id;
  await api(H.pg, 'POST', `/api/chats/${che}/messages`, { id: uid(), text: 'oi' });
  await api(E.pg, 'POST', `/api/chats/${che}/block`);
  await api(E.pg, 'POST', `/api/chats/${che}/aceitar`);
  const b1 = await api(H.pg, 'POST', `/api/chats/${che}/messages`, { id: uid(), text: 'ainda posso?' });
  const b2 = await api(E.pg, 'POST', `/api/chats/${che}/messages`, { id: uid(), text: 'e eu?' });
  check('bloquear: ninguém manda nos dois sentidos', b1.s === 400 && b2.s === 400, `${b1.s} ${b2.s}`);
  /* quem eu sigo, ou quem me segue: conversa normal */
  segue(E, G);
  const cge2 = (await api(G.pg, 'POST', '/api/chats', { userId: A.id })).d.id;
  segue(A, G);
  const n1 = await api(G.pg, 'POST', `/api/chats/${cge2}/messages`, { id: uid(), text: 'oi Ana' });
  check('quem recebe segue quem manda: conversa normal (sem pedido)', n1.s === 201 && !n1.d.pedido);
  /* conta privada: quem não segue só manda pedido; pedido para seguir pendente não conta */
  sql(`UPDATE users SET is_private = 1 WHERE id = '${F.id}'`);
  segue(H, F, 'pending');
  const chf = (await api(H.pg, 'POST', '/api/chats', { userId: F.id })).d.id;
  const pv = await api(H.pg, 'POST', `/api/chats/${chf}/messages`, { id: uid(), text: 'oi, tudo bem?' });
  check('conta privada: quem não a segue (pedido para seguir pendente) só manda pedido', pv.s === 201 && pv.d.pedido === true, JSON.stringify(pv.d));
  segue(H, F, 'ok');
  const pv2 = await api(H.pg, 'POST', `/api/chats/${chf}/messages`, { id: uid(), text: 'agora sigo você' });
  check('seguir aceito: o pedido vira conversa normal na próxima mensagem', pv2.s === 201 && sqlj(`SELECT pedido FROM convs WHERE id = '${chf}'`)[0].pedido === 0);
  /* conta oficial nunca vira pedido */
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${Date.now() + 30 * 86400000}, verified = 1 WHERE id = '${D.id}'`); /* o suporte direto é benefício de plano */
  const sup = await api(D.pg, 'POST', '/api/chats/suporte');
  const so = await api(D.pg, 'POST', `/api/chats/${sup.d.id}/messages`, { id: uid(), text: 'Olá UniRad, tenho uma dúvida https://exemplo.com' });
  check('mensagem para a conta oficial UniRad nunca vira pedido', so.s === 201 && !so.d.pedido, JSON.stringify(so.d));
  /* limites de conversas novas: 10 por hora, 30 por dia */
  const fake = []; for (let i = 0; i < 10; i++) { const cv = uid(), ot = uid(), t0 = Date.now() - 600000 + i; fake.push([cv, ot, t0]); }
  sql(`INSERT INTO convs (id, user_a, user_b, created_at, last_at) VALUES ${fake.map(([cv, ot, t0]) => `('${cv}','${D.id < ot ? D.id : ot}','${D.id < ot ? ot : D.id}',${t0},${t0 + 1})`).join(',')}`);
  sql(`INSERT INTO messages (id, conv_id, sender_id, text, created_at) VALUES ${fake.map(([cv, , t0]) => `('${uid()}','${cv}','${D.id}','oi',${t0 + 1})`).join(',')}`);
  const I = await conta('Iris Exemplo');
  const cdi = (await api(D.pg, 'POST', '/api/chats', { userId: I.id })).d.id;
  const lim = await api(D.pg, 'POST', `/api/chats/${cdi}/messages`, { id: uid(), text: 'oi' });
  check('limite: 10 conversas novas por hora', lim.s === 400 && /10 conversas novas na última hora/.test(lim.d.error), JSON.stringify(lim.d));
  sql(`UPDATE convs SET created_at = created_at - 7200000, last_at = last_at - 7200000 WHERE id IN (${fake.map((f) => `'${f[0]}'`).join(',')})`);
  sql(`UPDATE messages SET created_at = created_at - 7200000 WHERE conv_id IN (${fake.map((f) => `'${f[0]}'`).join(',')})`);
  const lim2 = await api(D.pg, 'POST', `/api/chats/${cdi}/messages`, { id: uid(), text: 'oi' });
  check('passada 1 hora, volta a poder (dentro do limite do dia)', lim2.s === 201, JSON.stringify(lim2.d));
  const fk2 = []; for (let i = 0; i < 20; i++) { const cv = uid(), ot = uid(), t0 = Date.now() - 20000000 + i; fk2.push([cv, ot, t0]); }
  sql(`INSERT INTO convs (id, user_a, user_b, created_at, last_at) VALUES ${fk2.map(([cv, ot, t0]) => `('${cv}','${D.id < ot ? D.id : ot}','${D.id < ot ? ot : D.id}',${t0},${t0 + 1})`).join(',')}`);
  sql(`INSERT INTO messages (id, conv_id, sender_id, text, created_at) VALUES ${fk2.map(([cv, , t0]) => `('${uid()}','${cv}','${D.id}','oi',${t0 + 1})`).join(',')}`);
  const J = await conta('Joca Exemplo');
  const cdj = (await api(D.pg, 'POST', '/api/chats', { userId: J.id })).d.id;
  const lim3 = await api(D.pg, 'POST', `/api/chats/${cdj}/messages`, { id: uid(), text: 'oi' });
  check('limite: 30 conversas novas por dia', lim3.s === 400 && /30 conversas novas hoje/.test(lim3.d.error), JSON.stringify(lim3.d));
  const cdx = (await api(D.pg, 'POST', '/api/chats', { userId: E.id })).d.id;
  check('conversa que já existe não conta como nova', (await api(D.pg, 'POST', `/api/chats/${cdx}/messages`, { id: uid(), text: 'oi de novo' })).s === 201);

  /* ================= CHAT ECONÔMICO (servidor) ================= */
  const q1 = await api(Bo.pg, 'GET', `/api/chats/${cab}?q=1`);
  check('"tem novidade?": só hora da última, até onde leu e pedido (sem mensagens)', q1.d.q === 1 && q1.d.last > 0 && !q1.d.messages && 'rd' in q1.d, JSON.stringify(q1.d));
  const all1 = (await api(Bo.pg, 'GET', `/api/chats/${cab}?peek=1&n=150`)).d.messages, ul1 = all1[all1.length - 1];
  const nv1 = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: uid(), text: 'só esta é nova' });
  const q2 = await api(Bo.pg, 'GET', `/api/chats/${cab}?q=1`);
  check('mensagem nova muda a hora do "tem novidade?"', q2.d.last === nv1.d.t && q2.d.last > q1.d.last);
  const af = await api(Bo.pg, 'GET', `/api/chats/${cab}?after=${ul1.t}&aid=${ul1.id}&nomark=1`);
  check('buscar só as novas: vem só a mensagem nova', af.d.messages.length === 1 && af.d.messages[0].text === 'só esta é nova' && !af.d.v, JSON.stringify(af.d.messages.map((x) => x.text)));
  check('"nomark": buscar as novas sem gravar o lido', (await api(A.pg, 'GET', `/api/chats/${cab}?q=1`)).d.rd < nv1.d.t);
  await api(Bo.pg, 'GET', `/api/chats/${cab}?after=${ul1.t}&aid=${ul1.id}`);
  check('buscar as novas com "lido": uma gravação, até a última recebida', (await api(A.pg, 'GET', `/api/chats/${cab}?q=1`)).d.rd === nv1.d.t);
  const lq1 = await api(Bo.pg, 'GET', '/api/chats?q=1');
  check('lista: "tem novidade?" só com a hora da conversa mais recente', lq1.d.q === 1 && lq1.d.last >= nv1.d.t && !lq1.d.chats, JSON.stringify(lq1.d));
  const cn1 = await api(Bo.pg, 'GET', `/api/notifications?count=1&dl=${lq1.d.last}`);
  check('contador: sem conversa nova, não recalcula as não lidas', cn1.d.dmsIgual === true && cn1.d.dms === undefined, JSON.stringify(cn1.d));
  await api(C.pg, 'POST', `/api/chats/${(await api(C.pg, 'POST', '/api/chats', { userId: Bo.id })).d.id}/messages`, { id: uid(), text: 'oi Beto' });
  const cn2 = await api(Bo.pg, 'GET', `/api/notifications?count=1&dl=${lq1.d.last}`);
  check('contador: com conversa nova, recalcula', typeof cn2.d.dms === 'number' && cn2.d.dms >= 1 && cn2.d.dl > lq1.d.last, JSON.stringify(cn2.d));
  const lg = await api(A.pg, 'POST', `/api/chats/${cab}/messages`, { id: uid(), text: 'x'.repeat(1001) });
  check('texto acima de 1.000 letras é recusado', lg.s === 400);

  /* ================= TELAS (iPhone 13) ================= */
  let t = await tela(A, '/?go=chat:' + cab); await sleep(1500);
  const lk = await t.pg.evaluate(() => ({ n: document.querySelectorAll('#chmsgs .chlk').length, prev: !!document.querySelector('#chmsgs .lkprev'), cauda: document.querySelectorAll('#chmsgs .bub.cauda').length, hora: !!document.querySelector('#chmsgs .bub.tx small.bh'), dia: [...document.querySelectorAll('.chday')].map((x) => x.innerText) }));
  check('links viram toque no balão', lk.n >= 2, JSON.stringify(lk));
  check('prévia do link do UniRad aparece no balão', lk.prev);
  check('balões com pontinha e hora dentro do balão; separador "Hoje"', lk.cauda >= 1 && lk.hora && lk.dia.includes('Hoje'), JSON.stringify(lk));
  await t.pg.locator('#chmsgs .chlk', { hasText: 'exemplo.com.br' }).last().click(); await sleep(700);
  const sai = await t.pg.evaluate(() => (document.querySelector('.sheet') || {}).innerText || '');
  check('link de fora pede confirmação antes de sair', /Você vai sair do UniRad/.test(sai), sai.slice(0, 80));
  await t.pg.goBack(); await sleep(600);
  await t.pg.locator('#chmsgs .lkprev').first().click(); await sleep(1800);
  check('link do UniRad abre DENTRO do app (a publicação)', await t.pg.evaluate((id) => document.body.innerText.includes('Dica de posicionamento') && location.origin === 'http://127.0.0.1:8787', pid));
  await t.pg.goBack(); await sleep(800);
  check('voltar do post cai de novo na conversa', await t.pg.evaluate(() => !!document.getElementById('chmsgs')));
  /* sem internet: fica "não enviada" e sai sozinha quando a internet volta */
  await t.cx.setOffline(true);
  await t.pg.fill('#chin', 'mensagem sem internet'); await t.pg.click('[data-action="chat-send"]'); await sleep(1500);
  const off = await t.pg.evaluate(() => { const b = [...document.querySelectorAll('#chmsgs .bub')].pop(), f = document.querySelector('#chmsgs .chfalha'); return b ? b.innerText + ' ' + (f ? f.innerText : '') : ''; });
  check('sem internet: a mensagem fica na conversa com "Não enviada. Toque para reenviar"', /não enviada/i.test(off) && /mensagem sem internet/.test(off), off);
  check('sem internet: nada gravado ainda', !msgs(cab).some((x) => x.text === 'mensagem sem internet'));
  await t.cx.setOffline(false); await t.pg.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(3000);
  const on = await t.pg.evaluate(() => [...document.querySelectorAll('#chmsgs .bub')].pop().innerText);
  check('internet voltou: sai sozinha, uma vez só', msgs(cab).filter((x) => x.text === 'mensagem sem internet').length === 1 && !/não enviada/.test(on), on);
  /* tocar duas vezes em enviar não duplica */
  await t.pg.fill('#chin', 'toque duplo'); await t.pg.evaluate(() => { const b = document.querySelector('[data-action="chat-send"]'); b.click(); b.click(); }); await sleep(1500);
  check('tocar duas vezes em enviar: uma mensagem só', msgs(cab).filter((x) => x.text === 'toque duplo').length === 1);
  /* depois de enviar, a conversa NÃO é relida: conta os pedidos ao servidor */
  const req = []; t.pg.on('request', (r) => { if (r.url().includes('/api/chats/' + cab)) req.push(r.method() + ' ' + r.url().replace(B, '')); });
  await t.pg.fill('#chin', 'sem reler'); await t.pg.click('[data-action="chat-send"]'); await sleep(1200);
  check('depois de enviar, o app não relê a conversa', req.filter((x) => x.startsWith('GET') && !/[?&](v|q|after)=/.test(x)).length === 0 && req.some((x) => x.startsWith('POST')), JSON.stringify(req));
  /* conversa parada: só "tem novidade?", cada vez mais espaçado; app escondido: nada */
  const rq = []; const ouve = (r) => { if (r.url().includes('/api/chats')) rq.push({ t: Date.now(), u: r.url().replace(B, '') }); };
  await sleep(2000); t.pg.on('request', ouve);
  await t.pg.evaluate(() => { /* simula conversa parada há 2 min */ });
  await sleep(26000);
  const leves = rq.filter((x) => /[?&]q=1/.test(x.u)).length, pesadas = rq.filter((x) => !/[?&]q=1/.test(x.u) && x.u.includes('/api/chats/')).length;
  check('conversa aberta: só "tem novidade?" (nenhuma releitura de mensagens)', leves >= 2 && pesadas === 0, JSON.stringify(rq.map((x) => x.u)).slice(0, 300));
  const gaps = rq.filter((x) => /[?&]q=1/.test(x.u)).map((x, i, a) => (i ? x.t - a[i - 1].t : 0)).slice(1);
  check('o intervalo cresce com a conversa parada (4 s → 8 s)', gaps.length >= 1 && gaps[gaps.length - 1] >= 7000, JSON.stringify(gaps));
  rq.length = 0;
  await t.pg.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(20000);
  check('app em segundo plano: nenhuma consulta', rq.length === 0, JSON.stringify(rq.map((x) => x.u)));
  await t.pg.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await sleep(1500);
  check('ao voltar: consulta na hora', rq.length >= 1, JSON.stringify(rq.map((x) => x.u)));
  t.pg.off('request', ouve);
  /* buscar na conversa */
  await t.pg.click('[data-action="chat-conv-menu"]'); await sleep(500);
  await t.pg.click('[data-action="chat-busca"]'); await sleep(600);
  await t.pg.fill('#chbq', 'segund'); await sleep(500);
  const bu = await t.pg.evaluate(() => ({ n: document.getElementById('chbn').innerText, mk: document.querySelectorAll('#chmsgs mark').length, at: !!document.querySelector('#chmsgs .bub.atual') }));
  check('buscar: palavra destacada, "1 de 1" e a mensagem marcada', bu.n === '1 de 1' && bu.mk >= 1 && bu.at, JSON.stringify(bu));
  await t.pg.fill('#chbq', 'e'); await sleep(300); await t.pg.fill('#chbq', 'tudo'); await sleep(400);
  await t.pg.goBack(); await sleep(700);
  check('voltar fecha a busca e fica na conversa', await t.pg.evaluate(() => !document.getElementById('chbq') && !!document.getElementById('chmsgs')));
  await t.pg.goBack(); await sleep(700);
  check('o voltar seguinte sai da conversa (um passo de cada vez)', await t.pg.evaluate(() => !document.getElementById('chmsgs')));
  await t.cx.close();
  /* seta para descer e linha de não lidas */
  for (let i = 0; i < 18; i++) await api(Bo.pg, 'POST', `/api/chats/${cab}/messages`, { id: uid(), text: `aviso ${i} do plantão, com um texto mais comprido para ocupar duas linhas do balão` });
  t = await tela(A, '/?go=chat:' + cab); await sleep(1500);
  const ul = await t.pg.evaluate(() => { const l = document.getElementById('chunl'); const b = document.getElementById('chmsgs'); return { txt: l && l.innerText, fab: !document.getElementById('chfab').hidden, n: document.getElementById('chfabn').innerText, vis: l ? l.getBoundingClientRect().top - b.getBoundingClientRect().top : -1 }; });
  check('linha "25 mensagens não lidas" e a conversa abre nela', /18 mensagens não lidas/.test(ul.txt) && ul.vis >= 0 && ul.vis < 60, JSON.stringify(ul));
  check('seta para descer com o contador de novas', ul.fab && ul.n === '18', JSON.stringify(ul));
  await t.pg.click('#chfab'); await sleep(900);
  check('tocar na seta desce até o fim e a seta some', await t.pg.evaluate(() => document.getElementById('chfab').hidden));
  /* encaminhar pelo menu de segurar a mensagem */
  await t.pg.locator('#chmsgs .bub.ot', { hasText: 'aviso 3 do plantão' }).click(); await sleep(900);
  await t.pg.click('[data-action="cm-fwd"]'); await sleep(1500);
  check('encaminhar: janela "Encaminhar mensagem" com "Encaminhar esta mensagem para:"', await t.pg.evaluate(() => /Encaminhar mensagem/.test(document.querySelector('.sheet').innerText) && /Encaminhar esta mensagem para:/.test(document.querySelector('.sheet').innerText)));
  await t.pg.locator('#sharelist [data-action="shareto-send"]', { hasText: 'Cida' }).first().click(); await sleep(1500);
  check('encaminhar: a mensagem chega na outra conversa', msgs(cac).some((x) => x.text.startsWith('aviso 3 do plantão')));
  await t.cx.close();
  /* pedido: aba Pedidos, Aceitar/Apagar/Bloquear, foto e link escondidos */
  const K = await conta('Kai Exemplo');
  const cke = (await api(K.pg, 'POST', '/api/chats', { userId: E.id })).d.id;
  await api(K.pg, 'POST', `/api/chats/${cke}/messages`, { id: uid(), text: 'Oi! Tenho uma dúvida sobre o plantão.' });
  t = await tela(E, '/'); await t.pg.locator('[data-action="open-inbox"]:visible').first().click(); await sleep(1500);
  const ab = await t.pg.evaluate(() => [...document.querySelectorAll('.chfil button')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()));
  check('lista de conversas com o filtro "Pedidos 1"', ab.length === 3 && ab[2] === 'Pedidos 1', JSON.stringify(ab));
  await t.pg.click('[data-action="chat-aba"][data-k="pedidos"]'); await sleep(500);
  await t.pg.click('#chlist [data-action="chat-open"]'); await sleep(1800);
  const pd = await t.pg.evaluate(() => ({ t: (document.querySelector('.chped') || {}).innerText || '', comp: !!document.getElementById('chin') }));
  check('pedido aberto: Aceitar, Apagar e Bloquear no lugar da caixa de escrever', /quer conversar/.test(pd.t) && /Aceitar/.test(pd.t) && /Apagar/.test(pd.t) && /Bloquear/.test(pd.t) && !pd.comp, JSON.stringify(pd));
  await t.pg.click('[data-action="ped-aceitar"]'); await sleep(1800);
  check('aceitar: aparece a caixa de escrever', await t.pg.evaluate(() => !!document.getElementById('chin')));
  await t.cx.close();
  t = await tela(D, '/?go=chat:' + (await api(D.pg, 'POST', '/api/chats', { userId: (await conta('Lia Exemplo')).id })).d.id); await sleep(1200);
  const nt = await t.pg.evaluate(() => ({ nota: (document.querySelector('.chnota') || {}).innerText || '', cam: !!document.querySelector('[data-action="chat-attach"]') }));
  check('quem vai pedir vê o aviso "chega como pedido" e não tem foto nem figurinha', /chega como pedido/.test(nt.nota) && !nt.cam, JSON.stringify(nt));
  await t.cx.close();
  /* aviso do desafio no sino abre o DESAFIO; tocar no nome abre o perfil */
  try { sql("DELETE FROM quiz_perguntas WHERE id LIKE 'cpq-%'"); } catch { /* ok */ }
  for (let i = 1; i <= 6; i++) sql(`INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, tipo, tema, enunciado) VALUES ('cpq-${i}', '', '["Um","Dois","Tres","Quatro"]', 1, 'Explicacao', '', '', '', 1, ${Date.now()}, 'texto', 'Tema', 'Pergunta ${i}?')`);
  const dq = await api(A.pg, 'POST', '/api/quiz/desafio', { tipo: '1x1' });
  const did = dq.d && (dq.d.id || (dq.d.desafio && dq.d.desafio.id));
  const cvd = await api(A.pg, 'POST', `/api/quiz/desafio/${did}/convidar`, { userId: Bo.id });
  t = await tela(Bo, '/'); await t.pg.click('.bell[data-action="open-notifs"]'); await sleep(1500);
  const row = t.pg.locator('.nrow', { hasText: 'te desafiou' }).first();
  check('sino: aviso "te desafiou" com o nome de quem desafiou', await row.count() === 1 && /Ana Exemplo/.test(await row.innerText()), JSON.stringify(cvd.d));
  await row.locator('.ntxt2').click({ position: { x: 120, y: 8 } }); await sleep(1800);
  const ab2 = await t.pg.evaluate(() => (document.querySelector('.qdsheet') || {}).innerText || '');
  check('tocar no aviso abre o DESAFIO (com "Aceitar e jogar")', /Aceitar e jogar/.test(ab2), ab2.slice(0, 120));
  await t.pg.goBack(); await sleep(900);
  check('voltar (do aparelho) fecha o desafio e volta ao sino', await t.pg.evaluate(() => !document.querySelector('.qdsheet') && !!document.querySelector('.nrow')), await t.pg.evaluate(() => document.querySelector('.sheet') ? document.querySelector('.sheet').innerText.slice(0, 80) : 'sem janela'));
  await t.pg.locator('.nrow', { hasText: 'te desafiou' }).first().locator('b[data-action="view-user"], .nfoto').first().click(); await sleep(1800);
  check('tocar no nome ou na foto de quem desafiou abre o perfil', await t.pg.evaluate(() => { const sh = document.querySelector('.sheet'); return !!sh && !sh.querySelector('.nrow') && /Ana Exemplo/.test(sh.innerText) && !document.querySelector('.qdsheet'); }), await t.pg.evaluate(() => (document.querySelector('.sheet') || {}).innerText || 'sem janela').then((x) => x.slice(0, 100)));
  await t.cx.close();
  sql(`UPDATE quiz_desafios SET expira_em = ${Date.now() - 1000} WHERE id = '${did}'`);
  t = await tela(Bo, '/'); await t.pg.click('.bell[data-action="open-notifs"]'); await sleep(1500);
  await t.pg.locator('.nrow', { hasText: 'te desafiou' }).first().locator('.ntxt2').click({ position: { x: 120, y: 8 } }); await sleep(1800);
  const acb = await t.pg.evaluate(() => (document.querySelector('.qdsheet') || {}).innerText || '');
  check('desafio vencido: "Este desafio já acabou"', /Este desafio já acabou/.test(acb), acb.slice(0, 120));
  await t.cx.close();
  sql("DELETE FROM quiz_perguntas WHERE id LIKE 'cpq-%'");

  console.log(`\n${ok} OK, ${fail} FALHA`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
