/* Selo pontilhado no PRÓPRIO perfil: contorno ondulado pontilhado com o certo dentro, quase apagado, logo depois do nome.
   - só técnico/tecnólogo com selo azul e SEM plano; some com plano; nunca para estudante, sem selo azul, conta do Painel;
   - nunca no perfil dos outros, nem em publicações, comentários ou listas;
   - tocar abre "Planos UniRad"; luzinha só em CSS (parada com "reduzir movimento"); nenhuma consulta a mais.
   Antes: falha (o selo não existe). Depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/selo-pontilhado.cjs. Só nomes inventados. */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + String(i).slice(0, 300) : '')); };
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  check('sem biblioteca nem animação por script: a luzinha é só CSS', /@keyframes sgluz/.test(css) && !/<animate/.test(app) && /prefers-reduced-motion:reduce\)\{\.sghost \.sgluz\{animation:none/.test(css));
  check('nenhum on...= no selo', !/class="sghost"[^`]*\son[a-z]+=/i.test(app));

  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* ok */ } return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome, est) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sp${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r).slice(0, 200));
    if (est) sql(`UPDATE users SET role = 'Estudante de Radiologia', verified = 1 WHERE id = '${r.d.user.id}'`); /* estudante (mesmo com selo, nunca vê) */
    return { c, pg, id: r.d.user.id };
  };
  const SEM = await conta('Rita Exemplo'), COM = await conta('Caio Exemplo'), AZ0 = await conta('Nina Exemplo'), EST = await conta('Teo Exemplo', true), TEC = await conta('Lucas Exemplo');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${SEM.id}','${COM.id}','${TEC.id}')`);
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${stamp + 20 * 86400000} WHERE id = '${COM.id}'`);
  await api(SEM.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post de teste do selo pontilhado' });

  const tela = async (P, opt = {}) => {
    const cx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', ...(opt.reduz ? { reducedMotion: 'reduce' } : {}) }); await cx.addCookies(await P.c.cookies());
    await cx.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch { /* ok */ } }, opt.tema || 'claro');
    const pg = await cx.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1500);
    return { cx, pg, erros };
  };
  const perfil = async (pg) => { await pg.evaluate(() => document.querySelector('nav.nav [data-t="perfil"]').click()); await sleep(1500); };
  const info = (pg) => pg.evaluate(() => { const g = document.querySelectorAll('.sghost'), h = document.querySelector('h2.pname'); const b = g[0]; const p = b && b.querySelector('svg > .sgp');
    return { n: g.length, depoisDoNome: !!(b && h && h.contains(b) && b.previousElementSibling), cor: p ? getComputedStyle(p).stroke : '', anim: b ? getComputedStyle(b.querySelector('.sgluz')).animationName : '', dur: b ? getComputedStyle(b.querySelector('.sgluz')).animationDuration : '', luz: b ? getComputedStyle(b.querySelector('.sgluz')).display : '', larg: b ? b.getBoundingClientRect().width : 0 }; });

  /* 1) técnico com selo azul e sem plano: vê o selo no próprio perfil */
  let t = await tela(SEM);
  check('Início: o selo pontilhado não aparece no feed (nem no próprio post)', (await t.pg.$$('.sghost')).length === 0);
  const rq = []; t.pg.on('request', (r) => { if (r.url().includes('/api/')) rq.push(r.url().replace(B, '')); });
  await perfil(t.pg);
  const a = await info(t.pg);
  check('próprio perfil: um selo pontilhado logo depois do nome (e do selo azul)', a.n === 1 && a.depoisDoNome && a.larg >= 20 && a.larg <= 28, JSON.stringify(a));
  check('tema claro: cinza claro quase apagado', a.cor === 'rgb(180, 186, 195)', a.cor);
  check('a luzinha fica presa ao desenho (a máscara não anda junto com ela)', await t.pg.evaluate(() => { const l = document.querySelector('.sghost .sgluz'); return !l.hasAttribute('mask') && !!l.parentElement.getAttribute('mask'); }));
  check('a luzinha anda e repete a cada ~2 s', a.anim === 'sgluz' && a.dur === '2s' && a.luz !== 'none', JSON.stringify(a));
  { const css2 = css.replace(/\s/g, ''), k = (css2.match(/@keyframessgluz\{0%,(\d+)%/) || [])[1];
    check('a luz cruza o desenho em ~0,8 s (o último 40% dos 2 s)', k && Math.abs((100 - Number(k)) / 100 * 2 - 0.8) < 0.05, k); }
  check('nenhuma consulta a mais por causa do selo', !rq.some((x) => /selo|plano/i.test(x)), JSON.stringify(rq));
  await t.pg.screenshot({ path: process.env.SHOT || '/dev/null' }).catch(() => {});
  await t.pg.click('h2.pname .sghost'); await sleep(1500);
  const pl = await t.pg.evaluate(() => (document.querySelector('.sheet') || {}).innerText || '');
  check('tocar abre "Planos UniRad" (a mesma tela do botão)', /Planos UniRad|Plano Básico|Seu trabalho merece ser visto/.test(pl) && /9,90/.test(pl), pl.slice(0, 120));
  await t.pg.goBack(); await sleep(800);
  check('voltar fecha os Planos e fica no perfil', await t.pg.evaluate(() => !document.querySelector('.sheet') && !!document.querySelector('h2.pname .sghost')));
  /* perfil de outra pessoa: nunca */
  await t.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, TEC.id); await sleep(1800);
  check('perfil de outra pessoa (técnico com selo azul e sem plano): sem o selo pontilhado', await t.pg.evaluate(() => /Lucas Exemplo/.test((document.querySelector('.sheet') || document.body).innerText) && !document.querySelector('.sheet .sghost')));
  check('sem erro de JS', t.erros.length === 0, t.erros.join(' | '));
  await t.cx.close();
  /* os outros também não veem o selo no perfil de quem não tem plano */
  t = await tela(TEC); await t.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); b.remove(); }, SEM.id); await sleep(1800);
  check('quem visita o perfil de quem não tem plano não vê o selo pontilhado', await t.pg.evaluate(() => /Rita Exemplo/.test(document.body.innerText) && document.querySelectorAll('.sghost').length === 0));
  await t.cx.close();

  /* 2) tema escuro: cinza médio */
  t = await tela(SEM, { tema: 'escuro' }); await perfil(t.pg);
  const e = await info(t.pg);
  check('tema escuro: cinza médio quase apagado', e.n === 1 && e.cor === 'rgb(95, 103, 116)', e.cor);
  await t.cx.close();
  /* 3) reduzir movimento: parado */
  t = await tela(SEM, { reduz: true }); await perfil(t.pg);
  const r = await info(t.pg);
  check('"reduzir movimento": o selo aparece parado, sem a luzinha', r.n === 1 && r.anim === 'none' && r.luz === 'none', JSON.stringify(r));
  await t.cx.close();

  /* 4) quem NÃO vê */
  for (const [P, nome] of [[COM, 'com plano (selo verde cheio)'], [AZ0, 'sem selo azul'], [EST, 'estudante']]) {
    t = await tela(P); await perfil(t.pg);
    check(`${nome}: sem o selo pontilhado`, (await info(t.pg)).n === 0);
    if (P === COM) check('com plano: o selo verde cheio continua no nome', await t.pg.evaluate(() => !!document.querySelector('h2.pname svg, h2.pname .vb, h2.pname [class*="badge"]')));
    await t.cx.close();
  }
  /* assinou: some na hora em que o perfil é carregado de novo */
  sql(`UPDATE users SET selo_plano = 'basico', selo_ate = ${stamp + 20 * 86400000} WHERE id = '${SEM.id}'`);
  t = await tela(SEM); await perfil(t.pg);
  check('depois de assinar: o selo pontilhado some', (await info(t.pg)).n === 0);
  await t.cx.close();

  console.log(`\n${ok} OK, ${fail} FALHA`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
