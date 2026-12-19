/* Capturas do PROTÓTIPO (previas/status-editor/prototipo.html) e uma conferência rápida dos cliques.
   iPhone 13 simulado, claro e escuro. Uso: node previas/status-editor/capturar-prototipo.cjs <pasta-png> */
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'st-proto'); fs.mkdirSync(OUT, { recursive: true });
const URL0 = 'file://' + path.join(__dirname, 'prototipo.html');
const TELAS = ['cartao', 'descricao', 'texto', 'marcar', 'enquete', 'adesivos', 'lixeira', 'legenda', 'enviar', 'sair'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); let n = 0; const erros = [];
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); const pg = await c.newPage(); pg.on('pageerror', (e) => erros.push(String(e)));
    for (const [i, t] of TELAS.entries()) {
      await pg.goto(`${URL0}?tela=${t}${tema === 'escuro' ? '&tema=escuro' : ''}`); await sleep(300);
      await pg.locator('#tel').screenshot({ path: path.join(OUT, `p${String(i + 1).padStart(2, '0')}-${t}-${tema}.png`) }); n++;
    }
    /* conferência: voltar fecha só o painel; arrastar até a lixeira exclui */
    await pg.goto(URL0); await pg.click('[data-p="marcar"]'); await pg.goBack(); await sleep(200);
    const ok1 = await pg.evaluate(() => !document.getElementById('fmarcar').classList.contains('on') && !document.getElementById('conf').classList.contains('on'));
    await pg.goto(URL0); await pg.click('[data-p="texto"]'); await pg.click('#tedok'); await sleep(200);
    const t = await pg.locator('.ades.txt').boundingBox(); const l = await pg.locator('#lixo i').boundingBox().catch(() => null);
    await pg.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await pg.mouse.down(); await pg.mouse.move(t.x + t.width / 2, t.y + 60, { steps: 5 });
    const lb = await pg.locator('#lixo i').boundingBox(); await pg.mouse.move(lb.x + 28, lb.y + 28, { steps: 10 }); await pg.mouse.up(); await sleep(200);
    const ok2 = await pg.evaluate(() => !document.querySelector('.ades.txt'));
    console.log(tema, 'voltar fecha só o painel:', ok1, '| lixeira exclui:', ok2, l ? '' : '');
    await c.close();
  }
  console.log('capturas:', n, '| erros:', erros.length ? erros.join(' | ') : 'nenhum');
  await br.close();
})();
