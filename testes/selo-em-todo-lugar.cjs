/* Selo sempre visível ao lado do nome, em todo lugar (pedido de 22/12/2026):
   azul = verificado; verde = plano ou Cortesia (no lugar do azul); amarelo = estudante; anônimo = nenhum selo, nunca.
   Lugares conferidos (toque de dedo simulado): cabeçalho do post e legenda no feed, post aberto, busca (Contas), perfil (título),
   seguidores, comentários e respostas, quem deu raio, avisos do sino, lista de conversas e cabeçalho do chat,
   cabeçalho do status e comentários do status. Nome longo em 360 px: corta e o selo fica inteiro.
   Tocar no selo verde mostra a explicação que já existia e não abre o perfil.
   Telas 390x844 e 360x780, claro e escuro. Contas e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/selo-em-todo-lugar.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'selo-em-todo-lugar'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const R = 2 + (Math.floor(stamp / 8) % 8);
  const suf = 'K' + [...(stamp % 456976).toString(26).padStart(4, '0')].map((ch) => String.fromCharCode(97 + parseInt(ch, 26))).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  let n = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { limpa(); const rs = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `se${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: R, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (rs.s === 201) break; console.log('SIGNUP', rs.s, JSON.stringify(rs.d)); }
    return { c, pg, nome, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const foto = (pg, cor) => pg.evaluate(async (cor) => { const c = document.createElement('canvas'); c.width = 800; c.height = 800; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, 800, 800); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch('/api/upload?w=800&h=800', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, cor);
  const EU = await conta(`Leitora Selo ${suf}`);
  const AZ = await conta(`Azul Inventada Com Nome Bem Comprido Pitombeira ${suf}`);
  const VD = await conta(`Verde Inventado ${suf}`);
  const AM = await conta(`Amarela Estudante ${suf}`);
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${AZ.me.id}', '${VD.me.id}')`);
  sql(`UPDATE users SET cortesia = 2 WHERE id = '${VD.me.id}'`);
  sql(`UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${AM.me.id}'`);
  const TODOS = [AZ, VD, AM];
  const post = async (P, b) => { limpa(); const r = await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, ...b }); return r.d && r.d.id; };
  const ids = {};
  ids.eu = await post(EU, { text: `Post da leitora ${suf}`, image: await foto(EU.pg, '#3a6ea5') });
  ids.anon = await post(AZ, { text: `Post anônimo ${suf}`, anon: true, image: await foto(AZ.pg, '#7a3aa5') });
  for (const [P, cor] of [[AM, '#a5843a'], [VD, '#3aa56e'], [AZ, '#a53a3a']]) ids[P === AZ ? 'az' : P === VD ? 'vd' : 'am'] = await post(P, { text: `Legenda de ${P.nome}`, image: await foto(P.pg, cor) });
  const cAz = {};
  for (const P of TODOS) { limpa(); const r = await api(P.pg, 'POST', `/api/posts/${ids.eu}/comments`, { text: `Comentário de ${P.nome.split(' ')[0]}`, anon: false }); if (P === AZ) Object.assign(cAz, r.d || {}); }
  limpa(); await api(AZ.pg, 'POST', `/api/posts/${ids.eu}/comments`, { text: `Comentário anônimo ${suf}`, anon: true });
  const cid = cAz.id || (cAz.comment && cAz.comment.id);
  for (const P of [VD, AM]) { limpa(); await api(P.pg, 'POST', `/api/posts/${ids.eu}/comments`, { text: `Resposta de ${P.nome.split(' ')[0]}`, anon: false, parent: cid }); }
  for (const P of TODOS) { limpa(); await api(P.pg, 'POST', `/api/posts/${ids.eu}/like`); limpa(); await api(P.pg, 'POST', `/api/users/${EU.me.id}/follow`); limpa(); await api(EU.pg, 'POST', `/api/users/${P.me.id}/follow`); }
  limpa(); const sEu = (await api(EU.pg, 'POST', '/api/stories', { text: `Status da leitora ${suf}`, bg: 1 })).d.id;
  for (const P of TODOS) { limpa(); await api(P.pg, 'POST', `/api/stories/${sEu}/comments`, { text: `Oi de ${P.nome.split(' ')[0]}` }); }
  for (const P of TODOS) { limpa(); await api(P.pg, 'POST', '/api/stories', { text: `Status de ${P.nome.split(' ')[0]} ${suf}`, bg: 2 }); }
  for (const P of TODOS) { limpa(); const ch = await api(P.pg, 'POST', '/api/chats', { userId: EU.me.id }); limpa(); await api(P.pg, 'POST', `/api/chats/${ch.d.id}/messages`, { text: `Mensagem de ${P.nome.split(' ')[0]}` }); }
  sql(`UPDATE posts SET created_at = created_at - ${5 * 365} * 86400000 WHERE id NOT IN (${Object.values(ids).map((x) => `'${x}'`).join(',')}) AND created_at > ${Date.now() - 3 * 365 * 864e5}`);
  const ck = await EU.c.cookies();
  if (CAP) fs.mkdirSync(DIR, { recursive: true });
  const ESP = [[AZ, 'azul'], [VD, 'verde'], [AM, 'amarelo']];

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (const [W, H, tema] of TELAS) {
    const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const shot = async (nome) => { if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `${nome}-${tema}.png`) }); };
    const inicio = async () => { await pg.goto(B + '/'); await pg.waitForFunction((id) => !document.querySelector('.splash') && document.querySelector(`main.feed article.post[data-pid="${id}"]`), ids.eu, { timeout: 25000 }); await sleep(900); };
    const toque = async (sel) => { const el = await pg.locator(sel).locator('visible=true').first().elementHandle({ timeout: 8000 }); await el.scrollIntoViewIfNeeded(); await sleep(250); const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(1100); };
    /* que selo aparece na linha (rowSel) que tem o nome; e se o selo está inteiro dentro da tela e da linha */
    const selos = (rowSel, nomes) => pg.evaluate(({ rowSel, nomes }) => nomes.map((nm) => {
      const r = [...document.querySelectorAll(rowSel)].filter((e) => e.getClientRects().length).find((e) => e.textContent.includes(nm));
      if (!r) return 'sem linha';
      /* o selo que vem logo depois do nome (num aviso agrupado "A e B deram raio" há um selo por nome) */
      const els = [...r.querySelectorAll('*')].filter((e) => e.textContent.includes(nm) && ![...e.children].some((f) => f.textContent.includes(nm)));
      const alvo = els[0] || r; const b = [...r.querySelectorAll('.vchk, .ochk, .schk')].find((x) => alvo.contains(x) || (alvo.compareDocumentPosition(x) & 4)); if (!b) return 'nenhum';
      const k = b.classList.contains('vchk') ? 'azul' : b.classList.contains('ochk') ? 'verde' : 'amarelo';
      const bb = b.getBoundingClientRect(), rr = r.getBoundingClientRect();
      const inteiro = bb.width >= 10 && bb.left >= Math.max(rr.left, 0) - 1 && bb.right <= Math.min(rr.right, innerWidth) + 1;
      return inteiro ? k : k + ' cortado';
    }), { rowSel, nomes });
    const confere = async (onde, rowSel, lista = ESP) => {
      const got = await selos(rowSel, lista.map(([P]) => P.nome));
      check(`${tag}: ${onde}: azul, verde e amarelo certos e inteiros`, lista.every(([, k], i) => got[i] === k), JSON.stringify(got));
    };
    try {
      await inicio();
      /* 1. cabeçalho do post e legenda no feed; anônimo sem selo */
      const cab = await pg.evaluate(({ ids, nomes }) => [['az', 0], ['vd', 1], ['am', 2]].map(([k, i]) => { const a = document.querySelector(`main.feed article.post[data-pid="${ids[k]}"]`); if (!a) return 'sem post'; const f = (s) => { const e = a.querySelector(s); const b = e && e.querySelector('.vchk, .ochk, .schk'); return !b ? 'nenhum' : b.classList.contains('vchk') ? 'azul' : b.classList.contains('ochk') ? 'verde' : 'amarelo'; }; return f('.phead') + '/' + f('.legnome'); }), { ids, nomes: [] });
      check(`${tag}: cabeçalho do post e nome na legenda: azul, verde e amarelo`, cab.join() === 'azul/azul,verde/verde,amarelo/amarelo', JSON.stringify(cab));
      const an = await pg.evaluate((id) => { const a = document.querySelector(`main.feed article.post[data-pid="${id}"]`); return a ? a.querySelectorAll('.vchk, .ochk, .schk').length : -1; }, ids.anon);
      check(`${tag}: post anônimo: nenhum selo`, an === 0, String(an));
      const lg = await pg.evaluate((id) => { const a = document.querySelector(`main.feed article.post[data-pid="${id}"]`), b = a.querySelector('.phead .vchk'), h = a.querySelector('.phead'); const bb = b.getBoundingClientRect(), hh = h.getBoundingClientRect(); return { inteiro: bb.width >= 10 && bb.right <= Math.min(hh.right, innerWidth) + 1 }; }, ids.az);
      check(`${tag}: nome longo no cabeçalho: selo inteiro`, lg.inteiro, JSON.stringify(lg));
      await pg.evaluate((id) => document.querySelector(`main.feed article.post[data-pid="${id}"]`).scrollIntoView({ block: 'center' }), ids.az); await sleep(700); await shot('4-cabecalho-do-post');
      /* 2. comentários e respostas (folha de comentários), comentário anônimo sem selo */
      await toque(`main.feed article.post[data-pid="${ids.eu}"] [data-action="open-comments"]`); await sleep(800);
      await confere('comentários', '.cmt:not(.rep)');
      await toque('[data-action="toggle-replies"]'); await sleep(600);
      await confere('respostas', '.cmt.rep', [[VD, 'verde'], [AM, 'amarelo']]);
      const anc = await pg.evaluate((t) => { const r = [...document.querySelectorAll('.cmt')].find((e) => e.textContent.includes(t)); return r ? r.querySelectorAll('.vchk, .ochk, .schk').length : -1; }, `Comentário anônimo ${suf}`);
      check(`${tag}: comentário anônimo: nenhum selo`, anc === 0, String(anc));
      await shot('3-comentario-e-resposta');
      /* tocar no selo verde: mostra a explicação, não abre o perfil */
      const sb = await pg.evaluate((nm) => { const r = [...document.querySelectorAll('.cmt:not(.rep)')].find((e) => e.textContent.includes(nm)); const b = r && r.querySelector('.ochk'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, VD.nome);
      if (sb) { await sleep(300); const s2 = await pg.evaluate((nm) => { const r = [...document.querySelectorAll('.cmt:not(.rep)')].find((e) => e.textContent.includes(nm)); const q = r.querySelector('.ochk').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; }, VD.nome); await pg.touchscreen.tap(s2.x, s2.y); await sleep(900); }
      const tq = await pg.evaluate((nm) => ({ toast: [...document.querySelectorAll('.toast, [role="status"], .snack')].map((e) => e.textContent).join(' '), perfil: [...document.querySelectorAll('#gsheet h3')].some((h) => h.textContent.includes(nm)) }), VD.nome);
      check(`${tag}: tocar no selo verde mostra a explicação e não abre o perfil`, !!sb && /verificado/i.test(tq.toast) && !tq.perfil, JSON.stringify(tq));
      /* 3. quem deu raio */
      await inicio(); await toque(`main.feed article.post[data-pid="${ids.eu}"] [data-action="likers"]`); await sleep(900);
      await confere('quem deu raio', '.frow'); await shot('6-quem-deu-raio');
      /* 4. avisos do sino */
      await inicio(); await toque('[data-action="open-notifs"]'); await sleep(1200);
      const sino = await selos('.nrow', TODOS.map((P) => P.nome));
      check(`${tag}: avisos do sino: selo certo de quem agiu`, sino.filter((x) => x !== 'sem linha').length >= 1 && sino.every((x, i) => x === 'sem linha' || x === ESP[i][1]), JSON.stringify(sino));
      await shot('7-aviso-do-sino');
      /* 5. busca (Contas) */
      await inicio(); await toque('[data-action="open-search"]'); await pg.fill('#srq', suf); await sleep(1800);
      await confere('busca', '#srres .srp, #srres button, #srres li, .srp'); await shot('1-busca');
      /* 6. perfil (título) e seguidores */
      await inicio(); await toque(`main.feed article.post[data-pid="${ids.vd}"] .phead .linkname`); await sleep(1200);
      const ti = await selos('#gsheet .row.between', [VD.nome]);
      check(`${tag}: perfil: título com o selo`, ti[0] === 'verde', JSON.stringify(ti)); await shot('2-perfil');
      await inicio(); await toque(`main.feed article.post[data-pid="${ids.az}"] .phead .linkname`); await sleep(1200);
      const ti2 = await selos('#gsheet .row.between', [AZ.nome]);
      check(`${tag}: perfil com nome longo: título corta e o selo fica inteiro`, ti2[0] === 'azul', JSON.stringify(ti2));
      await pg.evaluate((id) => { location.hash = ''; }, 0);
      await inicio(); await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'u-list'; b.dataset.id = id; b.dataset.t = 'followers'; b.id = 'abreSeg'; b.style.cssText = 'position:fixed;left:0;top:200px;width:60px;height:60px;z-index:9999'; document.body.appendChild(b); }, EU.me.id);
      await toque('#abreSeg'); await sleep(1200); await confere('seguidores', '.frow');
      /* 7. conversas e cabeçalho do chat */
      await inicio(); await toque('[data-action="open-inbox"]'); await sleep(1500);
      await confere('lista de conversas', '.chrow'); await shot('5-lista-de-conversas');
      await toque(`.chrow:has-text("${VD.nome}")`).catch(() => {}); await sleep(1200);
      const chh = await selos('.chwt', [VD.nome]);
      check(`${tag}: cabeçalho do chat: selo`, chh[0] === 'verde', JSON.stringify(chh));
      /* 8. status: cabeçalho e comentários */
      await inicio(); await toque(`[data-action="st-open"][aria-label="Status de ${AZ.nome}"]`).catch(() => {}); await sleep(1200);
      const sth = await selos('#stv .sthd, #stv [class*="sth"]', [AZ.nome]);
      check(`${tag}: cabeçalho do status: selo inteiro com nome longo`, sth[0] === 'azul', JSON.stringify(sth));
      await inicio();
      await pg.evaluate(() => { const b = [...document.querySelectorAll('[data-action="st-open"]')][0]; b.id = 'meuSt'; }); await toque('#meuSt'); await sleep(1500);
      await confere('comentários do status', '#stv .stcb');
    } catch (e) { check(`${tag}: tela`, false, e.message.split('\n')[0]); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
  }
  for (const P of [EU, ...TODOS]) await P.c.close();
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
