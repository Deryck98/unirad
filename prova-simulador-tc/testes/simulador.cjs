/* Uso: node simulador.cjs ENDERECO PASTA_DAS_CAPTURAS   (a página e a pasta "exame" precisam estar no ar)
   Partes: node simulador.cjs END PASTA [funcoes|rede|390light|390dark|360light|360dark] */
const { chromium, devices } = require('playwright');
const [,, URL_, OUT, PARTE] = process.argv; let ruim = 0;
const ok = (c, t) => { console.log((c ? 'OK    ' : 'FALHA ') + t); if (!c) ruim++; };
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
async function abre(b, w, h, tema, espera = true) {
  const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, viewport: { width: w, height: h }, colorScheme: tema });
  const p = await c.newPage(); p.erros = [];
  p.on('pageerror', e => p.erros.push(e.message)); p.on('console', m => m.type() === 'error' && p.erros.push(m.text()));
  await p.goto(URL_); await p.waitForFunction(() => window.__tc && __tc.plano); await p.tap('#ver-tudo'); await p.waitForFunction(() => document.body.classList.contains('sem-plano')); if (espera) { await p.waitForFunction(() => __tc.marcas.fim_cerebro && __tc.escolheJanela, null, { timeout: 90000 }); await p.waitForTimeout(500); }
  return p;
}
const P = p => p.evaluate(() => ({ ...__tc.est, P: [...__tc.est.P] }));
/* toques reais pelo protocolo do navegador */
async function toque(p) {
  const s = await p.context().newCDPSession(p);
  const ev = (type, pts) => s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  return { ev, async arrasta(a, b, n = 12) { await ev('touchStart', [a]); for (let i = 1; i <= n; i++) await ev('touchMove', [[a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]]); await ev('touchEnd', []); await p.waitForTimeout(250); } };
}
async function funcoes(b) {
  const p = await abre(b, 390, 664, 'light'), t = await toque(p);
  const box = await p.locator('#v-axial').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  ok(await p.evaluate(async () => { const h = await crypto.subtle.digest('SHA-256', __tc.dados); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('') === __tc.info.series.cerebro.sha256; }), 'HU no celular idênticos aos preparados (cérebro)');
  let a = await P(p); await t.arrasta([cx, cy], [cx, cy - 90]); let d = await P(p);
  ok(d.P[2] > a.P[2] + 10 && d.ww === a.ww, `arrastar passa cortes: ${a.P[2]} -> ${d.P[2]}, janela intacta`);
  const cam = () => p.evaluate(() => { const c = __tc.tela[__tc.est.grande].vp.getCamera(); return [c.parallelScale, ...c.focalPoint]; });
  a = await P(p); let z = await cam();
  await t.ev('touchStart', [[cx - 40, cy]]); await t.ev('touchStart', [[cx - 40, cy], [cx + 40, cy]]);
  for (let i = 1; i <= 10; i++) await t.ev('touchMove', [[cx - 40 - i * 6, cy - i * 3], [cx + 40 + i * 6, cy - i * 3]]);
  await t.ev('touchEnd', [[cx - 100, cy - 30]]); for (let i = 1; i < 8; i++) await t.ev('touchMove', [[cx - 100, cy - 30 - i * 10]]); await t.ev('touchEnd', []); await p.waitForTimeout(200);
  d = await P(p); let z2 = await cam();
  ok(Math.abs(z[0] / z2[0] - 2.5) < .15, `pinça dá zoom (${(z[0] / z2[0]).toFixed(1)}x)`); ok(d.P.join() === a.P.join() && d.ww === a.ww && d.wl === a.wl, 'pinça não troca corte nem janela, nem com o dedo que sobra');
  await p.tap('[data-modo=janela]'); await t.arrasta([cx, cy], [cx + 60, cy + 40]); d = await P(p);
  ok(d.ww > a.ww + 10 && d.wl > a.wl + 5 && d.P[2] === a.P[2], `modo Janela: WW ${a.ww}->${Math.round(d.ww)} WL ${a.wl}->${Math.round(d.wl)}, corte intacto`);
  await p.tap('[data-modo=mover]'); z = await cam(); await t.arrasta([cx, cy], [cx + 50, cy]); z2 = await cam();
  ok(Math.abs(z2[1] - z[1]) > 3 && z2[0] === z[0] && (await P(p)).P[2] === a.P[2], 'modo Mover só move');
  await p.tap('#restaurar'); await p.waitForTimeout(200); d = await P(p); ok(d.ww === 80 && d.wl === 40, 'Restaurar volta à janela');
  // MPR: toque marca o mesmo ponto nos três planos
  await t.ev('touchStart', [[cx + 50, cy + 30]]); await t.ev('touchEnd', []); await p.waitForTimeout(300);
  const s = await p.evaluate(() => { const { est, info, tela } = __tc, w = est.P.map((q, i) => info.origem[i] + q * info.passo[i]);
    return { P: est.P, err: Math.max(...['axial', 'coronal', 'sagital'].map((n, i) => Math.abs(tela[n].vp.getCamera().focalPoint[2 - i] - w[2 - i]))), c: tela.axial.vp.worldToCanvas(w) }; });
  ok(s.err < .01 && Math.abs(s.c[0] - box.width / 2 - 50) < 1.5 && Math.abs(s.c[1] - box.height / 2 - 30) < 1.5, `toque sincroniza os 3 planos (ponto ${s.P}, erro ${s.err.toFixed(3)} mm)`);
  await p.tap('#mais'); await p.waitForTimeout(100); ok((await P(p)).P[2] === s.P[2] + 1, 'botão + passa 1 corte');
  // brilho na tela contra o HU verdadeiro, nos 3 planos e em cada janela, com zoom grande
  for (const [j, mm] of [['cerebro', .9], ['subdural', .9], ['avc', .9], ['osso', .9], ['cerebro', 3], ['cerebro', 5]]) {
    const r = await p.evaluate(async ([j, mm]) => {
      const { est, tela, info, dados, motor } = __tc, [X, Y] = info.dim, res = {}; const S = ms => new Promise(r => setTimeout(r, ms));
      __tc.escolheJanela(j); while (__tc.temBloco.some(x => x !== est.serie)) await S(100);
      while (Math.abs(est.mm - mm) > .01) document.querySelector('#espessura').click(); 
      __tc.vaiPara([200, 330, 100]); await S(600);
      const des = n => new Promise(r => { tela[n].el.addEventListener('CORNERSTONE_IMAGE_RENDERED', r, { once: true }); motor.renderViewports(['vp-' + n]); });
      for (const [n, e] of [['axial', 2], ['coronal', 1], ['sagital', 0]]) {
        const vp = tela[n].vp, c0 = vp.getCamera(), W = est.P.map((q, i) => info.origem[i] + q * info.passo[i]); vp.setCamera({ parallelScale: n === 'axial' ? 14 : 12, focalPoint: W, position: c0.position.map((x, i) => x + W[i] - c0.focalPoint[i]) }); await des(n); await des(n);
        const cv = vp.getCanvas(), g = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), k = cv.width / tela[n].el.clientWidth, er = [];
        for (let a = -14; a <= 14; a += 2) for (let b = -14; b <= 14; b += 2) {
          const q = [...est.P], o = [0, 1, 2].filter(i => i !== e); q[o[0]] += a; q[o[1]] += b;
          const s = vp.worldToCanvas(q.map((x, i) => info.origem[i] + x * info.passo[i])).map(x => Math.floor(x * k)); if (s[0] < 0 || s[1] < 0 || s[0] >= cv.width || s[1] >= cv.height) continue;
          const at = (d) => { const u = [...q]; u[e] += d; const f = Math.floor(u[e]), t = u[e] - f, G = (z) => { const v = [...u]; v[e] = z; return dados[v[2] * X * Y + v[1] * X + v[0]]; }; return G(f) * (1 - t) + G(f + 1) * t; };
          let hu = 0; if (mm < 1) hu = at(0); else { const N = 60; for (let i = 0; i < N; i++) hu += at(((i + .5) / N - .5) * mm / info.passo[e]) / N; }
          er.push(Math.abs(Math.min(255, Math.max(0, (hu - est.wl + est.ww / 2) / est.ww * 255)) - g.data[(s[1] * cv.width + s[0]) * 4]));
        }
        er.sort((a, b) => a - b); res[n] = [er.length, er[er.length >> 1], er[Math.floor(er.length * .9)]].map(x => +x.toFixed(1)); vp.setCamera(c0);
      } return res; }, [j, mm]);
    const lim = 6;
    ok(Object.values(r).every(x => x[0] > 30 && x[1] <= lim), `brilho x HU, ${j} ${mm} mm [pontos, erro mediano, erro p90 de 255]: ${JSON.stringify(r)}`);
  }
  const cheio = (x) => p.waitForFunction((x) => __tc.est.serie === x && __tc.temBloco.every(y => y === x), x, { timeout: 60000 }).then(() => p.waitForTimeout(500));
  await p.evaluate(() => __tc.escolheJanela('osso')); await cheio('osso');
  ok(await p.evaluate(async () => { const h = await crypto.subtle.digest('SHA-256', __tc.dados); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('') === __tc.info.series.osso.sha256; }), 'HU idênticos aos preparados (osso)');
  for (let i = 0; i < 6; i++) { await p.tap(`[data-jan=${i % 2 ? 'osso' : 'cerebro'}]`); await p.waitForTimeout(120); } await p.tap('[data-jan=avc]'); await cheio('cerebro');
  ok(await p.evaluate(async () => { const h = await crypto.subtle.digest('SHA-256', __tc.dados); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('') === __tc.info.series.cerebro.sha256; }), 'troca rápida de filtro não mistura as séries');
  await p.tap('[data-modo=cortes]');
  for (const [n, e] of [['coronal', 1], ['sagital', 0]]) { await p.tap('#v-' + n); await p.waitForTimeout(400); const q = await P(p); await t.arrasta([cx, cy], [cx, cy - 60]); const r = await P(p); ok(r.grande === n && r.P[e] > q.P[e] && r.P[2] === q.P[2], `${n} grande e navegando: ${q.P[e]} -> ${r.P[e]}`); }
  await p.tap('#v-tresd'); await p.waitForFunction(() => __tc.marcas.tresd, null, { timeout: 40000 }); await p.waitForTimeout(800);
  const n3 = () => p.evaluate(() => __tc.tela.tresd.vp.getCamera().viewPlaneNormal.map(x => +x.toFixed(2)).join()); a = await n3(); await t.arrasta([cx, cy], [cx + 60, cy], 3); ok(a !== await n3(), '3D gira com um dedo');
  await p.tap('#abre-info'); await p.waitForTimeout(200); const px = await p.locator('#info .puxador').boundingBox(); await t.arrasta([195, px.y + 12], [195, px.y + 160]); ok(!(await p.evaluate(() => document.querySelector('#info').open)), 'janela "Sobre" fecha deslizando');
  ok(!p.erros.length, 'sem erros no console ' + p.erros.slice(0, 2).join(' | ').slice(0, 300));
}
async function telas(b, w, h, tema) {
  const p = await abre(b, w, h, tema), f = (n) => p.screenshot({ path: `${OUT}/${w}-${tema === 'dark' ? 'escuro' : 'claro'}-${n}.png` });
  const r = await p.evaluate(() => ({ sx: document.documentElement.scrollWidth, sy: document.body.scrollHeight, peq: [...document.querySelectorAll('button,input')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 40).length, corta: [...document.querySelectorAll('.janelas button,.modos button,h1')].filter(x => x.scrollWidth > x.clientWidth + 1).length }));
  ok(r.sx <= w && r.sy <= h && !r.peq && !r.corta, `${w}x${h} ${tema}: cabe na tela, botões grandes, texto inteiro ${JSON.stringify(r)}`);
  await p.waitForTimeout(5200); await f('1-cerebro');
  await p.tap('[data-jan=subdural]'); await p.waitForTimeout(500); await f('2-subdural'); await p.tap('[data-jan=avc]'); await p.waitForTimeout(500); await f('3-avc');
  await p.evaluate(() => __tc.vaiPara([262, 285, 62])); await p.tap('[data-jan=osso]'); await p.waitForFunction(() => __tc.temBloco.every(x => x === 'osso'), null, { timeout: 60000 }); await p.waitForTimeout(900); await f('4-osso');
  await p.evaluate(() => __tc.vaiPara([255, 285, 108])); await p.tap('[data-jan=cerebro]'); await p.waitForFunction(() => __tc.temBloco.every(x => x === 'cerebro')); await p.tap('#v-sagital'); await p.waitForTimeout(800); await f('5-sagital'); await p.tap('#v-coronal'); await p.waitForTimeout(800); await f('6-coronal');
  await p.tap('#v-tresd'); await p.waitForFunction(() => __tc.marcas.tresd, null, { timeout: 40000 }); await p.waitForTimeout(3200); await f('7-3d'); await p.tap('[data-lado=direita]'); await p.waitForTimeout(1200); await f('8-3d-lado');
  await p.tap('#abre-info'); await p.waitForTimeout(300); await f('9-sobre'); ok(!p.erros.length, `${w} ${tema}: sem erros ${p.erros[0] || ''}`);
}
async function rede(b, nome, mbps, lat, cpu) {
  const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined }); const p = await c.newPage(), s = await c.newCDPSession(p);
  await s.send('Network.enable'); await s.send('Network.emulateNetworkConditions', { offline: false, latency: lat, downloadThroughput: mbps * 125000, uploadThroughput: 125000 }); await s.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const t0 = Date.now(); await p.goto(URL_, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__tc?.marcas.primeira, null, { timeout: 90000 }); const a = Date.now() - t0;
  await p.waitForFunction(() => __tc.marcas.fim_cerebro, null, { timeout: 90000 }); const z = Date.now() - t0;
  const m = await p.evaluate(() => __tc.baixado() / 1e6); console.log(`INFO  ${nome} (${mbps} Mbps, processador ${cpu}x mais lento): 1ª imagem ${(a / 1000).toFixed(1)} s, exame completo ${(z / 1000).toFixed(1)} s, exame baixado ${m.toFixed(1)} MB`);
}
(async () => {
  const b = await chromium.launch({ args: GL });
  if (!PARTE || PARTE === 'funcoes') await funcoes(b);
  for (const [w, h] of [[390, 664], [360, 640]]) for (const t of ['light', 'dark']) if (!PARTE || PARTE === w + t) await telas(b, w, h, t);
  if (!PARTE || PARTE === 'rede') { await rede(b, '4G bom', 20, 60, 2); await rede(b, '4G fraco', 5, 120, 4); }
  await b.close(); console.log(ruim ? ruim + ' FALHAS' : 'TUDO OK'); process.exit(ruim ? 1 : 0);
})();
