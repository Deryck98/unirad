/* Comentários no status.
   Servidor: só comenta quem pode ver o status (perfil fechado sem seguir e bloqueio nos dois sentidos ficam de fora);
   o dono não comenta o próprio; até 120 caracteres; no máximo 5 por pessoa em cada status; o dono vê todos, os outros o
   mais recente e os próprios; o dono apaga qualquer um, quem comentou apaga o seu, ninguém mais; um aviso por status para
   o dono, juntando os comentários; status anônimo nunca revela quem publicou; "Atuando como UniRad" vê e apaga como dono;
   os comentários somem com o status (apagado ou vencido).
   Tela (toque simulado, 390 e 360 px, claro e escuro): balão entre as reações e o enviar; tocar abre o campo; o
   comentário aparece num balãozinho com a foto, no canto de baixo à esquerda, texto escapado, e some sozinho; o dono vê
   a lista inteira ao deslizar para cima e apaga com dois toques.
   Uso: node testes/status-comentarios.cjs (servidor local ligado; CAPTURA=1 salva em previas/status-comentarios) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results;
const api = (pg, m, u, b, h = {}) => pg.evaluate(async ({ m, u, b, h }) => { const r = await fetch(u, { method: m, headers: { ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b, h });
const OFC = { 'x-atuar': 'unirad' };

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome, region = 5) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `scm${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const D = await conta('Lara Dona'), C1 = await conta('Davi Comenta'), C2 = await conta('Nina Regiao'), BL = await conta('Otto Bloqueado'), PR = await conta('Vera Fechada'), F = await conta('Fausto Fundador');
  await api(C1.pg, 'POST', `/api/users/${D.id}/follow`); await api(D.pg, 'POST', `/api/users/${C1.id}/follow`);
  await api(D.pg, 'POST', `/api/users/${BL.id}/block`);
  await api(PR.pg, 'PATCH', '/api/me', { private: true });

  /* ---------- servidor ---------- */
  const S = (await api(D.pg, 'POST', '/api/stories', { text: 'Plantão tranquilo hoje', bg: 4 })).d;
  const sid = S && (S.id || (S.story && S.story.id));
  check('status do dono publicado', !!sid, JSON.stringify(S));
  const U = `/api/stories/${sid}/comments`;
  check('comentário vazio é recusado', (await api(C1.pg, 'POST', U, { text: '   ' })).s === 400);
  check('comentário com mais de 120 caracteres é recusado', (await api(C1.pg, 'POST', U, { text: 'a'.repeat(121) })).s === 400);
  let r = await api(C1.pg, 'POST', U, { text: 'b'.repeat(120) });
  check('comentário com 120 caracteres entra', r.s === 201, r.tx.slice(0, 120));
  for (let i = 2; i <= 5; i++) await api(C1.pg, 'POST', U, { text: `Comentário número ${'abcde'[i - 1]}` });
  r = await api(C1.pg, 'POST', U, { text: 'Sexto comentário' });
  check('no máximo 5 comentários por pessoa em cada status', r.s === 429 && /5 vezes/.test(r.d && r.d.error), r.tx.slice(0, 120));
  r = await api(C2.pg, 'POST', U, { text: 'Oi, <b>colega</b> da região' });
  check('quem é da mesma região (perfil aberto) comenta', r.s === 201, r.tx.slice(0, 120));
  check('quem foi bloqueado não comenta', (await api(BL.pg, 'POST', U, { text: 'Oi' })).s === 404);
  check('o dono não comenta o próprio status', (await api(D.pg, 'POST', U, { text: 'Oi' })).s === 403);
  const SP = (await api(PR.pg, 'POST', '/api/stories', { text: 'Status de perfil fechado', bg: 2 })).d; const spid = SP && (SP.id || (SP.story && SP.story.id));
  check('perfil fechado: quem não segue não comenta', (await api(C2.pg, 'POST', `/api/stories/${spid}/comments`, { text: 'Oi' })).s === 404);
  r = await api(D.pg, 'GET', U);
  check('o dono vê todos os comentários (6) e pode apagar qualquer um', r.s === 200 && r.d.dono === true && r.d.comments.length === 6 && r.d.comments.every((c) => c.del), JSON.stringify(r.d && r.d.comments.length));
  r = await api(C2.pg, 'GET', U);
  check('quem não é dono vê o mais recente (o próprio, aqui) e não apaga o dos outros', r.s === 200 && r.d.comments.length === 1 && r.d.comments[0].eu && r.d.comments.every((c) => c.del === c.eu), JSON.stringify(r.d));
  r = await api(C1.pg, 'GET', U);
  const ultC2 = r.d && r.d.comments.find((c) => !c.eu), meuC1 = r.d && r.d.comments.find((c) => c.eu);
  check('quem comentou vê os próprios e o mais recente', r.s === 200 && r.d.comments.length === 6 && !!ultC2 && ultC2.text.includes('<b>colega</b>'), JSON.stringify(r.d && r.d.comments.map((c) => c.text.slice(0, 12))));
  check('bloqueado não vê os comentários', (await api(BL.pg, 'GET', U)).s === 404);
  check('quem comentou não apaga o comentário de outra pessoa', (await api(C1.pg, 'DELETE', `${U}/${ultC2.id}`)).s === 403);
  check('quem comentou apaga o próprio', (await api(C1.pg, 'DELETE', `${U}/${meuC1.id}`)).s === 200);
  const n0 = sql(`SELECT n, actor_id FROM notifications WHERE user_id = '${D.id}' AND type = 'stcomment' AND ref = '${sid}'`);
  check('o dono recebe UM aviso por status, juntando os comentários que existem (o apagado sai da conta)', n0.length === 1 && n0[0].n === 5, JSON.stringify(n0));
  r = await api(D.pg, 'DELETE', `${U}/${ultC2.id}`);
  check('o dono apaga qualquer comentário', r.s === 200 && (await api(D.pg, 'GET', U)).d.comments.length === 4);
  /* anônimo */
  const SA = (await api(D.pg, 'POST', '/api/stories', { text: 'Recado sem nome', bg: 6, anon: true })).d; const said = SA && (SA.id || (SA.story && SA.story.id));
  r = await api(C2.pg, 'POST', `/api/stories/${said}/comments`, { text: 'Comentário no anônimo' });
  const r2 = await api(C2.pg, 'GET', `/api/stories/${said}/comments`);
  check('status anônimo: comentar pode, e nada revela quem publicou', r.s === 201 && r2.s === 200 && !r.tx.includes(D.id) && !r.tx.includes('Lara Dona') && !r2.tx.includes(D.id) && !r2.tx.includes('Lara Dona') && r2.d.dono === false, r2.tx.slice(0, 200));
  const na = sql(`SELECT actor_id, actor_name FROM notifications WHERE user_id = '${D.id}' AND type = 'stcomment' AND ref = '${said}'`);
  check('status anônimo: o aviso chega ao dono sem nome de ninguém', na.length === 1 && !na[0].actor_id && !na[0].actor_name, JSON.stringify(na));
  /* Atuando como UniRad */
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.id}'`);
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' }); const ul = await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  check('fundador liberado para atuar como UniRad', ul.s === 200 && ul.d.unlocked, ul.tx.slice(0, 120));
  const SO = (await api(F.pg, 'POST', '/api/stories', { text: 'Status do UniRad', bg: 1, asOfc: true }, OFC)).d; const soid = SO && (SO.id || (SO.story && SO.story.id));
  check('status oficial publicado como UniRad', sql(`SELECT user_id FROM stories WHERE id = '${soid}'`)[0].user_id === 'unirad');
  await api(C1.pg, 'POST', `/api/stories/${soid}/comments`, { text: 'Comentário no oficial' }); await api(C2.pg, 'POST', `/api/stories/${soid}/comments`, { text: 'Outro no oficial' });
  r = await api(F.pg, 'GET', `/api/stories/${soid}/comments`, null, OFC);
  const pessoal = await api(F.pg, 'GET', `/api/stories/${soid}/comments`);
  check('"Atuando como UniRad" vê todos os comentários do status oficial como dono', r.s === 200 && r.d.dono && r.d.comments.length === 2 && pessoal.d && !pessoal.d.dono && pessoal.d.comments.length === 1, JSON.stringify([r.d && r.d.comments.length, pessoal.d && pessoal.d.comments.length]));
  check('"Atuando como UniRad" apaga comentário do status oficial', (await api(F.pg, 'DELETE', `/api/stories/${soid}/comments/${r.d.comments[0].id}`, null, OFC)).s === 200);
  /* somem com o status */
  await api(PR.pg, 'POST', `/api/stories/${spid}/comments`, { text: 'Não pode (dona)' });
  await api(D.pg, 'POST', `/api/users/${PR.id}/follow`); /* ainda pendente: perfil fechado */
  await api(D.pg, 'DELETE', `/api/stories/${said}`);
  check('apagar o status apaga os comentários dele', sql(`SELECT COUNT(*) AS n FROM story_comments WHERE story_id = '${said}'`)[0].n === 0);
  sql(`UPDATE stories SET created_at = ${Date.now() - 2 * 86400000} WHERE id = '${soid}'`);
  await fetch(B + '/__scheduled?cron=' + encodeURIComponent('0 6 * * *')).catch(() => {}); await sleep(1500);
  check('status vencido: os comentários somem junto', sql(`SELECT COUNT(*) AS n FROM story_comments WHERE story_id = '${soid}'`)[0].n === 0 && sql(`SELECT COUNT(*) AS n FROM stories WHERE id = '${soid}'`)[0].n === 0);

  /* ---------- tela ---------- */
  const CAP = process.env.CAPTURA; const PREV = path.join(ROOT, 'previas', 'status-comentarios'); if (CAP) fs.mkdirSync(PREV, { recursive: true });
  const TELAS = [['390 claro', 390, 844, 'claro'], ['390 escuro', 390, 844, 'escuro'], ['360 claro', 360, 780, 'claro'], ['360 escuro', 360, 780, 'escuro']];
  const abrir = async (who, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await who.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const tap = async (sel) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(500); };
    return { c, pg, av, tap };
  };
  let primeira = true;
  for (const [n, W, H, tema] of TELAS) {
    console.log(`\n== ${n} ==`);
    /* cada tela começa com 3 comentários de outra pessoa (o limite de 5 por pessoa vale também aqui) */
    sql(`DELETE FROM story_comments WHERE story_id = '${sid}'`); for (const t of ['Bom plantão', 'Força aí', 'Café pronto']) await api(C2.pg, 'POST', U, { text: t });
    /* quem vê */
    const V = await abrir(C1, W, H, tema), pg = V.pg;
    await pg.$eval('.stbar [data-action="st-open"][aria-label="Status de Lara Dona"]', (e) => e.click()); await pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(900);
    const ordem = await pg.$$eval('#stv .stfoot > button', (bs) => bs.map((b) => b.dataset.action + (b.dataset.r ? ':' + b.dataset.r : '')));
    check(`${n}: balão de comentar entre as reações e o enviar`, ordem.join() === 'st-zap:raio,st-com,st-share', ordem.join());
    const caixa = await pg.$eval('#stv .stfoot', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, sw: document.documentElement.scrollWidth }; });
    check(`${n}: o rodapé cabe na tela com o botão novo`, caixa.l >= 0 && caixa.r <= W + 0.5 && caixa.sw <= W, JSON.stringify(caixa));
    /* desde o PR da janela de comentários: o balão abre a janela; o campo fica nela */
    await V.tap('[data-action="st-com"]'); await sleep(300); await V.tap('#stcjin');
    const f = await pg.evaluate(() => { const i = document.getElementById('stcjin'); return i && { foco: document.activeElement === i, max: i.maxLength, ph: i.placeholder }; });
    check(`${n}: tocar no balão abre a janela com o campo para digitar (até 120 caracteres)`, f && f.foco && f.max === 120, JSON.stringify(f));
    const txt = `<i>oi</i> ${n}`;
    await pg.keyboard.type(txt); await pg.keyboard.press('Enter'); await sleep(800); await pg.touchscreen.tap(Math.round(W / 2), 120); await pg.waitForSelector('#stcoms .stcb', { timeout: 6000 }).catch(() => {});
    const b = await pg.evaluate((txt) => { const l = [...document.querySelectorAll('#stcoms .stcb')]; const e = l.find((x) => x.textContent.includes(txt)); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, b: r.bottom, w: r.width, foto: !!e.querySelector('.avatar'), html: !!e.querySelector('i'), an: getComputedStyle(e).animationName, dur: getComputedStyle(e).animationDuration, campo: !!document.getElementById('stcjan') }; }, txt);
    check(`${n}: o comentário aparece num balãozinho com a foto, embaixo à esquerda`, b && b.foto && b.l < W * 0.2 && b.b > H * 0.6 && b.b < H, JSON.stringify(b));
    check(`${n}: texto escapado (nada de HTML do comentário vira formatação)`, b && !b.html);
    check(`${n}: o balãozinho some sozinho (animação de alguns segundos) e a janela fecha ao tocar fora`, b && /stcsome/.test(b.an) && parseFloat(b.dur) >= 4 && parseFloat(b.dur) <= 10 && !b.campo, JSON.stringify(b));
    if (primeira) { await sleep(7800); const op = await pg.$eval('#stcoms .stcb:last-child', (e) => getComputedStyle(e).opacity).catch(() => 'x'); check(`${n}: depois de alguns segundos o balãozinho sumiu`, op === '0', op); primeira = false; }
    if (CAP && (n === '390 claro' || n === '360 escuro')) {
      await pg.evaluate(() => { const c = document.getElementById('stcoms'); if (c) c.querySelectorAll('.stcb').forEach((e) => { e.style.animation = 'none'; e.style.opacity = '1'; }); });
      await pg.screenshot({ path: path.join(PREV, `comentario-${n.replace(' ', '-')}.png`) });
    }
    check(`${n}: sem erro nem bloqueio (quem comenta)`, !V.av.length, V.av.join(' | '));
    await V.c.close();
    /* dono */
    const O = await abrir(D, W, H, tema), po = O.pg;
    await po.$eval('.stbar [data-action="st-open"]', (e) => e.click()); await po.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(1200);
    const nb = await po.$$eval('#stcoms .stcb', (l) => l.length);
    check(`${n}: o dono vê os comentários chegando em balõezinhos`, nb >= 2, String(nb));
    await O.tap('.stfoot [data-action="st-views"]'); await po.waitForSelector('.stpanel .stcrow', { timeout: 6000 }).catch(() => {}); await sleep(400);
    const lista = await po.$$eval('.stpanel .stcrow', (l) => l.map((e) => e.textContent));
    const total = (await api(D.pg, 'GET', U)).d.comments.length;
    check(`${n}: deslizando para cima, o dono vê a lista inteira de comentários`, lista.length === total && total >= 4, JSON.stringify([lista.length, total]));
    if (CAP && (n === '390 escuro' || n === '360 claro')) await po.screenshot({ path: path.join(PREV, `dono-lista-${n.replace(' ', '-')}.png`) });
    await O.tap('.stpanel .stcrow .stcx'); await sleep(300);
    const conf = await po.$eval('.stpanel .stcrow .stcx', (e) => e.textContent).catch(() => '');
    await O.tap('.stpanel .stcrow .stcx.on'); await sleep(900);
    const depois = (await api(D.pg, 'GET', U)).d.comments.length;
    check(`${n}: o dono apaga com dois toques (× e depois "Apagar")`, conf === 'Apagar' && depois === total - 1, JSON.stringify([conf, total, depois]));
    check(`${n}: sem erro nem bloqueio (dono)`, !O.av.length, O.av.join(' | '));
    await O.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
