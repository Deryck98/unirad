/* Alerta de vaga na região (pedido de 21/12/2026, ideia 4 das prévias).
   1) Chave "Avisar de vagas" ligada recebe aviso no sino e no celular; desligada não recebe.
   2) Quem publicou a vaga não recebe; pessoa de outra região não recebe.
   3) Limite diário: no máximo 3 avisos no celular por pessoa por dia; da 4ª vaga em diante, só no sino.
   4) Aviso igual à prévia: no celular, título "💼 Vaga nova na sua região" e o texto da vaga embaixo;
      no sino, 💼 + "Vaga nova na sua região" em negrito + o texto da vaga.
   5) Busca de quem recebe usa o índice idx_users_jobalert (não varre a tabela de pessoas).
   6) Perfil: a chave explica "No máximo 3 por dia".
   Telas em 390 e 360 px, claro e escuro, com toque simulado. Contas e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/alerta-vaga.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const http = require('http'), crypto = require('crypto'), path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'alerta-vaga'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/* abre o alerta cifrado (aes128gcm, RFC 8291) com a chave do "celular" de teste */
function abre(body, ecdh, auth) {
  const salt = body.subarray(0, 16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  const secret = ecdh.computeSecret(asPub);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', secret, auth, Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), asPub]), 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16));
  let pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]); let k = pt.length - 1; while (k > 0 && pt[k] === 0) k--;
  return JSON.parse(pt.subarray(0, k).toString());
}

