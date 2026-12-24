/* Capturas reais do app com a prévia somada só na captura (nenhum arquivo do app muda).
   Uso: node capturar.cjs [filtro das telas] (LARG=390 para uma largura só). Precisa do servidor local e dos dois exemplo.cjs. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', SAIDA = process.env.SAIDA, N = JSON.parse(fs.readFileSync(path.join(SAIDA, 'exemplo.json'), 'utf8')), X = JSON.parse(fs.readFileSync(path.join(SAIDA, 'compartilhar.json'), 'utf8'));
const LARG = (process.env.LARG || '390,360').split(',').map(Number), filtro = process.argv[2] ? new RegExp(process.argv[2]) : /./, ALT = { 360: 740, 390: 780 }, KB = 290;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const arquivo = (d, a) => fs.readFileSync(path.join(__dirname, d, a), 'utf8');
const SOMA = { 'app.js': ['../chat-layout/proposta.js', 'proposta.js'], 'styles.css': ['../chat-layout/proposta.css', 'proposta.css'] };
function prepara(tema) {
  localStorage.setItem('unirad-tema', tema); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1');
  const v = new EventTarget(); let kb = 0; const c = { width: () => innerWidth, height: () => innerHeight - kb, offsetTop: () => kb, offsetLeft: () => 0, pageTop: () => kb, pageLeft: () => 0, scale: () => 1 };
  for (const [k, f] of Object.entries(c)) Object.defineProperty(v, k, { get: f });
  Object.defineProperty(window, 'visualViewport', { value: v }); window.__teclado = (h) => { kb = h; v.dispatchEvent(new Event('resize')); v.dispatchEvent(new Event('scroll')); };
}
/* abre o app já com a prévia somada; "real" deixa os envios chegarem ao servidor local (usado pelo conferir.cjs) */
async function abreApp(br, w, tema, { real = false, h = ALT[w] } = {}) {
  const cx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await cx.addCookies(N.nina); await cx.addInitScript(prepara, tema); const F = { autor: false, espera: null, pedidos: [], erros: [] };
  cx.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/') && !u.pathname.startsWith('/api/img')) F.pedidos.push(`${r.method()} ${u.pathname}${u.search}`); });
  await cx.route('**/api/chats**', async (r) => {
    const rq = r.request(), u = new URL(rq.url());
    if (rq.method() === 'POST' && !real && /\/(messages|react)$/.test(u.pathname)) return r.fulfill({ status: 201, json: { id: (rq.postDataJSON() || {}).id, t: Date.now(), ok: true } });
    if (rq.method() !== 'GET') return r.continue();
    if (F.espera && u.pathname === '/api/chats') await F.espera;
    if (!real && /^\/api\/chats\/[0-9a-f-]{36}$/.test(u.pathname)) u.searchParams.set('peek', '1');
    if (F.autor && /^\/api\/chats\/[0-9a-f-]{36}$/.test(u.pathname)) { const s = await r.fetch({ url: u.href }), d = await s.json(), a = (await pg.evaluate(() => fetch('/api/follow-requests').then((r) => r.json()))).following.find((x) => x.id === X.U.Elisa); for (const m of d.messages || []) if (m.post && !m.post.gone) m.post.autor = { avatar: a.avatar, verified: true }; return r.fulfill({ response: s, json: d }); }
    return r.continue({ url: u.href }).catch(() => {});
  });
  for (const [arq, l] of Object.entries(SOMA)) await cx.route((u) => u.pathname === '/' + arq, async (r) => { const s = await r.fetch(); await r.fulfill({ response: s, body: [await s.text(), ...l.map((a) => arquivo('.', a))].join('\n') }); });
  const pg = await cx.newPage(); pg.on('pageerror', (e) => F.erros.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load|ERR_FAILED/.test(m.text())) F.erros.push('console: ' + m.text()); });
  await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 30000 }); await sleep(900); pg.setDefaultTimeout(5000);
  const t = { pg, cx, F, w, h };
  t.post = async () => { await pg.locator(`.actions [data-action=post-send][data-id="${X.P.serra}"]`).first().evaluate((e) => e.closest('.post').scrollIntoView({ block: 'start' })); await pg.evaluate(() => scrollBy(0, -64)); await sleep(350); };
  t.janela = async () => { await t.post(); await pg.locator(`.actions [data-action=post-send][data-id="${X.P.serra}"]`).first().click(); await pg.waitForSelector('.shp[data-action]'); await sleep(700); };
  t.marca = async (...l) => { for (const n of l) await pg.click(`.shp[data-id="${X.U[n]}"]`); await sleep(300); };
  t.conversa = async (k) => { await pg.click('[data-action=open-inbox]:visible'); await pg.waitForSelector('#chlist .chrow'); await sleep(300); await pg.click(`.chrow[data-id="${X.ids[k]}"] .chtx`); await pg.waitForSelector('.chmsgs .shcard'); await sleep(700); };
  t.cartao = async () => { await pg.locator('.shcard[data-action=chat-post]').scrollIntoViewIfNeeded(); await pg.click('.shcard[data-action=chat-post]'); await pg.waitForSelector('#shresp'); await sleep(500); };
  return t;
}
module.exports = { abreApp, X, sleep, KB };
if (require.main !== module) return;

