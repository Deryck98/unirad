/* Envio de foto e vídeo com internet ruim (dez/2026): limite de espera, "Tentar de novo" e "Cancelar"; cancelar não deixa arquivo
   guardado; tentar de novo não cria duas vezes. No código antigo falha; no novo passa. Só fotos desenhadas e nomes inventados.
   Uso: node testes/envio-cancelar.cjs (servidor local, migrações no banco local, ffmpeg; CAPTURA=pasta salva as telas; PARTE=post, status, video ou servidor) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const os = require('os'), path = require('path'), fs = require('fs');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 900) : '')); };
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
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'env-')), pd = await br.newPage();
  const jpg = async (nome, cor, w = 1000, h = 1000) => { const f = path.join(TMP, nome + '.jpg'); fs.writeFileSync(f, Buffer.from(await pd.evaluate(([w, h, c]) => { const e = document.createElement('canvas'); e.width = w; e.height = h; const g = e.getContext('2d'); for (let y = 0; y < h; y += 20) for (let x = 0; x < w; x += 40) { g.fillStyle = `hsl(${(c + x / 4 + y / 6) % 360} 60% ${35 + (x + y) % 40}%)`; g.fillRect(x, y, 40, 20); } return e.toDataURL('image/jpeg', 0.9).split(',')[1]; }, [w, h, cor]), 'base64')); return f; };
  const A = await jpg('a', 20), B2 = await jpg('b', 140), C2 = await jpg('c', 260), V = await jpg('v', 80, 720, 1280);
  const abre = async (q, tema = 'claro', W = 390, H = 844) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies([q.ck]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t[0], 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_chtip: '1', unirad_relatou: '1', unirad_ofc_sg: '1', ['unirad-exame-visto:' + t[1]]: '1' })) localStorage.setItem(a, v); }, [tema, q.id]);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e))); await p.goto(B + '/'); await p.waitForSelector('.pills'); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(600); return p;
  };
  const acao = (p, a, d = {}) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, [a, d]);
  const foto = async (p, n) => { if (CAP) { await sleep(300); await p.screenshot({ path: path.join(CAP, n + '.png') }); } };
  const existe = async (q, key) => (await q.q('GET', '/api/img/' + key)).s === 200;
  /* o envio da foto obedece ao modo: '' normal, 'cai', 'prende' (nunca responde), 'chega' (o servidor guarda e a resposta se perde) */
  const poe = async (p) => { const o = { modo: () => '', n: 0, chaves: [] }; await p.route(/\/api\/upload(\?|$)/, async (rt) => { if (rt.request().method() !== 'POST') return rt.continue(); const u = new URL(rt.request().url()); if (u.searchParams.get('thumb')) return rt.continue(); const m = o.modo(++o.n); if (m === 'cai') return rt.abort(); if (m === 'prende') return; const r = await rt.fetch(), d = await r.json().catch(() => ({})); if (d.key) o.chaves.push(d.key); if (m === 'chega') return rt.abort(); return rt.fulfill({ response: r }).catch(() => {}); }); return o; };
  const janela = (p) => p.evaluate(() => { const e = document.getElementById('motivo'); if (!e) return null; const b = [...e.querySelectorAll('button')], c = b.map((x) => getComputedStyle(x)); return { t: e.innerText.replace(/\s+/g, ' '), b: b.map((x) => x.textContent.trim()), cor: c[0] && c[0].backgroundColor, borda: c[1] && c[1].borderTopColor }; });
  const jok = (j, oq) => j && j.t.includes(oq) && j.b.join() === 'Tentar de novo,Cancelar' && j.cor === 'rgb(245, 179, 1)' && /rgba\(0, 0, 0, 0\)/.test(j.borda);

  const post = async () => {
    const q = await conta('Pessoa Teste'), p = await abre(q), o = await poe(p); const novo = async (txt, arq) => { await acao(p, 'new-post'); await p.waitForSelector('form[data-form="post"] textarea[name="text"]'); await p.fill('form[data-form="post"] textarea[name="text"]', txt); await p.setInputFiles('#photoIn', arq); await sleep(1800); };
    /* cancelar no meio de 3 fotos */
    o.modo = (n) => (n === 2 ? 'prende' : ''); await novo('Post de exemplo com três fotos', [A, B2, C2]); await p.click('#postGo'); await p.waitForFunction(() => /Enviando foto 2 de 3/.test(document.getElementById('postGo').textContent)); await sleep(300);
    const k1 = o.chaves[0]; check('post: a primeira foto já tinha subido', !!k1 && await existe(q, k1), k1); await p.click('form[data-form="post"] .btn.out[data-action="close-modal"]'); await sleep(700);
    const e1 = await p.evaluate(() => { const f = document.querySelector('form[data-form="post"]'); return f && { t: f.querySelector('textarea[name="text"]').value, b: document.getElementById('postGo').textContent.trim(), off: document.getElementById('postGo').disabled, ts: (document.getElementById('toast') || {}).textContent || '' }; });
    check('post: Cancelar durante o envio para o envio; o texto e as fotos continuam', e1 && e1.t === 'Post de exemplo com três fotos' && e1.b === 'Publicar' && !e1.off && /Envio cancelado/.test(e1.ts), e1); await sleep(900);
    check('post: cancelar não deixa a foto guardada no servidor', !!k1 && !(await existe(q, k1)));
    /* agora vai: a resposta da foto se perde uma vez, tentar de novo não guarda outra */
    o.n = 0; o.chaves.length = 0; o.modo = (n) => (n === 1 ? 'chega' : ''); await p.click('#postGo'); await p.waitForFunction(() => /Tentar de novo/.test((document.getElementById('postGo') || {}).textContent || '')); check('post: internet caiu: "Tentar de novo"', /Sem internet|Não publicou/.test(await p.textContent('#pubErr')));
    await p.click('#postGo'); await p.waitForSelector('form[data-form="post"]', { state: 'detached' }); await sleep(600);
    check('post: publicado uma vez, com cada foto guardada uma vez', sql(`SELECT COUNT(*) AS n FROM posts WHERE user_id = '${q.id}'`)[0].n === 1 && o.chaves.length === 4 && o.chaves[0] === o.chaves[1], [o.chaves]);
    /* passou do limite do envio */
    await p.clock.install(); o.n = 0; o.modo = () => 'prende'; await acao(p, 'new-post'); await p.clock.runFor(1000); await p.waitForSelector('form[data-form="post"] textarea[name="text"]'); await p.fill('form[data-form="post"] textarea[name="text"]', 'Post que demora demais'); await p.setInputFiles('#photoIn', [A]); for (let i = 0; i < 6; i++) { await sleep(250); await p.clock.runFor(300); } await p.click('#postGo'); await sleep(300); await p.clock.runFor(30000); const b30 = await p.textContent('#postGo');
    await p.clock.runFor(90000); await sleep(400); const b2 = await p.textContent('#postGo'), er = await p.textContent('#pubErr'); check('foto tem limite maior que 20 segundos; passou dele: "Demorou demais" e "Tentar de novo"', !/Tentar/.test(b30) && b2.trim() === 'Tentar de novo' && /Demorou demais/.test(er), [b30, b2, er]);
    check('post: nenhum erro no app', !p.erros.length, p.erros); await p.context().close();
  };

  const status = async () => {
    const q = await conta('Pessoa Status');
    for (const [tema, W, H] of [['claro', 390, 844], ['escuro', 360, 780]]) {
      const n = `status ${W} ${tema}: `, p = await abre(q, tema, W, H), o = await poe(p), antes = sql(`SELECT COUNT(*) AS n FROM stories WHERE user_id = '${q.id}'`)[0].n; await p.locator('[data-action=new-story]:visible').first().click(); await p.waitForSelector('#snFile', { state: 'attached' }); await p.setInputFiles('#snFile', [V]); await p.waitForSelector('[data-action=stedit-send]:visible'); await sleep(700);
      o.modo = () => 'cai'; await p.click('[data-action=stedit-send]:visible'); await p.waitForSelector('#motivo', { timeout: 5000 }).catch(() => {}); let j = await janela(p); check(n + 'internet caiu: janela "A foto não foi enviada" com "Tentar de novo" e "Cancelar"', jok(j, 'A foto não foi enviada'), j); await foto(p, `envio-falhou-${W}-${tema}`);
      if (j) await p.click('#motivo [data-why=""]'); await sleep(700); check(n + 'Cancelar volta para o editor, sem perder nada', !!(await p.$('#sed')) && !(await p.$('#motivo')) && !(await p.$('[data-action=stedit-send][disabled]')));
      o.modo = () => 'prende'; await p.click('[data-action=stedit-send]:visible'); await p.waitForSelector('.envpil', { timeout: 6000 }).catch(() => {}); const pil = await p.evaluate(() => { const e = document.querySelector('.envpil'), r = e && e.getBoundingClientRect(); return e && { t: e.innerText.replace(/\s+/g, ' ').trim(), dentro: r.left >= 0 && r.right <= innerWidth }; });
      check(n + 'envio demorado: aviso "Enviando foto…" com Cancelar', pil && /Enviando foto….*Cancelar/.test(pil.t) && pil.dentro, pil); await foto(p, `enviando-foto-${W}-${tema}`); if (pil) await p.click('.envpil .btn'); await sleep(500); check(n + 'Cancelar para o envio e mantém o editor', !!(await p.$('#sed')) && !(await p.$('.envpil')) && !(await p.$('#motivo')) && /Envio cancelado/.test(await p.textContent('#toast')));
      o.n = 0; o.modo = (x) => (x === 1 ? 'chega' : ''); o.chaves.length = 0; await p.click('[data-action=stedit-send]:visible'); await p.waitForSelector('#motivo', { timeout: 5000 }).catch(() => {}); if (await p.$('#motivo')) await p.click('#motivo [data-why="de"]'); await p.waitForSelector('#sed', { state: 'detached' }).catch(() => {}); await sleep(500);
      const d = sql(`SELECT COUNT(*) AS n FROM stories WHERE user_id = '${q.id}'`)[0].n; check(n + 'Tentar de novo publica uma vez, com uma foto só guardada', d === antes + 1 && o.chaves.length === 2 && o.chaves[0] === o.chaves[1], [antes, d, o.chaves]); check(n + 'nenhum erro no app', !p.erros.length, p.erros); await p.context().close();
    }
  };

  const video = async () => {
    const f = path.join(TMP, 'v.mp4'); execSync(`ffmpeg -y -loglevel error -f lavfi -i testsrc2=size=360x640:rate=30:duration=4 -f lavfi -i sine=frequency=330:duration=4 -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a aac -movflags +faststart -shortest ${f}`);
    const q = await conta('Pessoa Video'), p = await abre(q), o = await poe(p); let modo = 'prende', chave = ''; await p.route('**/api/status-video?seg=*', async (rt) => { if (modo === 'prende') return; if (modo === 'cai') return rt.abort(); return rt.continue(); }); p.on('response', async (r) => { if (/status-video\?seg/.test(r.url())) { const d = await r.json().catch(() => ({})); chave = d.key || chave; } });
    await p.locator('[data-action=new-story]:visible').first().click(); await p.click('#snew [data-action=vid-abrir]'); await p.waitForSelector('.vidfolha'); await p.setInputFiles('#vidGal', f); await p.waitForFunction(() => document.querySelector('#sed .sed-vid') || !document.getElementById('vidcs')?.hidden, null, { timeout: 20000 }).catch(() => {}); if (!(await p.$('#sed .sed-vid'))) await p.click('[data-action=vid-usar]'); await p.waitForSelector('#sed .sed-vid', { timeout: 40000 }); await sleep(500);
    const manda = () => p.click('[data-action=stedit-send]:visible'); await manda(); await p.waitForSelector('.envcan', { timeout: 4000 }).catch(() => {}); const c = await p.evaluate(() => { const b = document.querySelector('.envcan'), a = document.getElementById('sedenv'); if (!b) return null; const r = b.getBoundingClientRect(), s = a.getBoundingClientRect(); return { t: b.textContent, abaixo: r.top >= s.bottom - 2, h: r.height }; });
    check('vídeo: "Cancelar" embaixo do anel de envio', c && c.t === 'Cancelar' && c.abaixo && c.h >= 44, c); await foto(p, 'video-cancelar-390-claro'); if (c) await p.click('.envcan'); await sleep(500); check('vídeo: Cancelar para o envio e mantém o editor', !!(await p.$('#sed .sed-vid')) && !(await p.$('.envcan')) && !(await p.$('#sedenv')));
    modo = 'cai'; if (!(await p.$('#sedenv'))) await manda(); await p.waitForSelector('#motivo', { timeout: 5000 }).catch(() => {}); let j = await janela(p); check('vídeo: internet caiu: "O vídeo não foi enviado" com "Tentar de novo" e "Cancelar"', jok(j, 'O vídeo não foi enviado'), j); await foto(p, 'video-falhou-390-claro');
    /* o vídeo sobe, a capa fica presa, a pessoa cancela: o vídeo sai do servidor */
    modo = ''; o.modo = () => 'prende'; if (j) await p.click('#motivo [data-why="de"]'); for (let i = 0; i < 20 && !chave; i++) { await sleep(400); chave = (sql(`SELECT key FROM story_videos WHERE user_id = '${q.id}'`)[0] || {}).key || ''; } await sleep(300); const tem = async () => (await q.q('GET', '/api/status-video/' + chave)).s; const s1 = await tem(); if (await p.$('.envcan')) await p.click('.envcan'); await sleep(1200); const s2 = await tem();
    check('vídeo: cancelar depois que ele subiu apaga o arquivo do servidor', s1 === 200 && s2 === 404 && !!(await p.$('#sed .sed-vid')), [chave, s1, s2]); check('vídeo cancelado não gasta o limite do dia nem vira status', sql(`SELECT COUNT(*) AS n FROM stories WHERE user_id = '${q.id}'`)[0].n === 0);
    o.modo = () => ''; if (!(await p.$('#sedenv'))) await manda(); await p.waitForSelector('#sed', { state: 'detached' }).catch(() => {}); await sleep(500); const fim = sql(`SELECT video FROM stories WHERE user_id = '${q.id}'`); check('vídeo: enviar de novo publica uma vez', fim.length === 1 && !!fim[0].video, fim); check('vídeo: nenhum erro no app', !p.erros.length, p.erros); await p.context().close();
  };

  const servidor = async () => {
    const q = await conta('Pessoa Servidor'), x = await conta('Outra Pessoa'), id = crypto.randomUUID(), manda = async (u, dono = q) => { const c = await br.newContext(); await c.addCookies([dono.ck]); const r = await c.request.post(`${B}/api/upload?id=${u}`, { data: fs.readFileSync(A), headers: { 'content-type': 'image/jpeg' } }); const d = await r.json(); await c.close(); return { s: r.status(), ...d }; };
    const a = await manda(id), b = await manda(id); check('servidor: a mesma foto enviada duas vezes fica guardada uma vez', a.key && a.key === b.key && sql(`SELECT COUNT(*) AS n FROM uploads WHERE user_id = '${q.id}'`)[0].n === 1, [a, b]);
    const o = await manda(id, x); check('servidor: outra pessoa não recebe a foto de ninguém com o mesmo código', o.key !== a.key, o);
    await x.q('DELETE', '/api/upload?id=' + id); check('servidor: outra pessoa não apaga a sua foto', await existe(q, a.key));
    const ps = await q.q('POST', '/api/posts', { cat: 'geral', scope: 'brasil', text: 'Post com foto de exemplo', image: a.key }); await q.q('DELETE', '/api/upload?id=' + id); check('servidor: foto que já está num post não é apagada', ps.s < 300 && await existe(q, a.key), ps);
    const i2 = crypto.randomUUID(), l = await manda(i2); await q.q('DELETE', '/api/upload?id=' + i2); check('servidor: foto cancelada é apagada', !!l.key && !(await existe(q, l.key)), l);
  };
  const PT = process.env.PARTE || '', fila = Object.entries({ post, status, video, servidor }).filter(([n]) => !PT || PT === n);
  await Promise.all([0, 1].map(async () => { let x; while ((x = fila.shift())) await x[1]().catch((e) => check(x[0] + ': sem erro no teste', false, String(e))); }));
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
