/* Boas-vindas e passo a passo do estudante (dez/2026): decisões do fundador.
   1) Estudante novo: boas-vindas próprias (já faz parte da rede; selo amarelo = estudante) e passo a passo só com o que
      ele pode usar, mais uma nota curta do que fica com quem tem CRTR. Sem valores em reais nem porcentagens.
   2) Aviso de boas-vindas no sino: texto do estudante (sem "piso salarial").
   3) Guia "Como usar o UniRad" do estudante: sem "Relate atraso" nem "cobranças"; nota do que fica com quem tem CRTR.
   4) Avaliações e Vagas: o estudante não é convidado a avaliar nem a divulgar vaga.
   5) Quem tem CRTR: tudo igual (4 telas, mesmos textos, mesmo guia, mesmo aviso).
   6) sw.js v210 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/boas-vindas-estudante.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const PROIBIDO = /R\$|\d\s?%|Fale de salário|Relate atraso|cobranças ao conselho|piso salarial/i;

(async () => {
  check('sw.js v210 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 210);
  try { sql('DELETE FROM pw_log'); } catch { /* sem limite para zerar */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');

  /* cadastro pela tela, no iPhone 13; devolve a página já com o passo a passo aberto */
  const cadastra = async (est) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); });
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await sleep(1500);
    await pg.evaluate(() => document.querySelector('[data-action="go-signup"]')?.click()); await sleep(500);
    await pg.fill('input[name="name"]', `${est ? 'Lara Estudante' : 'Rui Tecnico'} ${tag}`); await pg.fill('input[name="email"]', `bv${est ? 'e' : 't'}${stamp}@ex.com`);
    await pg.fill('input[name="password"]', 'senha12345'); await pg.fill('input[name="password2"]', 'senha12345');
    await pg.evaluate(() => document.querySelector('form[data-form="signup1"]').requestSubmit()); await sleep(800); await pg.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); await sleep(400); /* confere o e-mail */
    if (est) {
      await pg.evaluate(() => document.querySelector('.estseg [data-v="est"]')?.click()); await sleep(400);
      await pg.fill('input[name="mat"]', `BV${tag.toUpperCase()}1`); await pg.fill('input[name="school"]', 'Escola Técnica Teste'); await pg.selectOption('select[name="course"]', 'Técnico em Radiologia'); /* curso obrigatório desde dez/2026 */
    } else {
      await pg.selectOption('select[name="role"]', 'Técnico em Radiologia'); await pg.fill('input[name="crtr"]', String(10000 + Math.floor(Math.random() * 80000)));
    }
    await pg.evaluate(() => document.querySelector('#reglist [data-action="pick-region"]')?.click()); await sleep(300);
    await pg.evaluate(() => { for (const n of ['decl', 'terms']) { const x = document.querySelector(`input[name="${n}"]`); if (x) x.checked = true; } });
    await sleep(3000); /* o servidor recusa cadastro preenchido em menos de 2,5 s (proteção contra robôs) */
    await pg.evaluate(() => document.querySelector('form[data-form="signup"]').requestSubmit());
    await pg.waitForSelector('.sheet.onb', { timeout: 12000 }).catch(() => {}); await sleep(800);
    return { c, pg, errs };
  };
  const tela = (pg) => pg.evaluate(() => { const s = document.querySelector('.sheet.onb'); return s ? { t: s.innerText, dots: s.querySelectorAll('.onbdots i').length, on: [...s.querySelectorAll('.onbdots i')].findIndex((i) => i.classList.contains('on')), titulo: (s.querySelector('.onbt') || {}).textContent || '' } : null; });
  const avanca = async (pg) => { await pg.evaluate(() => document.querySelector('.sheet.onb [data-action="onb-next"]')?.click()); await sleep(700); };
  const aviso = (pg) => pg.evaluate(async () => { const r = await fetch('/api/notifications'); const d = await r.json(); return (d.items || []).find((n) => n.type === 'welcome') || null; });

  /* ---- estudante ---- */
  const E = await cadastra(true);
  const tour = [];
  for (let i = 0; i < 5; i++) { const t = await tela(E.pg); if (!t) break; tour.push(t); if (i < 4) await avanca(E.pg); }
  const t0 = tour[0] || {}, t1 = tour[1] || {};
  check('estudante: o passo a passo abre depois do cadastro', !!tour.length, JSON.stringify(tour.map((t) => t.titulo)));
  check('estudante: 5 telas (bolinhas) no passo a passo', tour.length === 5 && tour.every((t) => t.dots === 5) && tour.map((t) => t.on).join() === '0,1,2,3,4', JSON.stringify(tour.map((t) => [t.dots, t.on])));
  check('boas-vindas do estudante: já faz parte da rede e explica o selo amarelo', /faz parte da rede/.test(t0.t || '') && /selo amarelo/i.test(t0.t || '') && /estudante/i.test(t0.t || '') && /Estudante anônimo/.test(t0.t || ''), (t0.t || '').slice(0, 220));
  check('boas-vindas do estudante: não fala de salário nem atraso como coisa dele', !/Fale de salário|atraso/i.test(t0.t || ''), '');
  const pode = ['Ler e acompanhar', 'Publicar, comentar e reagir', 'Conversar no chat', 'Ver vagas', 'Direitos e Cursos'];
  check('tela 2: "O que você pode fazer" com o que está liberado', /O que você pode fazer/.test(t1.titulo || '') && pode.every((x) => (t1.t || '').includes(x)), pode.filter((x) => !(t1.t || '').includes(x)).join(', '));
  check('tela 2: nota curta do que fica com quem tem CRTR', /Fica com quem tem CRTR/.test(t1.t || '') && /vaga ou salário/.test(t1.t || '') && /relatar atraso/.test(t1.t || '') && /avaliar local ou empresa/.test(t1.t || '') && /cobranças/.test(t1.t || '') && /enquetes de salário e escala/.test(t1.t || ''), '');
  check('passo a passo do estudante: sem promessa de virar técnico', !tour.some((t) => /Já tenho meu CRTR|virar técnico|trocar no perfil/i.test(t.t)), '');
  check('passo a passo do estudante: sem reais, porcentagens nem convite a relatar atraso', !tour.some((t) => PROIBIDO.test(t.t)), tour.map((t) => (t.t.match(PROIBIDO) || [''])[0]).join('|'));
  check('depois seguem as mesmas telas: colegas, comunidades e avisos', /Siga alguns colegas/.test((tour[2] || {}).titulo || '') && /Entre em comunidades/.test((tour[3] || {}).titulo || '') && /Fique por dentro/.test((tour[4] || {}).titulo || ''), JSON.stringify(tour.map((t) => t.titulo)));
  const ae = await aviso(E.pg);
  check('aviso de boas-vindas no sino: texto do estudante', !!(ae && /estudantes fazem parte/.test(ae.snippet || '') && /selo amarelo/.test(ae.snippet || '') && !/piso salarial/.test(ae.snippet || '')), JSON.stringify(ae && ae.snippet));
  /* fecha o passo a passo e abre o guia pelo aviso do sino */
  await E.pg.evaluate(() => document.querySelector('.sheet.onb [data-action="onb-finish"], .sheet.onb [data-action="onb-next"]')?.click()); await sleep(800);
  await E.pg.evaluate(() => { if (document.querySelector('.sheet.onb')) document.querySelector('.sheet.onb [data-action="onb-next"]')?.click(); }); await sleep(800);
  await E.pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]')?.click()); await sleep(1200);
  await E.pg.evaluate(() => document.querySelector('.phero .pmenu')?.click()); await sleep(700); /* celular: Configurações no ☰ */
  await E.pg.evaluate(() => document.querySelector('.sheet [data-action="open-guide"], main [data-action="open-guide"]')?.click()); await sleep(800);
  const guia = await E.pg.evaluate(() => (document.querySelector('.sheet') || {}).innerText || '');
  check('guia do estudante: explica o selo, as vagas e o "Estudante anônimo"', /Seu selo amarelo/.test(guia) && /Vagas/.test(guia) && /Estudante anônimo/.test(guia), guia.slice(0, 120));
  check('guia do estudante: sem "Relate atraso", sem convite a cobrar, com a nota do CRTR', !/Relate atraso|cobranças ao conselho/.test(guia) && /Fica com quem tem CRTR/.test(guia) && !PROIBIDO.test(guia), (guia.match(PROIBIDO) || [''])[0]);
  await E.pg.evaluate(() => document.querySelector('.sheet [data-action="close-modal"]')?.click()); await sleep(500);
  await E.pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="atrasos"]')?.click()); await sleep(1200);
  await E.pg.evaluate(() => document.querySelector('[data-action="asub"][data-v="aval"]')?.click()); await sleep(1200);
  const av = await E.pg.evaluate(() => ({ botao: !!document.querySelector('main [data-action="pick-place"]'), info: (document.querySelector('main .estinfo') || {}).textContent || '', convite: /Toque em "Avaliar"/.test(document.querySelector('main').textContent) }));
  check('Avaliações: o estudante não é convidado a avaliar; vê a explicação', !av.botao && !av.convite && /disponível para quem tem CRTR/.test(av.info), JSON.stringify(av));
  await E.pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="inicio"]')?.click()); await sleep(1000);
  /* Vagas vazia: a região do estudante de teste (1ª) tem vagas de outros testes; confere o texto direto no código da tela */
  const vg = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').match(/if \(ui\.cat === 'vagas'\) return (.+);/);
  check('Vagas vazia: sem botão "Divulgar vaga" para o estudante', !!(vg && /isEst\(\) \? emptyState\('briefcase', 'Nenhuma vaga por aqui', '[^']+'\)/.test(vg[1])), vg ? vg[1].slice(0, 120) : '');
  check('estudante: sem erro de JS', E.errs.length === 0, E.errs.join(' | '));

  /* ---- quem tem CRTR: igual a hoje ---- */
  const T = await cadastra(false);
  const tt = [];
  for (let i = 0; i < 4; i++) { const t = await tela(T.pg); if (!t) break; tt.push(t); if (i < 3) await avanca(T.pg); }
  check('CRTR: as mesmas 4 telas de sempre', tt.length === 4 && tt.every((t) => t.dots === 4) && /Bem-vindo ao UniRad/.test(tt[0].titulo) && /Siga alguns colegas/.test(tt[1].titulo) && /Entre em comunidades/.test(tt[2].titulo) && /Fique por dentro/.test(tt[3].titulo), JSON.stringify(tt.map((t) => [t.titulo, t.dots])));
  check('CRTR: boas-vindas com os textos de sempre', /A rede dos técnicos e tecnólogos em radiologia/.test(tt[0].t) && /Fale de salário, atraso e condições/.test(tt[0].t) && !/selo amarelo|Fica com quem tem CRTR/.test(tt.map((t) => t.t).join(' ')), '');
  const at = await aviso(T.pg);
  check('CRTR: aviso de boas-vindas de sempre', !!(at && at.snippet === 'Esta é a rede dos técnicos e tecnólogos em radiologia do Brasil. Aqui a gente se une por piso salarial e jornada justa. Toque para ver como usar o app.'), JSON.stringify(at && at.snippet));
  await T.pg.evaluate(() => document.querySelector('.sheet.onb [data-action="onb-skip"]')?.click()); await sleep(300);
  for (let i = 0; i < 4 && (await T.pg.evaluate(() => !!document.querySelector('.sheet.onb'))); i++) { await T.pg.evaluate(() => document.querySelector('.sheet.onb [data-action="onb-finish"], .sheet.onb [data-action="onb-next"]')?.click()); await sleep(600); }
  await T.pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]')?.click()); await sleep(1200);
  await T.pg.evaluate(() => document.querySelector('.phero .pmenu')?.click()); await sleep(700); /* celular: Configurações no ☰ */
  await T.pg.evaluate(() => document.querySelector('.sheet [data-action="open-guide"], main [data-action="open-guide"]')?.click()); await sleep(800);
  const g2 = await T.pg.evaluate(() => (document.querySelector('.sheet') || {}).innerText || '');
  check('CRTR: guia de sempre', /Relate atraso de pagamento/.test(g2) && /cobranças ao conselho/.test(g2) && !/Seu selo amarelo|Fica com quem tem CRTR/.test(g2), g2.slice(0, 120));
  check('CRTR: sem erro de JS', T.errs.length === 0, T.errs.join(' | '));

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
