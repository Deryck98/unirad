/* Tela inicial inclui os estudantes (dez/2026): ajuste só de texto.
   1) Frase principal fala de técnicos, tecnólogos e estudantes; item 1 = "Entre com CRTR ou matrícula" /
      "Profissionais e estudantes de verdade"; itens 2 e 3 iguais.
   2) Layout idêntico: cada texto ocupa o mesmo número de linhas de antes (iPhone 13, iPhone 8 e iPhone SE),
      os botões ficam na mesma altura e, no app instalado (sem o botão "Instalar app"), a tela cabe sem rolar no iPhone 13.
   3) "Criar meu cadastro" e "Já tenho conta" continuam com o mesmo texto e abrem as mesmas telas.
   4) Convite: "Chame colegas e estudantes. Entra com CRTR ou matrícula." no mesmo tamanho de antes.
   5) Passo 2 do cadastro, aba "Tenho CRTR": "para quem tem CRTR" (não diz mais "só quem tem CRTR entra").
   6) Sem valores em reais nem porcentagens nos textos novos; sw.js v212 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/inicio-estudantes.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const PROIBIDO = /R\$|\d\s?%/;
/* medidas da tela inicial de antes (main, sw v211), em px CSS: altura de cada texto e topo de cada botão */
const ANTES = {
  'iPhone 13': { lead: 41, t1: 23, s1: 20, botoes: 'go-signup@499 go-login@569 install@635' },
  'iPhone 8': { lead: 41, t1: 23, s1: 20, botoes: 'go-signup@499 go-login@569 install@635' },
  'iPhone SE': { lead: 61, t1: 23, s1: 41, botoes: 'go-signup@540 go-login@610 install@676' },
  'iPhone 13 app': { lead: 41, t1: 23, s1: 20, botoes: 'go-signup@514 go-login@584' },
};

