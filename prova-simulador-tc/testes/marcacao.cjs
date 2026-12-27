/* Topograma, marcação com o dedo e cortes conforme a marcação.
   Uso: node marcacao.cjs ENDERECO [390x664] [light|dark] [dedo|cortes] [PASTA_DAS_CAPTURAS] */
const { chromium, devices } = require('playwright');
const [,, URL_, T = '390x664', TEMA = 'light', PARTE = 'dedo', PASTA] = process.argv, [w, h] = T.split('x').map(Number); let ruim = 0;
const ok = (c, t) => { console.log((c ? 'OK    ' : 'FALHA ') + t); if (!c) ruim++; }, f1 = (x) => x.toFixed(1);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, viewport: { width: w, height: h }, colorScheme: TEMA, deviceScaleFactor: PASTA ? 2 : 1 })).newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message)); p.on('console', m => m.type() === 'error' && erros.push(m.text()));
  const s = await p.context().newCDPSession(p), ev = (type, pts) => s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const foto = (n) => PASTA && p.screenshot({ path: `${PASTA}/${n}-${w}-${TEMA === 'dark' ? 'escuro' : 'claro'}.jpg`, type: 'jpeg', quality: 88 });
  await p.goto(URL_); await p.waitForFunction(() => window.__tc && __tc.plano, null, { timeout: 60000 });
  const le = () => p.evaluate(() => __tc.plano.le()), feito = () => p.evaluate(() => __tc.plano.feito());
  const segura = async (ms) => { const q = await p.locator('#emitir').boundingBox(); await ev('touchStart', [[q.x + q.width / 2, q.y + 20]]); await p.waitForTimeout(ms); await ev('touchEnd', []); await p.waitForTimeout(200); };
  await foto('1-inicio'); await segura(100); ok((await feito()).lateral < .3, 'toque curto não faz o topograma inteiro');
  await segura(1500); const a1 = (await feito()).lateral; await foto('2-meio'); await p.waitForTimeout(500); const a2 = (await feito()).lateral;
  ok(a1 > .2 && a1 < .95 && a1 === a2, `soltar o botão para a mesa (${Math.round(a1 * 100)}%)`); await segura(4500); ok((await feito()).lateral === 1, 'segurar até o fim completa o topograma'); await p.waitForTimeout(300);
  const palco = await p.locator('#palco').boundingBox(), geo = () => p.evaluate(() => __tc.plano.tela()), poe = async (m) => { await p.evaluate(m => __tc.plano.poe(m), m); await p.waitForTimeout(80); };
  const arrasta = async (de, para, n = 8) => { await p.waitForTimeout(200); const o = ([x, y]) => [palco.x + x, palco.y + y]; de = o(de); para = o(para); await ev('touchStart', [de]); for (let i = 1; i <= n; i++) await ev('touchMove', [[de[0] + (para[0] - de[0]) * i / n, de[1] + (para[1] - de[1]) * i / n]]); await ev('touchEnd', []); await p.waitForTimeout(80); };
  const parada = () => p.evaluate(() => [scrollX, scrollY, document.scrollingElement.scrollTop, visualViewport.scale, visualViewport.offsetTop, document.querySelector('#palco').getBoundingClientRect().top].join());
  if (PARTE === 'dedo') {
    const p0 = await parada(), med = (l) => [(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2], dist = (q, [a, z]) => { const L = Math.hypot(z[0] - a[0], z[1] - a[1]); return ((q[0] - a[0]) * (z[1] - a[1]) - (q[1] - a[1]) * (z[0] - a[0])) / L; };
    const grips = () => p.evaluate(() => Object.fromEntries(['inicio', 'fim', 'esq', 'dir', 'angulo'].map(n => { const r = document.querySelector('#g-' + n + ' circle').getBoundingClientRect(), q = document.querySelector('#palco').getBoundingClientRect(); return [n, [r.x + r.width / 2 - q.x, r.y + r.height / 2 - q.y]]; })));
    for (const A of [0, 27]) for (const n of ['inicio', 'fim']) for (const [onde, desv] of [['na bolinha', 0], ['longe da bolinha, 18 px fora da linha', 18]]) {
      await poe({ A, L: 120, F: 200, y: -10, z: -480 }); const g0 = await geo(), a = await le(), gr = (await grips())[n], outro = n === 'fim' ? 'inicio' : 'fim', l = g0.linhas[n], u = [(l[1][0] - l[0][0]), (l[1][1] - l[0][1])], L = Math.hypot(...u);
      const nn = [u[1] / L, -u[0] / L], lado = n === 'fim' ? 1 : -1, de = desv ? [gr[0] + u[0] / L * 45 + nn[0] * desv * lado, gr[1] + u[1] / L * 45 + nn[1] * desv * lado] : gr;
      await arrasta(de, [de[0] + nn[0] * 25, de[1] + nn[1] * 25]); const g1 = await geo();
      const andou = Math.abs(dist(med(g1.linhas[n]), l)), par = Math.abs(dist(med(g1.linhas[outro]), g0.linhas[outro])), z = await le();
      ok(Math.abs(andou - 25) < 1 && par < .5 && z.A === a.A && z.F === a.F, `linha ${n}, ${A}°, pega ${onde}: dedo 25 px, linha ${f1(andou)} px, a outra ${f1(par)} px`);
    }
    await poe({ A: 0, L: 120, F: 180, y: -10, z: -480 }); let g = await grips(), m = await le(), z, k = (await geo()).k;
    await arrasta(g.dir, [g.dir[0] + 15, g.dir[1] + 6]); z = await le(); ok(Math.abs(z.F - m.F - 30 / k) < 1 && z.L === m.L && z.A === 0, `lado muda só o FOV: ${m.F} -> ${f1(z.F)} mm`);
    g = await grips(); m = z; const c = (await geo()).centro; await arrasta(g.angulo, [g.angulo[0] - 4, g.angulo[1] + 40]); z = await le(); ok(z.A > 12 && z.F === m.F && z.L === m.L && z.y === m.y, `botão redondo muda só o ângulo: 0 -> ${z.A}°`);
    m = z; await arrasta([c[0] - 20, c[1] - 10], [c[0] - 5, c[1] + 15]); z = await le(); ok(Math.abs((z.y - m.y) * k - 15) < 1 && Math.abs((m.z - z.z) * k - 25) < 1 && z.A === m.A && z.L === m.L, 'meio da caixa move tudo');
    // dedo exagerado: não quebra, não vira do avesso, e as bolinhas continuam ao alcance
    for (const n of ['fim', 'inicio', 'dir', 'angulo']) { await poe({ A: 27, L: 130, F: 220, y: -5, z: -475 }); g = await grips(); for (const [dx, dy] of [[300, 600], [-300, -600]]) { g = await grips(); await arrasta(g[n], [g[n][0] + dx, g[n][1] + dy], 5); z = await le(); const q = await grips(); ok(z.L >= 30 && z.L <= 205 && z.F >= 80 && z.F <= 242.2 && z.A >= -30 && z.A <= 40 && Object.values(q).filter(v => v[0] > 5 && v[0] < palco.width - 5 && v[1] > 5 && v[1] < palco.height - 5).length >= 3, `arrasto exagerado em ${n}: L ${f1(z.L)}, F ${f1(z.F)}, ${z.A}°`); } }
    // segundo dedo não atrapalha nem dá zoom na página
    await poe({ A: 0, L: 120, F: 180, y: -10, z: -480 }); g = await grips(); const o = (q, dx = 0, dy = 0) => [palco.x + q[0] + dx, palco.y + q[1] + dy]; await ev('touchStart', [o(g.fim)]); await ev('touchStart', [o(g.fim), o(g.inicio)]); for (let i = 1; i < 8; i++) await ev('touchMove', [o(g.fim, 0, -3 * i), o(g.inicio, 5 * i, 5 * i)]); await ev('touchEnd', []); z = await le(); ok(Math.abs((z.L - 120) * k - 21) < 1.5, 'com dois dedos, só o primeiro marca');
    ok(await parada() === p0, 'a tela não rolou nem deu zoom em nenhum arrasto');
    // ajuste fino
    for (const [alvo, campo, d] of [['fim', 'L', 1], ['inicio', 'L', -1], ['fov', 'F', 2], ['angulo', 'A', 1]]) { await p.tap(`[data-alvo=${alvo}]`); m = await le(); await p.tap('#a-mais'); z = await le(); ok(Math.abs(z[campo] - m[campo] - d) < .01, `ajuste fino ${alvo}: ${f1(m[campo])} -> ${f1(z[campo])}`); }
    // frontal
    await p.tap('[data-vista=frontal]'); await p.waitForTimeout(250); await foto('4-frontal-antes'); ok(!await p.locator('#cortar').isVisible(), 'frontal pede o próprio topograma'); await segura(4600); m = await le(); g = await grips(); await arrasta(g.fim, [g.fim[0], g.fim[1] - 15]); z = await le(); ok(z.L > m.L + 5 && z.x === m.x, 'frontal: linha do fim também arrasta'); const cc = (await geo()).centro; m = z; await arrasta(cc, [cc[0] + 20, cc[1]]); z = await le(); ok(Math.abs((z.x - m.x) * (await geo()).k - 20) < 1 && z.y === m.y, 'frontal: move para o lado'); await foto('4-frontal'); await p.tap('[data-vista=lateral]');
    // fonte na tela
    const t = await p.locator('#fonte').innerText(); ok(/AAPM/.test(t) && /Outros serviços podem usar referências diferentes/.test(t), 'regra, fonte e aviso aparecem na tela');
    await p.tap('#abre-regra'); await p.waitForTimeout(300); await foto('5-regra'); const q = await p.locator('#regra .puxador').boundingBox(); await ev('touchStart', [[w / 2, q.y + 10]]); for (let i = 1; i < 8; i++) await ev('touchMove', [[w / 2, q.y + 10 + 20 * i]]); await ev('touchEnd', []); ok(!await p.evaluate(() => document.querySelector('#regra').open), 'janela da fonte fecha deslizando');
    await p.waitForTimeout(700); await p.tap('#refazer'); await p.waitForTimeout(250); ok((await feito()).lateral === 0, 'refazer topograma volta ao começo');
    const est = await p.evaluate(() => [...document.querySelectorAll('#plano button,#plano p,#medidas span')].filter(e => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'SPAN' || e.getBoundingClientRect().right > innerWidth || e.getBoundingClientRect().bottom > innerHeight)).map(e => e.id || e.textContent)); ok(!est.length, 'nada cortado na tela ' + est);
  } else {
    await p.waitForFunction(() => __tc.marcas.fim_cerebro && __tc.motor, null, { timeout: 60000 });
    const CERTO = { A: 27, L: 137, F: 220, y: -5.75, z: -460, x: 21.3 }; // só para conferir as contas; não é gabarito
    await poe(CERTO); await foto('3-marcar'); await p.tap('#cortar'); await p.waitForTimeout(1500); await foto('6-cortes');
    // o brilho da tela contra o valor calculado à parte, no plano inclinado, direto do exame
    const conf = () => p.evaluate(async () => {
      const { tela, info, dados, motor, est } = __tc, m = __tc.grade().marca, a = m.A * Math.PI / 180, res = {}; while (est.mm > 1) document.querySelector('#espessura').click(); await new Promise(r => setTimeout(r, 400));
      const X = [1, 0, 0], U = [0, Math.cos(a), -Math.sin(a)], N = [0, Math.sin(a), Math.cos(a)], c0 = [m.x, m.y, m.z], G = (i, j, k) => dados[k * 262144 + j * 512 + i];
      const tri = (w) => { const q = w.map((x, i) => (x - info.origem[i]) / info.passo[i]), f = q.map(Math.floor), t = q.map((x, i) => x - f[i]); let v = 0; for (let c = 0; c < 8; c++) { const d = [c & 1, c >> 1 & 1, c >> 2]; v += G(...f.map((x, i) => x + d[i])) * d.reduce((s, y, i) => s * (y ? t[i] : 1 - t[i]), 1); } return v; };
      for (const [n, R, B, V] of [['axial', X, U, N], ['coronal', X, N.map(x => -x), U], ['sagital', U, N.map(x => -x), X]]) {
        const vp = tela[n].vp, cam = vp.getCamera(), el = tela[n].el, er = []; // ponto do centro da tela: a posição ao longo do olhar vem do corte mostrado
        const lm = __tc.mundo(est.P), prof = V.reduce((s, v, i) => s + v * (lm[i] - c0[i]), 0), cv = (await new Promise(r => { tela[n].el.addEventListener('CORNERSTONE_IMAGE_RENDERED', r, { once: true }); motor.renderViewports(['vp-' + n]); }), vp.getCanvas()), g = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height), r = cv.width / el.clientWidth, esc = 2 * cam.parallelScale / el.clientHeight;
        for (let sx = 6; sx < el.clientWidth - 6; sx += 5) for (let sy = 6; sy < el.clientHeight - 6; sy += 5) {
          const px = Math.floor(sx * r), py = Math.floor(sy * r), h = ((px + .5) / r - el.clientWidth / 2) * esc, v = ((py + .5) / r - el.clientHeight / 2) * esc, w = c0.map((x, i) => x + R[i] * h + B[i] * v + V[i] * prof), q = w.map((x, i) => (x - info.origem[i]) / info.passo[i]);
          if (q.some((x, i) => x < 1 || x > info.dim[i] - 2)) continue; const hu = tri(w), viz = [1, -1].map(d => tri(w.map((x, i) => x + R[i] * d * .5))); if (Math.max(...viz.map(z => Math.abs(z - hu))) > 60) continue;
          er.push(Math.abs(Math.min(255, Math.max(0, (hu - (est.wl - est.ww / 2)) / est.ww * 255)) - g.data[(py * cv.width + px) * 4]));
        }
        er.sort((a, b) => a - b); res[n] = [er.length, +er[er.length >> 1].toFixed(1), +er[er.length * .9 | 0].toFixed(1)];
      } return res; });
    let c = await conf(); ok(Object.values(c).every(v => v[0] > 60 && v[1] < 6 && v[2] < 30), 'cortes no plano marcado (27°) batem com o exame [pontos, erro mediano, p90 de 255]: ' + JSON.stringify(c));
    const d = await p.evaluate(() => { const g = __tc.grade(); return { dim: g.dim, cam: __tc.tela.axial.vp.getCamera().viewPlaneNormal, lim: __tc.limite(2) }; }); ok(Math.abs(d.dim[2] * .9 - 137) < 1 && Math.abs(d.dim[0] * .473 - 220) < 1 && Math.abs(Math.asin(-d.cam[1]) * 57.3 - 27) < .1, `comprimento ${f1(d.dim[2] * .9)} mm, FOV ${f1(d.dim[0] * .473)} mm, plano a ${f1(Math.asin(-d.cam[1]) * 57.3)}°`);
    // fim 24 mm mais curto: o topo não existe em nenhum corte, no MPR nem no 3D
    const topo = async () => { // ponto mais alto do osso, seguindo o eixo da marcação, que ainda está dentro da caixa mostrada
      return p.evaluate(() => { const g = __tc.grade(), { dados, info } = __tc, N = g.D[2]; let mx = -1e9; for (let k = 0; k < info.dim[2]; k += 2) for (let j = 0; j < 512; j += 4) for (let i = 0; i < 512; i += 4) if (dados[k * 262144 + j * 512 + i] > 400) { const w = [i, j, k].map((x, e) => info.origem[e] + x * info.passo[e]), q = __tc.indice(w); mx = Math.max(mx, (q[2] - g.dim[2] + .5) * .9); } return mx; }); };
    const folga = await topo(); ok(folga < 2, `marcação longa: osso acima do fim ${f1(folga)} mm`);
    await p.tap('#voltar'); await p.waitForTimeout(500); ok(await p.locator('#cortar').isVisible() && Math.abs((await le()).L - 137) < .1, 'botão da página volta para a marcação, com tudo no lugar');
    const a = 27 * Math.PI / 180; await poe({ L: 113, y: CERTO.y - Math.sin(a) * 12, z: CERTO.z - Math.cos(a) * 12 }); await foto('3-marcar-curto'); await p.tap('#cortar'); await p.waitForTimeout(1200);
    const falta = await topo(); ok(Math.abs(falta - folga - 24) < 1.5, `marcação 24 mm mais curta: ${f1(falta)} mm de osso ficaram de fora`);
    await p.evaluate(() => __tc.aumenta('sagital')); await p.waitForTimeout(900); await foto('7-sagital-curto');
    const fora = await p.evaluate(() => { const t = __tc.tela.sagital, m = t.cx.querySelector('.moldura'), r = m.getBoundingClientRect(), v = t.cx.getBoundingClientRect(), g = __tc.grade(), y = t.vp.worldToCanvas(__tc.mundo([0, 0, g.dim[2] - .5]))[1]; return { vis: !m.hidden, dif: Math.abs(r.top - v.top - y), sombra: getComputedStyle(m).boxShadow.includes('rgb(0, 0, 0)') }; }); ok(fora.vis && fora.dif < 1 && fora.sombra, 'MPR: acima do fim marcado a imagem é preta');
    await p.evaluate(() => { __tc.aumenta('tresd'); }); await p.waitForFunction(() => __tc.marcas.tresd, null, { timeout: 60000 }); await p.waitForTimeout(3000); await foto('8-3d-curto');
    const alto = () => p.evaluate(() => { const c = __tc.tela.tresd.tela, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let y = 0; y < c.height; y++) { let n = 0; for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4] > 60) n++; if (n > 3) return y / c.height; } return 1; });
    const h1 = await alto(); await p.goBack(); await p.waitForTimeout(400); ok(await p.locator('#cortar').isVisible(), 'botão voltar do aparelho volta para a marcação');
    await poe(CERTO); await p.tap('#cortar'); await p.waitForTimeout(500); await p.evaluate(() => __tc.aumenta('tresd')); await p.waitForTimeout(4000); await foto('9-3d-inteiro'); const h2 = await alto(); ok(h1 - h2 > .02, `3D: com a marcação curta o topo do crânio some (${(h1 * 100).toFixed(0)}% contra ${(h2 * 100).toFixed(0)}% da altura da tela)`);
    // FOV pequeno corta os lados; depois, o exame inteiro volta a ser o de antes
    await p.goBack(); await p.waitForTimeout(400); await poe({ F: 130 }); await p.tap('#cortar'); await p.waitForTimeout(1200); await foto('10-fov-pequeno'); c = await p.evaluate(() => { const { info, dados } = __tc, g = __tc.grade(); let fora = 0; const [z] = [g.dim[2] >> 1]; for (const x of [-1.5, g.dim[0] + .5]) { for (let j = 0; j < g.dim[1]; j += 4) { const q = __tc.mundo([x, j, z]).map((v, i) => Math.round((v - info.origem[i]) / info.passo[i])); if (dados[q[2] * 262144 + q[1] * 512 + q[0]] > -200) fora++; } } return fora; }); ok(c > 5, 'FOV pequeno deixa cabeça para fora da imagem');
    await p.tap('#voltar'); await p.waitForTimeout(500); await p.tap('#refazer'); await p.waitForTimeout(200); await p.tap('#ver-tudo'); await p.waitForTimeout(800); ok(await p.evaluate(() => !__tc.grade().marca && __tc.tela.axial.vp.getCamera().viewPlaneNormal[1] === 0 && document.querySelector('#v-axial .moldura').hidden), 'exame inteiro volta reto e sem recorte');
  }
  ok(!erros.length, 'sem erros ' + (erros[0] || '')); await b.close(); console.log(ruim ? ruim + ' FALHAS' : 'TUDO OK'); process.exit(ruim ? 1 : 0);
})().catch(e => { console.log('FALHA ' + e.message.slice(0, 600)); process.exit(1); });
