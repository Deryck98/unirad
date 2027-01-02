/* Conferência rápida da prévia, com envio de verdade no banco LOCAL. Rodar por último: muda as conversas de exemplo. */
const { chromium } = require('playwright');
const { abreApp, X, sleep, KB } = require('./capturar.cjs');
let ruim = 0;
const ok = (n, v, x = '') => { if (!v) ruim++; console.log(`${v ? 'ok  ' : 'ERRO'} ${n} ${x}`); };
const conversaDe = (pg, cid) => pg.evaluate(async (c) => (await (await fetch(`/api/chats/${c}?peek=1`)).json()).messages, cid);
const altura = (pg) => pg.evaluate(() => document.getElementById('chmsgs').scrollTop);
const NOVOS = '.shp[data-id]', CARTAO = '.shcard[data-action=chat-post]';

function puxa() {
  const s = document.getElementById('shsheet'), g = s.querySelector('.grab'), y = g.getBoundingClientRect().top + 5;
  const ev = (n, d) => { const tc = new Touch({ identifier: 1, target: g, clientX: 190, clientY: y + d }); g.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: n === 'touchend' ? [] : [tc], changedTouches: [tc] })); };
  ev('touchstart', 0); ev('touchmove', 60); ev('touchmove', 160); ev('touchend', 160);
}

