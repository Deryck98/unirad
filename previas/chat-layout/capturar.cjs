/* Capturas reais do chat, ANTES (o app como está) e DEPOIS (o mesmo app, com proposta.css e proposta.js somados só na captura).
   Nenhum arquivo do app muda: a soma é feita no caminho entre o servidor local e o navegador.
   Uso: node capturar.cjs [antes|depois|ambos] [filtro das telas]. Precisa do servidor local e do exemplo.cjs. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', SAIDA = process.env.SAIDA || require('os').tmpdir(), RAW = path.join(SAIDA, 'raw');
const X = JSON.parse(fs.readFileSync(path.join(SAIDA, 'exemplo.json'), 'utf8'));
const LARG = (process.env.LARG || '390,360').split(',').map(Number), qual = process.argv[2] || 'ambos', filtro = process.argv[3] ? new RegExp(process.argv[3]) : /./;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ALT = { 360: 740, 390: 780 }, TECLADO = 290;
fs.mkdirSync(RAW, { recursive: true });

/* roda no navegador antes do app: tema, avisos já vistos e um "teclado do iPhone" de mentira
   (a área visível encolhe e desce sem a página saber, que é o que o Safari faz) */
function prepara(tema) {
  localStorage.setItem('unirad-tema', tema); localStorage.setItem('unirad-install-x', '1');
  localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1');
  const v = new EventTarget(); let kb = 0;
  const campos = { width: () => innerWidth, height: () => innerHeight - kb, offsetTop: () => kb, offsetLeft: () => 0, pageTop: () => kb, pageLeft: () => 0, scale: () => 1 };
  for (const [k, f] of Object.entries(campos)) Object.defineProperty(v, k, { get: f });
  Object.defineProperty(window, 'visualViewport', { value: v });
  window.__teclado = (h) => { kb = h; v.dispatchEvent(new Event('resize')); v.dispatchEvent(new Event('scroll')); };
}

const abaPedidos = (v) => (v === 'antes' ? '.chabas [data-k=pedidos]' : '.chfil [data-k=pedidos]');
const abaTodas = (v) => (v === 'antes' ? '.chabas [data-k=conversas]' : '.chfil [data-k=conversas]');
const conversa = (k) => async (t, n) => { await t.abre(k); await t.foto(n); };
/* segura uma resposta do servidor até a captura terminar (telas de "carregando") */
const segura = (t, re) => { let solta; t.F.solta = new Promise((r) => { solta = r; }); t.F.espera = re; return () => { t.F.espera = null; solta(); }; };

