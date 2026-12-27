/* Zoom com dois dedos + comentários com teclado + rodinha do raio (dez/2026). No código antigo falha. Só nomes inventados e fotos desenhadas.
   Uso: node testes/zoom-comentarios.cjs (servidor local; CAP=pasta guarda as telas; PARTE=feed|tela|status|chat|outros|coment|perfil roda só uma;
   LARG=360|390 e TEMA=claro|escuro limitam a tela) */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAP || '', PARTE = process.env.PARTE || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 400) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), T0 = Date.now(), quer = (n) => !PARTE || PARTE.split(',').includes(n);
const larg = (process.env.LARG || '390,360').split(',').map(Number), temas = (process.env.TEMA || 'claro,escuro').split(',');
if (CAP) fs.mkdirSync(CAP, { recursive: true });

(async () => {
  sql('DELETE FROM pw_log'); const br = await chromium.launch();
  /* ---- fotos desenhadas no navegador: mesa com placas e letras pequenas, para ver o zoom ---- */
  const dc = await br.newPage();
  const desenha = async (w, h, cor, tx) => Buffer.from(await dc.evaluate(([w, h, cor, tx]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), u = Math.min(w, h) / 100, g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, cor[0]); g.addColorStop(1, cor[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = u / 3; for (let i = 0; i < w + h; i += u * 9) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i - h, h); x.stroke(); }
    x.translate(w / 2, h / 2); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -u * 8, u * 24, 0, 7); x.fill(); x.fillStyle = cor[1]; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(0, -u * 8); x.arc(0, -u * 8, u * 20, i * 2.094 - 0.5, i * 2.094 + 0.55); x.fill(); } x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -u * 8, u * 5, 0, 7); x.fill();
    x.textAlign = 'center'; x.font = `700 ${u * 7}px sans-serif`; x.fillText(tx, 0, u * 28); x.font = `${u * 2.4}px sans-serif`; x.fillText('letras pequenas: agora dá para ler', 0, u * 34); return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, [w, h, cor, tx]), 'base64');
  const conta = async (name, i) => { const r = await fetch(B + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, name, email: `zc${i}x${T0}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 8e5)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false }) }); const d = await r.json(); if (!d.user) throw new Error(JSON.stringify(d)); return { id: d.user.id, tk: /unirad_session=([^;]+)/.exec(r.headers.get('set-cookie'))[1] }; };
  const A = await conta('Autora Exemplo', 1), V = await conta('Leitora Exemplo', 2);
  const J = async (U, m, u, b) => { const r = await fetch(B + u, { method: m, headers: { cookie: 'unirad_session=' + U.tk, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const d = await r.json().catch(() => ({})); if (!r.ok) console.log('   ', m, u, r.status, JSON.stringify(d).slice(0, 160)); return d; };
  const sobe = async (U, w, h, cor, tx, mini) => { const env = async (q, b) => (await (await fetch(`${B}/api/upload?${q}`, { method: 'POST', headers: { cookie: 'unirad_session=' + U.tk, 'content-type': 'image/jpeg' }, body: b })).json()).key; const k = await env(`w=${w}&h=${h}`, await desenha(w, h, cor, tx)); if (mini) await env('thumb=' + k, await desenha(Math.round(w / 2), Math.round(h / 2), cor, tx)); return k; };
  const AZ = ['#1d4f91', '#0b2340'], VD = ['#2f8f6b', '#123c2d'], RX = ['#7a4fa3', '#2b1746'];
  const f1 = await sobe(A, 1600, 1280, AZ, 'Desenho um', true), f2 = await sobe(A, 1600, 1280, VD, 'Desenho dois', true), f3 = await sobe(A, 1200, 1500, RX, 'Desenho três', true), av = await sobe(A, 1080, 1080, VD, 'Perfil');
  const post = async (b) => (await J(A, 'POST', '/api/posts', { cid: crypto.randomUUID(), cat: 'geral', scope: 'brasil', anon: false, ...b })).id;
  sql(`DELETE FROM posts; UPDATE users SET avatar = '${av}', verified = 1 WHERE id = '${A.id}'; INSERT OR IGNORE INTO follows (follower_id, followee_id, created_at, status) VALUES ('${V.id}','${A.id}',1,'ok'),('${A.id}','${V.id}',1,'ok')`);
  const PC = await post({ text: 'Três desenhos para passar para o lado.', image: f1, fotos: [f2, f3] }), P1 = await post({ text: 'Desenho de exemplo. Só a imagem amplia; o texto fica parado.', image: f1 });
  const FR = ['É por isso que, antes de começar, eu me apresento, digo o meu nome e a minha função e explico cada passo do exame para a pessoa ficar tranquila e colaborar com o posicionamento até o fim, sem pressa.', 'Boa dica!', 'Aqui no plantão fazemos igual.', 'Concordo demais.', 'Vou levar para a equipe.', 'Obrigada por compartilhar.', 'Isso ajuda muito.'];
  const cids = []; for (let i = 0; i < FR.length; i++) cids.push((await J(i % 2 ? V : A, 'POST', `/api/posts/${P1}/comments`, { text: FR[i], anon: i === 3 })).id);
  const video = path.join(os.tmpdir(), `zc${T0}.mp4`); let temVideo = false;
  if (quer('status')) {
    await J(A, 'POST', '/api/stories', { image: f3, text: 'A legenda fica parada', bg: 0 });
    try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=720x1280:r=24:d=12', '-f', 'lavfi', '-i', 'sine=f=330:d=12', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-b:v', '900k', '-movflags', '+faststart', video]);
      const vk = (await (await fetch(B + '/api/status-video?seg=12', { method: 'POST', headers: { cookie: 'unirad_session=' + A.tk, 'content-type': 'video/mp4' }, body: fs.readFileSync(video) })).json()).key; temVideo = !!(await J(A, 'POST', '/api/stories', { image: await sobe(A, 720, 1280, AZ, 'Capa'), text: '', bg: 0, video: vk })).id; fs.unlinkSync(video); } catch (e) { console.log('    sem vídeo: ' + String(e).slice(0, 120)); }
    await J(A, 'POST', '/api/stories', { fromPost: P1, text: '', bg: 1 });
  }
  const cv = crypto.randomUUID(), [ua, ub] = [A.id, V.id].sort(); let cur = null;
  sql(`INSERT INTO convs (id, user_a, user_b, created_at, last_at, a_read, b_read) VALUES ('${cv}','${ua}','${ub}',${T0},${T0},${T0},${T0}); INSERT INTO messages (id, conv_id, sender_id, text, image, created_at) VALUES ('${crypto.randomUUID()}','${cv}','${A.id}','Olha o desenho','${f1}',${T0})`);
  if (quer('outros')) {
    const c = await J(A, 'POST', '/api/cursos', { titulo: 'Curso Exemplo', descricao: 'Curso inventado, só para o teste.', modalidade: 'online', preco: 'R$ 99,90', link: 'https://exemplo.com/curso', imagem: f1 }); cur = c.slug || (c.curso && c.curso.slug);
    sql(`UPDATE cursos SET estado = 'aprovado'; UPDATE quiz_perguntas SET ativo = 0; ${[1, 2, 3, 4, 5, 6, 7, 8].map((i) => `INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, tipo, tema, enunciado) VALUES ('zc-${T0}-${i}', '${f2}', '["Um","Dois","Tres","Quatro"]', 1, 'Explicação', 'https://exemplo.com', 'CC0', 'Desenho', 1, ${T0}, 'imagem', 'Tema', 'Qual é o desenho?')`).join('; ')}`);
  }

  for (const W of larg) for (const tema of temas) {
    const H = W === 390 ? 844 : 640, tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: 2, serviceWorkers: 'block' }); await c.addCookies([{ name: 'unirad_session', value: V.tk, url: B }]);
    await c.addInitScript(([t, now]) => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return /^unirad-exame-visto/.test(String(k)) ? '1' : g.call(this, k); }; for (const [a, z] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(now), unirad_inst_hide: String(now + 9e9), unirad_chtip: '1' })) localStorage.setItem(a, z); }, [tema, T0]);
    let kb = false; const p = await c.newPage(); p.setDefaultTimeout(9000); const cd = await c.newCDPSession(p), erros = []; p.on('pageerror', (e) => { if (!/localStorage/.test(String(e))) erros.push(String(e)); });
    const T = (type, l) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
    const vai = async (a, b, n = 8) => { for (let i = 1; i <= n; i++) { await T('touchMove', a.map((q, j) => [q[0] + (b[j][0] - q[0]) * i / n, q[1] + (b[j][1] - q[1]) * i / n])); await sleep(16); } };
    const par = (x, y, d) => [[x - d, y + d * 0.8], [x + d, y - d * 0.8]];
    const foto = async (n, l = []) => { if (!CAP) return; await p.evaluate((l) => { for (const [x, y] of l) { const d = document.createElement('i'); d.className = 'zdedo'; d.style.cssText = `position:fixed;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(245,179,1,.4);border:2px solid #f5b301;z-index:99999;pointer-events:none;box-sizing:border-box`; document.body.append(d); } }, l); const arq = `${CAP}/${n}-${W}-${tema}.png`; if (kb) fs.writeFileSync(arq, Buffer.from((await cd.send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); /* p.screenshot desfaria a altura do teclado */ else await p.screenshot({ path: arq }); await p.evaluate(() => document.querySelectorAll('.zdedo').forEach((x) => x.remove())); };
    /* pinça: o segundo dedo chega 60 ms depois; segura mais que um toque longo; abre. Fica com os dedos na tela */
    const pinca = async (x, y, d0 = 34, d1 = 90) => { const a = par(x, y, d0), b = par(x + 8, y + 18, d1); await T('touchStart', [a[0]]); await sleep(60); await T('touchStart', a); await sleep(520); await vai(a, b); await sleep(350); return b; };
    const solta = async () => { await T('touchEnd', []); await sleep(420); };
    const pagina = () => p.evaluate(() => visualViewport.scale);
    const vaiPara = async (go, sel) => { await p.goto('about:blank'); await p.goto(B + '/' + go); await p.waitForSelector(sel); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(700); };
    const meio = async (l) => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const parte = async (n, f) => { if (!quer(n)) return; try { await f(); } catch (e) { check(`${tag}, ${n}: sem erro no teste`, false, String(e.stack || e)); } finally { await T('touchEnd', []).catch(() => {}); } };
    const inicio = async () => { await vaiPara('', '.pill[data-c="cursos"]'); await p.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); }); await p.evaluate(() => document.querySelector('[data-action="view"][data-v="brasil"]').click()); await p.waitForSelector(`article.post[data-pid="${P1}"]`); await sleep(500); };
    const acha = async (sel) => { const e = p.locator(sel).first(); await e.waitFor(); await e.evaluate((x) => { const r = x.getBoundingClientRect(); if (x.closest('.overlay')) x.scrollIntoView({ block: 'center' }); else scrollTo(0, scrollY + r.top - 130); }); await sleep(600); return meio(e); };
    /* confere uma pinça "no lugar": cresce, a página fica igual, nada abre e tudo volta */
    const noLugar = async (nome, x, y, cap) => {
      const antes = await p.evaluate(() => [scrollY, document.querySelectorAll('.overlay').length]); const b = await pinca(x, y);
      const d = await p.evaluate(() => { const i = document.querySelector('.zmpin img'); return i ? i.getBoundingClientRect().width / i.offsetWidth : 0; }); if (cap) await foto(cap, b);
      check(`${tag}, ${nome}: a imagem amplia no lugar`, d > 2 && d <= 4, d); check(`${tag}, ${nome}: a página não amplia`, Math.abs(await pagina() - 1) < 0.01, await pagina());
      await solta(); const s = await p.evaluate(() => ({ z: document.querySelectorAll('.zmpin').length, e: visualViewport.scale, r: scrollY, h: document.querySelectorAll('.overlay').length, inv: [...document.images].filter((i) => i.style.visibility === 'hidden').length }));
      check(`${tag}, ${nome}: ao soltar volta ao tamanho normal, sem rolar nem abrir nada`, !s.z && !s.inv && Math.abs(s.e - 1) < 0.01 && s.r === antes[0] && s.h === antes[1], [antes, s]);
    };

    await parte('feed', async () => {
      await inicio(); const S1 = `article.post[data-pid="${P1}"] .pimgwrap`; let [x, y] = await acha(S1); await foto('zoom-feed-1');
      await noLugar('feed', x, y, 'zoom-feed-2');
      await p.touchscreen.tap(x, y); await sleep(600); check(`${tag}, feed: um toque na foto não abre nada`, !(await p.$('.overlay')));
      await p.touchscreen.tap(x, y); await sleep(90); await p.touchscreen.tap(x, y); await p.waitForSelector(`article.post[data-pid="${P1}"] .act.liked`, { timeout: 3000 }).catch(() => {}); check(`${tag}, feed: dois toques dão o raio`, !!(await p.$(`article.post[data-pid="${P1}"] .act.liked`)));
      await J(V, 'POST', `/api/posts/${P1}/like`, { r: 'raio' }).catch(() => {});
      const y0 = await p.evaluate(() => scrollY); await T('touchStart', [[x, y]]); await vai([[x, y]], [[x, y - 160]]); await solta(); check(`${tag}, feed: um dedo na foto continua rolando a tela`, (await p.evaluate(() => scrollY)) !== y0);
      [x, y] = await acha(`article.post[data-pid="${PC}"] .pimgwrap`); await p.evaluate((id) => { const t = document.querySelector(`article.post[data-pid="${id}"] .pctrack`); t.scrollLeft = t.clientWidth; }, PC); await sleep(700);
      await noLugar('carrossel', x, y, 'zoom-carrossel'); check(`${tag}, carrossel: continua na segunda foto`, /^2/.test(await p.$eval(`article.post[data-pid="${PC}"] .pcnt`, (e) => e.textContent.trim())));
      const m = await p.locator(`article.post[data-pid="${PC}"] .act`).first().boundingBox(); await pinca(W / 2, Math.min(H - 150, m.y + 60)); check(`${tag}: pinça fora da imagem não amplia a página`, Math.abs(await pagina() - 1) < 0.01, await pagina()); await solta();
    });
    await parte('tela', async () => {
      await vaiPara('?post=' + P1, '.pvpost .pimgwrap'); let [x, y] = await meio(p.locator('.pvpost .pimgwrap').first()); await noLugar('publicação aberta', x, y);
      await p.touchscreen.tap(x, y); await p.waitForSelector('.overlay.zoom img'); await sleep(500); const esc = () => p.evaluate(() => { const i = document.querySelector('.overlay.zoom img'); if (!i) return null; const r = i.getBoundingClientRect(); return { s: r.width / i.offsetWidth, x: r.left, y: r.top }; });
      const mx = W / 2, my = H / 2; await foto('zoom-tela-1'); const b = await pinca(mx, my, 34, 80); await foto('zoom-tela-2', b); await solta(); const e1 = await esc(); check(`${tag}, tela cheia: o zoom fica depois de soltar`, e1 && e1.s > 1.8 && Math.abs(await pagina() - 1) < 0.01, [e1, await pagina()]);
      await T('touchStart', [[mx, my]]); await vai([[mx, my]], [[mx - 90, my]]); await solta(); const e2 = await esc(); check(`${tag}, tela cheia: um dedo arrasta a imagem`, e2 && e1 && e2.x < e1.x - 40 && Math.abs(e2.s - e1.s) < 0.05, [e1, e2]); await foto('zoom-tela-3');
      await T('touchStart', [[mx, my - 100]]); await vai([[mx, my - 100]], [[mx, my + 160]]); await solta(); check(`${tag}, tela cheia: com zoom, arrastar para baixo não fecha`, !!(await esc()));
      await p.evaluate(() => { const o = document.querySelector('.overlay.zoom'); window.__z = o; }); const dois = async () => { await p.touchscreen.tap(mx, my); await sleep(90); await p.touchscreen.tap(mx, my); await sleep(500); };
      await dois(); const e3 = await esc(); check(`${tag}, tela cheia: dois toques voltam ao normal`, e3 && Math.abs(e3.s - 1) < 0.02, e3); await dois(); const e4 = await esc(); check(`${tag}, tela cheia: dois toques ampliam`, e4 && e4.s > 2, e4);
      await p.touchscreen.tap(mx, my); await sleep(500); check(`${tag}, tela cheia: um toque com zoom não fecha`, !!(await esc())); await dois();
      await T('touchStart', [[mx, my - 60]]); await vai([[mx, my - 60]], [[mx, my + 140]]); await solta(); check(`${tag}, tela cheia: sem zoom, deslizar para baixo fecha só a foto`, !(await esc()) && !!(await p.$('.pvpost')));
      await p.locator('.pvpost .pimgwrap').first().click(); await p.waitForSelector('.overlay.zoom img'); await sleep(400); await p.touchscreen.tap(mx, my); await sleep(700); check(`${tag}, tela cheia: um toque sem zoom fecha, como antes`, !(await esc()) && !!(await p.$('.pvpost')));
    });
    await parte('status', async () => {
      sql(`DELETE FROM story_views WHERE user_id = '${V.id}'`); await inicio(); await p.evaluate(() => scrollTo(0, 0)); await p.locator('.stbar [aria-label^="Status de Autora"]').first().click(); await p.waitForSelector('#stv'); await sleep(900);
      const cx = W / 2, cy = H * 0.42, est = () => p.evaluate(() => { const o = document.getElementById('stv'); if (!o) return null; const e = o.querySelector('.stad-img,.stimg,.sed-cartao img.sed-img,.stcard>img'), v = o.querySelector('video'), r = e.getBoundingClientRect(), l = o.querySelector('.stcap'); return { w: r.width, x: r.left, y: r.top, p: o.classList.contains('paused'), seg: o.classList.contains('segura'), v: v && [v.paused, v.currentTime], i: o.querySelectorAll('.stprog i.done, .stprog .on, .stprog [data-cur]').length, cur: [...o.querySelectorAll('.stprog>*')].findIndex((z) => z.matches('[data-cur]') || z.querySelector('[data-cur]')), leg: l && l.getBoundingClientRect().top }; });
      const roda = async (nome, cap) => { const a = await est(); await foto(cap + '-1'); const b = await pinca(cx, cy, 34, 84), d = await est(); await foto(cap + '-2', b); check(`${tag}, status (${nome}): só a imagem amplia`, d && d.w / a.w > 2 && d.leg === a.leg && !d.seg && Math.abs(await pagina() - 1) < 0.01, [a, d]);
        await solta(); const f = await est(); check(`${tag}, status (${nome}): volta ao soltar e continua no mesmo status`, f && Math.abs(f.w - a.w) < 1 && Math.abs(f.x - a.x) < 1 && Math.abs(f.y - a.y) < 1 && f.cur === a.cur && !f.p, [a, f]); return [a, d]; };
      const [, d1] = await roda('foto', 'zoom-status-foto'); check(`${tag}, status: a foto pausa durante a pinça`, d1.p === true);
      /* primeiro dedo já arrastando para baixo: o segundo cancela o fechar */
      await T('touchStart', [[cx, cy]]); await vai([[cx, cy]], [[cx, cy + 60]]); await T('touchStart', [[cx, cy + 60], [cx + 60, cy]]); await vai([[cx, cy + 60], [cx + 60, cy]], [[cx - 20, cy + 190], [cx + 90, cy + 60]]); await solta(); check(`${tag}, status: o segundo dedo cancela o "deslizar para fechar"`, !!(await est()));
      await p.touchscreen.tap(W * 0.85, H * 0.3); await sleep(1500);
      if (temVideo) { const [a, d] = await roda('vídeo', 'zoom-status-video'); check(`${tag}, status: o vídeo continua tocando durante a pinça`, a.v && d.v && !d.v[0] && d.v[1] > a.v[1] + 0.3, [a.v, d.v]); await p.touchscreen.tap(W * 0.85, H * 0.3); await sleep(1300); }
      await roda('cartão da publicação', 'zoom-status-cartao');
    });
    await parte('chat', async () => {
      await vaiPara('?go=chat:' + cv, '.bimg'); const [x, y] = await meio(p.locator('.bimg').first()); await noLugar('conversa', x, y, 'zoom-conversa'); check(`${tag}, conversa: segurar com dois dedos não abre o menu`, !(await p.$('.overlay [data-action="chat-zoom"]')) && !!(await p.$('.chatfs')));
      await T('touchStart', [[x, y]]); await sleep(600); await solta(); check(`${tag}, conversa: segurar com um dedo continua abrindo o menu`, !!(await p.$('[data-action="chat-zoom"]')));
    });
    await parte('outros', async () => {
      await vaiPara('?go=user:' + A.id, '.g3i img'); let [x, y] = await acha('.g3i:has(img)'); await noLugar('grade do perfil', x, y, 'zoom-grade');
      if (cur) { await vaiPara('?go=curso:' + cur, '.cudimg'); [x, y] = await meio(p.locator('.cudimg').first()); await noLugar('curso aberto', x, y, 'zoom-curso'); }
      sql(`DELETE FROM quiz_respostas WHERE user_id = '${V.id}'`); await vaiPara('?go=quiz', '.qzfull, .sheet'); if (!(await p.$('.qzimg'))) await p.evaluate(() => { const b = document.querySelector('.qzfull [data-action^="quiz-"], .qzfull .btn, .sheet .btn'); if (b) b.click(); }); await p.waitForSelector('.qzimg img'); await sleep(500);
      [x, y] = await meio(p.locator('.qzimg').first()); await noLugar('quiz', x, y, 'zoom-quiz');
    });
    /* ---- comentários ---- */
    const teclado = (h) => { kb = h !== H; return cd.send('Emulation.setDeviceMetricsOverride', { width: W, height: h, deviceScaleFactor: 2, mobile: true, screenWidth: W, screenHeight: H }); };
    const fila = () => p.evaluate(() => { const f = document.querySelector('.qemojis'), b = [...f.querySelectorAll('button')], r = b.map((x) => x.getBoundingClientRect()); return { e: b.map((x) => x.textContent), sobra: f.scrollWidth - f.clientWidth, rola: getComputedStyle(f).overflowX, fora: r.some((x) => x.left < 0 || x.right > innerWidth), alt: b.map((x, i) => Math.max(r[i].height, parseFloat(getComputedStyle(x, '::after').height) || 0)), l: r.map((x) => Math.round(x.width)), fs: parseFloat(getComputedStyle(b[0]).fontSize) }; });
    const CERTA = '⚡☢️🩻❤️😂🙌🔥🦴', vistos = () => p.evaluate(() => { const l = document.getElementById('clist').getBoundingClientRect(); return [...document.querySelectorAll('#clist .cmt')].filter((x) => { const t = x.querySelector('.ctext').getBoundingClientRect(); return x.getBoundingClientRect().top >= l.top - 1 && t.bottom <= l.bottom + 1; }).length; });
    const inteiros = () => p.evaluate(() => { const l = document.getElementById('clist').getBoundingClientRect(); return [...document.querySelectorAll('#clist .cmt')].filter((x) => { const t = x.getBoundingClientRect(); return t.top >= l.top - 1 && t.bottom <= l.bottom + 1; }).length; });
    await parte('coment', async () => {
      await inicio(); await p.evaluate((id) => document.querySelector(`.act[data-action="open-comments"][data-id="${id}"]`).click(), P1); await p.waitForSelector('#clist .cmt'); await sleep(700);
      const conf = async (onde) => { const f = await fila(); check(`${tag}, ${onde}: os 8 emojis na ordem pedida, todos à vista, sem rolar de lado`, f.e.join('') === CERTA && f.sobra <= 0 && f.rola !== 'auto' && !f.fora && Math.max(...f.l) - Math.min(...f.l) <= 1, f); check(`${tag}, ${onde}: emoji de 26 a 28 px e toque de pelo menos 44 px de altura`, f.fs >= 26 && f.fs <= 28 && f.alt.every((a) => a >= 44), f); };
      await foto('comentarios-sem-teclado'); await conf('comentários');
      await p.focus('#cin'); await teclado(H === 640 ? 370 : 500); await sleep(500); await foto('comentarios-com-teclado'); await conf('comentários com teclado');
      const n = [await vistos(), await inteiros()]; console.log(`    ${tag}: comentários com o teclado aberto: ${n[0]} (inteiros, com "Responder": ${n[1]})`); check(`${tag}, teclado aberto: pelo menos 3 comentários à vista, mesmo com um deles longo`, n[0] >= 3, n);
      check(`${tag}: anônimo, figurinha e enviar continuam no campo`, await p.evaluate(() => ['#canon', '.cfigb', '.csend', '#cin'].every((s) => { const e = document.querySelector('.cform ' + s), r = e && e.getBoundingClientRect(); return r && r.height && r.bottom <= innerHeight && r.right <= innerWidth; })));
      await p.locator('.qemojis button').nth(4).click(); check(`${tag}: tocar no emoji põe no campo`, (await p.inputValue('#cin')) === '😂'); await p.fill('#cin', '');
      /* o campo: largo, cresce com o texto e volta; o "Enter" envia */
      const campo = () => p.evaluate(() => { const i = document.getElementById('cin'), f = i.closest('.cfield'), r = (e) => e.getBoundingClientRect(), a = r(f), d = (s) => { const b = r(document.querySelector('.cform ' + s)); return b.left >= a.left && b.right <= a.right + 1 && b.top >= a.top - 1 && b.bottom <= a.bottom + 1; }, m = document.createElement('canvas').getContext('2d'); m.font = getComputedStyle(i).font; return { larg: a.width / innerWidth, alt: a.height, tx: i.clientWidth, ph: m.measureText('Comentar…').width, dentro: d('.cfigb') && d('.csend') && d('#canon'), rola: i.scrollHeight - i.clientHeight, fim: a.bottom <= innerHeight }; });
      const k0 = await campo(); check(`${tag}: campo de comentar largo, com os botões dentro e "Comentar…" inteiro`, k0.larg > 0.76 && k0.dentro && k0.tx >= k0.ph, k0);
      await p.type('#cin', 'Esse texto passa de uma linha e continua à vista por inteiro.'); await sleep(200); const k1 = await campo(); await foto('comentarios-escrevendo'); check(`${tag}: o campo cresce, o texto usa a largura toda e nada fica escondido`, k1.alt > k0.alt + 20 && k1.tx > k0.tx + 100 && k1.rola <= 1 && k1.dentro && k1.fim, [k0, k1]);
      await p.fill('#cin', 'palavra '.repeat(60)); const k2 = await campo(); check(`${tag}: texto muito longo rola por dentro (o campo tem limite)`, k2.alt < 140 && k2.rola > 10 && k2.fim, k2); await p.fill('#cin', ''); const k3 = await campo(); check(`${tag}: campo vazio volta ao tamanho de uma linha`, k3.alt === k0.alt, [k0, k3]);
      const nc = await p.locator('#clist .cmt').count(); await p.type('#cin', 'Enviado pelo Enter'); await p.keyboard.press('Enter'); await sleep(900); check(`${tag}: o "Enter" do teclado envia e o campo limpa`, (await p.locator('#clist .cmt').count()) === nc + 1 && (await p.inputValue('#cin')) === '', nc); sql(`DELETE FROM comments WHERE text = 'Enviado pelo Enter'`);
      await p.evaluate(() => document.querySelector('#clist [data-action="reply"]').click()); await sleep(400); await conf('resposta a comentário');
      await teclado(H); await sleep(500); check(`${tag}: sem teclado, o espaço normal volta`, !(await p.evaluate(() => document.documentElement.classList.contains('ctec'))));
      /* a rodinha de "carregando" do raio: 16 px, redonda, em cima do botão (antes virava um quadrado de 44 px que girava fora do lugar) */
      let solte; const trava = new Promise((r) => { solte = r; }); await p.route(/\/like/, async (r) => { await trava; await r.continue(); });
      const like = `.clike[data-id="${cids[0]}"]`; await p.evaluate((s) => document.querySelector(s).click(), like); await sleep(60); await p.evaluate((s) => document.querySelector(s).click(), like); await sleep(900); await foto('raio-carregando');
      const g = await p.evaluate((s) => { const b = document.querySelector(s), c = getComputedStyle(b, '::after'); return { esp: b.classList.contains('espera'), w: c.width, h: c.height, r: c.borderTopLeftRadius, l: c.left, ml: c.marginLeft, bw: b.offsetWidth, an: c.animationName }; }, like);
      check(`${tag}: raio no comentário carregando mostra a rodinha pequena e redonda no lugar`, g.esp && g.w === '16px' && g.h === '16px' && g.r === '50%' && g.ml === '-8px' && Math.abs(parseFloat(g.l) - g.bw / 2) < 1, g); solte(); await sleep(500); await p.unroute(/\/like/);
      const ruins = await p.evaluate(() => { const r = []; for (const c of ['btn sm', 'btn small', 'btn slim', 'btn ghost', 'chip2', 'gchip', 'nfol', 'nresp', 'svx', 'clike', 'atusel', 'mshare', 'cname', 'lnk', 'act']) { const b = document.createElement('button'); b.className = c + ' espera esprel'; b.textContent = 'Seguir'; document.body.append(b); const s = getComputedStyle(b, '::after'); if (s.width !== '16px' || s.height !== '16px' || s.borderTopLeftRadius !== '50%') r.push([c, s.width, s.borderTopLeftRadius]); b.remove(); } return r; });
      check(`${tag}: a rodinha é igual nos outros botões`, !ruins.length, ruins);
      await vaiPara('?post=' + P1, '.pvpage .cform'); await conf('publicação aberta'); await foto('comentarios-publicacao-aberta');
      const s0 = await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(visualViewport.scale)))); check(`${tag}: a página continua no tamanho normal`, Math.abs(s0 - 1) < 0.01);
    });
    await parte('perfil', async () => {
      await vaiPara('?go=user:' + A.id, 'img.avatar'); const s = await p.evaluate((k) => [...document.querySelectorAll('img.avatar')].map((i) => i.getAttribute('src')).filter((x) => x.includes(k.split('.')[0])), av); check(`${tag}, perfil: o círculo baixa a cópia pequena da foto nova`, s.length > 0 && s.every((x) => x.endsWith('?t=1')), s);
      await p.locator('.pav[data-action="zoom"], .urep [data-action="zoom"]').first().click(); await p.waitForSelector('.overlay.zoom img'); await sleep(500); check(`${tag}, perfil: tela cheia usa a foto inteira`, !(await p.$eval('.overlay.zoom img', (i) => i.getAttribute('src'))).includes('?t=1'));
      const b = await pinca(W / 2, H / 2, 34, 80); await foto('zoom-perfil', b); await solta(); const e = await p.$eval('.overlay.zoom img', (i) => i.getBoundingClientRect().width / i.offsetWidth); check(`${tag}, perfil: a foto de perfil amplia e o zoom fica`, e > 1.8 && Math.abs(await pagina() - 1) < 0.01, e);
      if (W === 390 && tema === 'claro') {
        /* foto de perfil nova: 1080 de largura, com cópia de até 512; a antiga não muda */
        await vaiPara('?go=perfil', '.nav'); if (!(await p.$('#avatarIn'))) { await p.evaluate(() => document.querySelector('.nav [data-tab="perfil"], .nav [data-t="perfil"], .nav button:last-child').click()); await sleep(600); } if (!(await p.$('#avatarIn'))) await p.evaluate(() => { const b = document.querySelector('[data-action="edit-profile"]'); if (b) b.click(); }); await p.waitForSelector('#avatarIn', { state: 'attached' });
        for (const [nome, w, h] of [['em pé', 1800, 2400], ['deitada', 2400, 1600], ['pequena', 400, 400]]) {
          await p.setInputFiles('#avatarIn', { name: 'f.jpg', mimeType: 'image/jpeg', buffer: await desenha(w, h, RX, 'Nova') }); let k = ''; for (let i = 0; i < 20; i++) { await sleep(400); const n = sql(`SELECT avatar FROM users WHERE id = '${V.id}'`)[0].avatar; if (n && n !== p._k) { k = n; break; } } p._k = k;
          const med = async (q) => p.evaluate(async ([k, q]) => { const b = await createImageBitmap(await (await fetch(`/api/img/${k}${q}`)).blob()); return [b.width, b.height]; }, [k, q]); const m = await med(''), t = await med('?t=1'); check(`foto de perfil nova (${nome}): 1080 de largura, com cópia pequena para os círculos`, m[0] === Math.min(w, 1080) && Math.max(...t) <= 512, [k, m, t]); await sleep(1200);
        }
      }
    });
    check(`${tag}: nenhum erro na tela`, !erros.length, erros); await c.close();
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(1); });
