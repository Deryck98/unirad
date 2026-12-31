/* Limite de vídeos no status, por conta e por plano, a cada 24 horas (números em limites.js):
   sem plano 3, Básico 5, Plus 10, Fundador sem limite (na conta pessoal e atuando como UniRad).
   - conta pessoal e conta UniRad têm contadores separados;
   - só contam status COM VÍDEO publicados e ainda no ar: apagar devolve a vaga na hora;
   - envio recusado, ou enviado e nunca publicado, não conta;
   - plano vencido volta ao limite de quem não tem plano;
   - a janela "Vídeo no status" mostra "X de N hoje" (ou "sem limite") e trava com a mesma conta e o mesmo plano;
   - no limite, o aviso diz o limite e, para quem não é Plus, "Com o plano você posta mais vídeos por dia.";
   - "Planos UniRad": "Mais vídeos no status" com 5 por dia no Básico e 10 no Plus; o Plus continua "Em breve".
   Antes: falha (contava todo envio, inclusive apagado, somava UniRad com a pessoal e era 3 para todos). Depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/limite-video.cjs */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + String(i).slice(0, 250) : '')); };
const sql = (q) => JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'limv-')), mp4 = path.join(dir, 'v.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=3:size=180x320:rate=15', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  const VID = fs.readFileSync(mp4), PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const br = await chromium.launch(), stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
    const c = await br.newContext({ serviceWorkers: 'block' }), r = c.request;
    const x = await r.post(B + '/api/signup', { data: { idade: true, name: nome, email: `lv${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 3, password: 'senha12345', fill: 5000, anon: false } });
    const u = (await x.json()).user; if (!u) throw new Error('cadastro falhou');
    const m = /unirad_session=([^;]+)/.exec(x.headers()['set-cookie'] || ''); await c.clearCookies(); await c.addCookies([{ name: 'unirad_session', value: m[1], url: B, httpOnly: true, secure: false }]);
    sql(`UPDATE users SET verified = 1 WHERE id = '${u.id}'`);
    return { c, r, u };
  };
  const X = { 'x-atuar': 'unirad' };
  const envia = (P, h = {}, f = VID, ct = 'video/mp4') => P.r.post(`${B}/api/status-video?seg=3`, { data: f, headers: { 'content-type': ct, ...h } });
  const capa = async (P) => (await (await P.r.post(B + '/api/upload', { data: PNG, headers: { 'content-type': 'image/png' } })).json()).key;
  const publica = async (P, h = {}) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const e = await envia(P, h); if (e.status() !== 201) return { s: e.status(), t: await e.text() };
    const key = (await e.json()).key; const r = await P.r.post(B + '/api/stories', { data: { image: await capa(P), text: '', bg: 0, video: key }, headers: h });
    return { s: r.status(), d: await r.json().catch(() => ({})), key };
  };
  const quota = async (P, h = {}) => (await P.r.get(B + '/api/status-video', { headers: h })).json();
  const ate = async (P, n, h) => { const l = []; for (let i = 0; i < n; i++) l.push(await publica(P, h)); return l; };
  const plano = (P, pl, dias) => sql(`UPDATE users SET selo_plano = '${pl}', selo_ate = ${Date.now() + dias * 86400000} WHERE id = '${P.u.id}'`);

  /* ===== sem plano: trava no 4º; envio falho não conta; apagar libera ===== */
  const S = await conta('Conta Exemplo Sem Plano');
  const ruim = await envia(S, {}, PNG, 'image/png');
  check('envio recusado não conta', ruim.status() === 400 && (await quota(S)).usados === 0, ruim.status());
  const solto = await envia(S);
  check('vídeo enviado e não publicado (cancelado) não conta', solto.status() === 201 && (await quota(S)).usados === 0);
  const s3 = await ate(S, 3), s4 = await publica(S), qs = await quota(S);
  check('sem plano: 3 publicados, o 4º trava', s3.every((x) => x.s === 201) && s4.s === 429 && qs.max === 3 && qs.usados === 3, JSON.stringify([s3.map((x) => x.s), s4.s, qs]));
  check('sem plano: aviso com o limite e a frase do plano', /já enviou 3 vídeos/.test(s4.t) && /Com o plano você posta mais vídeos por dia\./.test(s4.t), s4.t);
  const del = await S.r.delete(`${B}/api/stories/${s3[0].d.id}`);
  check('apagar libera a vaga na hora: 2 de 3 e publica mais um', del.status() < 300 && (await quota(S)).usados === 2 && (await publica(S)).s === 201);

  /* ===== Básico: trava no 6º; vencido volta a 3 ===== */
  const Bc = await conta('Conta Exemplo Basico'); plano(Bc, 'basico', 30);
  const b5 = await ate(Bc, 5), b6 = await publica(Bc), qb = await quota(Bc);
  check('Básico: 5 publicados, o 6º trava', b5.every((x) => x.s === 201) && b6.s === 429 && qb.max === 5, JSON.stringify([b5.map((x) => x.s), b6.s, qb.max]));
  check('Básico: aviso diz o limite do plano e a frase do plano', /já enviou 5 vídeos/.test(b6.t) && /limite do seu plano/.test(b6.t) && /Com o plano você posta mais/.test(b6.t), b6.t);
  sql(`UPDATE users SET selo_ate = ${Date.now() - 60000} WHERE id = '${Bc.u.id}'`);
  const qv = await quota(Bc);
  check('plano vencido volta ao limite de 3', qv.max === 3 && qv.usados === 5 && (await publica(Bc)).s === 429, JSON.stringify(qv));

  /* ===== Plus: trava no 11º (aviso sem a frase do plano) ===== */
  const P = await conta('Conta Exemplo Plus'); plano(P, 'plus', 30);
  const p10 = await ate(P, 10), p11 = await publica(P);
  check('Plus: 10 publicados, o 11º trava', p10.every((x) => x.s === 201) && p11.s === 429 && (await quota(P)).max === 10, JSON.stringify([p10.map((x) => x.s).join(''), p11.s]));
  check('Plus: aviso sem a frase do plano', /já enviou 10 vídeos/.test(p11.t) && !/Com o plano você posta/.test(p11.t), p11.t);

  /* ===== Fundador: sem limite, na conta pessoal e atuando como UniRad (contadores separados) ===== */
  const F = await conta('Conta Exemplo Fundadora');
  const velho = sql("SELECT id, created_at AS c FROM users WHERE is_admin = 1 AND suspended = 0 ORDER BY created_at ASC LIMIT 1")[0];
  sql(`UPDATE users SET is_admin = 1, created_at = 1 WHERE id = '${F.u.id}'`); /* vira o administrador mais antigo: o fundador */
  await sleep(61000); /* o servidor guarda quem é o fundador por 1 minuto */
  const ul = await F.r.post(B + '/api/ofc/unlock', { data: { password: 'senha12345' } });
  const mo = /unirad_ofc=([^;]+)/.exec(ul.headers()['set-cookie'] || ''); if (mo) await F.c.addCookies([{ name: 'unirad_ofc', value: mo[1], url: B, httpOnly: true, secure: false }]);
  sql("DELETE FROM stories WHERE user_id = 'unirad' AND video IS NOT NULL");
  const f5 = await ate(F, 5), qf = await quota(F);
  check('Fundador (pessoal): 5 vídeos sem travar, sem limite', f5.every((x) => x.s === 201) && qf.max === null && qf.usados === 5, JSON.stringify([f5.map((x) => x.s), qf]));
  const qo0 = await quota(F, X);
  const o5 = await ate(F, 5, X), qo = await quota(F, X);
  check('Fundador atuando como UniRad: contador separado (começa em 0) e sem limite', qo0.usados === 0 && o5.every((x) => x.s === 201) && qo.max === null && qo.usados === 5, JSON.stringify([qo0, o5.map((x) => x.s), qo]));
  check('os vídeos do UniRad ficam na conta UniRad', sql(`SELECT COUNT(*) AS n FROM stories WHERE user_id = 'unirad' AND video IS NOT NULL`)[0].n === 5 && (await quota(F)).usados === 5);

  /* ===== tela (toque de verdade) ===== */
  const tela = async (Q, atuar, fn) => {
    const cx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await cx.addCookies(await Q.c.cookies());
    await cx.addInitScript((atuar) => { localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); if (atuar) sessionStorage.setItem('unirad-atuar', '1'); }, atuar);
    const pg = await cx.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(1200);
    const toca = async (sel) => { const e = pg.locator(sel).first(); await e.waitFor({ state: 'visible', timeout: 9000 }); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    const r = await fn(pg, toca); await cx.close(); return { ...r, erros };
  };
  const janela = (pg, toca) => (async () => {
    await toca('[data-action=new-story]:visible'); await sleep(800); await toca('#snew [data-action=vid-abrir]');
    await pg.waitForFunction(() => /\d+ de \d+ hoje|sem limite/.test((document.querySelector('.vidchips') || {}).textContent || ''), null, { timeout: 9000 });
    return pg.evaluate(() => ({ chip: document.querySelector('.vidchips').textContent, aviso: (document.querySelector('.vidaviso') || {}).textContent || '', trava: document.querySelector('[data-action=vid-galeria]').disabled }));
  })();
  const ts = await tela(S, false, janela);
  check('celular, sem plano no limite: "3 de 3 hoje", aviso com a frase do plano, vídeo travado', /3 de 3 hoje/.test(ts.chip) && /Com o plano você posta mais vídeos por dia/.test(ts.aviso) && ts.trava, JSON.stringify(ts));
  const tp = await tela(P, false, janela);
  check('celular, Plus no limite: "10 de 10 hoje", aviso sem a frase do plano', /10 de 10 hoje/.test(tp.chip) && /10 vídeos/.test(tp.aviso) && !/Com o plano/.test(tp.aviso) && tp.trava, JSON.stringify(tp));
  const tf = await tela(F, false, janela), to = await tela(F, true, janela);
  check('celular, Fundador (pessoal e UniRad): "sem limite", vídeo liberado', /sem limite/.test(tf.chip) && !/de \d+ hoje/.test(tf.chip) && !tf.trava && /sem limite/.test(to.chip) && !to.trava, JSON.stringify([tf.chip, to.chip]));
  const N = await conta('Conta Exemplo Vitrine');
  const tv = await tela(N, false, async (pg, toca) => {
    await pg.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'pg-basico'; document.body.appendChild(b); b.click(); b.remove(); });
    await pg.waitForSelector('.plits', { timeout: 9000 }); await toca('[data-action=pg-todos]'); await sleep(600);
    return pg.evaluate(() => { const l = [...document.querySelectorAll('.plit')].filter((e) => /vídeos por dia/.test(e.innerText)); return { b: l[0].innerText, p: l[1].innerText, btnPlus: l[1].tagName === 'BUTTON' || document.querySelector('#gsheet [data-action=pg-plus]') ? 1 : 0, legenda: document.querySelector('.pllg').innerText }; });
  });
  check('Planos UniRad: "5 vídeos por dia no status" no Básico', /5 vídeos por dia no status/.test(tv.b), tv.b.slice(-120));
  check('Planos UniRad: "10 por dia" no Plus, que continua "Em breve" sem botão', /10 vídeos por dia no status/.test(tv.p) && /Plus/.test(tv.p) && /ainda não abriu/.test(tv.legenda) && tv.btnPlus === 0, JSON.stringify({ p: tv.p.slice(-120), btn: tv.btnPlus }));
  check('sem erro de JS', [ts, tp, tf, to, tv].every((x) => !x.erros.length), [ts, tp, tf, to, tv].flatMap((x) => x.erros).join(' | '));
  check('a contagem usa o índice idx_stories_user', JSON.stringify(sql("EXPLAIN QUERY PLAN SELECT COUNT(*) FROM stories INDEXED BY idx_stories_user WHERE user_id = 'a' AND created_at > 1 AND video IS NOT NULL")).includes('idx_stories_user'));

  /* banco local: devolve o fundador de antes */
  sql(`UPDATE users SET created_at = ${Date.now()}, is_admin = 0 WHERE id = '${F.u.id}'`);
  if (velho) sql(`UPDATE users SET created_at = ${velho.c} WHERE id = '${velho.id}'`);
  console.log(`\n${ok} OK, ${fail} FALHA`);
  await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