async function janela(br) {
  const t = await abreApp(br, 390, 'claro', { real: true }), { pg, F } = t, n0 = F.pedidos.length;
  await t.janela(); await sleep(600);
  console.log('pedidos ao abrir a janela:', F.pedidos.slice(n0).join(' | '));
  const nomes = await pg.$$eval('.shp[data-id] b>span:first-child', (l) => l.map((e) => e.textContent));
  ok('só conversas e quem sigo ou me segue', nomes.length === 13 && !nomes.some((n) => /Gil|Hugo|Novata|Rui|UniRad/.test(n)), nomes.join(', '));
  ok('3 colunas', await pg.$$eval(NOVOS, (l) => new Set(l.map((e) => Math.round(e.getBoundingClientRect().left))).size) === 3);
  const n1 = F.pedidos.length;
  await pg.fill('#shBusca', 'JULIA'); ok('busca sem acento', (await pg.$$(NOVOS)).length === 1); await pg.fill('#shBusca', ''); await sleep(700);
  console.log('pedidos durante a busca:', F.pedidos.slice(n1).join(' | ') || 'nenhum');
  await t.marca('Ana', 'Lia', 'Júlia', 'Kauê', 'Beto', 'Cida'); ok('no máximo 5', (await pg.$$('.shp.on')).length === 5);
  ok('avisa o limite', /até 5/.test(await pg.textContent('#toast')));
  await t.marca('Lia', 'Júlia', 'Kauê', 'Beto'); ok('volta para "Enviar"', (await pg.textContent('[data-action=sh-envia]')).trim() === 'Enviar');
  await t.marca('Lia'); await pg.fill('#shTxt', 'Que céu!'); await pg.click('[data-action=sh-envia]');
  await pg.waitForFunction(() => /2 pessoas/.test(document.getElementById('toast').textContent));
  ok('fecha e volta ao post', !(await pg.$('.overlay')));
  ok('uma mensagem por pessoa', F.pedidos.filter((x) => /POST .*messages/.test(x)).length === 2);
  const m = (await conversaDe(pg, X.ids.anonimo)).pop(); ok('chegou com cartão e texto', m.text === 'Que céu!' && m.post && m.post.id === X.P.serra);
  await t.janela(); await pg.goBack(); await sleep(500); ok('voltar do aparelho fecha só a janela', !(await pg.$('.shov')) && !!(await pg.$('main')));
  await t.janela(); await pg.evaluate(puxa); await sleep(500); ok('puxar para baixo fecha', !(await pg.$('.shov')));
  await t.janela(); await pg.click('.shats [data-action=post-to-status]'); await sleep(700); ok('"Adicionar ao status" abre o editor', !!(await pg.$('#sed, #sedPalco')));
  ok('sem erros (janela)', !F.erros.length, F.erros.join(' | ')); await t.cx.close();
}
async function atalhos(br) {
  const t = await abreApp(br, 360, 'escuro', { real: true }), { pg } = t; await t.cx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await t.janela(); await pg.click('.shats [data-action=copy-link]'); await sleep(300);
  ok('copiar link', (await pg.evaluate(() => navigator.clipboard.readText())).endsWith('/s/' + X.P.serra));
  const peq = await pg.$$eval('.shov button, .shbusca', (l) => l.map((e) => [e.dataset.action || e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 44 || r.width < 44)).map(([a]) => a));
  ok('toques de 44 px ou mais', !peq.length, peq.join(','));
  await t.marca('Ana'); await pg.click('#shTxt'); await pg.evaluate((h) => window.__teclado(h), KB); await pg.fill('#shTxt', 'a\nb\nc\nd\ne\nf'); await sleep(400);
  const r = await pg.evaluate(() => [document.getElementById('shBusca').getBoundingClientRect().top, document.querySelector('[data-action=sh-envia]').getBoundingClientRect().bottom, innerHeight]);
  ok('com teclado, busca e botão visíveis', r[0] >= KB && r[1] <= r[2], r.join(' ')); await t.cx.close();
}
async function conversa(br) {
  const t = await abreApp(br, 390, 'claro', { real: true }), { pg, F } = t, onde = { position: { x: 60, y: 90 } };
  await t.conversa('com'); await pg.evaluate(() => { document.getElementById('chmsgs').scrollTop = 170; }); await sleep(300);
  const y = await altura(pg), n = F.pedidos.length;
  await pg.click(CARTAO, onde); await pg.waitForSelector('#shresp'); await sleep(300);
  console.log('pedidos ao abrir o post pelo chat:', F.pedidos.slice(n).join(' | '));
  ok('abre o post certo', !!(await pg.$(`.pvpost [data-id="${X.P.serra}"]`)));
  await pg.goBack(); await sleep(700); const y2 = await altura(pg); ok('volta no mesmo ponto', Math.abs(y - y2) < 3, `${y} ${y2}`);
  await pg.click('.shfw'); await pg.waitForSelector(NOVOS); await pg.goBack(); await sleep(600); const y3 = await altura(pg);
  ok('encaminhar e voltar no mesmo ponto', !(await pg.$('.shov')) && Math.abs(y - y3) < 3, y3);
  await pg.click(CARTAO, onde); await pg.waitForSelector('#shresp'); await pg.click('#shresp [data-e="😮"]'); await sleep(500);
  await pg.click('[data-action=sh-rxmais]'); await sleep(300); ok('+ abre os emojis', !!(await pg.$('#shemo #emscroll'))); await pg.click('[data-action=sh-rxfecha]');
  await pg.fill('#shRes', 'Vamos lá ver?'); await pg.click('[data-action=sh-resp]'); await sleep(900);
  const l = await conversaDe(pg, X.ids.com), c = l.find((m) => m.post), u = l[l.length - 1];
  ok('reação gravada na mensagem', c.myReaction === '😮', c.myReaction); ok('resposta citada na conversa', u.text === 'Vamos lá ver?' && u.reply && u.reply.id === c.id);
  await pg.click('.pvhead [data-action=close-modal]'); await sleep(600); ok('resposta aparece na conversa', /Vamos lá ver/.test(await pg.textContent('#chmsgs')));
  ok('sem erros (conversa)', !F.erros.length, F.erros.join(' | ')); await t.cx.close();
}
async function privacidade(br) {
  const t = await abreApp(br, 390, 'claro', { real: true }), { pg } = t; await t.conversa('anonimo');
  const h = await pg.innerHTML('#chmsgs'), d = JSON.stringify(await conversaDe(pg, X.ids.anonimo));
  ok('anônimo sem nome nem foto', /Publicação anônima/.test(h) && !/Hugo/.test(h) && !h.includes(X.U.Hugo) && !(await pg.$('.shcab .avatar')));
  ok('servidor não manda o autor anônimo', !d.includes('Hugo') && !d.includes(X.U.Hugo));
  for (const k of ['privado', 'apagado']) {
    await pg.click('[data-action=chat-back]'); await sleep(400); await pg.click(`.chrow[data-id="${X.ids[k]}"] .chtx`); await pg.waitForSelector('.shcard'); await sleep(300);
    ok(k + ': indisponível, sem imagem nem botão', /Publicação indisponível/.test(await pg.textContent('.shcard')) && !(await pg.$('.shcard img, .shfw, .shcard[data-action]')));
  }
  await t.cx.close();
}
(async () => {
  const br = await chromium.launch();
  for (const x of await Promise.allSettled([janela(br), atalhos(br), conversa(br), privacidade(br)])) if (x.reason) ok('roteiro', false, x.reason.message.split('\n').slice(0, 3).join(' '));
  await br.close(); console.log(ruim ? `${ruim} problema(s)` : 'tudo certo');
})();