(async () => {
  const pushes = {}, chaves = {};
  const srv = http.createServer((req, res) => { const who = req.url.split('/').pop(); const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => { try { (pushes[who] = pushes[who] || []).push(abre(Buffer.concat(parts), chaves[who].e, chaves[who].a)); } catch (e) { (pushes[who] = pushes[who] || []).push({ erro: String(e) }); } res.writeHead(201); res.end(); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const PP = srv.address().port;
  const br = await chromium.launch(); const stamp = Date.now();
  const REG = 2 + (stamp % 20), OUTRA = REG + 1;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, { alerta = true, region = REG } = {}) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `av${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    if (alerta) await api(pg, 'PATCH', '/api/me', { jobAlert: true });
    const e = crypto.createECDH('prime256v1'); e.generateKeys(); const a = crypto.randomBytes(16); chaves[me.id] = { e, a };
    sql(`INSERT INTO push_subs (endpoint, user_id, p256dh, auth, created_at) VALUES ('http://127.0.0.1:${PP}/p/${me.id}', '${me.id}', '${b64u(e.getPublicKey())}', '${b64u(a)}', ${Date.now()})`);
    return { c, pg, me };
  };
  const vagas = async (X) => ((await api(X.pg, 'GET', '/api/notifications')).d.items || []).filter((x) => x.type === 'vaga');

  const AUT = await conta('Autora Vagas Lumen');
  const LIG = await conta('Ligada Iracema Nogueira');
  const DES = await conta('Desligada Odete Pinhal', { alerta: false });
  const OUT = await conta('Outra Regiao Ubirajara', { region: OUTRA });
  const jaLigou = sql(`SELECT job_alert AS n FROM users WHERE id = '${LIG.me.id}'`).includes('"n": 1');
  check('a chave "Avisar de vagas" liga pela tela de Perfil (rota que já existe)', jaLigou);

  /* 4 vagas no mesmo dia */
  const TX = ['Técnico em radiologia · escala 12x36 · região central', 'Técnico em tomografia · plantão noturno', 'Técnico em mamografia · manhãs', 'Técnico em ressonância · fins de semana'];
  for (const t of TX) { try { sql('DELETE FROM pw_log'); } catch {} const r = await api(AUT.pg, 'POST', '/api/posts', { text: t, cat: 'vagas', scope: 'regiao' }); if (r.s !== 201 && r.s !== 200) console.log('vaga não publicada', r.s, JSON.stringify(r.d)); await sleep(700); }
  await sleep(2500);

  const vl = await vagas(LIG), vd = await vagas(DES), vo = await vagas(OUT), va = await vagas(AUT);
  check('ligada: as 4 vagas aparecem no sino', vl.length === 4, String(vl.length));
  check('desligada: não recebe nada', vd.length === 0 && !(pushes[DES.me.id] || []).length, `${vd.length} / ${(pushes[DES.me.id] || []).length}`);
  check('outra região: não recebe nada', vo.length === 0 && !(pushes[OUT.me.id] || []).length, `${vo.length} / ${(pushes[OUT.me.id] || []).length}`);
  check('quem publicou a vaga não recebe', va.length === 0 && !(pushes[AUT.me.id] || []).length, `${va.length} / ${(pushes[AUT.me.id] || []).length}`);
  const pl = pushes[LIG.me.id] || [];
  check('limite diário: só 3 avisos no celular (a 4ª fica só no sino)', pl.length === 3, String(pl.length));
  check('celular: título "💼 Vaga nova na sua região"', pl.length > 0 && pl.every((p) => p.title === '💼 Vaga nova na sua região'), JSON.stringify(pl[0]));
  check('celular: o texto da vaga vem embaixo', pl.length > 0 && TX.slice(0, 3).every((t) => pl.some((p) => p.body === t)), JSON.stringify(pl.map((p) => p.body)));
  check('sino: texto "Vaga nova na sua região"', vl.length > 0 && vl.every((x) => x.text === 'Vaga nova na sua região'), vl[0] && vl[0].text);
  const plano = sql(`EXPLAIN QUERY PLAN SELECT id FROM users WHERE region = ${REG} AND job_alert = 1 AND suspended = 0 AND id != 'x' LIMIT 300`);
  check('busca de quem recebe usa o índice idx_users_jobalert', /USING INDEX idx_users_jobalert/.test(plano), (plano.match(/"detail": "[^"]*"/) || [''])[0]);
  const src = fs.readFileSync(path.join(ROOT, 'worker', 'index.js'), 'utf8');
  check('servidor: a busca usa região e chave juntas (o índice)', /WHERE region = \? AND job_alert = 1/.test(src));

  /* telas: sino e Perfil, com toque simulado */
  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const t = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } });
    await c.addCookies(await LIG.c.cookies());
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const tap = async (sel) => { const e = await pg.$(sel); if (!e) throw new Error('não achei ' + sel); const b = await e.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(800);
    try {
      await tap('header [data-action="open-notifs"]');
      await pg.waitForSelector('.nrow .nvaga', { timeout: 6000 });
    } catch (e) { /* cai no check abaixo */ }
    const s = await pg.evaluate(() => { const r = document.querySelector('.nrow .nvaga'); if (!r) return null; const row = r.closest('.nrow'); return { em: r.textContent.trim(), b: (row.querySelector('.ntxt2 b') || {}).textContent, sn: (row.querySelector('.ntext') || {}).textContent, n: document.querySelectorAll('.nrow .nvaga').length, W: document.documentElement.clientWidth, larg: row.scrollWidth <= row.clientWidth + 1 }; });
    check(`${t}: sino: 💼 + "Vaga nova na sua região" em negrito + texto da vaga`, !!s && s.em === '💼' && s.b === 'Vaga nova na sua região' && TX.includes(s.sn), JSON.stringify(s));
    check(`${t}: sino: as 4 vagas aparecem e a linha não estoura`, !!s && s.n === 4 && s.larg, JSON.stringify(s && { n: s.n, l: s.larg }));
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await sleep(300); await pg.screenshot({ path: path.join(DIR, `depois-sino-${W}-${tema}.png`) }); }
    /* Perfil: a chave e o texto novo */
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main'), null, { timeout: 20000 }); await sleep(600);
    const nb = await pg.$$('nav.nav button'); let perfil = null; for (const b of nb) if (/Perfil/.test(await b.textContent())) perfil = b;
    if (perfil) { const bb = await perfil.boundingBox(); await pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
    await pg.waitForSelector('[data-action="toggle-jobalert"]', { timeout: 6000 }).catch(() => {});
    const p = await pg.evaluate(() => { const sw = document.querySelector('[data-action="toggle-jobalert"]'); if (!sw) return null; const row = sw.closest('.lrow'); row.scrollIntoView({ block: 'center' }); return { on: sw.checked, tx: row.textContent.replace(/\s+/g, ' ').trim() }; });
    check(`${t}: Perfil: chave ligada e "No máximo 3 por dia"`, !!p && p.on && /No máximo 3 por dia/.test(p.tx), JSON.stringify(p));
    if (CAP && W === 390) { await sleep(300); await pg.screenshot({ path: path.join(DIR, `depois-perfil-chave-${W}-${tema}.png`) }); }
    check(`${t}: sem erros na página`, err.length === 0, err.join(' | '));
    await c.close();
  }
  sql(`DELETE FROM push_subs WHERE endpoint LIKE 'http://127.0.0.1:${PP}/%'`);
  await br.close(); srv.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
