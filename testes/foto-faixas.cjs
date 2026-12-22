/* Foto de perfil com faixas lisas nos lados (dez/2026). Caso real: a foto do André é uma foto em pé dentro de um quadrado
   branco; no círculo, o branco some no fundo e sobra uma tira estreita.
   Confere, no celular (claro e escuro) e no computador:
   1) foto em pé com faixas brancas nos lados e foto deitada com faixas pretas em cima e embaixo: no "Novo cadastro" o
      círculo mostra só a foto do meio, cortada em quadrado no centro (sem faixa nas bordas); vale também no Perfil;
   2) foto normal e foto com parede branca só de um lado: não mudam (mesmo endereço da foto);
   3) foto nova enviada pelo app com faixas: sai sem as faixas (o arquivo guardado já vem cortado);
   4) sw.js v208 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/foto-faixas.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const FOTO = process.env.FOTO_REAL || ''; /* opcional: caminho de uma foto real para testar no lugar da réplica */

(async () => {
  check('sw.js v208 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 208);
  try { sql('DELETE FROM pw_log'); } catch { /* sem limite para zerar */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  /* desenha a foto no navegador e devolve em base64 (jpeg). tipo: emPe (faixas brancas nos lados), deitada (faixas pretas em cima e embaixo),
     normal (sem faixas) e parede (branco liso só do lado esquerdo) */
  const desenha = (pg, tipo) => pg.evaluate(async (tipo) => {
    const W = 512, c = document.createElement('canvas'); c.width = W; c.height = W; const x = c.getContext('2d');
    const foto = (x0, y0, w, h) => { const g = x.createLinearGradient(x0, y0, x0 + w, y0 + h); g.addColorStop(0, '#c9b8a6'); g.addColorStop(0.5, '#7d8fb3'); g.addColorStop(1, '#2c3e66'); x.fillStyle = g; x.fillRect(x0, y0, w, h);
      for (let i = 0; i < 2500; i++) { x.fillStyle = `rgb(${(i * 37) % 255},${(i * 91) % 255},${(i * 53) % 255})`; x.fillRect(x0 + ((i * 7919) % w), y0 + ((i * 104729) % h), 3, 3); } };
    if (tipo === 'emPe') { x.fillStyle = '#fff'; x.fillRect(0, 0, W, W); foto(142, 0, 228, W); }
    else if (tipo === 'deitada') { x.fillStyle = '#000'; x.fillRect(0, 0, W, W); foto(0, 118, W, 276); }
    else if (tipo === 'parede') { foto(0, 0, W, W); x.fillStyle = '#fff'; x.fillRect(0, 0, 130, W); }
    else foto(0, 0, W, W);
    return c.toDataURL('image/jpeg', 0.92).split(',')[1];
  }, tipo);
  const envia = (pg, b64) => pg.evaluate(async (b64) => { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const b = new Blob([u8], { type: 'image/jpeg' }); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, b64);
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `ff${k++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const F = await conta('Fundador Fotos');
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  rows(`UPDATE notifications SET read = 1 WHERE user_id = '${F.me.id}'`);
  /* fotos enviadas direto (como as que já estão guardadas), sem passar pelo corte do app */
  const casos = [['André Em Pé', FOTO ? 'real' : 'emPe', true], ['Dora Deitada', 'deitada', true], ['Nina Normal', 'normal', false], ['Paulo Parede', 'parede', false]];
  const U = {};
  for (const [nome, tipo] of casos) {
    const u = await conta(nome); const b64 = tipo === 'real' ? fs.readFileSync(FOTO).toString('base64') : await desenha(u.pg, tipo);
    const key = await envia(u.pg, b64); await api(u.pg, 'PATCH', '/api/me', { avatar: key }); U[nome] = { ...u, key };
  }
  check('dados prontos', Object.values(U).every((u) => !!u.key), JSON.stringify(Object.fromEntries(Object.entries(U).map(([n, u]) => [n, u.key]))));

  const abre = async (st, tema, vista) => {
    const c = await br.newContext({ ...vista, serviceWorkers: 'block', storageState: st });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, tema);
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    return { c, pg, errs };
  };
  /* foto que está no círculo: endereço, formato e se as bordas (esquerda, direita, cima, baixo) são faixa lisa */
  const olha = (pg, sel) => pg.evaluate(async (sel) => {
    const i = document.querySelector(sel); if (!i) return null;
    if (!i.complete) await new Promise((r) => { i.onload = r; i.onerror = r; setTimeout(r, 3000); });
    const w = i.naturalWidth, h = i.naturalHeight, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, px = (a, b) => { const j = (b * w + a) * 4; return [d[j], d[j + 1], d[j + 2]]; };
    const lisa = (pts) => { const r = pts[0]; return pts.every((p) => Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]) + Math.abs(p[2] - r[2]) < 30); };
    const col = (a) => Array.from({ length: 20 }, (_, n) => px(a, Math.floor((n + 0.5) * h / 20))), row = (b) => Array.from({ length: 20 }, (_, n) => px(Math.floor((n + 0.5) * w / 20), b));
    const r = i.getBoundingClientRect();
    return { blob: i.src.startsWith('blob:'), w, h, caixa: `${Math.round(r.width)}x${Math.round(r.height)}`, raio: getComputedStyle(i).borderRadius,
      faixa: { esq: lisa(col(1)), dir: lisa(col(w - 2)), cima: lisa(row(1)), baixo: lisa(row(h - 2)) } };
  }, sel);
  for (const [onde, vista, tema] of [['celular', devices['iPhone 13'], 'claro'], ['celular', devices['iPhone 13'], 'escuro'], ['computador', { viewport: { width: 1280, height: 860 } }, 'claro']]) {
    const rot = `${onde} ${tema}`;
    const X = await abre(await F.c.storageState(), tema, vista);
    await X.pg.locator('[data-action="open-notifs"]:visible').first().click(); await sleep(2500);
    for (const [nome, , muda] of casos) {
      const sel = `img.avatar[data-k="${U[nome].key}"]`;
      const r = await olha(X.pg, '#gsheet ' + sel);
      const semFaixa = r && !r.faixa.esq && !r.faixa.dir && !r.faixa.cima && !r.faixa.baixo;
      if (muda) check(`${rot}: "Novo cadastro: ${nome}" — só a foto do meio, quadrada, sem faixa nas bordas, no círculo de 44 px`, !!r && r.blob && r.w === r.h && semFaixa && r.caixa === '44x44' && r.raio === '50%', JSON.stringify(r));
      else check(`${rot}: "Novo cadastro: ${nome}" — foto ${nome.includes('Parede') ? 'com parede branca de um lado' : 'normal'} não muda`, !!r && !r.blob && r.caixa === '44x44', JSON.stringify(r));
    }
    check(`${rot}: sem erro de JS`, X.errs.length === 0, X.errs.join(' | '));
    await X.c.close();
  }
  /* no Perfil da própria pessoa também */
  {
    const X = await abre(await U['André Em Pé'].c.storageState(), 'claro', devices['iPhone 13']);
    await X.pg.locator('.nav [data-action="tab"][data-t="perfil"]').click(); await sleep(2000);
    const r = await olha(X.pg, 'main.prof img.avatar');
    check('celular, Perfil do André: foto sem as faixas também no Perfil', !!r && r.blob && r.w === r.h && !r.faixa.esq && !r.faixa.dir, JSON.stringify(r));
    check('celular, Perfil do André: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
    await X.c.close();
  }
  /* foto nova pelo app (Perfil > câmera): as faixas saem antes de enviar */
  {
    const E = await conta('Eva Envio');
    const X = await abre(await E.c.storageState(), 'claro', devices['iPhone 13']);
    await X.pg.locator('.nav [data-action="tab"][data-t="perfil"]').click(); await sleep(1500);
    const b64 = FOTO ? fs.readFileSync(FOTO).toString('base64') : await desenha(X.pg, 'emPe');
    await X.pg.setInputFiles('#avatarIn', { name: 'foto.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') }); await sleep(3500);
    const key = (await api(X.pg, 'GET', '/api/me')).d.user.avatar;
    const r = key ? await X.pg.evaluate(async (k) => { const i = new Image(); i.src = '/api/img/' + encodeURIComponent(k); await i.decode(); return { w: i.naturalWidth, h: i.naturalHeight }; }, key) : null;
    check('foto nova com faixas: o arquivo enviado já vem só com a foto do meio (mais estreito que alto)', !!r && r.w < r.h * 0.6, JSON.stringify({ key, ...r }));
    check('foto nova: sem erro de JS', X.errs.length === 0, X.errs.join(' | '));
    await X.c.close();
  }

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
