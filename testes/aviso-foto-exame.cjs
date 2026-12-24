/* Foto de exame (só o que foi pedido, sem mexer na estrutura do banco):
   - post e status com foto: aviso curto embaixo da prévia, sempre que há foto; sem foto, nada;
   - primeira foto da pessoa neste aparelho: janelinha única com "Entendi" (voltar e deslizar também fecham, um passo só);
   - denunciar post e comentário abre "Qual o motivo?"; "Dados de paciente" vem primeiro no Painel; app antigo (sem motivo) segue igual;
   - regras do app e de termos.html com o texto novo.
   Contas e imagens inventadas. Uso: node testes/aviso-foto-exame.cjs (servidor local ligado; CAPTURA=1 salva em previas/aviso-foto-exame) */
const { chromium, devices } = require('playwright');
const execFile = require('util').promisify(require('child_process').execFile);
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + String(i).slice(0, 300) : '')); };
const sql = async (q) => JSON.parse((await execFile('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--json', '--command', q], { cwd: ROOT, maxBuffer: 1e7 })).stdout)[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const AVISO = 'Foto de exame? Cubra nome, data de nascimento e hospital do paciente.';
const limpo = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const CAP = process.env.CAPTURA, PREV = path.join(ROOT, 'previas', 'aviso-foto-exame'); if (CAP) fs.mkdirSync(PREV, { recursive: true });

(async () => {
  check('sw.js v330 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 330);
  try { await sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* sem corpo */ } return { s: r.status, d }; }, { m, u, b });
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `afe${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou ' + JSON.stringify(r)); return { c, pg, id: r.d.user.id };
  };
  const A = await conta('Ana Exemplo'), Au = await conta('Bruno Modelo'), Adm = await conta('Carla Amostra');
  await (sql(`UPDATE users SET is_admin = 1 WHERE id = '${Adm.id}'`));
  /* imagem desenhada, com tarjas no lugar dos dados */
  const foto = Buffer.from(await A.pg.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1125; const x = c.getContext('2d'); const g = x.createRadialGradient(450, 560, 60, 450, 560, 620); g.addColorStop(0, '#8d99a6'); g.addColorStop(1, '#0b0f14'); x.fillStyle = g; x.fillRect(0, 0, 900, 1125); x.strokeStyle = 'rgba(235,240,245,.75)'; x.lineCap = 'round'; x.lineWidth = 46; x.beginPath(); x.moveTo(450, 190); x.lineTo(450, 960); x.stroke(); x.lineWidth = 20; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(450, 260 + i * 92); x.quadraticCurveTo(450 + s * 330, 230 + i * 92, 450 + s * 300, 400 + i * 88); x.stroke(); } x.fillStyle = '#000'; x.fillRect(40, 40, 380, 46); x.fillRect(40, 100, 270, 46); x.fillRect(560, 40, 300, 46); return c.toDataURL('image/jpeg', 0.85).split(',')[1]; }), 'base64');
  const F = { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: foto };

  /* ===== servidor ===== */
  const post = async (P, text, anon = false) => (await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon, text })).d.id;
  const pPac = await post(Au, `Imagem de exemplo com dados ${stamp}`), pMais = await post(Au, `Post de exemplo com ofensa ${stamp}`), pVelho = await post(Au, `Post de exemplo antigo ${stamp}`);
  const cPac = (await api(Au.pg, 'POST', `/api/posts/${pMais}/comments`, { text: `Comentário de exemplo com dados ${stamp}`, anon: true })).d.id;
  const cVelho = (await api(Au.pg, 'POST', `/api/posts/${pMais}/comments`, { text: `Comentário de exemplo antigo ${stamp}`, anon: false })).d.id;
  check('denúncia de post com motivo é aceita', (await api(A.pg, 'POST', `/api/posts/${pPac}/report`, { reason: 'Dados de paciente' })).s === 200);
  for (const P of [A, Adm]) await api(P.pg, 'POST', `/api/posts/${pMais}/report`, { reason: 'Ofensa ou assédio' });
  check('app antigo, sem motivo: continua funcionando', (await api(A.pg, 'POST', `/api/posts/${pVelho}/report`)).s === 200 && (await api(A.pg, 'POST', `/api/comments/${cVelho}/report`)).s === 200);
  for (let i = 0; i < 2; i++) await api(A.pg, 'POST', `/api/comments/${cPac}/report`, { reason: 'Dados de paciente' });
  await api(A.pg, 'POST', `/api/users/${Au.id}/report`, { reason: 'Outro' }); /* mais nova que a do comentário */
  const rep = (await api(Adm.pg, 'GET', '/api/admin/reports')).d.items, ix = (id) => rep.findIndex((x) => x.id === id);
  check('Painel: "Dados de paciente" vem antes, mesmo com menos denúncias', ix(pPac) >= 0 && ix(pPac) < ix(pMais) && rep[ix(pPac)].pac === true && !rep[ix(pMais)].pac && !rep[ix(pVelho)].pac, JSON.stringify([ix(pPac), ix(pMais)]));
  const mr = (await api(Adm.pg, 'GET', '/api/admin/msg-reports')).d.items, iC = mr.findIndex((x) => x.text.includes(`Comentário de exemplo com dados ${stamp}`)), iP = mr.findIndex((x) => x.reportedId === Au.id && x.text.includes('[Denúncia de perfil]'));
  check('Painel: comentário com "Dados de paciente" entra na lista e vem antes das outras', iC >= 0 && iC < iP && mr[iC].text.startsWith('[Motivo: Dados de paciente]'), JSON.stringify([iC, iP]));
  check('denunciar duas vezes não repete na lista', mr.filter((x) => x.text.includes(`Comentário de exemplo com dados ${stamp}`)).length === 1);
  check('motivo de post não vira item solto na lista de mensagens', !mr.some((x) => /^\[Motivo: [^\]]+\]$/.test(x.text)));
  check('quem não é do Painel não vê motivo nenhum', !/pac"|Motivo|motivo/.test(JSON.stringify((await api(Au.pg, 'GET', `/api/posts?one=${pPac}`)).d)) && (await api(Au.pg, 'GET', '/api/admin/reports')).s === 403);

  /* ===== regras ===== */
  for (const [n, t] of [['app', fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8')], ['termos.html', fs.readFileSync(path.join(ROOT, 'termos.html'), 'utf8')]]) {
    check(`regras (${n}): exame só com os dados cobertos`, t.includes('exame só com nome, data de nascimento e hospital cobertos') && !t.includes('nada de imagens de pacientes, exames'));
    check(`regras (${n}): linha sobre dados de paciente`, t.includes('<b>Viu dados de paciente?</b>'));
  }

  /* ===== celular ===== */
  const roda = async (W, H, tema) => {
    const t = `${W}x${H} ${tema}`, nomeCap = H === 844 ? `390-${tema}` : W === 360 ? `360-${tema}` : '';
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies(await A.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch { /* ok */ } }, tema);
    const pg = await c.newPage(); const av = []; pg.on('pageerror', (e) => av.push(e.message)); pg.on('dialog', (d) => { av.push('confirm: ' + d.message()); d.accept(); }); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    const shot = async (n) => { if (CAP && nomeCap) await pg.screenshot({ path: path.join(PREV, `${n}-${nomeCap}.png`) }); };
    const act = async (a, d = {}, ms = 900) => { await pg.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); (document.querySelector('#app') || document.body).appendChild(b); b.click(); b.remove(); }, { a, d }); await sleep(ms); };
    const abre = async () => { await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main')); await sleep(900); };
    const jan = () => pg.evaluate(() => { const d = document.querySelector('.reasonov:not([hidden]) .reasonbox'); if (!d) return null; const r = d.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + 20); return { t: d.innerText.replace(/\s+/g, ' ').trim(), topo: !!e && d.contains(e), fim: Math.round(innerHeight - r.bottom), dentro: r.top >= 0 && document.documentElement.scrollWidth <= innerWidth }; });
    const toca = async (sel, ms = 700) => { const p = await pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(ms); };
    await abre();

    /* POST */
    await act('new-post');
    check(`[${t}] post sem foto: sem aviso`, await pg.evaluate(() => { const e = document.getElementById('fotoAviso'); return !!e && e.hidden; }).catch(() => false));
    await pg.setInputFiles('#photoIn', F); await sleep(1200);
    let j = await jan();
    check(`[${t}] primeira foto: janelinha com o texto e "Entendi"`, !!j && j.t === AVISO + ' Entendi' && j.topo && j.fim === 0 && j.dentro, JSON.stringify(j));
    await shot('2-janelinha-primeira-vez');
    if (j) { if (tema === 'claro') await toca('.reasonbox [data-why="ok"]'); else { await pg.goBack(); await sleep(600); } }
    check(`[${t}] ${tema === 'claro' ? '"Entendi"' : 'voltar'} fecha só a janelinha: o post e a foto continuam`, !(await jan()) && await pg.evaluate(() => !!document.querySelector('form[data-form="post"] .fth')));
    const g = await pg.evaluate(() => { const e = document.getElementById('fotoAviso'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const a = e.getBoundingClientRect(), s = document.getElementById('fotoStrip').getBoundingClientRect(); return { t: e.innerText, d: Math.round(a.top - s.bottom), larg: a.left >= 0 && a.right <= innerWidth, h: a.height }; });
    check(`[${t}] aviso logo abaixo da foto do post`, !!g && limpo(g.t) === AVISO && g.d >= 0 && g.d <= 16 && g.larg && g.h > 20, JSON.stringify(g));
    await sleep(300); await shot('1-aviso-no-post');
    await pg.setInputFiles('#photoIn', F); await sleep(1000);
    check(`[${t}] segunda foto: a janelinha não volta`, !(await jan()));
    for (let i = 0; i < 2; i++) await pg.evaluate(() => { const b = document.querySelector('[data-action="foto-rm"]'); if (b) b.click(); });
    check(`[${t}] tirou as fotos: o aviso some`, await pg.evaluate(() => { const e = document.getElementById('fotoAviso'); return !!e && e.hidden; }));
    await pg.setInputFiles('#photoIn', F); await sleep(900); const tx = `Post com foto ${t} ${stamp}`; await pg.fill('form[data-form="post"] textarea[name=text]', tx);
    await pg.click('#postGo'); await pg.waitForFunction(() => !document.querySelector('form[data-form="post"]'), null, { timeout: 9000 }).catch(() => {});
    check(`[${t}] publica normalmente com a foto`, !!((await sql(`SELECT image FROM posts WHERE text = '${tx}'`))[0] || {}).image);

    /* STATUS */
    await abre(); await act('new-story', {}, 1200); await pg.setInputFiles('#snFile', F); await pg.waitForSelector('#sed', { timeout: 6000 }).catch(() => {}); await sleep(1000);
    check(`[${t}] status: a janelinha não repete`, !(await jan()));
    const s = await pg.evaluate(() => { const e = document.querySelector('#sed .examav'); if (!e) return null; const a = e.getBoundingClientRect(), p = document.getElementById('sedPalco').getBoundingClientRect(), b = document.querySelector('#sed .sed-base').getBoundingClientRect(); return { t: e.innerText, d: Math.round(a.top - p.bottom), base: Math.round(b.top - a.bottom), fim: Math.round(innerHeight - b.bottom), larg: a.left >= 0 && a.right <= innerWidth }; });
    check(`[${t}] status: aviso logo abaixo da foto, com o botão de publicar inteiro na tela`, !!s && limpo(s.t) === AVISO && s.d >= 0 && s.d <= 16 && s.base >= 4 && s.fim >= 4 && s.larg, JSON.stringify(s));
    await shot('3-aviso-no-status');
    if (H === 664) {
      const [r] = await Promise.all([pg.waitForResponse((x) => x.url().endsWith('/api/stories') && x.request().method() === 'POST', { timeout: 9000 }).catch(() => null), toca('[data-action="stedit-send"]', 2000)]);
      check(`[${t}] status publica normalmente`, !!r && r.ok() && !!JSON.parse(r.request().postData()).image);
      /* a janelinha também aparece quando a primeira foto é a do status */
      await pg.evaluate(() => Object.keys(localStorage).filter((x) => x.startsWith('unirad-exame-visto')).forEach((x) => localStorage.removeItem(x)));
      await abre(); await act('new-story', {}, 1200); await pg.setInputFiles('#snFile', F); await pg.waitForSelector('#sed', { timeout: 6000 }).catch(() => {}); await sleep(1000); j = await jan();
      check(`[${t}] primeira foto no status: janelinha por cima do editor`, !!j && j.t === AVISO + ' Entendi' && j.topo, JSON.stringify(j));
      if (j) await toca('.reasonbox [data-why="ok"]');
      check(`[${t}] "Entendi" volta para o editor`, !(await jan()) && !!(await pg.$('#sed [data-action="stedit-send"]')));
      await pg.goBack(); await sleep(700);
      check(`[${t}] depois, voltar sai do editor (um passo)`, !(await pg.$('#sed')) && !!(await pg.$('main,#snew')));
    }

    /* várias fotos (uma por uma e colagem): com o aviso, a última linha continua inteira na tela */
    for (const v of ['uma', 'col']) {
      await abre(); await act('new-story', {}, 1200); await pg.setInputFiles('#snFile', [F, { ...F, name: 'foto2.jpg' }, { ...F, name: 'foto3.jpg' }]); await sleep(800);
      await pg.evaluate((v) => document.querySelector(`[data-action="sn-esc"][data-v="${v}"]`).click(), v); await pg.waitForSelector('#sed .sed-base', { timeout: 9000 }).catch(() => {}); await sleep(1200);
      const m = await pg.evaluate(() => { const q = (x) => document.querySelector(x), e = q('#sed .examav'), b = q('#sed .sed-base'); return e && b && { d: Math.round(e.getBoundingClientRect().top - q('#sedPalco').getBoundingClientRect().bottom), fim: Math.round(innerHeight - b.getBoundingClientRect().bottom) }; });
      check(`[${t}] status com várias fotos (${v}): aviso embaixo da foto e tudo cabe`, !!m && m.d >= 0 && m.d <= 16 && m.fim >= 0, JSON.stringify(m));
    }

    /* DENUNCIAR POST E COMENTÁRIO */
    const alvo = await post(Au, `Post para denunciar ${t} ${stamp}`), cm = (await api(Au.pg, 'POST', `/api/posts/${alvo}/comments`, { text: `Comentário para denunciar ${t}`, anon: false })).d.id;
    await abre(); await act('menu-post', { id: alvo }, 900);
    const temMenu = await pg.$('[data-action="menu-report"]'); if (temMenu) await temMenu.evaluate((x) => x.click()); await sleep(900);
    j = await jan();
    check(`[${t}] denunciar post abre "Qual o motivo?" com "Dados de paciente"`, !!j && /^Qual o motivo\?/.test(j.t) && /Dados de paciente/.test(j.t) && j.topo && j.fim === 0, JSON.stringify(j));
    await shot('4-qual-o-motivo-no-post');
    if (j) { await pg.goBack(); await sleep(600); }
    check(`[${t}] voltar cancela: nada é denunciado e o app continua aberto`, !(await jan()) && !!(await pg.$('main')) && (await sql(`SELECT COUNT(*) AS n FROM reports WHERE post_id = '${alvo}'`))[0].n === 0);
    await act('menu-post', { id: alvo }, 900); await pg.evaluate(() => { const b = document.querySelector('[data-action="menu-report"]'); if (b) b.click(); }); await sleep(900);
    if (await jan()) await toca('.reasonbox [data-why="Dados de paciente"]', 1200);
    check(`[${t}] escolher o motivo envia a denúncia do post com ele`, (await sql(`SELECT COUNT(*) AS n FROM reports r JOIN msg_reports m ON m.message_id = 'motivo-post:' || r.post_id WHERE r.post_id = '${alvo}' AND m.handled = 1 AND m.text_snapshot = '[Motivo: Dados de paciente]'`))[0].n === 1 && /Denúncia enviada/.test(await pg.evaluate(() => document.body.innerText)));
    await act('open-comments', { id: alvo }, 1400); await act('menu-comment', { id: cm, pid: alvo }, 900); await pg.evaluate(() => { const b = document.querySelector('[data-action="menu-report"]'); if (b) b.click(); }); await sleep(900); j = await jan();
    if (j) await toca('.reasonbox [data-why="Dados de paciente"]', 1200);
    check(`[${t}] denunciar comentário: mesma janela, com o motivo`, !!j && /Dados de paciente/.test(j.t) && (await sql(`SELECT COUNT(*) AS n FROM msg_reports WHERE message_id = 'comentario:${cm}' AND handled = 0 AND text_snapshot LIKE '[Motivo: Dados de paciente]%'`))[0].n === 1, JSON.stringify(j));
    check(`[${t}] sem erro, sem pergunta do navegador`, av.length === 0, av.join(' | ')); await c.close();
  };
  const fila = []; for (const [W, H] of [[390, 844], [390, 664], [360, 640]]) fila.push(...['claro', 'escuro'].map((tema) => [W, H, tema]));
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) await roda(...fila.shift()); })); /* três celulares por vez */
  /* marca no Painel */
  if (CAP) for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); await c.addCookies(await Adm.c.cookies()); await c.addInitScript((t) => localStorage.setItem('unirad-tema', t), tema);
    const pg = await c.newPage(); await pg.route('**/api/admin/reports', async (r) => { const x = await r.fetch(), d = await x.json(); d.items = d.items.filter((i) => [pPac, pMais].includes(i.id)); r.fulfill({ response: x, json: d }); }); await pg.route('**/api/admin/msg-reports', async (r) => { const x = await r.fetch(), d = await x.json(); d.items = d.items.filter((i) => i.text.includes(`com dados ${stamp}`)); r.fulfill({ response: x, json: d }); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main')); await sleep(800);
    await pg.evaluate(() => { const go = (a, t) => { const b = document.createElement('button'); b.dataset.action = a; if (t) b.dataset.t = t; document.querySelector('#app').appendChild(b); b.click(); b.remove(); }; go('open-admin'); setTimeout(() => go('adm-go', 'mod'), 1200); }); await sleep(3000);
    await pg.screenshot({ path: path.join(PREV, `5-painel-dados-de-paciente-390-${tema}.png`) }); await c.close();
  }
  await (sql(`UPDATE users SET is_admin = 0 WHERE id = '${Adm.id}'`));
  await (sql(`UPDATE msg_reports SET handled = 1 WHERE reported_id = '${Au.id}'`));
  console.log(`\n${ok} OK, ${fail} falhas`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
