// PR E: nas telas de Cadastro, Entrar e Nova senha o erro aparece só no texto vermelho, sem o balão
// (o balão cobria o botão). Outras telas continuam com o balão.
// Roda com o servidor local: npx wrangler dev --port 8787
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, bad = 0;
const check = (c, nome, extra = '') => { c ? ok++ : bad++; console.log(`${c ? 'OK   ' : 'FALHA'} ${nome}${extra ? '  — ' + extra : ''}`); };
const crtr = () => String(100000 + Math.floor(Math.random() * 800000)) + 'T';
async function su(body) { for (let i = 0; i < 5; i++) { const r = await fetch(B + '/api/signup', { method: 'POST', headers: { 'content-type': 'application/json', origin: B }, body: JSON.stringify({ idade: true, ...body, crtr: crtr() }) }); if (r.status !== 409) return r; } }

// mede depois de enviar: balão visível? cobre o botão? texto vermelho visível na tela?
// toca no botão com ele no meio da tela, como a pessoa faria
async function enviar(p) { const b = p.locator('form button[type=submit]'); await b.evaluate((e) => e.scrollIntoView({ block: 'center' })); await b.click(); }
async function medir(p, nome) {
  await p.waitForFunction(() => (document.getElementById('formError') || {}).textContent, null, { timeout: 8000 });
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const t = document.getElementById('toast'), fe = document.getElementById('formError');
    const btn = fe.closest('form').querySelector('button[type=submit]');
    const vis = t && t.classList.contains('show') && getComputedStyle(t).opacity > 0.5;
    const a = vis ? t.getBoundingClientRect() : null, b = btn.getBoundingClientRect(), e = fe.getBoundingClientRect();
    const sobre = (x, y) => x && !(x.bottom <= y.top || y.bottom <= x.top || x.right <= y.left || y.right <= x.left);
    return { balao: !!vis, cobreBotao: sobre(a, b), cobreTexto: sobre(a, e), texto: fe.textContent,
      textoNaTela: e.height > 0 && e.top >= 0 && e.bottom <= innerHeight, botaoNaTela: b.top >= 0 && b.bottom <= innerHeight };
  });
  check(!r.balao, `${nome}: sem balão`);
  check(!r.cobreBotao, `${nome}: botão não fica coberto`);
  check(r.texto.length > 10 && r.textoNaTela && r.botaoNaTela, `${nome}: texto vermelho aparece na tela, junto do botão`, r.texto.slice(0, 50));
  return r;
}

(async () => {
  const em = 'erro' + Date.now() + '@ex.com';
  const r0 = await su({ name: 'Fulano Primeiro', email: em, role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, terms: true, fill: 9000 });
  check(r0 && r0.status === 201, 'conta de teste criada');
  const br = await chromium.launch();
  for (const dev of ['iPhone SE', 'iPhone 13', 'Pixel 7']) {
    const ctx = await br.newContext({ ...devices[dev] }); const p = await ctx.newPage();
    const shot = (n) => p.screenshot({ path: `${process.env.SHOTS || '/tmp'}/erro-${n}-${dev.replace(/ /g, '')}.png` });

    // 1) Cadastro com e-mail já usado
    await p.goto(B + '/'); await p.click('[data-action="go-signup"]');
    await p.fill('[name=name]', 'Fulano Segundo'); await p.fill('[name=email]', em);
    await p.fill('[name=password]', 'senha12345'); await p.fill('[name=password2]', 'senha12345');
    await p.locator('form button[type=submit]').click(); await p.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); /* confere o e-mail */ await p.waitForSelector('#crtrIn');
    await p.fill('#crtrIn', '12345'); await p.selectOption('#roleSel', { index: 1 });
    await p.click('#reglist [data-action]'); await p.check('[name=terms]');
    await p.waitForTimeout(5500); // o cadastro rejeita envio rápido demais (robô)
    await enviar(p);
    await medir(p, `${dev} · Cadastro repetido`); await shot('cadastro');

    // 2) Entrar com senha errada
    await p.goto(B + '/'); await p.click('[data-action="go-login"]');
    await p.fill('[name=email]', em); await p.fill('[name=password]', 'senhaerrada1');
    await enviar(p);
    await medir(p, `${dev} · Entrar com senha errada`); await shot('entrar');

    // 3) Nova senha com link inválido
    await p.goto(B + '/?reset=' + 'ab'.repeat(32)); await p.waitForSelector('form[data-form=reset]');
    await p.fill('[name=password]', 'senhanova123'); await p.fill('[name=password2]', 'senhanova123');
    await enviar(p);
    await medir(p, `${dev} · Nova senha com link vencido`); await shot('novasenha');

    // 4) Controle: outra tela (Esqueci minha senha, sem internet) continua com o balão
    await p.goto(B + '/'); await p.click('[data-action="go-login"]'); await p.click('[data-action="go-forgot"]');
    await p.fill('form[data-form=forgot] [name=email]', em);
    await p.route('**/api/password/request', (r) => r.abort());
    await p.locator('form button[type=submit]').click();
    await p.waitForSelector('#toast.show', { timeout: 8000 }).catch(() => {});
    check(await p.evaluate(() => { const t = document.getElementById('toast'); return !!t && t.classList.contains('show'); }), `${dev} · outra tela (Esqueci minha senha) continua com o balão`);
    await ctx.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${bad} falhas`); process.exit(bad ? 1 : 0);
})();
