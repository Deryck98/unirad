/* Foto que baixa pela metade (dez/2026): tenta de novo sozinha; se não der, mostra "Foto não carregou. Toque para tentar de novo" no
   mesmo lugar e tamanho (post, carrossel, status, conversa); foto pequena de perfil volta sozinha; e a cópia guardada do app (sw.js)
   nunca fica com resposta cortada ou com erro. Um servidor no meio do caminho corta a foto de verdade, no meio do envio.
   No código antigo falha; no novo passa. Só fotos desenhadas e nomes inventados.
   Uso: node testes/foto-metade.cjs (servidor local, migrações no banco local; CAPTURA=pasta salva as telas; PARTE=0..3 ou copia) */
const http = require('http');
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 300) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), st = Date.now();
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results;

(async () => {
  const br = await chromium.launch(); let k = 0; if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const conta = async (nome) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `ir${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (r.status() === 201) break; }
    if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data) => { const x = await c.request.fetch(B + url, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, ck, q };
  };
  sql('DELETE FROM pw_log');
  /* no meio do caminho: "corta" manda metade da foto e derruba a conexão; "cai" derruba na hora; muda por página */
  const novoMeio = (modo) => new Promise((ok) => {
    const s = http.createServer((rq, rs) => {
      const m = modo(rq.url, rq) || ''; if (m === 'cai') return void rq.socket.destroy();
      const u = new URL(B), p = http.request({ host: u.hostname, port: u.port, path: rq.url, method: rq.method, headers: { ...rq.headers, host: u.host, ...(rq.headers.origin ? { origin: B } : {}), ...(rq.headers.referer ? { referer: B + '/' } : {}) } }, (r) => {
        if (!m) { rs.writeHead(r.statusCode, r.headers); return void r.pipe(rs); }
        const l = []; r.on('data', (x) => l.push(x)); r.on('end', () => {
          const b = Buffer.concat(l), h = { ...r.headers }; delete h['transfer-encoding']; delete h['content-encoding'];
          if (m === 'curta') { h['content-length'] = String(Math.floor(b.length * 0.5)); rs.writeHead(r.statusCode, h); return void rs.end(b.subarray(0, Math.floor(b.length * 0.5))); }
          h['content-length'] = String(b.length); rs.writeHead(r.statusCode, h); rs.write(b.subarray(0, Math.floor(b.length * 0.5)), () => setTimeout(() => rs.destroy(), 60));
        });
      });
      p.on('error', () => rs.destroy()); rq.pipe(p);
    }); s.listen(0, '127.0.0.1', () => ok({ url: 'http://127.0.0.1:' + s.address().port, fim: () => { s.closeAllConnections(); s.close(); } }));
  });
  /* fotos desenhadas (listras coloridas até embaixo) */
  const pd = await br.newPage(), jpg = async (w, h, cor) => Buffer.from(await pd.evaluate(([w, h, c]) => { const e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d'); for (let y = 0; y < h; y += 20) for (let x = 0; x < w; x += 40) { g.fillStyle = `hsl(${(c + x / 4 + y / 6) % 360} 60% ${35 + (x + y) % 40}%)`; g.fillRect(x, y, 40, 20); } return e.toDataURL('image/jpeg', 0.92).split(',')[1]; }, [w, h, cor]), 'base64');
  const eu = await conta('Pessoa Teste'), outra = await conta('Colega Inventada');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${eu.id}', '${outra.id}')`);
  const sobe = async (q, w, h, cor) => { const c = await br.newContext(); await c.addCookies([q.ck]); const r = await c.request.post(`${B}/api/upload?w=${w}&h=${h}`, { data: await jpg(w, h, cor), headers: { 'content-type': 'image/jpeg' } }); const d = await r.json(); await c.close(); if (!d.key) throw new Error('envio ' + JSON.stringify(d)); return d.key; };
  const f1 = await sobe(outra, 1080, 1080, 20), c1 = await sobe(outra, 1080, 1350, 120), c2 = await sobe(outra, 1080, 1350, 220), sF = await sobe(outra, 720, 1280, 300), av = await sobe(outra, 400, 400, 60);
  await outra.q('PATCH', '/api/me', { avatar: av }); await eu.q('POST', `/api/users/${outra.id}/follow`); await outra.q('POST', `/api/users/${eu.id}/follow`);
  const pCar = (await outra.q('POST', '/api/posts', { cat: 'geral', scope: 'brasil', text: 'Carrossel de exemplo', image: c1, fotos: [c2] })).d, pUma = (await outra.q('POST', '/api/posts', { cat: 'geral', scope: 'brasil', text: 'Uma foto de exemplo', image: f1 })).d;
  const sta = (await outra.q('POST', '/api/stories', { image: sF, text: '', bg: 0 }));
  const conv = (await eu.q('POST', '/api/chats', { userId: outra.id })).d, cF = await sobe(eu, 900, 700, 180), msg = await eu.q('POST', `/api/chats/${conv.id}/messages`, { image: cF, id: crypto.randomUUID() });
  if (!pCar.id || !pUma.id || sta.s >= 300 || msg.s >= 300) throw new Error('preparo: ' + JSON.stringify([pCar, pUma, sta, msg]));

  const abre = async (url, [W, H, tema], sw = 'block') => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: sw }); await c.addCookies([{ ...eu.ck, url }]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1' })) localStorage.setItem(a, v); }, tema);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e))); await p.goto(url + '/'); await p.waitForSelector('.pills'); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); return p;
  };
  const est = (p, sel) => p.evaluate((s) => { const im = document.querySelector(s); if (!im) return null; const w = im.closest('.pimgwrap,.pcs,.pgi,.g3i,.overlay.zoom') || im.parentElement, a = getComputedStyle(w, '::after'), r = w.getBoundingClientRect(), f = (im.closest('#stcanvas') || im.parentElement).querySelector('.ftb'); const g = () => { try { const c = document.createElement('canvas'); c.width = 16; c.height = 2; const x = c.getContext('2d'); x.drawImage(im, 0, im.naturalHeight * 0.97, im.naturalWidth, im.naturalHeight * 0.03, 0, 0, 16, 2); const d = x.getImageData(0, 0, 16, 2).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } return hi - lo > 20; } catch { return false; } };
    return { inteira: im.complete && im.naturalWidth > 0 && g(), vis: getComputedStyle(im).opacity !== '0' && getComputedStyle(im).display !== 'none', aviso: (f ? f.textContent : a.content === 'none' ? '' : a.content.replace(/^"|"$/g, '')).trim(), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
  const AV = 'Foto não carregou. Toque para tentar de novo', espera = async (p, sel, f, ms = 9000) => { const t = Date.now(); let e; do { e = await est(p, sel); if (e && f(e)) return e; await sleep(200); } while (Date.now() - t < ms); return e; };
  const foto = async (p, n, [W, , tm]) => { if (CAP) { await sleep(300); await p.screenshot({ path: path.join(CAP, `${n}-${W}-${tm}.png`) }); } };

  const roda = async (T) => {
    const n = `${T[0]} ${T[2]}: `; let modo = () => ''; const veio = {}; const M = await novoMeio((u, rq) => { const m = /\/api\/img\/([^?]+)/.exec(u); if (!m) return ''; const key = decodeURIComponent(m[1]); veio[key] = (veio[key] || 0) + 1; return modo(key, veio[key]); });
    try {
      /* 1) cortada uma vez: volta sozinha */
      modo = (key, v) => (key === f1 || key === av) && v === 1 ? 'corta' : ''; let p = await abre(M.url, T); const im = `[data-pid="${pUma.id}"] img.pimg`;
      await p.waitForSelector(im); await p.$eval(im, (e) => e.scrollIntoView({ block: 'center' })); let e = await espera(p, im, (x) => x.inteira && x.vis); const tam = e;
      check(n + 'foto do post cortada no meio: baixa de novo sozinha e aparece inteira', e && e.inteira && e.vis && !e.aviso && veio[f1] >= 2, [e, veio[f1]]);
      const a1 = await p.waitForFunction((k) => { const l = [...document.querySelectorAll('img.avatar, .avatar img, img')].filter((x) => (x.dataset.ft0 || x.getAttribute('src') || '').includes(k)); return l.length > 0 && l.every((x) => x.complete && x.naturalWidth > 0); }, av, { timeout: 9000 }).then(() => true, () => false);
      check(n + 'foto de perfil cortada: volta sozinha', a1 && veio[av] >= 2, veio[av]);
      await p.evaluate((i) => { const b = document.querySelector(`[data-action="like"][data-id="${i}"]`); if (b) b.click(); }, pUma.id); await sleep(700); e = await est(p, im); check(n + 'redesenhar a tela mantém a foto refeita', e && e.inteira && e.vis, e); await p.context().close();

      /* 2) continua falhando: aviso no lugar, mesmo tamanho; o toque baixa de novo e não abre a foto */
      for (const x in veio) delete veio[x]; let ruim = true; modo = (key) => ruim && [f1, c1, c2, sF, cF].includes(key) ? 'corta' : ''; p = await abre(M.url, T);
      await p.waitForSelector(im); await p.$eval(im, (e) => e.scrollIntoView({ block: 'center' })); e = await espera(p, im, (x) => x.aviso === AV, 12000);
      check(n + 'continua falhando: "Foto não carregou. Toque para tentar de novo", nunca a metade', e.aviso === AV && !e.vis && veio[f1] >= 3 && veio[f1] <= 4, [e, veio[f1]]); check(n + 'o lugar da foto tem o mesmo tamanho (a tela não pula)', tam && e.w === tam.w && e.h === tam.h, [tam, e]); await foto(p, 'foto-nao-carregou', T);
      await p.evaluate((i) => { const b = document.querySelector(`[data-action="like"][data-id="${i}"]`); if (b) b.click(); }, pUma.id); await sleep(600); check(n + 'redesenhar a tela mantém o aviso', (await est(p, im)).aviso === AV);
      const toca = (sel) => p.evaluate((s) => { const e = document.querySelector(s), w = e.closest('button') || e; w.click(); }, sel);
      await toca(im); await sleep(120); const c = await est(p, im); check(n + 'o toque mostra "Carregando…" e não abre a foto', c.aviso === 'Carregando…' && !(await p.$('.overlay')), c); await espera(p, im, (x) => x.aviso === AV);
      const ca = `[data-pid="${pCar.id}"] img.pimg`; await p.$eval(ca, (e) => e.scrollIntoView({ block: 'center' })); e = await espera(p, ca, (x) => x.aviso === AV, 12000); check(n + 'carrossel: o mesmo aviso', e.aviso === AV && !e.vis, e); await foto(p, 'foto-nao-carregou-carrossel', T);
      ruim = false; await toca(ca); e = await espera(p, ca, (x) => x.inteira && x.vis); check(n + 'carrossel: o toque traz a foto', e.inteira && e.vis && !e.aviso, e);
      await p.$eval(im, (e) => e.scrollIntoView({ block: 'center' })); await toca(im); e = await espera(p, im, (x) => x.inteira && x.vis); check(n + 'post: o toque traz a foto', e.inteira && e.vis && !e.aviso, e);
      /* status */
      ruim = true; await p.evaluate(() => scrollTo(0, 0)); await p.locator('.stitem .stav.ring:not(.vezsem)').first().click(); const si = '#stcanvas .stimg, #stcanvas .stad-img'; await p.waitForSelector('#stcanvas'); e = await espera(p, si, (x) => x.aviso === AV, 12000);
      check(n + 'status: o mesmo aviso, e o status espera parado', e && e.aviso === AV && !e.vis && !!(await p.$('#stv')), e); await foto(p, 'foto-nao-carregou-status', T); ruim = false;
      if (await p.$('.ftb')) await p.tap('.ftb'); e = await espera(p, si, (x) => x.inteira && x.vis); check(n + 'status: o toque traz a foto e não pula o status', e && e.inteira && e.vis && !e.aviso, e); await p.goBack(); await sleep(500);
      /* conversa */
      {
        ruim = true; await p.goto(M.url + '/?go=chat:' + conv.id); await p.waitForSelector('.bimg', { state: 'attached' }); e = await espera(p, '.bimg', (x) => x.aviso === AV, 12000); check(n + 'conversa: o mesmo aviso', e && e.aviso === AV && !e.vis, e); await foto(p, 'foto-nao-carregou-conversa', T);
        ruim = false; if (await p.$('.ftb')) await p.tap('.ftb'); e = await espera(p, '.bimg', (x) => x.inteira && x.vis); check(n + 'conversa: o toque traz a foto', e && e.inteira && e.vis && !e.aviso, e);
      }
      check(n + 'nenhum erro no app', !p.erros.length, p.erros); await p.context().close();
    } finally { M.fim(); }
  };

  /* a cópia guardada do app */
  const copia = async () => {
    let ruim = ''; const M = await novoMeio((u) => (ruim && new RegExp(ruim).test(u) ? 'curta' : '')); const p = await abre(M.url, [390, 844, 'claro'], 'allow'); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForSelector('.pills');
    const ve = () => p.evaluate(async () => { const o = []; for (const k of await caches.keys()) { const c = await caches.open(k); for (const q of await c.keys()) { const r = await c.match(q), t = await r.text(); o.push([new URL(q.url).pathname, r.status, /html/.test(r.headers.get('content-type') || '') ? /<\/html>/i.test(t) : t.length > 0]); } } return o; });
    let l = await ve(); check('cópia guardada: todos os arquivos do app inteiros', l.length >= 18 && l.every((x) => x[1] === 200 && x[2]), l.filter((x) => !x[2] || x[1] !== 200));
    ruim = '^/($|\\?|sobre|termos)'; await p.goto(M.url + '/'); await p.waitForSelector('.pills'); await p.evaluate(() => fetch('/termos.html').then((r) => r.text())); await sleep(1500);
    l = await ve(); check('página cortada no caminho não substitui a cópia boa', l.every((x) => x[2]), l.filter((x) => !x[2]));
    ruim = ''; await p.evaluate(async () => { const c = await caches.open('unirad-loja'); await c.put('/api/loja/ler/cortada', new Response('<html><body>metade', { headers: { 'content-type': 'text/html' } })); await c.put('/api/loja/ler/boa', new Response('<html><body>inteira</body></html>', { headers: { 'content-type': 'text/html' } })); await (await navigator.serviceWorker.getRegistration()).unregister(); });
    await p.goto('about:blank'); await p.goto(M.url + '/'); await p.waitForSelector('.pills'); await p.evaluate(() => navigator.serviceWorker.ready); await sleep(1500);
    const lj = await p.evaluate(async () => { const c = await caches.open('unirad-loja'); return [!!(await c.match('/api/loja/ler/cortada')), !!(await c.match('/api/loja/ler/boa'))]; }); check('a versão nova joga fora a cópia cortada e mantém a boa', !lj[0] && lj[1], lj);
    check('nenhuma foto nem resposta da API na cópia do app', (await ve()).every((x) => !/^\/api\/(?!loja)/.test(x[0]))); await p.context().close(); M.fim();
  };
  const TELAS = [[390, 844, 'claro'], [390, 844, 'escuro'], [360, 780, 'claro'], [360, 780, 'escuro']], PT = process.env.PARTE || '', fila = [...TELAS.map((t, i) => [String(i), () => roda(t)]), ['copia', copia]].filter(([n]) => !PT || PT === n);
  await Promise.all([0, 1].map(async () => { let x; while ((x = fila.shift())) await x[1]().catch((e) => check(x[0] + ': sem erro no teste', false, String(e))); }));
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