const TELAS = [
  ['01-lista', async (t, n) => { await t.lista(); await t.foto(n); }],
  ['02-lista-segurar', async (t, n) => { await t.lista(); await (await t.pg.$(`.chrow[data-id="${X.ids.poucas}"]`)).dispatchEvent('contextmenu'); await t.foto(n, { ms: 600 }); await t.pg.goBack(); await sleep(500); }],
  ['03-pedidos', async (t, n) => { await t.lista(); await t.pg.click(abaPedidos(t.v)); await t.foto(n); await t.pg.click(abaTodas(t.v)); }],
  ['04-pedido-aberto', async (t, n) => { await t.lista(); await t.pg.click(abaPedidos(t.v)); await t.pg.click(`.chrow[data-id="${X.ids.pedido1}"] .chtx`); await t.pg.waitForSelector('.chped'); await t.foto(n); await t.pg.click('[data-action=chat-back]'); await sleep(400); await t.pg.click(abaTodas(t.v)); }],
  ['05-conversa-poucas', conversa('poucas')],
  ['06-conversa-muitas', conversa('muitas')],
  ['07-nao-lidas', conversa('naolidas')],
  ['08-mensagem-longa', async (t, n) => { await t.abre('longa'); await t.pg.evaluate(() => { document.getElementById('chmsgs').scrollTop = 0; }); await t.foto(n); }],
  ['09-foto', conversa('foto')],
  ['10-link', conversa('link')],
  ['11-desafio', conversa('desafio')],
  ['12-busca', async (t, n) => { await t.abre('muitas'); await t.pg.click('[data-action=chat-conv-menu]'); await t.pg.click('[data-action=chat-busca]'); await t.pg.fill('#chbq', 'confirm'); await t.foto(n, { ms: 700 }); await t.pg.click('[data-action=chat-busca-x]'); await sleep(300); }],
  ['13-teclado-iphone', async (t, n) => { await t.abre('muitas'); await t.pg.click('#chin'); await t.pg.evaluate((h) => window.__teclado(h), TECLADO); await t.foto(n, { clip: { x: 0, y: TECLADO, width: t.w, height: ALT[t.w] - TECLADO } }); await t.pg.evaluate(() => window.__teclado(0)); }],
  ['13b-teclado-android', async (t, n) => { await t.abre('muitas'); await t.pg.setViewportSize({ width: t.w, height: ALT[t.w] - TECLADO }); await t.foto(n); await t.pg.setViewportSize({ width: t.w, height: ALT[t.w] }); await sleep(200); }],
  ['14-escrevendo', async (t, n) => { await t.abre('muitas'); await t.pg.fill('#chin', 'Pensei em sairmos um pouco mais cedo para pegar um lugar bom.\nPosso passar aí às 8h, se ficar bom para você.\nLevo:\n- caderno\n- água'); await t.foto(n); await t.pg.fill('#chin', ''); }],
  ['15-respondendo', async (t, n) => { await t.abre('muitas'); await (await t.pg.$$('#chmsgs .bub.ot')).pop().dispatchEvent('contextmenu'); await sleep(800); await t.pg.click('[data-action=cm-reply]'); await t.foto(n, { ms: 500 }); await t.pg.click('[data-action=chat-reply-cancel]'); }],
  ['17-carregando-conversa', async (t, n) => { await t.lista(); const solta = segura(t, /chats\/[0-9a-f-]{36}/); await t.pg.click(`.chrow[data-id="${X.ids.muitas}"] .chtx`); await t.foto(n, { ms: 500 }); solta(); await sleep(500); }],
  ['18-lista-com-vistos', async (t, n) => { if (t.v === 'antes') return; await t.lista(); await t.pg.click('.chh [data-action=close-modal]'); t.F.visto = true; await sleep(300); await t.pg.click('[data-action=open-inbox]:visible'); await sleep(900); await t.foto(n); t.F.visto = false; }],
  /* por último: a mensagem fica na fila deste navegador, que é descartado em seguida */
  ['16-sem-internet', async (t, n) => { await t.abre('poucas'); t.F.semRede = true; await t.pg.fill('#chin', 'Me liga quando puder'); await t.pg.evaluate(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); window.dispatchEvent(new Event('offline')); }); await t.pg.click('[data-action=chat-send]'); await t.pg.waitForSelector('.falhou'); await t.foto(n, { ms: 600 }); }]
];
const NOVA = [
  ['19-carregando-lista', async (t, n) => { const solta = segura(t, /^\/api\/chats$/); await t.pg.click('[data-action=open-inbox]:visible'); await t.foto(n, { ms: 500 }); solta(); await sleep(500); }],
  ['20-lista-vazia', async (t, n) => { await t.lista(); await t.foto(n); }],
  ['21-conversa-vazia', async (t, n) => { await t.lista(); await t.pg.click('.chh [data-action=chat-new]'); await t.pg.waitForSelector('[data-action=chat-start]'); await t.pg.click('.chrow:has-text("Beto Modelo")'); await t.pg.waitForSelector('#chin'); await t.foto(n, { ms: 900 }); }]
];

