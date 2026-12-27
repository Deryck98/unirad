/* O crânio acompanha o dedo? Uso: node giro3d.cjs ENDERECO [390x664] [light|dark]
   Marca o ponto do osso que está sob o centro da tela, arrasta de verdade (toque) e mede para onde o ponto foi. */
const { chromium, devices } = require('playwright');
const [,, URL_, T = '390x664', TEMA = 'light'] = process.argv, [w, h] = T.split('x').map(Number); let ruim = 0;
const ok = (c, t) => { console.log((c ? 'OK    ' : 'FALHA ') + t); if (!c) ruim++; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, viewport: { width: w, height: h }, colorScheme: TEMA, deviceScaleFactor: 1 })).newPage(); const erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL_); await p.waitForFunction(() => __tc.marcas.fim_cerebro && __tc.aumenta, null, { timeout: 60000 });
  await p.tap('#ver-tudo'); await p.waitForFunction(() => document.body.classList.contains('sem-plano')); await p.waitForTimeout(300); await p.evaluate(() => __tc.aumenta('tresd')); await p.waitForFunction(() => __tc.marcas.tresd, null, { timeout: 60000 });
  const s = await p.context().newCDPSession(p), ev = (type, pts) => s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const bx = await p.locator('#v-tresd').boundingBox(), cx = bx.x + bx.width / 2, cy = bx.y + bx.height / 2;
  // aqui se mede a câmera; sem redesenhar a cada toque o teste fica rápido (a imagem é conferida no fim)
  await p.evaluate(() => { __tc.desenha = __tc.motor.renderViewports.bind(__tc.motor); __tc.motor.renderViewports = () => {}; const v = __tc.tela.tresd.vp; __tc.pinta = v.render; v.render = () => {}; });
  const marca = () =>p.evaluate(() => { // primeiro osso no caminho do olhar que passa pelo centro da tela
    const { tela, info, dados } = __tc, vp = tela.tresd.vp, c = vp.getCamera(), el = tela.tresd.el, w0 = vp.canvasToWorld([el.clientWidth / 2, el.clientHeight / 2]), n = c.viewPlaneNormal;
    const base = w0.map((x, i) => x - n[i] * n.reduce((a, q, k) => a + q * (w0[k] - c.focalPoint[k]), 0));
    for (let t = 160; t > -160; t -= .5) { const q = base.map((x, i) => Math.round((x + n[i] * t - info.origem[i]) / info.passo[i])); if (q.every((x, i) => x >= 0 && x < info.dim[i]) && dados[q[2] * 262144 + q[1] * 512 + q[0]] > 300) return window.__pt = base.map((x, i) => x + n[i] * t); }
    return null; });
  const onde = () => p.evaluate(() => { const { tela } = __tc, t = tela.tresd, f = t.cx.clientWidth / t.el.clientWidth, c = t.vp.getCamera(); const o = t.vp.worldToCanvas(c.focalPoint.map((x, i) => __foco[i])); return { p: t.vp.worldToCanvas(__pt).map(x => x * f), foco: o.map(x => x * f), up: c.viewUp, n: c.viewPlaneNormal }; });
  const DIR = { direita: [40, 0], esquerda: [-40, 0], cima: [0, -40], baixo: [0, 40] };
  for (const lado of ['frente', 'direita', 'tras', 'cima', 'base']) for (const d in DIR) {
    await p.waitForTimeout(250); // o navegador ignora toque colado no fim de um arrasto
    await p.tap(`[data-lado=${lado}]`); await p.waitForTimeout(60);
    await p.evaluate(() => { window.__foco = [...__tc.tela.tresd.vp.getCamera().focalPoint]; });
    if (!await marca()) { ok(false, lado + ': sem osso no centro'); continue; }
    const a = await onde(), [dx, dy] = DIR[d]; await ev('touchStart', [[cx, cy]]);
    for (let i = 1; i <= 8; i++) await ev('touchMove', [[cx + dx * i / 8, cy + dy * i / 8]]);
    await ev('touchEnd', []); const z = await onde(), m = [z.p[0] - a.p[0], z.p[1] - a.p[1]], e = dx ? 0 : 1, sent = Math.sign(dx || dy);
    const foco = Math.hypot(z.foco[0] - a.foco[0], z.foco[1] - a.foco[1]);
    ok(m[e] * sent > 12 && Math.abs(m[1 - e]) < 8 && foco < 1, `${lado}, dedo para ${d}: osso andou x ${m[0].toFixed(0)} y ${m[1].toFixed(0)} px; centro do crânio saiu ${foco.toFixed(0)} px do lugar`);
  }
  // não tomba: depois de rodar em círculo, o "para cima" continua para cima
  await p.waitForTimeout(250);
  await p.tap('[data-lado=frente]'); await ev('touchStart', [[cx + 60, cy]]);
  for (let i = 1; i <= 60; i++) await ev('touchMove', [[cx + 60 * Math.cos(i / 60 * 4 * Math.PI), cy + 60 * Math.sin(i / 60 * 4 * Math.PI)]]);
  await ev('touchEnd', []); const f = await p.evaluate(() => { const c = __tc.tela.tresd.vp.getCamera(), u = c.viewUp, n = c.viewPlaneNormal; const r = [u[1] * n[2] - u[2] * n[1], u[2] * n[0] - u[0] * n[2], u[0] * n[1] - u[1] * n[0]]; return Math.asin(r[2]) * 57.3; });
  ok(Math.abs(f) < .5, `duas voltas em círculo com o dedo: tombou ${f.toFixed(1)} graus`);
  for (let k = 0; k < 6; k++) { await ev('touchStart', [[cx, cy - 100]]); for (let i = 1; i <= 8; i++) await ev('touchMove', [[cx, cy - 100 + 25 * i]]); await ev('touchEnd', []); }
  ok(await p.evaluate(() => __tc.tela.tresd.vp.getCamera().viewUp[2] > .1), 'arrastar muito para baixo não vira de cabeça para baixo');
  // e a imagem de verdade, para olhar
  const pasta = process.argv[5];
  if (pasta) {
    await p.evaluate(() => { __tc.motor.renderViewports = __tc.desenha; __tc.tela.tresd.vp.render = __tc.pinta; });
    for (const d of ['parado', 'direita', 'cima']) {
      await p.waitForTimeout(250);
      await p.tap('[data-lado=frente]'); const [dx, dy] = DIR[d] || [0, 0];
      if (dx || dy) { await ev('touchStart', [[cx, cy]]); for (let i = 1; i <= 4; i++) await ev('touchMove', [[cx + dx * i / 2, cy + dy * i / 2]]); await ev('touchEnd', []); }
      await p.waitForTimeout(5000); await p.screenshot({ path: pasta + '/giro-' + d + '.png' });
    }
  }
  ok(!erros.length, 'sem erros '+ (erros[0] || '')); await b.close(); console.log(ruim ? ruim + ' FALHAS' : 'TUDO OK'); process.exit(ruim ? 1 : 0);
})();
