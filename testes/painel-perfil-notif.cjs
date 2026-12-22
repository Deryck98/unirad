/* Perfil e notificações (dez/2026): decisões do fundador.
   1) Atalho "Painel do fundador" no topo da aba Perfil (canto da capa), também no Perfil do UniRad (modo UniRad).
      Abre o Painel direto. Só o fundador vê; a pessoa comum não vê nenhum botão de Painel (celular e computador).
      O "Painel do fundador" de Configurações continua.
   2) Foto no aviso "Novo cadastro": imagem em pé ou deitada aparece num círculo de 44 px, com corte no centro.
   3) Aba UniRad: cada comentário aparece uma vez só (o que já está num aviso sai de "Últimos comentários").
   4) Aba UniRad: a miniatura do mesmo post é igual nas duas listas (logo do UniRad sem foto; a foto do post com foto).
   5) sw.js v207 ou mais nova; sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/painel-perfil-notif.cjs */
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

(async () => {
  check('sw.js v207 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 207);
  try { sql('DELETE FROM pw_log'); } catch { /* sem limite para zerar */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  /* foto de w x h feita no navegador, enviada como a do app */
  const foto = (pg, w, h) => pg.evaluate(async ({ w, h }) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = '#1f7a45'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4b400'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, 7); x.fill();
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key;
  }, { w, h });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `pp${k++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  /* o fundador entra antes, para receber os avisos de "Novo cadastro" */
  const F = await conta('Fundador Painel');
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  rows(`UPDATE notifications SET read = 1 WHERE user_id = '${F.me.id}'`);
  const A = await conta('André Barros Teodoro'), C = await conta('Carla Deitada'), M = await conta('Marina Comum');
  const ka = await foto(A.pg, 300, 600), kc = await foto(C.pg, 600, 300);
  await api(A.pg, 'PATCH', '/api/me', { avatar: ka }); await api(C.pg, 'PATCH', '/api/me', { avatar: kc });
  /* caixa do UniRad: começa vazia; um post do UniRad sem foto e um com foto */
  rows(`DELETE FROM notifications WHERE user_id = 'unirad'`);
  const kp = await foto(F.pg, 800, 600);
  const p1 = (await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Confira a sua região do CRTR! ${tag}` })).d;
  const p2 = (await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, official: true, text: `Foto da assembleia ${tag}`, image: kp })).d;
  const cm = async (u, pid, text) => (await api(u.pg, 'POST', `/api/posts/${pid}/comments`, { text, anon: false })).d;
  /* comentário de antes da caixa existir (sem aviso): continua só em "Últimos comentários" */
  await cm(M, p1.id, `Comentário antigo sem aviso ${tag}`); rows(`DELETE FROM notifications WHERE user_id = 'unirad'`);
  /* dois comentários no mesmo post viram um aviso só (mostra o último); o primeiro continua em "Últimos comentários" */
  await cm(M, p1.id, `Primeiro do grupo ${tag}`); await cm(C, p1.id, `Último do grupo ${tag}`);
  await cm(A, p2.id, `Obrigado, ajudou muito ${tag}`);
  const TXT = [`Comentário antigo sem aviso ${tag}`, `Primeiro do grupo ${tag}`, `Último do grupo ${tag}`, `Obrigado, ajudou muito ${tag}`];
  check('dados prontos', !!(ka && kc && kp && p1 && p1.id && p2 && p2.id), JSON.stringify({ ka, kc, kp }));

  const abre = async (st, tema, vista, on) => {
    const c = await br.newContext({ ...vista, serviceWorkers: 'block', storageState: st });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, tema);
    if (on) await c.addInitScript(() => sessionStorage.setItem('unirad-atuar', '1'));
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/'); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(1500);
    return { c, pg, errs };
  };
  const perfil = async (pg) => { await pg.locator('.nav [data-action="tab"][data-t="perfil"]').click(); await sleep(1500); };
  /* botões de Painel visíveis na aba Perfil e onde fica o atalho */
  const painel = (pg) => pg.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    const b = document.querySelector('main.prof .pfnd'), cv = document.querySelector('main.prof .pcover');
    const r = b && b.getBoundingClientRect(), rc = cv && cv.getBoundingClientRect();
    return { atalho: !!(b && vis(b)), texto: b ? b.textContent.trim() : '', naCapa: !!(r && rc && r.top >= rc.top && r.bottom <= rc.bottom && r.right <= rc.right && r.left >= rc.left), toque: r ? Math.round(r.height) : 0,
      cor: b ? getComputedStyle(b).color : '', visiveis: [...document.querySelectorAll('main [data-action="open-admin"], .top [data-action="open-admin"]')].filter(vis).length,
      config: [...document.querySelectorAll('main.prof .list [data-action="open-admin"]')].map((x) => x.textContent.trim()) };
  });
  const tituloSheet = (pg) => pg.evaluate(() => { const s = document.querySelector('.sheet'); return s ? s.textContent.trim().slice(0, 40) : ''; });

  /* ---- 1) atalho do Painel no Perfil ---- */
  const iphone = devices['iPhone 13'];
  const stF = await F.c.storageState(), stM = await M.c.storageState();
  for (const tema of ['claro', 'escuro']) {
    let X = await abre(stF, tema, iphone); await perfil(X.pg); let p = await painel(X.pg);
    check(`celular ${tema}, fundador: atalho "Painel do fundador" no canto da capa do Perfil`, p.atalho && p.texto === 'Painel do fundador' && p.naCapa && p.toque >= 36, JSON.stringify(p));
    check(`celular ${tema}, fundador: "Painel do fundador" de Configurações continua`, JSON.stringify(p.config) === JSON.stringify(['Painel do fundador']), JSON.stringify(p.config));
    if (p.atalho) { await X.pg.locator('main.prof .pfnd').tap(); await sleep(1500); }
    check(`celular ${tema}, fundador: o atalho abre o Painel direto`, /^Painel do fundador/.test(await tituloSheet(X.pg)), await tituloSheet(X.pg));
    check(`celular ${tema}, fundador: sem erro de JS`, X.errs.length === 0, X.errs.join(' | ')); await X.c.close();

    X = await abre(stM, tema, iphone); await perfil(X.pg); p = await painel(X.pg);
    check(`celular ${tema}, pessoa comum: nenhum botão de Painel no Perfil (nem atalho, nem em Configurações)`, !p.atalho && p.visiveis === 0 && p.config.length === 0 && !(await X.pg.$('.pfnd')), JSON.stringify(p));
    check(`celular ${tema}, pessoa comum: sem erro de JS`, X.errs.length === 0, X.errs.join(' | ')); await X.c.close();
  }
  /* modo UniRad (Perfil do UniRad) */
  await api(F.pg, 'POST', '/api/ofc/unlock', { password: 'senha12345' });
  const stF2 = await F.c.storageState();
  {
    const X = await abre(stF2, 'claro', iphone, true); await perfil(X.pg); const p = await painel(X.pg);
    const ofc = await X.pg.evaluate(() => !!document.querySelector('main.prof.ofcprof'));
    check('celular, modo UniRad: atalho "Painel do fundador" no Perfil do UniRad', ofc && p.atalho && p.naCapa, JSON.stringify({ ofc, ...p }));
    if (p.atalho) { await X.pg.locator('main.prof .pfnd').tap(); await sleep(1500); }
    check('celular, modo UniRad: o atalho abre o Painel', /^Painel do fundador/.test(await tituloSheet(X.pg)), await tituloSheet(X.pg));
    check('celular, modo UniRad: sem erro de JS', X.errs.length === 0, X.errs.join(' | ')); await X.c.close();
  }
  /* computador */
  for (const [quem, st, fund] of [['fundador', stF, true], ['pessoa comum', stM, false]]) {
    const X = await abre(st, 'claro', { viewport: { width: 1280, height: 860 } }); await perfil(X.pg); const p = await painel(X.pg);
    check(`computador, ${quem}: atalho do Painel no Perfil ${fund ? 'aparece' : 'não aparece'}`, fund ? p.atalho && p.naCapa : !p.atalho && p.visiveis === 0 && p.config.length === 0, JSON.stringify(p));
    check(`computador, ${quem}: sem erro de JS`, X.errs.length === 0, X.errs.join(' | ')); await X.c.close();
  }

  /* ---- 2, 3 e 4) notificações ---- */
  for (const tema of ['claro', 'escuro']) for (const [onde, vista] of [['celular', iphone], ['computador', { viewport: { width: 1280, height: 860 } }]]) {
    const rot = `${onde} ${tema}`;
    const X = await abre(stF, tema, vista);
    await X.pg.locator('[data-action="open-notifs"]:visible').first().click(); await sleep(1800);
    const fotos = await X.pg.evaluate((tag) => [...document.querySelectorAll('.nrow')].filter((r) => r.textContent.includes('Novo cadastro') && r.textContent.includes(tag)).map((r) => {
      const i = r.querySelector('.nav2 img.avatar'); if (!i) return { nome: r.textContent.trim().slice(0, 40), img: false };
      const s = i.getBoundingClientRect(), cs = getComputedStyle(i), b = i.parentElement.getBoundingClientRect();
      return { nome: r.textContent.trim().slice(15, 40), img: true, w: s.width, h: s.height, nat: `${i.naturalWidth}x${i.naturalHeight}`, fit: cs.objectFit, pos: cs.objectPosition, raio: cs.borderRadius, centro: Math.abs(s.left + s.width / 2 - (b.left + b.width / 2)) < 0.6 && Math.abs(s.top + s.height / 2 - (b.top + b.height / 2)) < 0.6 };
    }), tag);
    for (const nome of ['André', 'Carla']) {
      const f = fotos.find((x) => x.nome.includes(nome)) || {};
      check(`${rot}: "Novo cadastro: ${nome}…" — foto ${nome === 'André' ? 'em pé' : 'deitada'} redonda, 44 px, corte no centro`, f.img && f.w === 44 && f.h === 44 && f.fit === 'cover' && f.pos === '50% 50%' && f.raio === '50%' && f.centro && f.nat !== '0x0', JSON.stringify(f));
    }
    await X.pg.locator('[data-action="nbox"][data-v="unirad"]').click(); await sleep(1800);
    const cx = await X.pg.evaluate((TXT) => {
      const hs = [...document.querySelectorAll('#gsheet .ngrp')], ult = hs.find((h) => /Últimos comentários/.test(h.textContent));
      const lista = (r) => { let e = r, depois = false; for (const h of hs) if (ult && h === ult && (h.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING)) depois = true; return depois ? 'ultimos' : 'avisos'; };
      const all = [...document.querySelectorAll('#gsheet .nrow')];
      const thumb = (r) => { const t = r.querySelector('.nthumb'); if (!t) return 'nada'; const im = t.querySelector('img'); return im ? 'foto:' + im.getAttribute('src') : t.querySelector('svg') ? 'logo' : 'texto:' + t.textContent.trim(); };
      return TXT.map((x) => { const rs = all.filter((r) => r.textContent.includes(x)); return { x: x.slice(0, 22), n: rs.length, onde: rs.map(lista), thumbs: rs.map(thumb) }; });
    }, TXT);
    const by = (s) => cx.find((c) => c.x.startsWith(s.slice(0, 22))) || {};
    check(`${rot}: aba UniRad — cada comentário aparece uma vez só`, cx.every((c) => c.n === 1), JSON.stringify(cx));
    check(`${rot}: aba UniRad — comentário com aviso fica no aviso; sem aviso, em "Últimos comentários"`, by('Obrigado, ajudou muito').onde + '' === 'avisos' && by('Último do grupo').onde + '' === 'avisos' && by('Primeiro do grupo').onde + '' === 'ultimos' && by('Comentário antigo sem aviso').onde + '' === 'ultimos', JSON.stringify(cx.map((c) => [c.x, c.onde])));
    check(`${rot}: aba UniRad — post do UniRad sem foto: logo do UniRad nas duas listas`, ['Primeiro do grupo', 'Último do grupo', 'Comentário antigo sem aviso'].every((s) => by(s).thumbs + '' === 'logo'), JSON.stringify(cx.map((c) => [c.x, c.thumbs])));
    check(`${rot}: aba UniRad — post do UniRad com foto: a foto do post`, /^foto:\/api\/img\//.test(by('Obrigado, ajudou muito').thumbs + ''), JSON.stringify(by('Obrigado, ajudou muito')));
    check(`${rot}: sem erro de JS`, X.errs.length === 0, X.errs.join(' | ')); await X.c.close();
  }
  /* miniatura do mesmo post com foto nas duas listas: o aviso lido some depois de 40 mais novos; aqui basta apagar o aviso */
  rows(`DELETE FROM notifications WHERE user_id = 'unirad' AND snippet LIKE 'Obrigado, ajudou muito%'`);
  {
    const X = await abre(stF, 'claro', iphone);
    await X.pg.locator('[data-action="open-notifs"]:visible').first().click(); await sleep(1500);
    await X.pg.locator('[data-action="nbox"][data-v="unirad"]').click(); await sleep(1800);
    const t = await X.pg.evaluate((s) => { const r = [...document.querySelectorAll('#gsheet .nrow')].filter((x) => x.textContent.includes(s)); const im = r[0] && r[0].querySelector('.nthumb img'); return { n: r.length, src: im ? im.getAttribute('src') : null }; }, `Obrigado, ajudou muito ${tag}`);
    check('celular: comentário sem aviso, em "Últimos comentários", mostra a mesma foto do post', t.n === 1 && /^\/api\/img\//.test(t.src || '') && t.src.includes(kp), JSON.stringify(t));
    await X.c.close();
  }

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