(async () => {
  const br = await chromium.launch(), erros = [];
  const sessao = async (v, w, tema, quem, telas) => {
    if (!telas.some(([n]) => filtro.test(n))) return;
    const cx = await br.newContext({ viewport: { width: w, height: ALT[w] }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await cx.addCookies(quem); await cx.addInitScript(prepara, tema);
    const F = { espera: null, solta: null, visto: false, semRede: false };
    await cx.route('**/api/chats**', async (r) => {
      const rq = r.request(), u = new URL(rq.url());
      if (rq.method() === 'POST' && /\/messages$/.test(u.pathname) && F.semRede) return r.abort();
      if (rq.method() !== 'GET') return r.continue();
      if (F.espera && F.espera.test(u.pathname)) await F.solta;
      if (/^\/api\/chats\/[0-9a-f-]{36}$/.test(u.pathname)) { u.searchParams.set('peek', '1'); return r.continue({ url: u.href }).catch(() => {}); } /* não marca como lida: as capturas se repetem iguais */
      if (F.visto && u.pathname === '/api/chats' && !u.search) { const s = await r.fetch(), d = await s.json(); for (const c of d.chats) if (c.last && c.last.mine) c.last.visto = c.other.id !== X.uids.beto; return r.fulfill({ response: s, json: d }); }
      return r.continue().catch(() => {});
    });
    if (v === 'depois') for (const [arq, extra] of [['app.js', 'proposta.js'], ['styles.css', 'proposta.css']]) await cx.route((u) => u.pathname === '/' + arq, async (r) => {
      const s = await r.fetch(); await r.fulfill({ response: s, body: (await s.text()) + '\n' + fs.readFileSync(path.join(__dirname, extra), 'utf8') });
    });
    const pg = await cx.newPage(), onde = `${v} ${w} ${tema}`;
    pg.on('pageerror', (e) => erros.push(`${onde}: ${e.message}`));
    pg.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load/.test(m.text())) erros.push(`${onde} console: ${m.text()}`); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 30000 }); await sleep(900);
    pg.setDefaultTimeout(4000);
    const foto = async (nome, { ms = 350, ...opt } = {}) => {
      await sleep(ms); await pg.screenshot({ path: path.join(RAW, `${nome}__${v}-${w}-${tema}.png`), ...opt });
      /* medidas: nada passa da largura da tela */
      const fora = await pg.evaluate(() => [...document.querySelectorAll('.chatfs, .chatfs *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest('.chfil, .chkb'); }).map((e) => e.className).slice(0, 3));
      if (fora.length) erros.push(`${nome} ${onde}: passa da largura: ${fora}`);
    };
    const lista = async () => { if (await pg.$('.chat')) { await pg.click('[data-action=chat-back]'); await sleep(350); } if (!(await pg.$('#chlist'))) await pg.click('[data-action=open-inbox]:visible'); await pg.waitForSelector('#chlist .chrow, #chlist .empty, #chlist .chvazio'); await sleep(300); };
    const abre = async (k) => { await lista(); await pg.click(`.chrow[data-id="${X.ids[k]}"] .chtx`); await pg.waitForSelector('#chmsgs .bub, #chmsgs .stre'); await sleep(450); };
    const t = { pg, foto, lista, abre, F, v, w };
    for (const [nome, f] of telas) { if (!filtro.test(nome)) continue; try { await f(t, nome); } catch (e) { erros.push(`${nome} ${onde}: ${e.message.split('\n')[0]}`); } }
    await cx.close();
  };
  const vs = qual === 'ambos' ? ['antes', 'depois'] : [qual];
  await Promise.all(LARG.flatMap((w) => vs.flatMap((v) => ['claro', 'escuro'].map(async (tema) => { await sessao(v, w, tema, X.nina, TELAS); await sessao(v, w, tema, X.novata, NOVA); }))));
  await br.close();
  console.log(erros.length ? 'PROBLEMAS\n' + [...new Set(erros)].join('\n') : 'sem erros');
  console.log(fs.readdirSync(RAW).length + ' imagens');
})();