const conv = (k) => async (t) => { await t.conversa(k); };
const TELAS = [
  ['01-post-com-aviao', (t) => t.post()], ['02-janela', (t) => t.janela()],
  ['02b-janela-carregando', async (t) => { let s; t.F.espera = new Promise((r) => { s = r; }); await t.post(); await t.pg.locator(`.actions [data-action=post-send][data-id="${X.P.serra}"]`).first().click(); await sleep(600); t.depois = s; }],
  ['03-busca', async (t) => { await t.janela(); await t.pg.fill('#shBusca', 'amo'); await sleep(300); }],
  ['04-um-marcado', async (t) => { await t.janela(); await t.marca('Ana'); }],
  ['05-tres-marcados', async (t) => { await t.janela(); await t.marca('Ana', 'Lia', 'Júlia'); }],
  ['06-teclado-iphone', async (t) => { await t.janela(); await t.marca('Ana', 'Lia'); await t.pg.click('#shTxt'); await t.pg.evaluate((h) => window.__teclado(h), KB); await t.pg.fill('#shTxt', 'Olha que céu lindo! Lembrei de você'); await sleep(400); return KB; }],
  ['06b-teclado-android', async (t) => { await t.janela(); await t.marca('Ana', 'Lia'); await t.pg.click('#shTxt'); await t.pg.setViewportSize({ width: t.w, height: t.h - KB }); await t.pg.fill('#shTxt', 'Olha que céu lindo! Lembrei de você'); await sleep(400); }],
  ['07-enviado', async (t) => { await t.janela(); await t.marca('Ana', 'Lia', 'Júlia'); await t.pg.click('[data-action=sh-envia]'); await t.pg.waitForSelector('#toast.show'); await sleep(250); }],
  ['08-cartao-sem-mensagem', conv('sem')], ['09-cartao-com-mensagem', async (t) => { await t.conversa('com'); await t.pg.evaluate(() => { const c = document.getElementById('chmsgs'); c.scrollTop += document.querySelector('.shcard').getBoundingClientRect().top - 190; }); }],
  ['10-post-aberto-pelo-chat', async (t) => { await t.conversa('sem'); await t.cartao(); }],
  ['11-respondendo', async (t) => { await t.conversa('sem'); await t.cartao(); await t.pg.click('#shRes'); await t.pg.evaluate((h) => window.__teclado(h), KB); await t.pg.fill('#shRes', 'Quero o amarelo!'); await sleep(350); return KB; }],
  ['12-de-volta-com-reacao', async (t) => { await t.conversa('sem'); await t.cartao(); await t.pg.click('#shresp [data-e="❤️"]'); await sleep(300); await t.pg.click('.pvhead [data-action=close-modal]'); await sleep(2300); }],
  ['13-post-anonimo', conv('anonimo')], ['14-conta-privada', conv('privado')], ['15-post-apagado', conv('apagado')], ['16-post-so-texto', conv('texto')],
  ['17-com-foto-e-selo-do-autor', async (t) => { t.F.autor = true; await t.conversa('sem'); }]
];
const teclado = '<div class="kb">' + ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((l) => `<p>${[...l].map((c) => `<i>${c}</i>`).join('')}</p>`).join('') + '<p><i class="g">123</i><i class="e">espaço</i><i class="g">ok</i></p></div>';
(async () => {
  const br = await chromium.launch(), prob = [], fila = LARG.flatMap((w) => ['claro', 'escuro'].flatMap((tema) => TELAS.filter(([n]) => filtro.test(n)).map((x) => [w, tema, ...x])));
  const um = async () => { for (let j; (j = fila.shift());) {
    const [w, tema, nome, f] = j, onde = `${nome} ${w} ${tema}`, dir = path.join(__dirname, `${w}-${tema}`), arq = path.join(dir, nome + '.jpg'); fs.mkdirSync(dir, { recursive: true });
    const t = await abreApp(br, w, tema);
    try {
      const kb = await f(t); if (nome !== '07-enviado') await sleep(350); const vs = t.pg.viewportSize(), semi = vs.height < t.h;
      const fora = await t.pg.evaluate(() => [...document.querySelectorAll('.shov *, .chatfs .shlin, .chatfs .shlin *, .shresp, .shresp *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.className).slice(0, 3)); if (fora.length) prob.push(`${onde}: passa da largura: ${fora}`);
      if (!kb && !semi) await t.pg.screenshot({ path: arq, type: 'jpeg', quality: 86 });
      else { /* junta um teclado desenhado, só para mostrar o espaço que ele ocupa */
        const im = (await t.pg.screenshot(kb ? { clip: { x: 0, y: kb, width: w, height: t.h - kb } } : {})).toString('base64'), k = await br.newPage({ viewport: { width: w, height: t.h }, deviceScaleFactor: 2 }), cl = tema === 'claro';
        await k.setContent(`<style>*{box-sizing:border-box;margin:0}img{display:block;width:${w}px}.kb{font-family:Inter,sans-serif;height:${KB}px;background:${cl ? '#d3d6dd' : '#23272f'};padding:10px 4px;color:${cl ? '#111' : '#fff'}}p{display:flex;justify-content:center;gap:6px;margin-bottom:11px}i{font-style:normal;flex:0 1 31px;height:43px;border-radius:6px;background:${cl ? '#fff' : '#4a4f59'};display:grid;place-items:center;font-size:20px}.e{flex:1 1 180px;font-size:15px}.g{flex:0 0 74px;font-size:15px}</style><img src="data:image/png;base64,${im}">${teclado}`);
        await k.waitForFunction(() => document.images[0].naturalWidth); await k.screenshot({ path: arq, type: 'jpeg', quality: 86 }); await k.close();
      }
    } catch (e) { prob.push(`${onde}: ${e.message.split('\n')[0]}`); await t.pg.screenshot({ path: path.join(SAIDA, 'erro.png') }); }
    if (t.depois) t.depois(); prob.push(...t.F.erros.map((e) => `${onde}: ${e}`)); await t.cx.close();
  } };
  await Promise.all([1, 2, 3, 4, 5, 6].map(um)); await br.close(); console.log(prob.length ? 'PROBLEMAS\n' + [...new Set(prob)].join('\n') : 'sem erros');
})();
