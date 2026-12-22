/* Aba Direitos: cartão "Conselhos: quem faz o quê" (só informativo, conteúdo fixo no app, 0 leituras do D1).
   Confere: o cartão aparece na aba; ao tocar abre a tela de baixo com as 7 partes na ordem pedida; nada é pedido ao
   servidor ao abrir; o que não está no decreto aparece "em verificação"; sem valores em reais; deslizar para baixo em
   qualquer ponto da tela fecha; claro e escuro sem erro de JS.
   Antes: falha (o cartão não existe); depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/conselhos-quem-faz.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  check('sw.js v216 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 216);
  try { execSync('npx wrangler d1 execute unirad-db --local --command "DELETE FROM pw_log"', { cwd: ROOT, stdio: 'pipe' }); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now();
  const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const errs = [];
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(tema + ': ' + e.message));
    await pg.goto(B + '/api/health');
    const r = await pg.evaluate(async (b) => (await fetch('/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, idade: true, ...b }) })).status,
      { name: `Laura Conselho ${tag}`, email: `cq${tema}${stamp}@ex.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    check(`${tema}: conta pronta`, r === 201, r);
    await pg.goto(B + '/'); await sleep(2500);
    for (let i = 0; i < 4; i++) { const b = await pg.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await sleep(300); }
    await pg.evaluate(() => document.querySelector('.overlay [data-action="close-modal"]')?.click()); await sleep(300);
    await pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="direitos"]').click()); await sleep(1500);
    const card = await pg.$('[data-action="open-cons"]');
    check(`${tema}: cartão "Conselhos: quem faz o quê" na aba Direitos`, !!card && /Conselhos: quem faz o quê/.test(await card.textContent()));
    if (!card) { await c.close(); continue; }
    /* ao abrir, nada vai ao servidor (conteúdo fixo) */
    const reqs = []; pg.on('request', (q) => { if (q.url().includes('/api/')) reqs.push(q.url()); });
    await card.scrollIntoViewIfNeeded(); await card.tap(); await sleep(800);
    const sh = await pg.evaluate(() => { const s = document.getElementById('gsheet'); return s ? { t: s.getAttribute('aria-label'), h: [...s.querySelectorAll('h5')].map((x) => x.textContent), txt: s.innerText } : null; });
    check(`${tema}: toque abre a tela de baixo`, sh && sh.t === 'Conselhos: quem faz o quê', sh && sh.t);
    check(`${tema}: nenhuma chamada ao servidor ao abrir (custo D1 zero)`, reqs.length === 0, reqs.join(' '));
    pg.removeAllListeners('request');
    if (!sh) { await c.close(); continue; }
    check(`${tema}: as partes na ordem pedida`, JSON.stringify(sh.h) === JSON.stringify(['Como funciona', 'O que o CONTER faz', 'O que cada CRTR faz', 'Quem é quem', 'De onde vem o dinheiro', 'Onde conferir']), JSON.stringify(sh.h));
    check(`${tema}: 1) lei e decreto, CONTER e CRTRs`, /Lei 7\.394\/1985/.test(sh.txt) && /Decreto 92\.790\/1986/.test(sh.txt) && /CONTER/.test(sh.txt) && /CRTRs/.test(sh.txt));
    check(`${tema}: 2) CONTER: normas, código de ética, recursos, supervisão`, /código de ética/.test(sh.txt) && /Julga recursos/.test(sh.txt) && /supervisiona os CRTRs/.test(sh.txt));
    check(`${tema}: 3) CRTR: registro, carteira, fiscaliza, penalidades, anuidades`, /carteira profissional/.test(sh.txt) && /penalidades/.test(sh.txt) && /anuidades e taxas/.test(sh.txt));
    check(`${tema}: 4) quem é quem, com o que não está no decreto "em verificação"`, /plenário/.test(sh.txt) && /Em verificação: o que cada cargo faz/.test(sh.txt) && /dupla assinatura/.test(sh.txt));
    check(`${tema}: 5) dinheiro: 1/3 e 2/3, com aviso de que pode ter mudado`, /1\/3/.test(sh.txt) && /2\/3/.test(sh.txt) && /pode ter mudado/.test(sh.txt));
    check(`${tema}: 6) onde conferir, com links oficiais`, /prestação de contas, as atas e as resoluções/.test(sh.txt) && await pg.evaluate(() => [...document.querySelectorAll('#gsheet a[href]')].every((a) => /^https:\/\/(www\.)?(planalto\.gov\.br|conter\.gov\.br)\//.test(a.href) && a.target === '_blank')));
    check(`${tema}: 7) aviso final`, /regimento próprio/.test(sh.txt) && /não é orientação jurídica/.test(sh.txt) && /sites oficiais/.test(sh.txt));
    check(`${tema}: sem valores em reais nem porcentagem de dinheiro`, !/R\$|\d+\s*%/.test(sh.txt));
    /* deslizar para baixo no meio do texto fecha */
    await pg.evaluate(async () => {
      const s = document.getElementById('gsheet'); const r = s.getBoundingClientRect(); const x = r.left + r.width / 2; let y = r.top + r.height / 2;
      const t = (yy) => new Touch({ identifier: 1, target: s.querySelector('li') || s, clientX: x, clientY: yy });
      const fire = (type, yy) => (s.querySelector('li') || s).dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === 'touchend' ? [] : [t(yy)], changedTouches: [t(yy)] }));
      fire('touchstart', y); for (let i = 1; i <= 10; i++) { y += 25; fire('touchmove', y); await new Promise((r2) => setTimeout(r2, 16)); } fire('touchend', y);
    });
    await sleep(700);
    check(`${tema}: deslizar para baixo em qualquer ponto fecha`, !(await pg.$('#gsheet')));
    await c.close();
  }
  check('sem erros de JavaScript', !errs.length, errs.join(' | ').slice(0, 300));
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