(async () => {
  check('sw.js v212 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 212);
  const br = await chromium.launch(); const errs = [];
  const abre = async (dev, app, st) => {
    const c = await br.newContext({ ...devices[dev], serviceWorkers: 'block', ...(st ? { storageState: st } : {}) });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); });
    if (app) await c.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1200);
    return { c, pg };
  };
  const mede = (pg) => pg.evaluate(() => {
    const m = document.querySelector('main.welcome'); if (!m) return null;
    const h = (e) => Math.round(e.getBoundingClientRect().height), lis = [...m.querySelectorAll('.wsteps li')];
    return {
      lead: m.querySelector('p.muted.center').textContent, hLead: h(m.querySelector('p.muted.center')),
      itens: lis.map((li) => li.querySelector('b').textContent + ' / ' + li.querySelector('small').textContent),
      t1: h(lis[0].querySelector('b')), s1: h(lis[0].querySelector('small')),
      botoes: [...m.querySelectorAll('button')].map((b) => b.dataset.action + '@' + Math.round(b.getBoundingClientRect().top)).join(' '),
      rotulos: [...m.querySelectorAll('button')].map((b) => b.textContent.trim()).join(' | '),
      cabe: document.scrollingElement.scrollHeight <= innerHeight,
    };
  });

  /* 1 e 2: textos e layout em 3 telas, mais o app instalado */
  for (const [nome, dev, app] of [['iPhone 13', 'iPhone 13'], ['iPhone 8', 'iPhone 8'], ['iPhone SE', 'iPhone SE'], ['iPhone 13 app', 'iPhone 13', true]]) {
    const X = await abre(dev, app); const r = await mede(X.pg); const a = ANTES[nome];
    if (nome === 'iPhone 13') {
      check('frase principal inclui os estudantes', r && r.lead === 'A rede dos técnicos, tecnólogos e estudantes de radiologia, feita para a categoria se unir.', r && r.lead);
      check('item 1: CRTR ou matrícula; profissionais e estudantes', r && r.itens[0] === 'Entre com CRTR ou matrícula / Profissionais e estudantes de verdade', r && r.itens[0]);
      check('itens 2 e 3 iguais', r && r.itens[1] === 'Compare salário e jornada / Anônimo, se quiser, da sua região' && r.itens[2] === 'Una forças / Mural de atrasos, vagas e direitos', r && r.itens.slice(1).join(' | '));
      check('não diz mais "Só técnicos e tecnólogos"', r && !/Só técnicos/.test(r.itens.join(' ') + r.lead));
      check('sem reais nem porcentagem nos textos', r && !PROIBIDO.test(r.lead + r.itens.join(' ')));
      check('botões com o mesmo texto', r && /^Criar meu cadastro \| Já tenho conta \| Instalar app$/.test(r.rotulos), r && r.rotulos);
    }
    check(`${nome}: mesmas linhas de antes (frase, título e subtítulo do item 1)`, r && r.hLead === a.lead && r.t1 === a.t1 && r.s1 === a.s1, r && JSON.stringify({ lead: r.hLead, t1: r.t1, s1: r.s1 }));
    check(`${nome}: botões na mesma altura de antes`, r && r.botoes === a.botoes, r && r.botoes);
    if (app) check(`${nome}: cabe sem rolar`, r && r.cabe);
    await X.c.close();
  }

  /* 3: os botões abrem as mesmas telas; 5: passo 2 do cadastro */
  let X = await abre('iPhone 13');
  await X.pg.click('[data-action="go-login"]'); await sleep(400);
  check('"Já tenho conta" abre Entrar', await X.pg.locator('form[data-form="login"]').count() === 1);
  await X.c.close(); X = await abre('iPhone 13');
  await X.pg.click('[data-action="go-signup"]'); await sleep(400);
  check('"Criar meu cadastro" abre o passo 1', await X.pg.locator('form[data-form="signup1"]').count() === 1);
  await X.pg.fill('input[name=name]', 'Maria Silva'); await X.pg.fill('input[name=email]', 'maria@email.com'); await X.pg.fill('input[name=password]', 'senha12345'); await X.pg.fill('input[name=password2]', 'senha12345');
  await X.pg.click('form[data-form=signup1] button[type=submit]'); await sleep(500); await X.pg.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); await sleep(400); /* confere o e-mail */
  const sub = await X.pg.evaluate(() => [...document.querySelectorAll('main p.muted')].map((p) => p.textContent).find((t) => /^Passo 2 de 2/.test(t)) || '');
  check('passo 2 (Tenho CRTR): "para quem tem CRTR"', sub === 'Passo 2 de 2 · para quem tem CRTR', sub);
  check('a opção "Sou estudante" continua no passo 2', await X.pg.locator('[data-action="su-kind"][data-v="est"]').count() === 1);
  await X.c.close();

  /* 4: convite, no mesmo tamanho */
  try { sql('DELETE FROM pw_log'); } catch { /* sem limite para zerar */ }
  const c0 = await br.newContext({ serviceWorkers: 'block' }); const p0 = await c0.newPage(); await p0.goto(B + '/api/health');
  const stamp = Date.now(), tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  let s = 0; for (let i = 0; i < 5 && s !== 201; i++) s = await p0.evaluate(async (b) => (await fetch('/api/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idade: true, idade: true, ...b }) })).status, { name: `Convite Teste ${tag}`, email: `ini${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false });
  const st = await c0.storageState(); await c0.close();
  X = await abre('iPhone 13', false, st);
  await X.pg.locator('[data-action="invite"]:visible').first().click(); await sleep(700);
  const inv = await X.pg.evaluate(() => { const p = document.querySelector('.invcard p'); return p ? { t: p.textContent, h: Math.round(p.getBoundingClientRect().height) } : null; });
  check('convite inclui estudantes', inv && inv.t === 'Chame colegas e estudantes. Entra com CRTR ou matrícula.', inv && inv.t);
  check('convite no mesmo tamanho de antes (2 linhas)', inv && inv.h === 41, inv && inv.h);
  await X.c.close();

  check('sem erro de JS', errs.length === 0, errs.join(' | '));
  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
