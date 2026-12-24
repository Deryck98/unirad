/* Visual (pedido de 22/12/2026), só celular (até 1023 px):
   1) PERFIL: capa mais alta com a foto sobreposta; nome com selo; bio cortada em 3 linhas com "mais" (tocar em qualquer parte abre e fecha);
      contadores numa linha; Seguir preenchido e Seguindo/Mensagem secundários, 44 px; abas sublinhadas com a ativa clara.
      Variações: meu perfil, público, privado que não sigo, privado que sigo, oficial UniRad, estudante (amarelo), azul, verde,
      sem foto, bio vazia, bio longa, nome longo em 360 px. Nada cortado nem sobreposto. Post anônimo não leva a perfil nenhum.
   2) AVISOS e MENSAGENS: não lido com bolinha azul à esquerda e fundo destacado; nome em negrito com selo; hora cinza à direita; avatar maior;
      conversa: última mensagem cinza numa linha, hora à direita, não lida com bolinha azul e texto em negrito; toque de 44 px.
   3) FOTO CARREGANDO: espaço reservado antes de carregar (texto de baixo não pula), fundo com brilho enquanto carrega e fade-in curto;
      com "reduzir movimento", sem brilho nem fade.
   Telas 390x844 e 360x780, claro e escuro. Contas, textos e fotos inventados (desenhadas no teste).
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/perfil-avisos-foto.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'perfil-avisos-foto'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BIO = 'Técnica inventada de tomografia há oito anos, plantão noturno e muito café. Gosto de ensinar quem está começando, revisar protocolo de proteção e organizar a sala de laudos. Nas folgas, trilha e violão.';

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const R = 2 + (Math.floor(stamp / 8) % 8);
  const suf = 'P' + [...(stamp % 456976).toString(26).padStart(4, '0')].map((ch) => String.fromCharCode(97 + parseInt(ch, 26))).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  let n = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { limpa(); const rs = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `pf${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: R, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (rs.s === 201) break; console.log('SIGNUP', rs.s, JSON.stringify(rs.d)); }
    return { c, pg, nome, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const foto = (pg, w, h, cor) => pg.evaluate(async ({ w, h, cor }) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, cor); g.addColorStop(1, '#f5b301'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(w * 0.35, h * 0.4, Math.min(w, h) / 5, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch(`/api/upload?w=${w}&h=${h}`, { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; }, { w, h, cor });
  const EU = await conta(`Leitora Perfil ${suf}`);
  const AZ = await conta(`Azul Inventada Com Nome Muito Comprido Pitombeira ${suf}`);
  const VD = await conta(`Verde Inventado ${suf}`);
  const ES = await conta(`Estudante Sem Foto ${suf}`);
  const PN = await conta(`Privada Nao Sigo ${suf}`);
  const PS = await conta(`Privada Que Sigo ${suf}`);
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${AZ.me.id}', '${VD.me.id}', '${EU.me.id}')`);
  sql(`UPDATE users SET cortesia = 2 WHERE id = '${VD.me.id}'`);
  sql(`UPDATE users SET role = 'Estudante de Radiologia' WHERE id = '${ES.me.id}'`);
  for (const P of [AZ, VD, PN, PS, EU]) { limpa(); const k = await foto(P.pg, 400, 400, ['#3a6ea5', '#3aa56e', '#a53a6e', '#6e3aa5', '#a5843a'][[AZ, VD, PN, PS, EU].indexOf(P)]); await api(P.pg, 'PATCH', '/api/me', { avatar: k }); }
  limpa(); await api(AZ.pg, 'PATCH', '/api/me', { bio: BIO });
  limpa(); await api(VD.pg, 'PATCH', '/api/me', { bio: 'Bio curta inventada.' });
  limpa(); await api(EU.pg, 'PATCH', '/api/me', { bio: BIO });
  for (const P of [PN, PS]) { limpa(); await api(P.pg, 'PATCH', '/api/me', { private: true, bio: 'Perfil privado inventado.' }); }
  limpa(); await api(EU.pg, 'POST', `/api/users/${PS.me.id}/follow`);
  sql(`UPDATE follows SET status = 'ok' WHERE follower_id = '${EU.me.id}' AND followee_id = '${PS.me.id}'`);
  limpa(); await api(EU.pg, 'POST', `/api/users/${AZ.me.id}/follow`);
  const post = async (P, b) => { limpa(); const r = await api(P.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, ...b }); return r.d && r.d.id; };
  const ids = {};
  ids.anon = await post(AZ, { text: `Post anônimo ${suf}`, anon: true });
  ids.foto = await post(VD, { text: `Foto que carrega devagar ${suf}. Texto embaixo da foto para medir se pula.`, image: await foto(VD.pg, 800, 1000, '#2b5a8a') });
  /* avisos (não lidos) e conversas (uma não lida, uma lida) */
  limpa(); await api(EU.pg, 'GET', '/api/notifications');
  for (const P of [AZ, VD, ES]) { limpa(); await api(P.pg, 'POST', `/api/users/${EU.me.id}/follow`); }
  const chats = {};
  for (const P of [VD, ES]) { limpa(); const ch = await api(P.pg, 'POST', '/api/chats', { userId: EU.me.id }); chats[P === VD ? 'vd' : 'es'] = ch.d.id; limpa(); await api(P.pg, 'POST', `/api/chats/${ch.d.id}/messages`, { text: `Mensagem inventada de ${P.nome.split(' ')[0]}, longa o bastante para cortar numa linha só no celular` }); }
  limpa(); await api(EU.pg, 'GET', `/api/chats/${chats.es}`); /* a de ES fica lida */
  sql(`UPDATE posts SET created_at = created_at - ${5 * 365} * 86400000 WHERE id NOT IN (${Object.values(ids).map((x) => `'${x}'`).join(',')}) AND created_at > ${Date.now() - 3 * 365 * 864e5}`);
  const ck = await EU.c.cookies();
  if (CAP) fs.mkdirSync(DIR, { recursive: true });

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (const [W, H, tema] of TELAS) {
    const tag = `${W} ${tema}`;
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H } }); await c.addCookies(ck);
    await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
    const shot = async (nome) => { if (CAP && W === 390) await pg.screenshot({ path: path.join(DIR, `${nome}-${tema}.png`) }); };
    const inicio = async () => { await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed article.post'), null, { timeout: 25000 }); await sleep(900); };
    const toqueEl = async (el) => { await el.scrollIntoViewIfNeeded(); await sleep(200); const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(1100); };
    const toque = async (sel) => toqueEl(await pg.locator(sel).locator('visible=true').first().elementHandle({ timeout: 8000 }));
    const abrePerfil = async (id) => { await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; b.id = 'abreP'; b.style.cssText = 'position:fixed;left:0;top:300px;width:60px;height:60px;z-index:99999;opacity:0'; document.body.appendChild(b); }, id); await toque('#abreP'); await pg.waitForFunction(() => document.querySelector('#gsheet .uhero'), null, { timeout: 10000 }); await sleep(900); };
    /* medidas do perfil: raiz é o cartão do perfil (#gsheet) ou o meu (main.prof .phero) */
    const mede = (raiz) => pg.evaluate((raiz) => {
      const R = document.querySelector(raiz); if (!R) return { semRaiz: raiz, n: document.querySelectorAll('.sheet').length, ids: [...document.querySelectorAll('[id]')].map((e) => e.id).slice(0, 30).join(',') }; const r = (e) => e && e.getBoundingClientRect();
      const cap = R.querySelector('.pcover'), av = R.querySelector('.pig > .pav, .pig > .avwrap, .pig > .avatar, .pig > button, .pig > span');
      const st = [...R.querySelectorAll('.ustats > *, .pstats > *')], bt = [...R.querySelectorAll('.prow .btn')].filter((b) => b.getClientRects().length);
      const tit = document.querySelector(raiz === '#gsheet' ? '#gsheet .row.between h3' : 'main.prof .pname');
      const sel = tit && tit.querySelector('.vchk, .ochk, .schk');
      const fora = [...R.querySelectorAll('*')].filter((e) => { const q = e.getBoundingClientRect(); return e.getClientRects().length && q.width > 0 && (q.right > innerWidth + 1 || q.left < -1) && !e.closest('.gbol, .gchips, .pcover, .segtabs, .gatl') && getComputedStyle(e).position !== 'fixed'; }).map((e) => String((e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className) || e.tagName)).slice(0, 3);
      const bs = bt.map((b) => ({ t: b.textContent.trim().slice(0, 12), h: Math.round(r(b).height), bg: getComputedStyle(b).backgroundColor }));
      const tb = [...document.querySelectorAll((raiz === '#gsheet' ? '#gsheet' : 'main.prof') + ' .segtabs button')].map((b) => ({ on: b.classList.contains('on'), bb: getComputedStyle(b).borderBottomColor === 'rgba(0, 0, 0, 0)' ? 0 : parseFloat(getComputedStyle(b).borderBottomWidth), bg: getComputedStyle(b).backgroundColor }));
      return { capH: cap ? Math.round(r(cap).height) : 0, sobre: !!(cap && av && r(av).top < r(cap).bottom - 8 && r(av).bottom > r(cap).bottom), linha: st.length === 3 && Math.max(...st.map((e) => r(e).top)) - Math.min(...st.map((e) => r(e).top)) < 3,
        selo: sel ? (sel.classList.contains('vchk') ? 'azul' : sel.classList.contains('ochk') ? 'verde' : 'amarelo') : 'nenhum', seloInteiro: !sel || (r(sel).right <= innerWidth && r(sel).width >= 10), fora, bs, tb };
    }, raiz);
    const bioTeste = async (raiz, tagx) => {
      const b0 = await pg.evaluate((raiz) => { const b = document.querySelector(`${raiz} .ubio, ${raiz} .pbio`); if (!b) return null; const lh = parseFloat(getComputedStyle(b).lineHeight) || 20; return { linhas: Math.round(b.getBoundingClientRect().height / lh), mais: !!document.querySelector(`${raiz} .bmore:not([hidden])`), btn: b.getAttribute('role') }; }, raiz);
      check(`${tag}: ${tagx}: bio longa cortada em 3 linhas com "mais"`, !!b0 && b0.linhas <= 3 && b0.mais, JSON.stringify(b0));
      const el = await pg.$(`${raiz} .ubio, ${raiz} .pbio`); if (!el) return;
      const bb = await el.boundingBox(); await el.scrollIntoViewIfNeeded(); const b2 = await el.boundingBox(); await pg.touchscreen.tap(b2.x + b2.width * 0.5, b2.y + b2.height * 0.5); await sleep(700);
      const ab = await pg.evaluate((raiz) => { const b = document.querySelector(`${raiz} .ubio, ${raiz} .pbio`); return b && !b.classList.contains('bclamp') && b.scrollHeight <= b.clientHeight + 2; }, raiz);
      const el2 = await pg.$(`${raiz} .ubio, ${raiz} .pbio`); const b3 = await el2.boundingBox(); await pg.touchscreen.tap(b3.x + b3.width * 0.5, b3.y + 6); await sleep(700);
      const fe = await pg.evaluate((raiz) => { const b = document.querySelector(`${raiz} .ubio, ${raiz} .pbio`); return !!b && b.classList.contains('bclamp'); }, raiz);
      check(`${tag}: ${tagx}: tocar no meio da bio abre e tocar de novo fecha`, ab && fe, `${ab} ${fe} ${!!bb}`);
    };
    const confere = async (m, nome, esperado, extra = {}) => {
      check(`${tag}: ${nome}: sem capa (22/12: perfil igual ao Instagram)`, !!m && !m.capH, JSON.stringify(m && (m.semRaiz ? m : { capH: m.capH })));
      check(`${tag}: ${nome}: contadores numa linha`, !!m && m.linha);
      check(`${tag}: ${nome}: nome com o selo certo e inteiro`, !!m && m.selo === esperado && m.seloInteiro, JSON.stringify(m && [m.selo, m.seloInteiro]));
      check(`${tag}: ${nome}: nada saindo da tela`, !!m && !m.fora.length, JSON.stringify(m && m.fora));
      check(`${tag}: ${nome}: botões com 44 px`, !!m && m.bs.length > 0 && m.bs.every((b) => b.h >= 44), JSON.stringify(m && m.bs));
      if (extra.tabs !== false) check(`${tag}: ${nome}: abas sublinhadas, a ativa marcada`, !!m && m.tb.length >= 1 /* grade única no celular (perfil-grade): pode ter só a aba da grade */ && m.tb.some((b) => b.on && b.bb >= 2) && m.tb.every((b) => b.on || b.bb < 2) && m.tb.every((b) => b.bg === 'rgba(0, 0, 0, 0)'), JSON.stringify(m && m.tb));
    };
    try {
      /* PERFIL: outra pessoa pública, azul, nome longo, bio longa (não sigo: Seguir preenchido) */
      await inicio(); await abrePerfil(AZ.me.id);
      let m = await mede('#gsheet'); await confere(m, 'perfil azul com nome longo', 'azul');
      const sg = m && m.bs.find((b) => /^Seguindo/.test(b.t)); const ms = m && m.bs.find((b) => /Mensagem/.test(b.t));
      check(`${tag}: perfil que sigo: "Seguindo" e "Mensagem" em estilo secundário`, !!sg && !!ms && sg.bg === ms.bg, JSON.stringify(m && m.bs));
      await bioTeste('#gsheet', 'perfil azul'); await shot('2-perfil-de-outra-pessoa');
      await inicio(); await abrePerfil(VD.me.id); m = await mede('#gsheet'); await confere(m, 'perfil verde (plano), bio curta', 'verde');
      const sf = m && m.bs.find((b) => /^Seguir$/.test(b.t)); const ms2 = m && m.bs.find((b) => /Mensagem/.test(b.t));
      check(`${tag}: perfil que não sigo: "Seguir" preenchido e diferente de "Mensagem"`, !!sf && !!ms2 && sf.bg !== ms2.bg && sf.bg !== 'rgba(0, 0, 0, 0)', JSON.stringify(m && m.bs));
      await inicio(); await abrePerfil(ES.me.id); m = await mede('#gsheet'); await confere(m, 'estudante sem foto e sem bio', 'amarelo');
      const ini = await pg.evaluate(() => !!document.querySelector('#gsheet .pig .avatar'));
      check(`${tag}: estudante sem foto: aparece a bolinha com as iniciais`, ini); await shot('5-perfil-estudante');
      await inicio(); await abrePerfil(PN.me.id); m = await mede('#gsheet');
      const lk = await pg.evaluate(() => ({ lock: !!document.querySelector('#gsheet .ulock'), pedir: [...document.querySelectorAll('#gsheet .prow .btn')].some((b) => /Pedir para seguir|Pedido enviado/.test(b.textContent)) }));
      check(`${tag}: privado que não sigo: aviso de privado e "Pedir para seguir"`, lk.lock && lk.pedir, JSON.stringify(lk));
      check(`${tag}: privado que não sigo: nada saindo da tela, botões 44 px`, !!m && !m.fora.length && m.bs.every((b) => b.h >= 44), JSON.stringify(m && [m.fora, m.bs])); await shot('3-perfil-privado');
      await inicio(); await abrePerfil(PS.me.id); m = await mede('#gsheet'); await confere(m, 'privado que sigo', 'nenhum');
      const ps = await pg.evaluate(() => !document.querySelector('#gsheet .ulock') && !!document.querySelector('#gsheet #uposts'));
      check(`${tag}: privado que sigo: publicações visíveis`, ps);
      await inicio(); await abrePerfil('unirad'); m = await mede('#gsheet'); await confere(m, 'conta oficial UniRad', 'verde');
      check(`${tag}: oficial: "Fale com o UniRad" continua`, await pg.evaluate(() => !!document.querySelector('#gsheet [data-action="open-fb"]'))); await shot('4-perfil-oficial');
      /* meu perfil (aba Perfil) */
      await inicio(); await toque('nav.nav [data-t="perfil"]'); await sleep(900); await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
      m = await mede('main.prof .phero'); await confere(m, 'meu perfil', 'azul', { tabs: false });
      await bioTeste('main.prof', 'meu perfil'); await pg.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await shot('1-perfil-meu');
      /* anônimo: o post não leva a perfil nenhum */
      await inicio();
      const an = await pg.evaluate(({ id, uid }) => { const a = document.querySelector(`main.feed article.post[data-pid="${id}"]`); return a ? { link: !!a.querySelector('[data-action="view-user"]'), id: a.innerHTML.includes(uid) } : null; }, { id: ids.anon, uid: AZ.me.id });
      check(`${tag}: anônimo: nada leva ao perfil nem mostra quem é`, !!an && !an.link && !an.id, JSON.stringify(an));

      /* AVISOS */
      sql(`UPDATE notifications SET read = 0 WHERE user_id = '${EU.me.id}'`); sql(`UPDATE notifications SET read = 1 WHERE id = (SELECT id FROM notifications WHERE user_id = '${EU.me.id}' ORDER BY created_at ASC LIMIT 1)`);
      await inicio(); await toque('header [data-action="open-notifs"]'); await sleep(1500);
      const av = await pg.evaluate(() => [...document.querySelectorAll('.nrow.ni')].slice(0, 8).map((r) => { const cs = getComputedStyle(r), bf = getComputedStyle(r, '::before'), a = r.querySelector('.nav2, .nic'), t = [...r.querySelectorAll('.ntime')].find((e) => e.getClientRects().length && e.getBoundingClientRect().width > 0), b = r.querySelector('.ntxt2 b'), rr = r.getBoundingClientRect();
        return { novo: r.classList.contains('new'), ponto: bf.content !== 'none' && bf.backgroundColor !== 'rgba(0, 0, 0, 0)', fundo: cs.backgroundColor, av: a ? Math.round(a.getBoundingClientRect().width) : 0, horaDir: !!t && !t.closest('.ntxt2') && t.getBoundingClientRect().left >= r.querySelector('.nmid').getBoundingClientRect().right - 1, cinza: !!t && getComputedStyle(t).color !== getComputedStyle(r.querySelector('.ntxt2')).color, negrito: !!b && +getComputedStyle(b).fontWeight >= 700, h: Math.round(rr.height) }; }));
      const nv = av.filter((x) => x.novo), li = av.filter((x) => !x.novo);
      check(`${tag}: avisos: não lido com bolinha azul e fundo destacado; lido sem bolinha`, nv.length > 0 && nv.every((x) => x.ponto && x.fundo !== 'rgba(0, 0, 0, 0)') && li.every((x) => !x.ponto), JSON.stringify(av.slice(0, 3)));
      check(`${tag}: avisos: avatar maior, nome em negrito, hora cinza à direita, 44 px`, av.length > 0 && av.every((x) => x.av >= 48 && x.horaDir && x.cinza && x.h >= 44) && av.some((x) => x.negrito), JSON.stringify(av.slice(0, 3)));
      await shot('6-avisos');
      /* MENSAGENS */
      await inicio(); await toque('[data-action="open-inbox"]'); await sleep(1500);
      const cm = await pg.evaluate(() => [...document.querySelectorAll('.chrow')].map((r) => { const s = r.querySelector('.chtx small'), b = r.querySelector('.chtx b'), a = r.querySelector('.avatar, .avofc'), t = r.querySelector('.chmeta small'), d = r.querySelector('.chdot'), rr = r.getBoundingClientRect();
        return { unr: r.classList.contains('unr'), av: a ? Math.round(a.getBoundingClientRect().width) : 0, pres: !!r.querySelector('.prdot'), umaLinha: !!s && getComputedStyle(s).whiteSpace === 'nowrap' && getComputedStyle(s).textOverflow === 'ellipsis', ultima: s ? s.textContent : '', txtNeg: s ? +getComputedStyle(s).fontWeight : 0, nomeNeg: b ? +getComputedStyle(b).fontWeight : 0, horaDir: !!t && t.getBoundingClientRect().right > rr.right - 40, ponto: d ? getComputedStyle(d).backgroundColor : '', h: Math.round(rr.height) }; }));
      const u1 = cm.find((x) => x.unr), l1 = cm.find((x) => !x.unr);
      check(`${tag}: mensagens: avatar maior com bolinha de presença, nome em negrito, hora à direita, 44 px`, cm.length >= 2 && cm.every((x) => x.av >= 52 && x.nomeNeg >= 700 && x.horaDir && x.h >= 44), JSON.stringify(cm));
      check(`${tag}: mensagens: última mensagem numa linha; não lida com bolinha azul e texto em negrito; lida em cinza normal`, !!u1 && !!l1 && u1.umaLinha && l1.umaLinha && /Mensagem inventada/.test(u1.ultima) && /Mensagem inventada/.test(l1.ultima) && u1.txtNeg >= 600 && l1.txtNeg < 600 && /rgb\((2[0-9]|3[0-9]|[0-9]), (9[0-9]|1[0-2][0-9]), (2[0-5][0-9]|1[89][0-9])\)/.test(u1.ponto), JSON.stringify([u1, l1]));
      await shot('7-mensagens');

      /* FOTO CARREGANDO: a imagem demora 1,8 s; o espaço já está reservado e o texto de baixo não pula */
      let solta; const trava = new Promise((r) => { solta = r; });
      await pg.route(/\/(img|i|api\/img|media)\/.*|\.jpg|\.jpeg|\.webp/, async (rt) => { if (rt.request().resourceType() === 'image') await trava; await rt.continue(); });
      await inicio();
      const P = `main.feed article.post[data-pid="${ids.foto}"]`;
      await pg.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), P); await sleep(500);
      const antes = await pg.evaluate((s) => { const a = document.querySelector(s), w = a.querySelector('.pimgwrap'), im = w.querySelector('img'), t = a.querySelector('.pmain > .body'); const bf = getComputedStyle(w, '::after'), bb = getComputedStyle(w, '::before'); return { h: Math.round(w.getBoundingClientRect().height), y: Math.round(t.getBoundingClientRect().top - w.getBoundingClientRect().top), brilho: [bf.animationName, bb.animationName, getComputedStyle(w).animationName].some((x) => x && x !== 'none'), op: +getComputedStyle(im).opacity, carregou: im.complete && im.naturalWidth > 0 }; }, P);
      await shot('8-foto-carregando');
      solta(); await sleep(1500);
      const depois = await pg.evaluate((s) => { const a = document.querySelector(s), w = a.querySelector('.pimgwrap'), im = w.querySelector('img'), t = a.querySelector('.pmain > .body'); return { h: Math.round(w.getBoundingClientRect().height), y: Math.round(t.getBoundingClientRect().top - w.getBoundingClientRect().top), op: +getComputedStyle(im).opacity, tr: getComputedStyle(im).transitionDuration, brilho: ['::after', '::before'].some((p) => { const x = getComputedStyle(w, p).animationName; return x && x !== 'none'; }) }; }, P);
      check(`${tag}: foto: espaço reservado antes de carregar e o texto de baixo não pula`, !antes.carregou && antes.h > 100 && antes.h === depois.h && antes.y === depois.y, JSON.stringify([antes, depois]));
      check(`${tag}: foto: nunca escondida enquanto carrega (22/12: sem fade que dependa de evento)`, antes.op === 1 && depois.op === 1, JSON.stringify([antes, depois]));
      await shot('9-foto-carregada');
      await pg.unroute(/\/(img|i|api\/img|media)\/.*|\.jpg|\.jpeg|\.webp/);
    } catch (e) { check(`${tag}: tela`, false, e.message.split('\n')[0]); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | '));
    await c.close();
    if (process.env.UMA) break;
  }
  /* reduzir movimento: sem brilho nem fade */
  {
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); await c.addCookies(ck);
    await c.addInitScript(() => { try { localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); } catch {} });
    const pg = await c.newPage(); let solta; const trava = new Promise((r) => { solta = r; });
    await pg.route(/\.jpg|\.jpeg|\.webp|\/img\/|\/media\//, async (rt) => { if (rt.request().resourceType() === 'image') await trava; await rt.continue(); });
    await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main.feed article.post'), null, { timeout: 25000 }); await sleep(900);
    const P = `main.feed article.post[data-pid="${ids.foto}"]`;
    const rm = await pg.evaluate((s) => { const w = document.querySelector(s + ' .pimgwrap'), im = w.querySelector('img'); return { brilho: ['::after', '::before'].some((p) => { const x = getComputedStyle(w, p).animationName; return x && x !== 'none'; }), tr: getComputedStyle(im).transitionDuration, op: +getComputedStyle(im).opacity }; }, P);
    solta();
    check('reduzir movimento: sem brilho e sem fade', !rm.brilho && /^0s/.test(rm.tr), JSON.stringify(rm));
    await c.close();
  }
  for (const P of [EU, AZ, VD, ES, PN, PS]) await P.c.close();
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
