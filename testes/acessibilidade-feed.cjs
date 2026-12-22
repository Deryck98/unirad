/* Revisão etapa 2, PR 5: acessibilidade do feed, posts e comentários (celular, iPhone SE).
   - enquete: depois de votar, o leitor de tela diz o nome da opção (não "Votar");
   - raio, comentários e compartilhar: o leitor diz se está marcado e a contagem, e isso se atualiza sem recarregar;
   - número dourado do raio com contraste de pelo menos 4,5 no tema claro e no escuro;
   - "Responder" e "Ver respostas" com área de toque de pelo menos 44 px (também o último comentário, rolado até o fim).
   Roda igual antes e depois da correção (antes: falha nos textos e no contraste; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/acessibilidade-feed.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  const tag = 'A' + String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const mk = async (first, opts = {}) => {
    const c = await br.newContext(opts); const pg = await c.newPage();
    await pg.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad-tema', 'claro'); });
    await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${first} ${tag}`, email: first.toLowerCase() + stamp + '@ex.com', crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return { pg, u: r.d.user };
      if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('CRTR repetido 5 vezes');
  };
  const Ce = await mk('Celso'), Bo = await mk('Bruna', { ...devices['iPhone SE'], serviceWorkers: 'block' });
  /* post do Celso: enquete, 1 comentário com 1 resposta e mais 5 comentários (a lista rola); ele reage com Apoio */
  const pid = (await api(Ce.pg, 'POST', '/api/posts', { cat: 'enquete', scope: 'brasil', anon: false, text: `Qual turno vocês preferem? ${stamp}`, poll: ['Manhã', 'Noite'] })).d.id;
  const c1 = (await api(Ce.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'Prefiro a noite.', anon: false })).d.id;
  await api(Ce.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'Rende mais.', anon: false, parent: c1 });
  for (const x of 'abcde') await api(Ce.pg, 'POST', `/api/posts/${pid}/comments`, { text: `outro comentário ${x}`, anon: false });
  await api(Ce.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'apoio' });

  const pg = Bo.pg; const card = pg.locator(`article.post[data-pid="${pid}"]`);
  await pg.goto(B + '/'); await pg.waitForSelector('nav.nav'); await sleep(1200);
  for (let i = 0; i < 3; i++) { const b = await pg.$('[data-action="onb-skip"]'); if (!b) break; await b.click(); await sleep(300); }
  await pg.evaluate(() => { const b = document.querySelector('.overlay [data-action="close-modal"]'); if (b) b.click(); });
  await pg.evaluate(() => { const b = document.querySelector('[data-action="view"][data-v="brasil"]'); if (b) b.click(); });
  await card.waitFor(); await card.scrollIntoViewIfNeeded();
  const btn = (act) => card.locator(`.actions [data-action="${act}"]`);
  const name = async (act) => (await btn(act).getAttribute('aria-label')) || '';
  const pressed = async (act) => btn(act).getAttribute('aria-pressed');
  const hasRole = async (re) => (await card.getByRole('button', { name: re }).count()) > 0;

  console.log('\n— raio —');
  check('raio sem marcar: leitor diz "Reagir, 1 reação"', await hasRole(/^Reagir, 1 reação$/), await name('like'));
  check('raio sem marcar: aria-pressed = false', (await pressed('like')) === 'false', String(await pressed('like')));
  /* toca no ícone do raio: o número ao lado abre "Quem deu raio" */
  await btn('like').locator('svg').first().click(); await sleep(1200);
  check('depois do toque: leitor diz "Sua reação: Raio, 2 reações"', await hasRole(/^Sua reação: Raio, 2 reações$/), await name('like'));
  check('depois do toque: aria-pressed = true', (await pressed('like')) === 'true', String(await pressed('like')));

  console.log('\n— contraste do número dourado —');
  const ratio = () => card.evaluate((a) => {
    const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const L = (c) => { const v = c.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const sp = a.querySelector('.act.liked span'); let e = sp, bg = null;
    while (e) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0)) { bg = c; break; } e = e.parentElement; }
    const f = rgb(getComputedStyle(sp).color), l1 = L(f), l2 = L(bg || [255, 255, 255]);
    return { r: Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100, cor: getComputedStyle(sp).color };
  });
  const cl = await ratio();
  check('tema claro: contraste do número ≥ 4,5', cl.r >= 4.5, `${cl.r}:1 (${cl.cor})`);
  await pg.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(200);
  const es = await ratio();
  check('tema escuro: contraste do número ≥ 4,5 (cor igual à de antes)', es.r >= 4.5 && /184, 134, 11/.test(es.cor), `${es.r}:1 (${es.cor})`);
  await pg.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await sleep(200);

  console.log('\n— enquete —');
  await card.locator('.poll .opt').first().click(); await sleep(1200);
  check('opção votada: leitor diz o nome da opção ("Manhã, 100%, seu voto…")', await hasRole(/^Manhã, 100%, seu voto/), (await card.locator('.poll .opt').first().getAttribute('aria-label')) || '');
  check('outra opção: leitor diz "Noite, 0%…"', await hasRole(/^Noite, 0%/), (await card.locator('.poll .opt').nth(1).getAttribute('aria-label')) || '');
  check('nenhum botão da enquete se chama só "Votar" ou "Remover meu voto"', !(await hasRole(/^(Votar|Remover meu voto)$/)));
  check('opção votada marcada (aria-pressed = true)', (await card.locator('.poll .opt').first().getAttribute('aria-pressed')) === 'true');

  console.log('\n— compartilhar —');
  check('compartilhar: leitor diz "Compartilhar, nenhum compartilhamento"', await hasRole(/^Compartilhar, nenhum compartilhamento$/), await name('share-post'));
  await btn('share-post').click(); await pg.waitForSelector('[data-action="repost"]'); await pg.click('[data-action="repost"]'); await sleep(1200);
  check('depois de compartilhar: "Compartilhado por você, 1 compartilhamento"', await hasRole(/^Compartilhado por você, 1 compartilhamento$/), await name('share-post'));
  check('depois de compartilhar: aria-pressed = true', (await pressed('share-post')) === 'true', String(await pressed('share-post')));

  console.log('\n— comentários —');
  const m0 = (await name('open-comments')).match(/^Comentários, (\d+) comentários?$/);
  check('comentários: leitor diz a contagem ("Comentários, N comentários")', !!m0 && (await hasRole(/^Comentários, \d+ comentários?$/)), await name('open-comments'));
  const n0 = m0 ? Number(m0[1]) : -1;
  await btn('open-comments').click(); await pg.waitForSelector('#clist .cmt'); await sleep(600);
  await pg.fill('#cin', 'comentário acessível'); await pg.press('#cin', 'Enter'); await sleep(1500);
  const n1 = await pg.evaluate((id) => document.querySelector(`article.post[data-pid="${id}"] .actions [data-action="open-comments"]`).getAttribute('aria-label'), pid);
  check('depois de comentar: a contagem do leitor sobe sem recarregar', n1 === `Comentários, ${n0 + 1} comentários`, n1);

  console.log('\n— área de toque de "Responder" e "Ver respostas" —');
  /* mede o que o dedo acerta de verdade: a altura e a largura em que o toque cai no botão */
  const hit = (sel) => pg.evaluate((sel) => {
    const b = typeof sel === 'string' ? document.querySelector(sel) : null; if (!b) return null;
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let t = null, bo = null, l = null, ri = null;
    for (let d = -30; d < r.height + 30; d++) if (document.elementFromPoint(x, r.top + d) === b) { if (t === null) t = d; bo = d; }
    for (let d = -30; d < r.width + 30; d++) if (document.elementFromPoint(r.left + d, y) === b) { if (l === null) l = d; ri = d; }
    return { h: t === null ? 0 : bo - t + 1, w: l === null ? 0 : ri - l + 1, desenho: Math.round(r.height) };
  }, sel);
  await pg.evaluate(() => { document.querySelectorAll('#clist .cacts button').forEach((b, i) => b.setAttribute('data-t', 'b' + i)); const v = [...document.querySelectorAll('#clist .cacts button')].find((b) => /^Ver 1 resposta$/.test(b.textContent.trim())); if (v) v.setAttribute('data-t', 'ver'); const rsp = v && v.parentElement.querySelector('button'); if (rsp) rsp.setAttribute('data-t', 'resp'); });
  await pg.evaluate(() => { const v = document.querySelector('[data-t="ver"]'); const l = document.getElementById('clist'); l.scrollTop += v.getBoundingClientRect().top - l.getBoundingClientRect().top - 120; }); await sleep(400);
  const hr = await hit('[data-t="resp"]'), hv = await hit('[data-t="ver"]');
  check('"Responder": área de toque ≥ 44 px de altura e largura', hr && hr.h >= 44 && hr.w >= 44, JSON.stringify(hr));
  check('"Ver 1 resposta": área de toque ≥ 44 px de altura e largura', hv && hv.h >= 44 && hv.w >= 44, JSON.stringify(hv));
  check('o desenho dos botões continua com 28 px (só a área invisível cresce)', hr && hr.desenho === 28 && hv && hv.desenho === 28);
  await pg.click('[data-t="ver"]'); await sleep(600);
  await pg.evaluate(() => { const l = document.getElementById('clist'); l.scrollTop = l.scrollHeight; }); await sleep(500);
  await pg.evaluate(() => { const bs = document.querySelectorAll('#clist .cacts button'); bs[bs.length - 1].setAttribute('data-t', 'ult'); });
  const hu = await hit('[data-t="ult"]');
  check('com respostas abertas e a lista rolada até o fim, o último "Responder" tem 44 px livres (o campo de escrever não cobre)', hu && hu.h >= 44, JSON.stringify(hu));

  console.log(`\n${ok} OK, ${fail} falhas`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
