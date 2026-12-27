/* Chat novo no celular e compartilhar publicação: lista com filtros, balões, barra de digitar, janela com vários contatos,
   cartão com foto e selo do autor, anônima/privada/apagada, "Responder a…", voltar no mesmo ponto, e computador sem mudança.
   Como rodar: npx wrangler dev --port 8787 --test-scheduled (em outro terminal) e depois: node testes/chat-compartilhar.cjs
   Só nomes inventados. */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', RAIZ = process.env.RAIZ || process.cwd();
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + String(i).slice(0, 260) : '')); };
const sql = (t) => { const f = path.join(os.tmpdir(), `chat-compartilhar-${process.pid}.sql`); fs.writeFileSync(f, t); execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--file', f], { stdio: 'pipe', cwd: RAIZ }); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), uid = () => require('crypto').randomUUID(), q = (s) => `'${s}'`;
const MIN = 60000;
(async () => {
  sql('DELETE FROM pw_log;');
  const br = await chromium.launch(), stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, d: await r.json().catch(() => null) }; }, { m, u, b });
  const conta = async (nome, i) => {
    const c = await br.newContext({ serviceWorkers: 'block' }), pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cc${i}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r)); return { c, pg, id: r.d.user.id };
  };
  const [N, A, Bo, C, D, E, F, G] = await Promise.all(['Nina Exemplo', 'Ana Autora', 'Beto Amigo', 'Cida Seguida', 'Dino Seguidor', 'Eva Estranha', 'Fabi Fechada', 'Gil Pedido'].map(conta));
  const foto = await A.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 720; const x = c.getContext('2d'); x.fillStyle = '#e8a04c'; x.fillRect(0, 0, 900, 720); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', .8)); return (await (await fetch('/api/upload?w=900&h=720', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b })).json()).key; });
  const novo = async (P, text, anon) => (await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: !!anon, text, image: P === A ? foto : '' })).d.id;
  const pAnon = await novo(D, 'Texto da publicação anônima', true), pPriv = await novo(F, 'Texto da conta fechada'), pAna = await novo(A, 'Texto da Ana com foto');
  const S = [], now = Date.now(), segue = (a, b) => S.push(`INSERT OR REPLACE INTO follows (follower_id, followee_id, created_at, status) VALUES (${q(a.id)},${q(b.id)},${now},'ok');`);
  segue(N, A); segue(A, N); segue(N, Bo); segue(Bo, N); segue(N, C); segue(D, N);
  S.push(`UPDATE users SET verified = 1, avatar = ${q(foto)} WHERE id = ${q(A.id)};`, `UPDATE users SET verified = 1, avatar = ${q(foto)} WHERE id = ${q(D.id)};`, `UPDATE users SET is_private = 1 WHERE id = ${q(F.id)};`);
  const conv = (o, msgs, { ped = 0, naoLida = false } = {}) => {
    const cid = uid(), eu = N.id < o.id, ult = now - msgs[msgs.length - 1][2] * MIN;
    S.push(`INSERT INTO convs (id, user_a, user_b, created_at, last_at, a_read, b_read, pedido) VALUES (${q(cid)},${q(eu ? N.id : o.id)},${q(eu ? o.id : N.id)},${now - 5000 * MIN},${ult},${eu && naoLida ? 0 : ult + 1},${!eu && naoLida ? 0 : ult + 1},${ped ? (eu ? 1 : 2) : 0});`);
    for (const [meu, t, h, p] of msgs) S.push(`INSERT INTO messages (id, conv_id, sender_id, text, kind, ref, created_at) VALUES (${q(uid())},${q(cid)},${q(meu ? N.id : o.id)},${q(t)},${p ? "'post'" : 'NULL'},${p ? q(p) : 'NULL'},${now - h * MIN});`);
    return cid;
  };
  const cB = conv(Bo, [...Array.from({ length: 9 }, (_, i) => [i % 2, 'Conversa antiga ' + i, 200 - i]), [0, 'Olha essa', 60, pAna], ...Array.from({ length: 9 }, (_, i) => [i % 2, 'Conversa nova ' + i, 50 - i])]);
  const cA = conv(A, [[0, '', 90, pAnon], [0, '', 80, pPriv], [0, '', 70, uid()], [0, 'oi', 65]], { naoLida: true });
  conv(G, [[0, 'Podemos conversar?', 30]], { ped: 1, naoLida: true });
  sql(S.join('\n'));

  /* ================= servidor ================= */
  const ler = async (cid) => (await api(N.pg, 'GET', `/api/chats/${cid}?peek=1`)).d.messages;
  const mB = (await ler(cB)).find((m) => m.post);
  check('cartão traz a foto e o selo de quem escreveu', mB.post.autor && mB.post.autor.verified === true && mB.post.autor.avatar === foto, JSON.stringify(mB.post.autor));
  const mA = await ler(cA), jA = JSON.stringify(mA);
  check('publicação anônima: nada de nome, foto, selo ou id do autor', mA[0].post.author === 'Profissional anônimo' && !mA[0].post.autor && !jA.includes(D.id) && !jA.includes('Dino') && !jA.includes(foto));
  check('conta fechada e apagada: só "indisponível"', mA[1].post.gone && mA[2].post.gone && !jA.includes('conta fechada') && !jA.includes('Fabi'));
  const lv = (await api(N.pg, 'GET', '/api/chats/people?rel=1&todos=1')).d;
  check('lista da grade: só com quem converso, quem sigo e quem me segue (sem pedido, estranha nem anel)', lv.people.map((x) => x.name).sort().join() === 'Ana Autora,Beto Amigo,Cida Seguida,Dino Seguidor' && !lv.next && !JSON.stringify(lv).includes('"ring"'), JSON.stringify(lv).slice(0, 200));

  /* ================= celular ================= */
  const erros = [];
  const tela = async (op) => {
    const cx = await br.newContext({ ...op, serviceWorkers: 'block' }); await cx.addCookies(await N.c.cookies());
    await cx.addInitScript(() => { try { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); } catch { /* ok */ } });
    const pg = await cx.newPage(); pg.setDefaultTimeout(6000); pg.on('pageerror', (e) => erros.push(e.message)); pg.pedidos = []; pg.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/img')) pg.pedidos.push(r.method() + ' ' + u.pathname + u.search); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(900); return pg;
  };
  const passo = async (nome, f) => { try { await f(); } catch (e) { check(nome, false, e.message.split('\n')[0]); } };
  const aviso = (pg, re) => pg.waitForFunction((r) => new RegExp(r).test((document.getElementById('toast') || {}).textContent || ''), re);

  const lista = async () => {
    const pg = await tela(devices['iPhone 13']);
    await passo('lista de conversas', async () => {
      await pg.click('[data-action=open-inbox]:visible'); await pg.waitForSelector('#chlist .chrow');
      check('filtros Todas, Não lidas e Pedidos', /Todas.*Não lidas.*1.*Pedidos.*1/.test((await pg.textContent('.chfil')).replace(/\s+/g, ' ')));
      check('pedido fica separado, em cima', /Pedidos de mensagem/.test(await pg.textContent('#chlist .chrow')) && !/Podemos conversar/.test(await pg.textContent('#chlist')));
      await pg.click('.chfil [data-k=naolidas]'); check('Não lidas mostra só a não lida', (await pg.$$('#chlist .chrow')).length === 1 && /Ana/.test(await pg.textContent('#chlist .chrow')));
      await pg.click('.chfil [data-k=pedidos]'); check('Pedidos mostra quem pediu', /Gil Pedido/.test(await pg.textContent('#chlist .chrow')));
      await pg.click('.chfil [data-k=conversas]'); await pg.click(`.chrow[data-id="${cB}"]`); await pg.waitForSelector('#chmsgs .bub');
      check('botão de enviar só com texto', !(await pg.isVisible('.chsend'))); await pg.fill('#chin', 'oi'); check('e aparece ao escrever', await pg.isVisible('.chsend'));
      await pg.fill('#chin', ''); const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action=chat-attach]')]); check('clipe abre a galeria', !!fc && !(await pg.getAttribute('#chfile', 'capture')));
      await Promise.all([pg.waitForEvent('filechooser'), pg.click('[data-action=chat-cam]')].map((p) => p.catch(() => null))); check('câmera abre a câmera', (await pg.getAttribute('#chfile', 'capture')) === 'environment');
    }); await pg.context().close();
  };
  const janela = async () => {
    const pg = await tela(devices['iPhone 13']), abre = async () => { await pg.locator(`.actions [data-action=post-send][data-id="${pAna}"]`).first().click(); await pg.waitForSelector('.shp[data-id]'); await sleep(350); }, marca = (o) => pg.click(`.shp[data-id="${o.id}"]`);
    await passo('janela de compartilhar', async () => {
      await abre();
      const n = await pg.$$eval('.shp[data-id] b>span:first-child', (l) => l.map((e) => e.textContent).sort());
      check('contatos: conversas, quem sigo e quem me segue; nunca estranhos nem pedidos', n.join() === 'Ana Autora,Beto Amigo,Cida Seguida,Dino Seguidor', n.join());
      await pg.fill('#shBusca', 'cida'); check('pesquisa filtra na hora', (await pg.$$('.shp[data-id]')).length === 1); await pg.fill('#shBusca', '');
      await marca(Bo); check('1 marcado: "Enviar"', (await pg.textContent('[data-action=cpt-envia]')).trim() === 'Enviar');
      await marca(C); await marca(D); check('3 marcados: "Enviar separadamente"', /separadamente/.test(await pg.textContent('[data-action=cpt-envia]')));
      await marca(Bo); await pg.fill('#shTxt', 'Olha que foto'); pg.pedidos.length = 0; await pg.click('[data-action=cpt-envia]'); await aviso(pg, 'Enviado\\spara\\s2'); await sleep(300);
      check('fecha e volta ao feed', !(await pg.$('.overlay')));
      check('uma mensagem por pessoa', pg.pedidos.filter((x) => /POST .*messages/.test(x)).length === 2);
      for (const [o, nome] of [[C, 'só eu sigo'], [D, 'só me segue']]) { const cid = (await api(N.pg, 'POST', '/api/chats', { userId: o.id })).d.id, m = (await ler(cid)).pop(); check(`chegou para quem ${nome} (conversa nova)`, m && m.text === 'Olha que foto' && m.post.id === pAna); }
      await abre(); await pg.goBack(); await sleep(400); check('voltar fecha só a janela', !(await pg.$('.shov')) && !!(await pg.$('main')));
      await abre(); await pg.click('.shats [data-action=post-to-status]'); await pg.waitForSelector('#sed'); await pg.goBack(); await sleep(500); if (await pg.$('.overlay, #sed')) await pg.goBack(); await sleep(400); check('Adicionar ao status abre e volta', !(await pg.$('#sed')));
    }); await pg.context().close();
  };
  const conversa = async () => {
    const pg = await tela(devices['iPhone 13']), y = () => pg.evaluate(() => Math.round(document.getElementById('chmsgs').scrollTop)), cartao = async () => { await pg.click('.shcard[data-action=chat-post] .shcab'); await pg.waitForSelector('#shresp'); };
    await passo('cartão na conversa', async () => {
      await pg.click('[data-action=open-inbox]:visible'); await pg.click(`.chrow[data-id="${cB}"]`); await pg.waitForSelector('.shcard'); await sleep(500);
      check('cartão com nome, foto e selo; texto no balão seguinte', /Ana Autora/.test(await pg.textContent('.shcab')) && !!(await pg.$('.shcab img')) && !!(await pg.$('.shcab [role=img], .shcab svg')) && /Olha essa/.test(await pg.textContent('.shlin + .bub')));
      await pg.evaluate(() => { const c = document.getElementById('chmsgs'); c.scrollTop += document.querySelector('.shcard').getBoundingClientRect().top - 180; }); await sleep(250); const y0 = await y();
      await cartao(); await pg.goBack(); await sleep(500); check('abrir a publicação e voltar: mesmo ponto', Math.abs((await y()) - y0) < 3, `${y0} ${await y()}`);
      await pg.click('.shfw'); await pg.waitForSelector('.shp[data-id]'); await pg.goBack(); await sleep(500); check('encaminhar e voltar: mesmo ponto', Math.abs((await y()) - y0) < 3);
      await cartao(); await pg.click('#shresp [data-e="❤️"]'); await aviso(pg, 'Reação\\senviada'); await pg.fill('#shRes', 'Adorei essa'); await pg.click('[data-action=cpt-resp]'); await aviso(pg, 'Resposta\\senviada');
      const l = await ler(cB), p = l.find((m) => m.post), u = l[l.length - 1]; check('reação e resposta vão para a conversa', p.myReaction === '❤️' && u.text === 'Adorei essa' && u.reply && u.reply.id === p.id);
      await pg.click('.pvpage [data-action=open-comments]'); check('tocar em comentar troca a barra pelo comentário', !!(await pg.$('#cin')) && !(await pg.$('#shresp')));
      await pg.click('.pvhead [data-action=close-modal]'); await sleep(400); check('uma reação só, depois do balão do texto', (await pg.$$('#chmsgs .rx')).length === 1 && await pg.evaluate(() => document.querySelector('#chmsgs .rx').previousElementSibling.matches('.shmsg')));
      await pg.click('[data-action=chat-back]'); await sleep(300); await pg.click(`.chrow[data-id="${cA}"]`); await pg.waitForSelector('.shcard'); await sleep(300);
      const t = await pg.$$eval('.shcard', (e) => e.map((x) => x.textContent.trim())); check('anônima, fechada e apagada', /^Publicação anônima/.test(t[0].replace(/^Texto da publicação anônima/, '')) && t[1] === 'Publicação indisponível' && t[2] === 'Publicação indisponível', t.join(' | '));
      check('sem foto na anônima e sem toque nas indisponíveis', !(await pg.$('.shcab .avatar')) && (await pg.$$('.shcard[data-action]')).length === 1);
    }); await pg.context().close();
  };
  const computador = async () => {
    const pg = await tela({ viewport: { width: 1366, height: 768 } });
    await passo('computador', async () => {
      await pg.locator(`.actions [data-action=post-send][data-id="${pAna}"]`).first().click(); await pg.waitForSelector('#sharelist .chrow'); check('computador: janela de envio como antes', !(await pg.$('.shov')) && !!(await pg.$('[data-action=shareto-send]')));
      await pg.keyboard.press('Escape'); await sleep(300); if (await pg.$('.overlay')) await pg.goBack(); await sleep(300);
      await pg.click('[data-action=open-inbox]:visible'); await pg.click(`.chrow[data-id="${cB}"]`); await pg.waitForSelector('#chmsgs .bub'); check('computador: chat como antes', !(await pg.$('.chfil, .shcard, .chcaixa')) && !!(await pg.$('.pcard.postc')) && !!(await pg.$('.brow .bav')));
    }); await pg.context().close();
  };
  await Promise.all([lista(), janela(), conversa(), computador()]);
  check('sem erros na tela', !erros.length, erros.join(' | '));
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
