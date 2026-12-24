/* Capturas da tela nova (iPhone 13 simulado, claro e escuro). Nomes inventados, vídeo desenhado.
   node previas/status-video/capturas.cjs <video curto> <video longo> [claro|escuro] */
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', [, , curto, longo, so] = process.argv, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  await Promise.all(['claro', 'escuro'].filter((t) => !so || t === so).map(async (tema) => {
    const st = Date.now() + tema, novo = async (nome) => {
      const c = await br.newContext({ ...devices['iPhone 13'], locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', permissions: ['camera', 'microphone'] }); let x;
      for (let i = 0; i < 6; i++) { x = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `c${st}${nome[0]}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 3, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (x.status() < 300) break; }
      await c.clearCookies(); await c.addCookies([{ name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(x.headers()['set-cookie'])[1], url: B, secure: false }]);
      await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()) })) localStorage.setItem(k, v); }, tema);
      const p = await c.newPage(); p.setDefaultTimeout(9000); await p.goto(B + '/'); await p.waitForSelector('.stitem'); await sleep(700); return p;
    };
    const f = async (p, n) => { await sleep(450); await p.screenshot({ path: path.join(__dirname, `${n}-${tema}.png`) }); };
    const a = await novo('Lia Moraes'); await a.click('[data-action=new-story]:visible'); await a.waitForSelector('#snew [data-action=vid-abrir]'); await f(a, '1-botao-video');
    await a.click('#snew [data-action=vid-abrir]'); await a.waitForFunction(() => /\d de 3/.test(document.querySelector('.vidchips').textContent)); await f(a, '2-menu');
    await a.click('[data-action=vid-gravar]'); await a.waitForFunction(() => document.getElementById('vidcam').videoWidth > 0); await a.click('#vidbot'); await sleep(3000); await f(a, '3-gravando'); await a.goBack(); await sleep(500);
    await a.setInputFiles('#vidGal', longo); await a.waitForSelector('#vidcs:not([hidden])'); await f(a, '4-cortar'); await a.click('[data-action=vid-usar]'); await a.waitForSelector('.vidbarra'); await sleep(6000); await f(a, '5-comprimindo'); await a.click('.vidcartao [data-action=vid-volta]'); await sleep(500);
    await a.setInputFiles('#vidGal', curto); await a.waitForSelector('[data-action=vid-usar]:not([disabled])'); await a.click('[data-action=vid-usar]'); await a.waitForSelector('#sed .sed-vid'); await sleep(800); await f(a, '6-editor');
    await a.fill('#sed .sed-legenda textarea, #sed .sed-legenda input', 'Bom plantão para todo mundo!').catch(() => {});
    await a.route('**/api/status-video?seg=*', async (r) => { await sleep(1500); await r.continue(); }); await a.click('[data-action=stedit-send]:visible'); await sleep(700); await f(a, '7-enviando'); await sleep(1); await a.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 20000 });
    const b = await novo('Beto Prado'); const i = await b.$$eval('.stitem', (l) => l.findIndex((e) => /Lia/.test(e.textContent))); await b.click(`.stitem:nth-child(${i + 1}) [data-action=st-open]`); await b.waitForFunction(() => { const v = document.querySelector('.stad-vid video'); return v && v.currentTime > 2; }); await f(b, '8-assistindo');
    const arr = (v, s) => b.evaluate(([v, s]) => { const r = document.getElementById('stvr'); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); if (s) r.dispatchEvent(new Event('change', { bubbles: true })); }, [v, s]);
    await arr(680); await f(b, '9-voltar-avancar'); await arr(680, true); await sleep(300); await b.click('#stvp'); await f(b, '10-pausado'); await b.click('#stvp');
    const cd = await b.context().newCDPSession(b); await cd.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 330 }] }); await sleep(500); await f(b, '11-segurando'); await cd.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300); await b.setViewportSize({ width: 360, height: 640 }); await sleep(300); if (tema === 'claro' && process.env.SAIDA) await b.screenshot({ path: process.env.SAIDA + '/v360.png' });
  })); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
