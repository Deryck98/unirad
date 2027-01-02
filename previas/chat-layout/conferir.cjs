/* Conferência rápida da PROPOSTA no app local (não é a suíte de testes): medidas e uso de verdade.
   Uso: node conferir.cjs, com o servidor local ligado e o exemplo.cjs rodado. Rode o exemplo.cjs de novo antes de capturar. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', X = JSON.parse(fs.readFileSync(path.join(process.env.SAIDA, 'exemplo.json'), 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ruim = 0;
const ver = (n, ok, i = '') => { if (!ok) ruim++; console.log((ok ? 'OK    ' : 'FALHA ') + n + (i === '' ? '' : ' — ' + i)); };

/* estas funções rodam dentro da página */
function pequenos() {
  return [...document.querySelectorAll('.chatfs button, .chatfs textarea')].filter((b) => !b.matches('.chlk'))
    .map((b) => [b.dataset.action || b.id || b.className, b.getBoundingClientRect()])
    .filter(([, r]) => r.width && (r.width < 43.5 || r.height < 43.5)).map(([n, r]) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`);
}
function barra() {
  const f = document.getElementById('chfoot').getBoundingClientRect(), b = document.getElementById('chmsgs'), h = document.querySelector('.chh').getBoundingClientRect();
  return { pe: Math.round(innerHeight - f.bottom), topo: Math.round(h.top), fim: Math.round(b.scrollHeight - b.scrollTop - b.clientHeight) };
}
function horaSobreTexto() {
  let n = 0;
  for (const b of document.querySelectorAll('#chmsgs .bub.hr')) {
    const s = b.querySelector('.bh').getBoundingClientRect(), g = document.createRange();
    for (const t of b.querySelector('.bt').childNodes) {
      if (t.nodeType !== 3) continue;
      g.selectNodeContents(t);
      for (const r of g.getClientRects()) if (r.right > s.left + 1 && r.bottom > s.top + 4 && r.top < s.bottom) n++;
    }
  }
  return n;
}
function areaSegura() {
  return { campo: Math.round(innerHeight - document.querySelector('.chcaixa').getBoundingClientRect().bottom), volta: Math.round(document.querySelector('.chh .ghost').getBoundingClientRect().top) };
}

(async () => {
  const br = await chromium.launch();
  const cx = await br.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'America/Sao_Paulo' });
  await cx.addCookies(X.nina);
  await cx.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); });
  const pedidos = []; let com = true;
  cx.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/chats')) pedidos.push(r.method() + ' ' + u.pathname.replace(/[0-9a-f-]{36}/g, 'ID') + (u.search ? '?' + [...u.searchParams.keys()].join('&') : '')); });
  for (const [a, e] of [['app.js', 'proposta.js'], ['styles.css', 'proposta.css']]) await cx.route((u) => u.pathname === '/' + a, async (r) => {
    const s = await r.fetch(); await r.fulfill({ response: s, body: (await s.text()) + (com ? '\n' + fs.readFileSync(path.join(__dirname, e), 'utf8') : '') });
  });
  const pg = await cx.newPage(), erros = []; pg.on('pageerror', (e) => erros.push(e.message)); pg.setDefaultTimeout(5000);
  const abre = async (k) => { await pg.click(`.chrow[data-id="${X.ids[k]}"] .chtx`); await pg.waitForSelector('#chmsgs .bub'); await sleep(500); };
  const volta = async () => { await pg.click('[data-action=chat-back]'); await sleep(500); };

  /* os pedidos ao servidor são os mesmos, com e sem a proposta */
  const roteiro = async (c) => {
    com = c; await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 30000 }); await sleep(900);
    pedidos.length = 0; await pg.click('[data-action=open-inbox]:visible'); await pg.waitForSelector('.chrow'); await abre('muitas');
    if (!c) { await pg.setViewportSize({ width: 360, height: 450 }); await sleep(300); console.log('hoje, Android com teclado:', JSON.stringify(await pg.evaluate(barra))); await pg.setViewportSize({ width: 360, height: 740 }); }
    await volta();
    return pedidos.filter((x) => !/\?q/.test(x)).join(' | ');
  };
  const p0 = await roteiro(false), p1 = await roteiro(true);
  ver('pedidos ao servidor iguais aos de hoje (lista e conversa)', p0 === p1, p1);

  let p = await pg.evaluate(pequenos); ver('lista: todo botão com 44 px ou mais', !p.length, p.join(', '));
  await pg.click('.chfil [data-k=naolidas]'); ver('filtro Não lidas mostra só a conversa não lida', (await pg.$$('.chrow[data-action=chat-open]')).length === 1);
  await pg.click('.chfil [data-k=conversas]'); await abre('muitas');
  p = await pg.evaluate(pequenos); ver('conversa: todo botão com 44 px ou mais', !p.length, p.join(', '));
  const sobre = await pg.evaluate(horaSobreTexto); ver('a hora nunca fica em cima do texto', sobre === 0, sobre);
  ver('botão de enviar escondido sem texto', !(await pg.isVisible('.chsend')));
  await pg.fill('#chin', 'a'); ver('e aparece com texto', await pg.isVisible('.chsend'));
  await pg.fill('#chin', Array(12).fill('linha').join('\n'));
  const al = await pg.evaluate(() => document.getElementById('chin').offsetHeight); let q = await pg.evaluate(barra);
  ver('campo para de crescer em 5 linhas e a conversa continua no fim', al === 136 && q.fim < 2, `${al}px, ${q.fim}`);
  await pg.fill('#chin', 'Mensagem de conferência'); await pg.click('[data-action=chat-send]'); await sleep(900);
  ver('enviar funciona', await pg.evaluate(() => [...document.querySelectorAll('.bub.me')].pop().textContent.includes('conferência') && !document.querySelector('.falhou,.pend') && document.getElementById('chin').value === ''));
  await pg.setViewportSize({ width: 360, height: 450 }); await sleep(300); q = await pg.evaluate(barra);
  ver('Android com teclado: barra colada embaixo, topo à vista, no fim da conversa', q.pe === 0 && q.topo === 0 && q.fim < 2, JSON.stringify(q));
  await pg.setViewportSize({ width: 360, height: 740 });
  const cdp = await cx.newCDPSession(pg); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34 } }); await sleep(200);
  const sg = await pg.evaluate(areaSegura); ver('área segura do celular respeitada em cima e embaixo', sg.campo >= 34 && sg.volta >= 47, JSON.stringify(sg));
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
  const ult = (await pg.$$('#chmsgs .bub.ot')).pop(); await ult.dispatchEvent('contextmenu'); await sleep(800); await pg.click('.rbar button'); await sleep(900);
  ver('reagir funciona e a reação fica presa no balão', await pg.evaluate(() => { const b = [...document.querySelectorAll('#chmsgs .bub.ot')].pop(), r = b.nextElementSibling; return !!r && r.matches('.rx') && r.getBoundingClientRect().top < b.getBoundingClientRect().bottom; }));
  await volta(); await abre('foto'); const ft = await pg.evaluate(barra); ver('conversa com foto abre no fim de verdade', ft.fim < 2, ft.fim);
  ver('sem erro na página', !erros.length, erros.join(' | '));
  await br.close(); console.log(ruim ? `${ruim} falha(s)` : 'tudo certo'); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('PAROU: ' + e.message.split('\n')[0]); process.exit(1); });
