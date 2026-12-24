/* Vídeo do status, antes de publicar: toca COM som, tocar pausa/continua, botão de som, sem reiniciar a cada redesenho; anel girando
   ao preparar e ao enviar (parado com "reduzir movimento"); depois de publicado abre SEM som; o envio de foto não muda.
   Vídeo desenhado pelo ffmpeg. Como rodar: npx wrangler dev --port 8787 e depois: node testes/status-video-previa.cjs
   FOTOS=<pasta> TEMA=claro|escuro salva as capturas. */
const { chromium, devices } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const B = process.env.B || 'http://127.0.0.1:8787', T = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-')), F = process.env.FOTOS, TEMA = process.env.TEMA || 'claro';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const vid = path.join(T, 'v.mp4'); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'gradients=s=720x1280:r=30:d=8:c0=0x0b3a6b:c1=0x1fa3a3:c2=0xf5b301:n=3:speed=0.02', '-f', 'lavfi', '-i', 'sine=f=330:d=8', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-b:v', '9000k', '-minrate', '9000k', '-bufsize', '4000k', '-x264-params', 'nal-hrd=cbr', '-c:a', 'aac', '-shortest', vid]);
  const jpg = path.join(T, 'f.jpg'); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', vid, '-frames:v', '1', jpg]);
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=document-user-activation-required'] }), erros = [], st = Date.now();
  const novo = async (nome, op = {}, ini) => {
    const c = await br.newContext({ ...devices['iPhone 13'], locale: 'pt-BR', serviceWorkers: 'block', permissions: ['camera', 'microphone'], ...op }); let x;
    for (let i = 0; i < 6; i++) { x = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `p${st}${TEMA}${nome[0]}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 3, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (x.status() < 300) break; }
    await c.clearCookies(); await c.addCookies([{ name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(x.headers()['set-cookie'])[1], url: B, httpOnly: true, secure: false }]);
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); }, TEMA); if (ini) await c.addInitScript(ini);
    const p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', (e) => erros.push(e.message)); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('.stitem') && !document.querySelector('.splash')); await sleep(700); return p;
  };
  const foto = async (p, n) => { if (F) await p.screenshot({ path: path.join(F, `${n}-${TEMA}.png`) }); };
  const abre = async (p) => { await p.click('[data-action=new-story]:visible'); await p.click('#snew [data-action=vid-abrir]'); await p.waitForFunction(() => /\d de 3/.test((document.querySelector('.vidchips') || {}).textContent || '')); };
  const galeria = async (p) => { await abre(p); await p.setInputFiles('#vidGal', vid); await p.click('[data-action=vid-usar]:not([disabled])'); };
  const est = (p) => p.evaluate(() => { const v = document.querySelector('#sed .sed-vid'); return v && { t: v.currentTime, par: v.paused, mudo: v.muted, som: v.webkitAudioDecodedByteCount }; });
  const gira = (p, q) => p.evaluate((q) => { const s = document.querySelector(q + ' .aro'), r = document.querySelector(q).getBoundingClientRect(); return { anim: getComputedStyle(s).animationName, dx: Math.abs(r.left + r.width / 2 - innerWidth / 2), dy: Math.abs(r.top + r.height / 2 - innerHeight / 2), redondo: r.width === r.height }; }, q);

  const p = await novo('Lia Moraes'); await galeria(p); await p.waitForSelector('#vidprep').catch(() => {});
  if (!(await p.$('#vidprep'))) { check('preparar: anel no lugar da barra', false); throw new Error('código antigo: sem anel'); }
  let a = await gira(p, '#vidprep'); check('preparar: anel redondo, girando, no centro da tela', a.anim !== 'none' && a.dx < 1.5 && a.dy < 1.5 && a.redondo, JSON.stringify(a));
  await p.waitForFunction(() => { const n = parseInt(document.querySelector('#vidprep b').textContent); return n > 20 && n < 95; }); check('preparar: porcentagem no meio e "Preparando…"', /\d+%Preparando…/.test(await p.textContent('#vidprep')), await p.textContent('#vidprep')); check('sem a barra antiga e sem tamanho em MB', !(await p.$('.vidbarra')) && !/MB/.test(await p.textContent('.vidgira'))); await foto(p, '1-preparando');
  await p.waitForSelector('#sed .sed-vid', { timeout: 30000 }); await p.waitForFunction(() => document.querySelector('#sed .sed-vid').currentTime > 0.5); let e = await est(p);
  check('revisar: toca COM som', !e.par && !e.mudo && e.som > 0, JSON.stringify(e)); await foto(p, '2-revisar-com-som');
  await p.click('#sedsom'); e = await est(p); check('botão de som silencia sem parar', e.mudo && !e.par && /Ligar o som/.test(await p.getAttribute('#sedsom', 'aria-label'))); await foto(p, '3-revisar-sem-som'); await p.click('#sedsom'); e = await est(p); check('e volta o som', !e.mudo && !e.par);
  await p.touchscreen.tap(195, 300); await sleep(250); e = await est(p); await sleep(400); check('tocar no vídeo pausa e mostra o ▶', e.par && (await est(p)).t === e.t && await p.isVisible('.sed-toca')); await foto(p, '4-revisar-pausado');
  await p.click('[data-action=stedit-anon]'); await sleep(300); check('pausado continua pausado ao mexer em outra coisa', (await est(p)).par); await p.click('[data-action=stedit-anon]');
  await p.touchscreen.tap(195, 300); await sleep(300); e = await est(p); check('tocar de novo continua', !e.par && !(await p.isVisible('.sed-toca')));
  await p.evaluate(() => { document.querySelector('.sed-vid').dataset.eu = '1'; document.querySelector('.sed-vid').currentTime = 3; }); await sleep(250); await p.click('[data-action=stedit-anon]'); await sleep(250); await p.click('[data-action=stedit-anon]'); await sleep(200); e = await est(p); check('mexer no editor não reinicia o vídeo', e.t > 3 && e.t < 6 && !e.par && await p.evaluate(() => document.querySelector('.sed-vid').dataset.eu === '1'), e.t);
  await p.click('[data-action=stedit-text]'); await sleep(350); check('escrevendo texto (Aa): o vídeo espera', (await est(p)).par); await p.fill('#sttextin', 'Bom plantão!'); await p.goBack(); await sleep(500); check('fechou o texto: continua com som', !(await est(p)).par && !(await est(p)).mudo && !!(await p.$('#sed')));
  await p.route('**/api/status-video?seg=*', async (r) => { await sleep(1200); await r.continue(); }); await p.click('[data-action=stedit-send]:visible'); await p.waitForSelector('#sedenv'); a = await gira(p, '#sedenv'); await sleep(150);
  check('enviar: anel girando no centro, com porcentagem e "Enviando…"', a.anim !== 'none' && a.dx < 1.5 && a.dy < 1.5 && /\d+%Enviando…/.test(await p.textContent('#sedenv')), JSON.stringify(a) + await p.textContent('#sedenv')); check('enviando: o vídeo para', (await est(p)).par); await foto(p, '5-enviando');
  await p.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 20000 }); await sleep(600); await p.reload(); await p.waitForSelector('.stitem'); await sleep(500); await p.click('.stitem [data-action=st-open]'); await p.waitForFunction(() => { const v = document.querySelector('#stv .stad-vid video'); return v && v.currentTime > 0.3; });
  check('depois de publicado: o próprio dono abre SEM som', await p.evaluate(() => document.querySelector('#stv .stad-vid video').muted)); await p.goBack(); await sleep(400);

  /* gravado pela câmera: também abre com som; sair larga o vídeo */
  await abre(p); await p.click('[data-action=vid-gravar]'); await p.waitForFunction(() => { const c = document.getElementById('vidcam'); return c && c.videoWidth > 0; }); await p.click('#vidbot'); await sleep(2200); await p.click('#vidbot'); await p.waitForSelector('#sed .sed-vid', { timeout: 15000 }); await sleep(600); e = await est(p); check('vídeo gravado na hora também toca com som', !e.par && !e.mudo, JSON.stringify(e));
  await p.evaluate(() => { window.velho = document.querySelector('.sed-vid'); }); await p.goBack(); await p.click('[data-action=stedit-sair-sim], .sed-avbox .btn:not(.out)').catch(() => {}); await sleep(600);
  const saiu = !(await p.$('#sed')); check('ao sair do editor, o som para', saiu && await p.evaluate(() => window.velho.paused && !window.velho.getAttribute('src')), saiu);

  /* aparelho que não deixa tocar com som: toca mudo e avisa */
  const n = await novo('Rui Sala', { reducedMotion: 'reduce' }, () => { const o = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return this.classList.contains('sed-vid') && this.src && !this.muted && !window.deixa ? Promise.reject(new DOMException('x', 'NotAllowedError')) : o.call(this); }; });
  await galeria(n); await n.waitForSelector('#vidprep'); check('reduzir movimento: anel parado, com a porcentagem', (await gira(n, '#vidprep')).anim === 'none'); await n.waitForFunction(() => parseInt(document.querySelector('#vidprep b').textContent) > 30); check('reduzir movimento: a porcentagem continua mudando', true);
  await n.waitForSelector('#sed .sed-vid', { timeout: 30000 }); await sleep(500); e = await est(n); check('se o aparelho barrar o som: toca mudo e avisa', !e.par && e.mudo && /alto-falante/.test(await n.textContent('#toast')), JSON.stringify(e)); await n.evaluate(() => { window.deixa = 1; }); await n.click('#sedsom'); await sleep(200); check('e o botão de som resolve', !(await est(n)).mudo);

  /* foto: nada muda */
  const f = await novo('Beto Prado'); await f.click('[data-action=new-story]:visible'); await f.setInputFiles('#snFile', jpg); await f.waitForSelector('#sed .sed-minha'); await sleep(500); check('foto: sem vídeo, sem botão de som', !(await f.$('.sed-vid,#sedsom,.sed-toca')));
  await f.touchscreen.tap(195, 300); await sleep(400); check('foto: tocar nela ainda abre o texto', !!(await f.$('#sttextin'))); await f.goBack(); await sleep(400);
  await f.route('**/api/upload', async (r) => { await sleep(700); await r.continue(); }); await f.click('[data-action=stedit-send]:visible'); await sleep(200); check('foto: o aviso de envio é o de sempre', /^Enviando…$/.test(await f.textContent('.sed-envst')) && !(await f.$('.vidanel')));
  check('sem erro na tela', !erros.length, erros.join(' | ').slice(0, 300)); console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); fs.rmSync(T, { recursive: true, force: true }); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e.message); console.log(`\n${ok} OK, ${fail + 1} falhas (parou no meio)`); process.exit(2); });
