/* Enquete do status larga e baixa, como no Instagram, e o fundador votando nos status do UniRad na conta pessoal (dez/2026).
   1) Adesivo: ~70% da largura do status (como no exemplo do Instagram), cabeçalho escuro com a pergunta em maiúsculas (até 2 linhas), opções em grade
      uma embaixo da outra em pílulas, como no Instagram, cada opção com até 2 linhas. Igual no editor, no visualizador,
      no resultado do dono e no "Compartilhar resultados". Pinça escala o adesivo inteiro entre 60% e 100% da largura.
   2) Fundador: na conta pessoal é um membro comum nos status do UniRad (vota, troca, vê as porcentagens depois de votar,
      reage, conta em "quem viu"); "Votantes" e o resultado do dono só no modo "Atuando como UniRad" (e no próprio status).
      No modo UniRad não vota.
   Toque simulado em 390 e 360 px, claro e escuro. Antes (código antigo): falha. Depois: passa.
   Uso: node testes/enquete-larga.cjs (servidor local ligado; CAPTURA=1 salva em previas/enquete-larga) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = !!process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'enquete-larga');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b, h });
const NOMES = ['Bia Torres', 'Davi Lacerda', 'Fundadora Larga'];
const OFC = { 'x-atuar': 'unirad' };

(async () => {
  const sw = Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]);
  check('sw.js v266 ou mais nova', sw >= 266, String(sw));
  try { sql('DELETE FROM pw_log'); } catch {}
  /* banco local do teste: tira status antigos destas contas e do UniRad */
  try { sql(`DELETE FROM stories WHERE user_id IN (SELECT id FROM users WHERE name IN (${NOMES.map((n) => `'${n}'`).join(',')}))`); } catch {}
  try { sql("DELETE FROM story_views WHERE story_id IN (SELECT id FROM stories WHERE user_id = 'unirad')"); sql("DELETE FROM story_votes WHERE story_id IN (SELECT id FROM stories WHERE user_id = 'unirad')"); sql("DELETE FROM stories WHERE user_id = 'unirad'"); } catch {}
  if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `enl${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 6, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  const AUT = await conta('Bia Torres'), M = await conta('Davi Lacerda'), F = await conta('Fundadora Larga');
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  await api(F.pg, 'POST', `/api/users/${AUT.id}/follow`); await api(M.pg, 'POST', `/api/users/${AUT.id}/follow`);
  const foto = (pg, cor) => pg.evaluate(async (cor) => { const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, 720, 1280); x.fillStyle = '#ffd166'; x.beginPath(); x.arc(360, 640, 200, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, cor);
  const enq = (q, ops, y = 0.3) => ({ w: 390, h: 693, items: [{ k: 'img', x: 0, y: 0, s: 1, r: 0 }, { k: 'poll', x: 0, y, s: 1, r: 0, q, ops }] });
  const ENQ = {
    2: ['Você prefere plantão de dia ou de noite na escala?', ['Plantão de dia', 'Plantão de noite']],
    3: ['Qual exame você mais faz?', ['Raio X', 'Tomografia computadorizada', 'Ressonância']],
    4: ['Quanto tempo de profissão?', ['Menos de 1 ano', 'De 1 a 5 anos', 'De 6 a 10 anos', 'Mais de 10 anos de casa']],
  };
  const ids = {};
  for (const n of [2, 3, 4]) { const r = await api(AUT.pg, 'POST', '/api/stories', { image: await foto(AUT.pg, ['#2c6e49', '#335c81', '#7a3b8f'][n - 2]), bg: 0, stickers: enq(ENQ[n][0], ENQ[n][1]) }); ids[n] = r.d && r.d.id; }
  const so = await api(F.pg, 'POST', '/api/stories', { image: await foto(F.pg, '#0b7d88'), bg: 0, asOfc: true, stickers: enq('Você já fez o curso de proteção?', ['Sim', 'Ainda não']) });
  const SO = so.d && so.d.id;
  check('status de teste publicados (3 enquetes de pessoa comum e 1 do UniRad)', !!(ids[2] && ids[3] && ids[4] && SO), so.tx.slice(0, 120));

  /* ---------- 2) servidor: fundador na conta pessoal é membro comum nos status do UniRad ---------- */
  let r = await api(F.pg, 'POST', `/api/stories/${SO}/vote`, { opt: 0 });
  check('fundador na conta pessoal vota numa enquete oficial', r.s === 200 && r.d.my === 0, r.s + ' ' + r.tx.slice(0, 100));
  r = await api(F.pg, 'POST', `/api/stories/${SO}/vote`, { opt: 1 });
  check('fundador na conta pessoal troca o voto', r.s === 200 && r.d.my === 1, r.s + ' ' + r.tx.slice(0, 100));
  await api(M.pg, 'POST', `/api/stories/${SO}/vote`, { opt: 0 });
  r = await api(F.pg, 'GET', `/api/stories/${SO}/votes`);
  check('conta pessoal: vê só o próprio voto e as porcentagens, sem "Votantes"', r.s === 200 && r.d.my === 1 && !r.d.voters && Array.isArray(r.d.pct), r.tx.slice(0, 160));
  check('conta pessoal: "quem viu" do status oficial fechado (403)', (await api(F.pg, 'GET', `/api/stories/${SO}/views`)).s === 403);
  await api(F.pg, 'POST', `/api/stories/${SO}/view`); await api(M.pg, 'POST', `/api/stories/${SO}/view`);
  r = await api(F.pg, 'POST', `/api/stories/${SO}/zap`, { reaction: 'haha' });
  check('conta pessoal: reage ao status oficial', r.s === 200, r.tx.slice(0, 100));
  let L = await api(F.pg, 'GET', '/api/stories');
  let og = (L.d.groups || []).find((g) => g.official), os = og && og.stories.find((s) => s.id === SO);
  check('conta pessoal: status oficial não é "meu" (sem lixeira nem "quem viu")', !!os && !os.mine && os.zapped === true, JSON.stringify(os && { mine: os.mine, z: os.zapped }));
  check('conta pessoal: não apaga o status oficial', (await api(F.pg, 'DELETE', `/api/stories/${SO}`)).s === 403);
  /* modo "Atuando como UniRad" */
  r = await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  check('fundador confirma a senha para atuar como UniRad', r.s === 200, r.tx.slice(0, 100));
  r = await api(F.pg, 'POST', `/api/stories/${SO}/vote`, { opt: 0 }, OFC);
  check('modo UniRad: fundador não vota na enquete oficial (403)', r.s === 403, r.s + ' ' + r.tx.slice(0, 100));
  r = await api(F.pg, 'GET', `/api/stories/${SO}/votes`, null, OFC);
  const vF = r.d && (r.d.voters || []).find((v) => v.id === F.id);
  check('modo UniRad: vê "Votantes", com o voto pessoal do fundador contado como de qualquer membro', r.s === 200 && Array.isArray(r.d.voters) && r.d.voters.length === 2 && !!vF && vF.opt === 1 && r.d.total === 2, r.tx.slice(0, 200));
  r = await api(F.pg, 'GET', `/api/stories/${SO}/views`, null, OFC);
  const wF = r.d && (r.d.views || []).find((v) => v.id === F.id);
  check('modo UniRad: "quem viu" mostra a visita e a reação da conta pessoal do fundador', r.s === 200 && !!wF && wF.haha === true && r.d.views.length === 2, r.tx.slice(0, 200));
  L = await api(F.pg, 'GET', '/api/stories', null, OFC);
  og = (L.d.groups || []).find((g) => g.official); os = og && og.stories.find((s) => s.id === SO);
  check('modo UniRad: o status oficial é do fundador (resultado do dono)', !!os && os.mine === true, JSON.stringify(os && { mine: os.mine }));
  /* ver como UniRad não conta como visita, e depois ver na conta pessoal volta a contar */
  await api(M.pg, 'POST', `/api/stories/${SO}/zap`);
  r = await api(F.pg, 'GET', `/api/stories/${ids[2]}/votes`, null, OFC);
  check('modo UniRad: enquete de outra pessoa não mostra "Votantes"', r.s === 200 && !r.d.voters, r.tx.slice(0, 120));
  r = await api(F.pg, 'POST', `/api/stories/${ids[2]}/vote`, { opt: 0 });
  check('fundador vota na enquete de outra pessoa (conta pessoal)', r.s === 200, r.tx.slice(0, 100));

  /* ---------- 1) app: adesivo largo e baixo, em grade ---------- */
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const ctx = async (who, W, H, tema, atuar = false) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies(await who.c.cookies());
    await c.addInitScript(({ t, a }) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); if (a) sessionStorage.setItem('unirad-atuar', '1'); else sessionStorage.removeItem('unirad-atuar'); } catch {} }, { t: tema, a: atuar });
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1200);
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); };
    return { c, pg, av, tap };
  };
  const pausa = (pg) => pg.evaluate(() => { clearInterval(window.__pausa); window.__pausa = setInterval(() => { const o = document.getElementById('stv'); if (o) o.classList.add('paused'); }, 30); });
  const mede = (pg) => pg.evaluate(() => {
    const e = document.querySelector('#stv .stenq'), a = document.getElementById('stades'); if (!e || !a) return null;
    const r = e.getBoundingClientRect(), ra = a.getBoundingClientRect(), b = e.querySelector('b'), ops = [...e.querySelectorAll('.stvo')];
    const lh = (x) => parseFloat(getComputedStyle(x).lineHeight) || 16;
    const linhas = (x) => Math.round(x.getBoundingClientRect().height / lh(x));
    return {
      w: r.width / ra.width, hs: r.height / ra.width, dentro: r.left >= ra.left - 1 && r.right <= ra.right + 1 && r.top >= ra.top - 1 && r.bottom <= ra.bottom + 1,
      up: getComputedStyle(b).textTransform, hbg: getComputedStyle(b).backgroundColor, qlin: linhas(b) - 0, qclamp: getComputedStyle(b).webkitLineClamp,
      tops: ops.map((o) => Math.round(o.getBoundingClientRect().top)), lefts: ops.map((o) => Math.round(o.getBoundingClientRect().left)),
      oh: Math.max(...ops.map((o) => o.getBoundingClientRect().height)), rad: parseFloat(getComputedStyle(ops[0]).borderTopLeftRadius), em: ops.map((o) => linhas(o.querySelector('em'))),
      fora: ops.some((o) => { const q = o.getBoundingClientRect(); return q.left < r.left - 0.5 || q.right > r.right + 0.5; }),
    };
  });
  const lum = (c) => { const m = (c || '').match(/\d+/g) || [255, 255, 255]; return (+m[0] + +m[1] + +m[2]) / 3; };
  for (const [n, W, H, tema] of TELAS) {
    const A = await ctx(M, W, H, tema), pg = A.pg;
    for (const q of [2, 3, 4]) {
      await pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b && document.getElementById('stv')) b.click(); }); await sleep(400);
      await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Bia Torres"]', (e) => e.click()); await pg.waitForSelector('#stv .stenq', { timeout: 8000 }); await pausa(pg); await sleep(300);
      /* vai até a enquete com q opções */
      for (let i = 0; i < 4; i++) { const t = await pg.$eval('#stv .stenq b', (b) => b.textContent); if (t === ENQ[q][0]) break; await pg.touchscreen.tap(W - 15, Math.round(H * 0.3)); await sleep(700); }
      const ehQ = await pg.$eval('#stv .stenq b', (b) => b.textContent).catch(() => '');
      check(`${n}, ${q} opções: abriu a enquete certa`, ehQ === ENQ[q][0], ehQ);
      const m = await mede(pg);
      check(`${n}, ${q} opções: adesivo ocupa ~70% da largura e fica dentro do status`, !!m && m.w > 0.67 && m.w < 0.73 && m.dentro && !m.fora, JSON.stringify(m));
      const LIM = { 2: 0.45, 3: 0.55, 4: 0.64 }[q]; /* antes: ~52%, ~59% e mais de 64% da largura do status */
      check(`${n}, ${q} opções: mais baixo que antes (altura menor que ${Math.round(LIM * 100)}% da largura do status)`, !!m && m.hs < LIM, JSON.stringify(m && m.hs));
      const colunas = m ? new Set(m.lefts).size : 0, lin = m ? new Set(m.tops).size : 0;
      check(`${n}, ${q} opções: uma embaixo da outra, em pílulas bem arredondadas (como no Instagram)`, colunas === 1 && lin === q && !!m && m.rad >= 18, JSON.stringify(m && [m.lefts, m.tops, m.rad]));
      check(`${n}, ${q} opções: cabeçalho escuro em maiúsculas, até 2 linhas; opções com até 2 linhas e baixas`, !!m && m.up === 'uppercase' && lum(m.hbg) < 60 && String(m.qclamp) === '2' && m.em.every((x) => x <= 2) && m.oh <= 50, JSON.stringify(m));
      if (CAP) await pg.waitForFunction(() => [...document.querySelectorAll('#stv img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 6000 }).catch(() => {});
      if (CAP && n === '390 claro') await pg.screenshot({ path: path.join(PREV, `${q}-opcoes-390-claro.png`) });
      if (CAP && n === '360 escuro') await pg.screenshot({ path: path.join(PREV, `${q}-opcoes-360-escuro.png`) });
    }
    check(`${n}: sem erro nem bloqueio`, !A.av.length, A.av.join(' | '));
    await A.c.close();
  }

  /* fundador no app: conta pessoal vota com toque; modo UniRad não tem botões */
  for (const [n, W, H, tema] of [TELAS[0], TELAS[3]]) {
    sql(`DELETE FROM story_votes WHERE story_id = '${SO}' AND user_id = '${F.id}'`);
    const P = await ctx(F, W, H, tema), pg = P.pg;
    await pg.$eval('.stbar [data-action="st-open"][aria-label*="UniRad"]', (e) => e.click()); await pg.waitForSelector('#stv .stenq', { timeout: 8000 }); await pausa(pg); await sleep(500);
    const nb = await pg.$$eval('#stv .stenq button.stvo', (x) => x.length);
    check(`${n}: fundador na conta pessoal vê botões na enquete do UniRad`, nb === 2, String(nb));
    if (nb) { await P.tap('#stv .stenq .stvo[data-o="1"]'); await sleep(1500); }
    const meu = (await api(pg, 'GET', `/api/stories/${SO}/votes`)).d;
    const tela = await pg.evaluate(() => [...document.querySelectorAll('#stv .stenq .stvo')].map((b) => [b.classList.contains('eu'), (b.querySelector('small') || {}).textContent]));
    check(`${n}: toque vota (gravado) e mostra as porcentagens depois do voto`, meu && meu.my === 1 && tela[1] && tela[1][0] && /%/.test(tela[1][1]), JSON.stringify({ my: meu && meu.my, tela }));
    await P.c.close();
    const U = await ctx(F, W, H, tema, true), pu = U.pg;
    await pu.$eval('.stbar [data-action="st-open"][aria-label*="UniRad"]', (e) => e.click()); await pu.waitForSelector('#stv .stenq', { timeout: 8000 }); await pausa(pu); await sleep(500);
    const u = await pu.evaluate(() => ({ btn: document.querySelectorAll('#stv .stenq button.stvo').length, sp: document.querySelectorAll('#stv .stenq span.stvo').length, pct: [...document.querySelectorAll('#stv .stenq .stvo small')].map((x) => x.textContent) }));
    check(`${n}: modo UniRad: enquete oficial sem botões de voto e com o resultado do dono`, u.btn === 0 && u.sp === 2 && u.pct.every((x) => /%/.test(x)), JSON.stringify(u));
    check(`${n}: sem erro nem bloqueio (fundador)`, !P.av.length && !U.av.length, P.av.concat(U.av).join(' | '));
    await U.c.close();
  }

  /* editor: adesivo da enquete a 70% e pinça entre 60% e 100% da largura */
  for (const [n, W, H, tema] of [TELAS[0], TELAS[3]]) {
    const E = await ctx(AUT, W, H, tema), pg = E.pg;
    await pg.evaluate(() => { const b = document.querySelector('.stbar [data-action="st-new"], [data-action="st-new"]'); if (b) b.click(); }); await sleep(800);
    const temEd = await pg.evaluate(() => !!document.getElementById('sed'));
    if (!temEd) {
      /* sem câmera no teste: abre o editor a partir de um post, como os outros testes */
      const p = await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, image: await foto(pg, '#444444'), text: `Post para status ${stamp}` });
      await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1200);
      await pg.waitForSelector(`article.post[data-pid="${p.d.id}"] [data-action="share-post"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${p.d.id}"] [data-action="share-post"]`, (e) => e.click()); await sleep(500);
      await pg.click('[data-action="post-to-status"]'); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(700);
    }
    await E.tap('#sed [data-action="sx-fig"]'); await E.tap('#sxFig [data-action="stedit-poll"]'); await sleep(300);
    await pg.keyboard.type('Qual turno você prefere?', { delay: 10 });
    await E.tap('#sed .sed-opadd .sed-opin'); await pg.keyboard.type('Madrugada', { delay: 10 });
    await E.tap('#stpok'); await sleep(500);
    const ed = await pg.evaluate(() => { const a = document.querySelector('#sed .sed-aenq'), p = document.getElementById('sedPalco'); if (!a || !p) return null; const r = a.getBoundingClientRect(), rp = p.getBoundingClientRect(); const ops = [...a.querySelectorAll('div>span')]; return { w: r.width / rp.width, hs: r.height / rp.width, dentro: r.left >= rp.left - 1 && r.right <= rp.right + 1, col: new Set(ops.map((o) => Math.round(o.getBoundingClientRect().left))).size, n: ops.length }; });
    check(`${n}: editor: enquete com 3 opções a ~70% da largura, uma embaixo da outra, dentro da borda`, !!ed && ed.w > 0.67 && ed.w < 0.73 && ed.dentro && ed.col === 1 && ed.n === 3 && ed.hs < 0.55, JSON.stringify(ed));
    /* pinça com dois dedos (toque de verdade pelo navegador) */
    const cdp = await pg.context().newCDPSession(pg);
    const tq = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
    const pinca = async (d0, d1) => { const c = await pg.$eval('#sed .sed-aenq', (a) => { const r = a.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await tq('touchStart', [[c[0] - d0 / 2, c[1]], [c[0] + d0 / 2, c[1]]]); for (let i = 1; i <= 8; i++) { const d = d0 + (d1 - d0) * i / 8; await tq('touchMove', [[c[0] - d / 2, c[1]], [c[0] + d / 2, c[1]]]); await sleep(16); } await tq('touchEnd', []); await sleep(300); };
    const larg = () => pg.evaluate(() => { const a = document.querySelector('#sed .sed-aenq'), p = document.getElementById('sedPalco'); return a.getBoundingClientRect().width / p.getBoundingClientRect().width; });
    await pinca(160, 40); const wMin = await larg();
    check(`${n}: pinça para dentro para em 60% da largura`, Math.abs(wMin - 0.6) < 0.02, String(wMin));
    await pinca(40, 220); await pinca(60, 220); const wMax = await larg();
    check(`${n}: pinça para fora para em 100% da largura (não passa da borda)`, Math.abs(wMax - 1) < 0.02, String(wMax));
    check(`${n}: sem erro nem bloqueio (editor)`, !E.av.length, E.av.join(' | '));
    await E.c.close();
  }

  sql(`UPDATE users SET is_admin = 0 WHERE id = '${F.id}'`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
