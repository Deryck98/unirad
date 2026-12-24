/* Vídeo no status: limites (30 s, 15 MB, 3 por dia), entrega em pedaços, limpeza do arquivo e das linhas antigas, fora da
   cópia de segurança, feed e chat sem vídeo, anônimo, assistir sem gravar no banco, criação e visualizador no celular.
   Os vídeos são desenhados pelo ffmpeg (listras e um apito), sem pessoas.
   Como rodar: npx wrangler dev --port 8787 --test-scheduled e depois: node testes/status-video.cjs */
const { chromium, devices } = require('playwright'); const { execFileSync, spawnSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const B = process.env.B || 'http://127.0.0.1:8787', RAIZ = process.env.RAIZ || path.join(__dirname, '..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'vid-'));
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wr = (...a) => execFileSync('npx', ['wrangler', ...a], { cwd: RAIZ, stdio: 'pipe' }).toString();
const sql = (q) => JSON.parse(wr('d1', 'execute', 'unirad-db', '--local', '--json', '--command', q))[0].results;
const noDeposito = (k, b = 'unirad-fotos') => spawnSync('npx', ['wrangler', 'r2', 'object', 'get', `${b}/${k}`, '--local', '--file', path.join(T, 'x')], { cwd: RAIZ }).status === 0;
/* tudo o que está no banco, sem a hora do último uso (que não é do vídeo) */
const foto = () => { const f = path.join(T, 'b.sql'); fs.rmSync(f, { force: true }); wr('d1', 'export', 'unirad-db', '--local', '--no-schema', '--output', f); return crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex'); };
const ff = (nome, seg, tam, ...x) => { const f = path.join(T, nome); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `testsrc2=size=${tam}:rate=30:duration=${seg}`, '-f', 'lavfi', '-i', `sine=frequency=330:duration=${seg}`, ...x, '-shortest', f]); return f; };
const h264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart'];

(async () => {
  const curto = ff('curto.mp4', 8, '360x640', ...h264, '-b:v', '600k'), longo = ff('longo.mp4', 48, '720x1280', ...h264, '-b:v', '9000k'), webm = ff('w.webm', 4, '180x320', '-c:v', 'libvpx', '-b:v', '300k', '-c:a', 'libopus');
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=document-user-activation-required'] }), stamp = Date.now(), erros = [];
  const novo = async (nome, op = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], locale: 'pt-BR', serviceWorkers: 'block', permissions: ['camera', 'microphone'], ...op }); const r = c.request; let x;
    for (let i = 0; i < 6; i++) { x = await r.post(B + '/api/signup', { data: { idade: true, name: nome, email: `v${stamp}${nome.replace(/\W/g, '')}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 3, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (x.status() < 300) break; }
    const u = (await x.json()).user; { const m = /unirad_session=([^;]+)/.exec(x.headers()['set-cookie'] || ''); await c.clearCookies(); await c.addCookies([{ name: 'unirad_session', value: m[1], url: B, httpOnly: true, secure: false }]); }
    await c.addInitScript(() => { try { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch { /* página em branco */ } });
    const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => erros.push(e.message)); return { c, r, u, p };
  };
  const envia = (q, f, seg, h = {}) => q.r.post(`${B}/api/status-video?seg=${seg}`, { data: Buffer.isBuffer(f) ? f : fs.readFileSync(f), headers: { 'content-type': 'video/mp4', ...h } });
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const capa = async (q) => (await (await q.r.post(B + '/api/upload', { data: PNG, headers: { 'content-type': 'image/png' } })).json()).key;
  const posta = async (q, key, x = {}) => { const r = await q.r.post(B + '/api/stories', { data: { image: await capa(q), text: '', bg: 0, video: key, ...x } }); return { s: r.status(), d: await r.json() }; };
  const lista = async (q) => { const r = await (await q.r.get(B + '/api/stories')).json(); return r; };
  const acha = (o, id) => { let a = null; const v = (x) => { if (!x || typeof x !== 'object') return; if (x.id === id && x.stickers !== undefined) a = x; Object.values(x).forEach(v); }; v(o); return a; };

  const lim = fs.readFileSync(path.join(RAIZ, 'limites.js'), 'utf8');
  check('30 s, 15 MB e 3 por dia ficam num lugar só (limites.js)', /VIDEO_SEG_MAX = 30;/.test(lim) && /VIDEO_MB_MAX = 15;/.test(lim) && /VIDEO_DIA_MAX = 3;/.test(lim));
  const criar = async () => {
  /* ---- criar (celular): galeria com corte e redução */
  const C = await novo('Caio Criador Teste'), q = C.p; await q.goto(B + '/');
  const camera = async () => { await q.click('[data-action=new-story]:visible'); await q.click('#snew [data-action=vid-abrir]'); await q.waitForSelector('.vidfolha'); await q.waitForFunction(() => /\d de 3/.test(document.querySelector('.vidchips').textContent)); };
  await camera(); const txt = await q.textContent('.vidfolha'); check('menu de vídeo mostra 30 s, 15 MB e quantos já foram', /até 30 s/.test(txt) && /até 15 MB/.test(txt) && /0 de 3 hoje/.test(txt));
  await q.goBack(); await sleep(350); check('voltar fecha só o menu de vídeo', !(await q.$('#stvid')) && !!(await q.$('#snew')));
  await q.click('#snew [data-action=vid-abrir]'); await q.waitForSelector('.vidfolha'); await sleep(500);
  { const bx = await (await q.$('.vidfolha .grab')).boundingBox(), c2 = await C.c.newCDPSession(q), tq = (t, y) => c2.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x: 195, y }] }); await tq('touchStart', bx.y + 8); for (let y = 20; y < 320; y += 30) { await tq('touchMove', bx.y + y); await sleep(16); } await tq('touchEnd'); await sleep(600); check('arrastar para baixo fecha o menu de vídeo', !(await q.$('#stvid')) && !!(await q.$('#snew'))); }
  await q.click('#snew [data-action=vid-abrir]'); await sleep(400);
  await q.setInputFiles('#vidGal', longo); await q.waitForSelector('#vidcs:not([hidden])'); check('vídeo de 48 s: oferece cortar para 30 s', /0:48.*30 segundos/.test(await q.textContent('#vidct')), await q.textContent('#vidct'));
  await q.evaluate(() => { const r = document.getElementById('vidini'); r.value = 10; r.dispatchEvent(new Event('input', { bubbles: true })); }); check('escolhe o trecho', /De 0:10 até 0:40/.test(await q.textContent('#vidcf')));
  await q.click('[data-action=vid-usar]'); await q.waitForSelector('#vidprep'); check('mostra que está preparando no celular', /Preparando….*Não feche o app/s.test(await q.textContent('.vidgira')));
  await q.waitForSelector('#sed .sed-vid', { timeout: 90000 }); const v = await q.evaluate(async () => { const e = document.querySelector('.sed-vid'); return { d: e.duration, w: e.videoWidth, h: e.videoHeight }; });
  check('sai com até 30 s e em 720p', v.d <= 30.8 && v.d > 27 && Math.max(v.w, v.h) <= 1280, JSON.stringify(v));
  await q.route('**/api/status-video?seg=*', async (r) => { await sleep(500); await r.continue(); });
  const env = q.waitForFunction(() => /\d+%.*Enviando…/.test((document.getElementById('sedenv') || {}).textContent || '')).then(() => true, () => false);
  await q.click('[data-action=stedit-send]:visible'); check('mostra o progresso do envio', await env); await q.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 20000 });
  await sleep(500); const meu = sql(`SELECT video, video_seg AS s, image FROM stories WHERE user_id = '${C.u.id}'`); check('status publicado com capa e vídeo', meu.length === 1 && !!meu[0].video && !!meu[0].image && meu[0].s === 30, JSON.stringify(meu));
  await q.reload(); await q.waitForSelector('.stitem'); await sleep(500); await q.click('.stitem [data-action=st-open]'); await q.waitForFunction(() => { const v = document.querySelector('.stad-vid video'); return v && v.currentTime > 0.4; });
  const salto = await q.evaluate(async () => { const v = document.querySelector('.stad-vid video'), r = document.getElementById('stvr'), o = []; for (const x of [800, 200]) { r.value = x; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((f) => setTimeout(f, 1200)); o.push(Math.round(v.currentTime)); } return { d: v.duration, o, som: v.webkitAudioDecodedByteCount }; });
  check('o vídeo feito no celular avança e volta pela barra', salto.o[0] >= 24 && salto.o[0] <= 27 && salto.o[1] >= 6 && salto.o[1] <= 9, JSON.stringify(salto)); check('o vídeo reduzido leva o som junto', salto.som > 0, salto.som); await q.goBack(); await sleep(400);
    const cur2 = await q.evaluate(async (k) => { const r = await fetch('/api/status-video/' + k); return (await r.blob()).size; }, meu[0].video); check('o arquivo guardado é o reduzido: bem menos de 15 MB', cur2 > 100000 && cur2 < 9 * 1048576, `${(fs.statSync(longo).size / 1048576).toFixed(1)} MB viraram ${(cur2 / 1048576).toFixed(1)} MB`);

  /* não coube nem reduzido: com o limite do app em 1 MB, só neste teste, dá para ver sem esperar um vídeo enorme */
  const D = await novo('Duda Grande Teste'), d = D.p; await d.route('**/limites.js*', async (r) => { const t = await (await r.fetch()).text(); await r.fulfill({ contentType: 'text/javascript', body: t.replace('VIDEO_MB_MAX = 15', 'VIDEO_MB_MAX = 1') }); });
  await d.goto(B + '/'); await d.click('[data-action=new-story]:visible'); await d.click('#snew [data-action=vid-abrir]'); await d.waitForSelector('.vidfolha'); await d.setInputFiles('#vidGal', ff('m.mp4', 10, '720x1280', ...h264, '-b:v', '6000k')); await d.click('[data-action=vid-usar]:not([disabled])');
  await d.waitForSelector('[data-action=vid-cortar]', { timeout: 30000 }); const nc = await d.textContent('.vidcartao'); check('não coube: avisa claramente e oferece cortar', /Não coube em 1 MB/.test(nc) && /Cortar para [3-9] s/.test(nc) && /Escolher outro/.test(nc), nc);
  if (process.env.FOTO) await d.screenshot({ path: process.env.FOTO });
  check('o que não coube não foi enviado', sql(`SELECT COUNT(*) AS n FROM story_videos WHERE user_id = '${D.u.id}'`)[0].n === 0);
  await d.click('[data-action=vid-cortar]'); await d.waitForSelector('#vidcs:not([hidden])'); await d.click('[data-action=vid-usar]:not([disabled])'); await d.waitForSelector('#sed .sed-vid', { timeout: 30000 }); check('cortado, coube e abriu no editor', true); await D.c.close();

  /* gravar pela câmera (câmera de mentira do navegador) */
  await camera(); await q.click('[data-action=vid-gravar]'); await q.waitForFunction(() => { const c = document.getElementById('vidcam'); return c && c.videoWidth > 0; }); await q.click('#vidbot'); await sleep(2300);
  check('gravando: mostra o tempo e o máximo', /0:0[1-3] \/ 0:30/.test(await q.textContent('#vidtempo')) && /máximo 30 s/.test(await q.textContent('#viddica'))); await q.click('#vidbot'); await q.waitForSelector('#sed .sed-vid', { timeout: 15000 }); check('a gravação abre no editor de status', true);
  await q.goBack(); await sleep(400); check('voltar no editor pergunta antes de jogar o vídeo fora', /sair|descartar/i.test(await q.textContent('#sed'))); await q.goto('about:blank');
  /* o limite conta status COM VÍDEO publicados e ainda no ar (limite-video): mais 2 iguais ao já publicado = 3 */
  for (let i = 0; i < 2; i++) sql(`INSERT INTO stories (id, user_id, text, bg, image, anon, region, created_at, video, video_seg) SELECT '${crypto.randomUUID()}', user_id, text, bg, image, anon, region, created_at, '${crypto.randomUUID()}.mp4', video_seg FROM stories WHERE user_id = '${C.u.id}' AND video IS NOT NULL LIMIT 1`);
  await q.goto(B + '/'); await camera(); check('no limite do dia: aviso claro e vídeo travado, foto liberada', /já enviou 3 vídeos/.test(await q.textContent('.vidaviso')) && await q.isDisabled('[data-action=vid-gravar]') && await q.isDisabled('[data-action=vid-galeria]') && await q.isEnabled('[data-action=vid-foto]'));
  };

  const servidor = async () => {
  const A = await novo('Lia Autora Teste'), V = await novo('Beto Vendo Teste');

  /* ---- servidor: limites */
  const s31 = await envia(A, curto, 31); check('servidor recusa mais de 30 s', s31.status() === 400 && /30 segundos/.test(await s31.text()), s31.status());
  const mente = await envia(A, ff('l2.mp4', 40, '180x320', ...h264, '-b:v', '100k'), 20); check('servidor confere a duração dentro do arquivo (40 s dizendo 20 s)', mente.status() === 400, mente.status());
  const cheio = Buffer.concat([fs.readFileSync(curto), Buffer.alloc(15 * 1048576)]); const g = await envia(A, cheio, 8); check('servidor recusa mais de 15 MB, com aviso claro', g.status() === 413 && /15 MB/.test(await g.text()), g.status());
  const nv = await envia(A, PNG, 5); check('servidor recusa arquivo que não é vídeo', nv.status() === 400, nv.status());
  check('envio recusado não conta no dia', (await (await A.r.get(B + '/api/status-video')).json()).usados === 0);
  const antesUp = sql('SELECT COUNT(*) AS n FROM uploads')[0].n;
  const up = await envia(A, curto, 8), k1 = up.status() === 201 ? (await up.json()).key : ''; check('vídeo certo é aceito', /\.mp4$/.test(k1), up.status());
  check('vídeo fica fora da tabela de fotos (não entra na cópia diária)', sql('SELECT COUNT(*) AS n FROM uploads')[0].n === antesUp);
  check('outra pessoa não publica o meu vídeo', (await posta(V, k1)).s === 400);
  const p1 = await posta(A, k1); check('publica o status com vídeo', p1.s === 201, JSON.stringify(p1.d).slice(0, 80));
  check('o mesmo vídeo não vai em dois status', (await posta(A, k1)).s === 409);
  const x1 = acha(await lista(V), p1.d.id); check('quem abre a barra recebe a capa, o vídeo e a duração', !!x1 && x1.video === k1 && x1.vseg === 8 && !!x1.image);

  /* ---- entrega em pedaços */
  const tam = fs.statSync(curto).size, u1 = `${B}/api/status-video/${k1}`, f1 = await V.r.get(u1, { headers: { range: 'bytes=0-999' } });
  check('entrega em partes (206)', f1.status() === 206 && f1.headers()['content-range'] === `bytes 0-999/${tam}` && (await f1.body()).length === 1000, f1.headers()['content-range']);
  const f2 = await V.r.get(u1, { headers: { range: 'bytes=-50' } }); check('pedaço do fim', f2.status() === 206 && Buffer.compare(await f2.body(), fs.readFileSync(curto).subarray(-50)) === 0);
  check('pedaço fora do arquivo: 416', (await V.r.get(u1, { headers: { range: `bytes=${tam + 5}-` } })).status() === 416);
  check('guarda no aparelho só até vencer', /private, max-age=8[0-6]\d\d\d, immutable/.test(f1.headers()['cache-control']), f1.headers()['cache-control']);
  const fora = await br.newContext(); check('sem entrar na conta não assiste', (await fora.request.get(u1)).status() === 401); await fora.close();

  /* ---- enviar não gasta a vez: só status publicado conta (o limite de 3 e o aviso estão em testes/limite-video.cjs) */
  const tres = await Promise.all([1, 2, 3, 4].map(() => envia(A, webm, 4))); const st = tres.map((r) => r.status()).sort().join();
  check('envios ao mesmo tempo passam (teto contra abuso bem acima); o limite é conferido ao publicar', st === '201,201,201,201', st);
  check('enviar sem publicar não conta no dia', (await (await A.r.get(B + '/api/status-video')).json()).usados === 1);
  const bons = []; for (const r of tres) if (r.status() === 201) bons.push((await r.json()).key);

  /* ---- só no status */
  const fd = await V.r.post(B + '/api/posts', { data: { text: 'texto do post', image: bons[0], cat: 'geral' } }), fdT = await fd.text();
  check('feed não aceita vídeo', fd.status() >= 400 || !fdT.includes('.webm'), fd.status());
  const cv = await (await V.r.post(B + '/api/chats', { data: { userId: A.u.id } })).json(), cid = cv.id || (cv.chat && cv.chat.id), cm = await V.r.post(`${B}/api/chats/${cid}/messages`, { data: { image: bons[0] } }), cht = { chat: !!cid, s: cm.status(), ok: cm.status() < 300 };
  check('chat não aceita vídeo', sql(`SELECT COUNT(*) AS n FROM posts WHERE image LIKE '%.webm' OR image LIKE '%.mp4'`)[0].n === 0 && !cht.ok, JSON.stringify(cht));

  /* ---- anônimo */
  const pa = await posta(A, bons[0], { anon: true }), xa = JSON.stringify(((await lista(V)).groups || []).find((q) => q.stories.some((z) => z.id === pa.d.id)) || {});
  check('vídeo anônimo aparece sem revelar o autor', pa.s === 201 && xa.includes(bons[0]) && !xa.includes(A.u.id) && !xa.includes('Lia Autora'), xa.slice(0, 60));
  check('vídeo anônimo não marca presença nem carrega o autor na resposta', !JSON.stringify((await V.r.get(`${B}/api/status-video/${bons[0]}`)).headers()).includes(A.u.id));
  const antesDel = (await (await A.r.get(B + '/api/status-video')).json()).usados;
  await A.r.delete(`${B}/api/stories/${pa.d.id}`);
  check('apagar o status apaga o arquivo na hora', (await V.r.get(`${B}/api/status-video/${bons[0]}`)).status() === 404 && !noDeposito('sv/' + bons[0]));
  check('apagar o status devolve a vaga na hora', antesDel === 2 && (await (await A.r.get(B + '/api/status-video')).json()).usados === 1, antesDel);

  /* ---- visualizador (celular) */
  const p = V.p, ped = []; p.on('request', (r) => { if (r.url().includes('/api/')) ped.push(r.method() + ' ' + new URL(r.url()).pathname); });
  await p.goto(B + '/'); await p.waitForSelector('.stitem [data-action=st-open]'); await sleep(600);
  check('com o status fechado o vídeo não é baixado', !ped.some((x) => x.includes('/api/status-video/')));
  const gi = async () => p.$$eval('.stitem', (l) => l.findIndex((e) => /Lia/.test(e.textContent))); const abre = async () => { const i = await gi(); await p.click(`.stitem:nth-child(${i + 1}) [data-action=st-open]`); };
  await abre(); const est = () => p.evaluate(() => { const v = document.querySelector('#stv .stad-vid video'); return v && { t: v.currentTime, par: v.paused, mudo: v.muted, d: v.duration, pct: parseFloat(document.querySelector('.stprog i.cur b').style.width) || 0 }; });
  await p.waitForFunction(() => { const v = document.querySelector('#stv .stad-vid video'); return v && v.currentTime > 1; }); let e = await est();
  check('abre tocando e SEM som', !e.par && e.mudo); check('a barra de cima segue o tempo do vídeo', Math.abs(e.pct - e.t / e.d * 100) < 4, `${e.pct} / ${(e.t / e.d * 100).toFixed(1)}`);
  await sleep(1500); const b0 = foto(); ped.length = 0;
  await p.click('#stvs'); check('botão de som liga o som', !(await est()).mudo); await p.click('#stvs'); check('e desliga', (await est()).mudo);
  await p.click('#stvp'); await sleep(200); e = await est(); await sleep(500); check('botão de pausa para o vídeo e mostra o ▶ grande', e.par && (await est()).t === e.t && await p.isVisible('.stvplay'));
  await p.click('.stvplay'); await sleep(300); check('▶ continua', !(await est()).par);
  const arrasta = (v, solta) => p.evaluate(([v, solta]) => { const r = document.getElementById('stvr'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); if (solta) r.dispatchEvent(new Event('change', { bubbles: true })); }, [v, solta]);
  await arrasta(700); await sleep(200); check('arrastar a barra de baixo mostra de onde vai continuar', /Solte para continuar de 0:06/.test(await p.textContent('.stvdica')) && (await est()).par);
  await arrasta(250, true); await sleep(350); e = await est(); check('soltar continua daquele ponto', !e.par && e.t >= 1.9 && e.t < 3.4 && !(await p.$('.stvdica')), e.t);
  const cd = await p.context().newCDPSession(p), toque = (t, x, y) => cd.send('Input.dispatchTouchEvent', { type: t, touchPoints: t === 'touchEnd' ? [] : [{ x, y }] });
  await toque('touchStart', 195, 330); await sleep(700); const esc = await p.evaluate(() => ['.sthead', '.stprog', '.stfoot', '.stvbar'].map((q) => getComputedStyle(document.querySelector('#stv ' + q)).opacity).join()); e = await est();
  check('segurar pausa e esconde tudo (barras, cabeçalho e rodapé)', e.par && esc === '0,0,0,0', esc); await toque('touchEnd'); await sleep(350); check('soltar continua', !(await est()).par && !!(await p.$('#stv')));
  { const bx = await (await p.$('#stvr')).boundingBox(), y = bx.y + bx.height / 2, id0 = await p.getAttribute('.stad-vid img', 'src'); await toque('touchStart', bx.x + 30, y); for (let k = 30; k <= bx.width * 0.5; k += 12) { await toque('touchMove', bx.x + k, y + k / 8); await sleep(16); } await sleep(150); const dica = await p.textContent('.stvdica').catch(() => ''); await toque('touchEnd'); await sleep(350); e = await est();
    check('com o dedo na barra: escolhe o ponto e não troca nem fecha o status', /continuar de 0:0[345]/.test(dica) && !!e && !e.par && e.t > 2.5 && e.t < 6 && (await p.getAttribute('.stad-vid img', 'src')) === id0, `${dica} ${e && e.t}`); }
  check('assistir, pausar, voltar e segurar: nenhum pedido que grave', ped.every((x) => x.startsWith('GET /api/status-video/')), [...new Set(ped)].join(' | '));
  check('o banco ficou idêntico depois de assistir', foto() === b0);
  check('"já visto": uma linha só, na primeira vez', sql(`SELECT COUNT(*) AS n FROM story_views WHERE story_id = '${p1.d.id}'`)[0].n === 1);
  await toque('touchStart', 195, 250); for (let y = 270; y < 620; y += 35) { await toque('touchMove', 195, y); await sleep(16); } await toque('touchEnd'); await sleep(500); check('arrastar para baixo fecha', !(await p.$('#stv')));
  check('ao fechar, para de baixar o vídeo', !(await p.$('.stad-vid')));
  const outro = await A.r.post(B + '/api/stories', { data: { text: 'status de texto depois', bg: 1 } }); await p.reload(); await p.waitForSelector('.stitem [data-action=st-open]'); await sleep(600); await abre();
  check('o status de texto depois do vídeo existe', outro.status() === 201);
  await p.waitForSelector('#stv'); if (!(await p.$('.stad-vid'))) { await p.touchscreen.tap(30, 330); await sleep(400); } await p.waitForSelector('.stad-vid');
  check('toque na esquerda volta para o vídeo', true); await p.touchscreen.tap(360, 330); await sleep(400); check('toque na direita avança', !(await p.$('.stad-vid')) && !!(await p.$('#stv')));
  await p.touchscreen.tap(30, 330); await p.waitForSelector('.stad-vid'); await sleep(500); await arrasta(930, true); await p.waitForFunction(() => document.querySelector('#stv') && !document.querySelector('.stad-vid'), null, { timeout: 6000 }); check('no fim do vídeo passa para o próximo status', /texto depois/.test(await p.textContent('#stv')));
  await p.goto('about:blank');

  /* ---- vencimento: arquivo, status e linhas antigas */
  const velho = Date.now() - 24 * 3600e3 - 60000; sql(`UPDATE stories SET created_at = ${velho} WHERE id = '${p1.d.id}'`); sql(`UPDATE story_videos SET created_at = ${velho} WHERE key = '${k1}'`);
  const orfao = bons[1], h28 = Date.now() - 28 * 3600e3; sql(`UPDATE story_videos SET created_at = ${h28} WHERE key = '${orfao}'`); check('antes da limpeza o arquivo existe', noDeposito('sv/' + k1) && noDeposito('sv/' + orfao));
  const kv = (await (await envia(V, webm, 4)).json()).key; await posta(V, kv);
  await fetch(B + '/__scheduled?cron=*/10+*+*+*+*'); await sleep(3000);
  check('venceu 24 h: a rotina de 10 min apaga o status e o arquivo', !noDeposito('sv/' + k1) && sql(`SELECT COUNT(*) AS n FROM stories WHERE id = '${p1.d.id}'`)[0].n === 0);
  check('vídeo enviado e nunca publicado também é apagado', !noDeposito('sv/' + orfao));
  check('linhas antigas de story_videos somem (a tabela não cresce sem fim)', sql(`SELECT COUNT(*) AS n FROM story_videos WHERE created_at < ${Date.now() - 27 * 3600e3}`)[0].n === 0);
  check('vídeo no ar continua', noDeposito('sv/' + kv));
  await fetch(B + '/__scheduled?cron=0+7+*+*+*'); await sleep(4000); check('vídeo não vai para a cópia de segurança das fotos', !noDeposito('sv/' + kv, 'unirad-fotos-copia') && !noDeposito(kv, 'unirad-fotos-copia') && noDeposito('sv/' + kv));
  const plano = sql(`EXPLAIN QUERY PLAN SELECT COUNT(*) FROM story_videos WHERE user_id = 'a' AND created_at > 1`).concat(sql('EXPLAIN QUERY PLAN SELECT key FROM story_videos WHERE created_at < 1 ORDER BY created_at LIMIT 90')).map((r) => r.detail).join(' | '); check('contagem e limpeza usam os índices', /idx_story_videos_user/.test(plano) && /idx_story_videos_time/.test(plano) && !/SCAN/.test(plano), plano);
  const del = await V.r.delete(B + '/api/me', { data: { password: 'senha12345' } }); if (del.status() < 300) check('conta apagada: vídeo e linhas também', !noDeposito('sv/' + kv) && sql(`SELECT COUNT(*) AS n FROM story_videos WHERE user_id = '${V.u.id}'`)[0].n === 0); else check('conta apagada: vídeo e linhas também', false, del.status());
  };
  /* PARTE=servidor ou PARTE=criar roda só um pedaço */
  if (process.env.PARTE !== 'criar') await servidor(); if (process.env.PARTE !== 'servidor') await criar();
  check('sem erro na tela', !erros.length, erros.join(' | ').slice(0, 300));
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); fs.rmSync(T, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK, ${fail + 1} falhas (parou no meio)`); process.exit(2); });
