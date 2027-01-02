/* Três ajustes: (1) retorno dos botões de atualizar, (2) cartão do post "Aviso", (3) reação 😂 (haha).
   Parte 1: Painel › Visão "Atualizar": "Atualizando..." com carregando por pelo menos 0,8 s; depois "Atualizado" com check
   verde por 3 s; linha fixa "Atualizado às HH:MM" (Manaus) embaixo do botão, inteira em tela de 360 px; atualização
   automática só troca a hora; erro: "Tente de novo" em vermelho e "Não deu para atualizar.". Mesmo padrão em
   "Procurar atualização" e no puxar para atualizar do Início.
   Antes: falha. Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/botao-aviso-haha.cjs [partes, ex.: 1,2] */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
const PARTES = (process.argv[2] || '1,2,3').split(',');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
/* telas: iPhone 13 e tela estreita de 360 px */
const TELAS = [['iPhone 13', { ...devices['iPhone 13'] }], ['360 px', { ...devices['iPhone 13'], viewport: { width: 360, height: 740 }, screen: { width: 360, height: 740 } }]];

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v228 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 228);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0; const erros = [];
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `bh${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 8, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const A = await conta('Heitor Sampaio'), Bp = await conta('Irene Lobato'), Cp = await conta('Caio Rezende');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${A.id}','${Bp.id}','${Cp.id}')`);
  for (const x of [Bp, Cp]) { await api(A.pg, 'POST', `/api/users/${x.id}/follow`); await api(x.pg, 'POST', `/api/users/${A.id}/follow`); }
  const nova = async (tela, opt, tema) => {
    const c = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c.addCookies(await A.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    return { c, pg };
  };

  /* ================= PARTE 1 ================= */
  if (PARTES.includes('1')) {
    sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.id}'`);
    for (const [tela, opt] of TELAS) for (const tema of ['claro', 'escuro']) {
      const n = `${tela}, ${tema}`;
      const { c, pg } = await nova(tela, opt, tema);
      await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
      await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('#aonl', { timeout: 15000 }); await sleep(500);
      const btn = '#aonl [data-action="adm-onl"]';
      const linha = await pg.evaluate(() => { const b = document.querySelector('#aonl [data-action="adm-onl"]'), l = document.querySelector('#aonl .aatu'), cd = document.getElementById('aonl'); if (!b || !l) return null; const rb = b.getBoundingClientRect(), rl = l.getBoundingClientRect(), rc = cd.getBoundingClientRect(); return { t: l.textContent, abaixo: rl.top >= rb.bottom - 1, inteira: l.scrollWidth <= l.clientWidth + 1 && rl.left >= rc.left && rl.right <= rc.right + 0.5, fs: parseFloat(getComputedStyle(l).fontSize) }; });
      check(`Painel (${n}): linha "Atualizado às HH:MM" embaixo do botão, inteira, letra pequena`, !!linha && /^Atualizado às \d{2}:\d{2}$/.test(linha.t) && linha.abaixo && linha.inteira && linha.fs <= 13, JSON.stringify(linha));
      await pg.route('**/api/admin/online', async (r) => { await sleep(50); await r.continue(); });
      await pg.click(btn);
      const b0 = await pg.$eval(btn, (b) => ({ t: b.textContent, sp: !!b.querySelector('.bspin') }));
      await sleep(600);
      const b1 = await pg.$eval(btn, (b) => ({ t: b.textContent, sp: !!b.querySelector('.bspin') }));
      check(`Painel (${n}): "Atualizando..." com carregando`, b0.t === 'Atualizando...' && b0.sp, JSON.stringify(b0));
      check(`Painel (${n}): carregando dura pelo menos 0,8 s mesmo com resposta rápida`, b1.t === 'Atualizando...' && b1.sp, JSON.stringify(b1));
      await sleep(500);
      const b2 = await pg.$eval(btn, (b) => ({ t: b.textContent, ck: !!b.querySelector('svg.bok'), cor: getComputedStyle(b).color }));
      const verde = (rgb) => { const m = rgb.match(/\d+/g).map(Number); return m[1] > m[0] + 40 && m[1] > m[2]; };
      check(`Painel (${n}): depois, "Atualizado" com check verde`, b2.t === 'Atualizado' && b2.ck && verde(b2.cor), JSON.stringify(b2));
      await sleep(2000);
      check(`Painel (${n}): "Atualizado" continua até 3 s`, (await pg.$eval(btn, (b) => b.textContent)) === 'Atualizado');
      await sleep(1300);
      check(`Painel (${n}): depois de 3 s volta para "Atualizar"`, (await pg.$eval(btn, (b) => b.textContent)) === 'Atualizar');
      /* automático: só a hora */
      await pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await sleep(120);
      check(`Painel (${n}): atualização automática não anima o botão`, (await pg.$eval(btn, (b) => ({ t: b.textContent, sp: !!b.querySelector('.bspin') }))).t === 'Atualizar');
      await pg.unroute('**/api/admin/online');
      /* erro */
      await pg.route('**/api/admin/online', (r) => r.abort());
      await pg.click(btn); await sleep(1100);
      const be = await pg.evaluate(() => { const b = document.querySelector('#aonl [data-action="adm-onl"]'), l = document.querySelector('#aonl .aatu'); return { t: b.textContent, cor: getComputedStyle(b).color, l: l.textContent }; });
      const verm = (rgb) => { const m = rgb.match(/\d+/g).map(Number); return m[0] > m[1] + 60 && m[0] > m[2] + 40; };
      check(`Painel (${n}): erro: "Tente de novo" em vermelho e "Não deu para atualizar."`, be.t === 'Tente de novo' && verm(be.cor) && be.l === 'Não deu para atualizar.', JSON.stringify(be));
      await sleep(3200);
      check(`Painel (${n}): erro some em 3 s`, (await pg.$eval(btn, (b) => b.textContent)) === 'Atualizar');
      await pg.unroute('**/api/admin/online');
      await pg.goBack(); await sleep(700);
      /* Procurar atualização */
      await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(300);
      const pb = '[data-action="ver-procura"]';
      await pg.click(pb);
      const p0 = await pg.$eval(pb, (b) => ({ t: b.textContent, sp: !!b.querySelector('.bspin') }));
      await sleep(600);
      const p1 = await pg.$eval(pb, (b) => b.textContent);
      await sleep(700);
      const p2 = await pg.$eval(pb, (b) => ({ t: b.textContent, ck: !!b.querySelector('svg.bok') }));
      check(`"Procurar atualização" (${n}): carregando por pelo menos 0,8 s, depois "Atualizado" com check`, p0.sp && /Procurando/.test(p0.t) && /Procurando/.test(p1) && p2.t === 'Atualizado' && p2.ck, JSON.stringify([p0, p1, p2]));
      await sleep(3000);
      check(`"Procurar atualização" (${n}): volta ao texto normal`, (await pg.$eval(pb, (b) => b.textContent)) === 'Procurar atualização');
      /* puxar para atualizar */
      await pg.click('.nav [data-action="tab"][data-t="inicio"]'); await sleep(1200);
      await pg.evaluate(() => window.scrollTo(0, 0));
      const t0 = Date.now();
      await pg.evaluate(async () => {
        const mk = (y) => new Touch({ identifier: 1, target: document.body, clientX: 180, clientY: y });
        document.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(120)], bubbles: true }));
        for (let y = 140; y <= 320; y += 30) document.dispatchEvent(new TouchEvent('touchmove', { touches: [mk(y)], bubbles: true }));
        document.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true }));
      });
      await pg.waitForFunction(() => { const t = document.getElementById('toast'); return t && t.classList.contains('show') && /Atualizado/.test(t.textContent); }, null, { timeout: 8000 }).catch(() => {});
      const dt = Date.now() - t0;
      const ts = await pg.evaluate(() => { const t = document.getElementById('toast'); const s = t && t.querySelector('svg.bok'); return { t: t ? t.textContent : '', ck: !!s, cor: s ? getComputedStyle(s).color : '' }; });
      check(`puxar para atualizar (${n}): carregando pelo menos 0,8 s, depois "Atualizado" com check verde`, dt >= 780 && ts.t === 'Atualizado' && ts.ck && verde(ts.cor), JSON.stringify({ dt, ...ts }));
      await sleep(2600);
      check(`puxar para atualizar (${n}): "Atualizado" fica 3 s`, await pg.evaluate(() => document.getElementById('toast').classList.contains('show')));
      await c.close();
    }
    sql(`UPDATE users SET is_admin = 0 WHERE id = '${A.id}'`);
  }

  /* ================= PARTE 2 ================= */
  if (PARTES.includes('2')) {
    const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    check('agendados: post Aviso também no cartão', /it\.cat === 'aviso' \? '<div class="avbox">'/.test(app));
    const ger = await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post geral de teste do cartão ' + stamp });
    const avi = await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Aviso de teste: a reunião da equipe mudou para quinta às 14h. ' + stamp }); sql(`UPDATE posts SET cat = 'aviso' WHERE id = '${avi.d.id}'`); /* Aviso de pessoa: só existe de antes (hoje é só da conta oficial) */
    check('posts Aviso e Geral publicados', !!(ger.d && ger.d.id && avi.d && avi.d.id), ger.tx.slice(0, 80) + ' ' + avi.tx.slice(0, 80));
    const mede = () => (id) => { const a = document.querySelector(`main article.post[data-pid="${id}"], .pvpost article.post[data-pid="${id}"]`); if (!a) return null; const bx = a.querySelector('.avbox'); const cs = bx && getComputedStyle(bx); const body = a.querySelector('.body');
      return { box: !!bx, dentro: !!(bx && body && bx.contains(body)), cab: !!(bx && bx.querySelector('.phead, .chip, .actions')), bw: cs ? cs.borderTopWidth : '', r: cs ? cs.borderTopLeftRadius : '', pl: cs ? parseFloat(cs.paddingLeft) : 0, bg: cs ? cs.backgroundColor : '', fundo: getComputedStyle(document.body).backgroundColor, card: getComputedStyle(a).backgroundColor }; };
    for (const [tela, opt] of TELAS) for (const tema of ['claro', 'escuro']) {
      const n = `${tela}, ${tema}`;
      const { c, pg } = await nova(tela, opt, tema);
      await pg.waitForSelector(`article.post[data-pid="${avi.d.id}"]`, { timeout: 15000 });
      const av = await pg.evaluate(mede(), avi.d.id), ge = await pg.evaluate(mede(), ger.d.id);
      const lum = (rgb) => { const m = (rgb.match(/\d+/g) || [0, 0, 0]).map(Number); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
      const azul = (rgb) => { const m = (rgb.match(/\d+/g) || [0, 0, 0]).map(Number); return m[2] > m[0]; };
      check(`Início (${n}): Aviso dentro de um cartão (borda 1 px, cantos 12 px, margem 12–14 px)`, !!av && av.box && av.dentro && av.bw === '1px' && av.r === '12px' && av.pl >= 12 && av.pl <= 14, JSON.stringify(av));
      check(`Início (${n}): cabeçalho, etiqueta e botões do Aviso ficam fora do cartão`, !!av && !av.cab);
      check(`Início (${n}): fundo do cartão com um toque de azul`, !!av && azul(av.bg) && (tema === 'claro' ? lum(av.bg) > 235 : lum(av.bg) > lum(av.card) && lum(av.bg) < 80), JSON.stringify(av && { bg: av.bg, card: av.card }));
      check(`Início (${n}): post Geral continua igual (sem cartão)`, !!ge && !ge.box, JSON.stringify(ge));
      /* post aberto */
      await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'sr-post'; b.dataset.id = id; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, avi.d.id);
      await pg.waitForSelector(`.pvpost article.post[data-pid="${avi.d.id}"]`, { timeout: 10000 });
      const pv = await pg.evaluate(mede(), avi.d.id);
      check(`post aberto (${n}): Aviso no cartão`, !!pv && pv.box && pv.dentro && !pv.cab, JSON.stringify(pv));
      await pg.goBack(); await sleep(600);
      /* meu perfil */
      await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await pg.waitForSelector(`main.prof article.post[data-pid="${avi.d.id}"]`, { timeout: 15000 }); await sleep(1000); await pg.waitForSelector(`main.prof article.post[data-pid="${ger.d.id}"]`, { timeout: 15000 });
      const mp = await pg.evaluate(mede(), avi.d.id), mg = await pg.evaluate(mede(), ger.d.id);
      check(`meu perfil (${n}): Aviso no cartão e Geral sem`, !!mp && mp.box && !!mg && !mg.box, JSON.stringify({ mp, mg }));
      /* perfil de outra pessoa (visto por outra conta) */
      await c.close();
      const c2 = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c2.addCookies(await Bp.c.cookies()); await c2.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema);
      const p2 = await c2.newPage(); p2.on('pageerror', (e) => erros.push(String(e)));
      await p2.goto(B + '/'); await p2.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
      await p2.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, A.id);
      await p2.waitForSelector('#gsheet .upost', { timeout: 10000 }); await sleep(600);
      const up = await p2.evaluate((t) => { const l = [...document.querySelectorAll('#gsheet .upost')]; const a = l.find((x) => x.textContent.includes('Aviso de teste')), g = l.find((x) => x.textContent.includes('Post geral de teste')); return { a: !!(a && a.classList.contains('avbox')), g: !!(g && !g.classList.contains('avbox')) }; });
      check(`perfil de outra pessoa (${n}): Aviso no cartão e Geral sem`, up.a && up.g, JSON.stringify(up));
      await c2.close();
    }
  }

  /* ================= PARTE 3: reação 😂 ================= */
  const P3 = (process.argv[3] || 'post,chat,status,comentario').split(',');
  const notifs = async (who) => (await api(who.pg, 'GET', '/api/notifications?full=1')).d.items || [];
  const desenho = (sel) => (pg) => pg.evaluate((q) => { const e = document.querySelector(q); return !!(e && e.querySelector('.emj')); }, sel);
  if (PARTES.includes('3') && P3.includes('post')) {
    const po = await api(Bp.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post para reagir com haha ' + stamp });
    const pid = po.d.id;
    for (const [tela, opt] of TELAS) {
      const { c, pg } = await nova(tela, opt, 'claro');
      const bsel = `main article.post[data-pid="${pid}"] .act[data-action="like"]`;
      await pg.waitForSelector(bsel, { timeout: 15000 });
      await pg.$eval(bsel, (b) => b.scrollIntoView({ block: 'center' })); await sleep(300);
      await pg.$eval(bsel, (b) => b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
      await pg.waitForSelector('#rxpick', { timeout: 5000 });
      const menu = await pg.evaluate(() => { const m = document.getElementById('rxpick'), r = m.getBoundingClientRect(), h = m.querySelector('[data-r="haha"]'); return { ops: [...m.querySelectorAll('[data-r]')].map((b) => b.dataset.r), svg: !!(h && h.querySelector('.emj')), cabe: r.left >= 0 && r.right <= innerWidth, nome: h ? h.textContent.trim() : '' }; });
      check(`post (${tela}): segurar o raio mostra 😂 Haha (desenhado) na barra de 6, inteira na tela`, menu.ops.join() === 'raio,❤️,haha,👏,😮,apoio' && menu.svg && menu.cabe && menu.nome === 'Haha', JSON.stringify(menu));
      await pg.click('#rxpick [data-r="haha"]'); await sleep(900);
      const bt = await pg.$eval(bsel, (b) => ({ em: !!b.querySelector('.rxem .emj'), n: b.textContent.trim(), on: b.classList.contains('liked'), lab: b.getAttribute('aria-label') }));
      check(`post (${tela}): botão mostra o 😂 desenhado e conta a reação`, bt.em && bt.on && /Haha/.test(bt.lab) && /^\d/.test(bt.n), JSON.stringify(bt));
      const db = rows(`SELECT reaction FROM likes WHERE post_id = '${pid}' AND user_id = '${A.id}'`);
      check(`post (${tela}): guardado como haha, uma reação só`, db.length === 1 && db[0].reaction === 'haha', JSON.stringify(db));
      if (tela === 'iPhone 13') {
        /* lista "Quem deu raio" com o ícone de cada reação */
        await api(Cp.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'raio' });
        await pg.reload(); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
        await pg.$eval(`main article.post[data-pid="${pid}"] .qrn`, (e) => e.click());
        await pg.waitForSelector('#qrlist .qrrow', { timeout: 10000 }); await sleep(400);
        const li = await pg.evaluate(() => [...document.querySelectorAll('#qrlist .qrrow')].map((r) => ({ t: r.textContent.trim().slice(0, 40), haha: !!r.querySelector('.qrrx .emj'), msg: !!r.querySelector('.qrmsg') })));
        check('lista de quem reagiu: quem deu 😂 aparece com o 😂 desenhado; raio continua sem emoji', li.length === 2 && li.filter((x) => x.haha).length === 1 && li.find((x) => x.haha && /Heitor/.test(x.t)), JSON.stringify(li));
        await pg.goBack(); await sleep(500);
      }
      /* trocar para raio substitui (continua 1 reação) e tocar de novo tira */
      await api(A.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'raio' });
      const db2 = rows(`SELECT reaction FROM likes WHERE post_id = '${pid}' AND user_id = '${A.id}'`);
      check(`post (${tela}): trocar 😂 por raio substitui a reação`, db2.length === 1 && db2[0].reaction === 'raio', JSON.stringify(db2));
      await api(A.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'raio' });
      await c.close();
    }
    /* avisos no sino: agrupados igual aos de raio */
    sql(`DELETE FROM notifications WHERE user_id = '${Bp.id}' AND type = 'haha'`); /* só no banco local: começa o sino limpo */
    await api(A.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'haha' });
    await api(Cp.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'haha' });
    const nb = (await notifs(Bp)).filter((x) => x.type === 'haha' && x.ref === pid);
    check('sino: dois 😂 no mesmo post viram um aviso só (2 pessoas), com quem reagiu', nb.length === 1 && nb[0].n === 2 && nb[0].who && nb[0].who2, JSON.stringify(nb.map((x) => ({ n: x.n, t: x.text, w: x.who && x.who.name, w2: x.who2 && x.who2.name }))));
    check('sino: texto do celular "pessoas reagiram com 😂 ao seu post"', nb[0] && /reagiram com 😂 ao seu post/.test(nb[0].text), nb[0] && nb[0].text);
    const nn = (await notifs(A)).filter((x) => x.type === 'haha');
    check('quem reage não recebe aviso da própria reação', !nn.length);
    const c2 = await br.newContext({ ...TELAS[0][1], reducedMotion: 'reduce' }); await c2.addCookies(await Bp.c.cookies());
    const p2 = await c2.newPage(); p2.on('pageerror', (e) => erros.push(String(e)));
    await p2.goto(B + '/'); await p2.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await p2.click('.top [data-action="open-notifs"]'); await p2.waitForSelector('#gsheet .nrow', { timeout: 10000 }).catch(() => {}); await sleep(800);
    const tx = await p2.evaluate(() => { const r = [...document.querySelectorAll('#gsheet .nrow .ntxt2')].find((e) => /reagiram com/.test(e.textContent) && e.querySelector('.emj')); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : ''; });
    check('sino na tela: "Heitor ... reagiram com 😂 ao seu post", com o 😂 desenhado', /Heitor Sampaio/.test(tx) && /reagiram com\s+ao seu post/.test(tx), tx);
    await c2.close();
    /* bloqueio: quem está bloqueado não reage */
    await api(Cp.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'haha' }); /* tira o 😂 dele */
    await api(Bp.pg, 'POST', `/api/users/${Cp.id}/block`);
    const bl = await api(Cp.pg, 'POST', `/api/posts/${pid}/like`, { reaction: 'haha' });
    check('bloqueio continua valendo para o 😂', bl.s === 404, String(bl.s));
    await api(Bp.pg, 'DELETE', `/api/users/${Cp.id}/block`);
  }

  if (PARTES.includes('3') && P3.includes('chat')) {
    const cv = await api(Bp.pg, 'POST', '/api/chats', { userId: A.id });
    const cid = cv.d && (cv.d.id || (cv.d.conv && cv.d.conv.id));
    const ms = await api(Bp.pg, 'POST', `/api/chats/${cid}/messages`, { text: 'Bom dia! Viu a escala nova? ' + stamp });
    const mid = ms.d && ms.d.id;
    check('chat: conversa e mensagem criadas', !!(cid && mid), JSON.stringify(cv.d).slice(0, 120));
    for (const [tela, opt] of TELAS) {
      const c = await br.newContext({ ...opt, reducedMotion: 'reduce' }); await c.addCookies(await A.c.cookies());
      await c.addInitScript(() => { try { localStorage.setItem('unirad-tema', 'claro'); localStorage.removeItem('unirad_rxhist'); } catch {} });
      const pg = await c.newPage(); pg.on('pageerror', (e) => erros.push(String(e)));
      await pg.goto(B + '/?go=' + encodeURIComponent('chat:' + cid)); await pg.waitForSelector(`[data-action="chat-bub"][data-id="${mid}"]`, { timeout: 15000 }); await sleep(800);
      await pg.click(`[data-action="chat-bub"][data-id="${mid}"]`); await pg.waitForSelector('.rbar', { timeout: 5000 }); await sleep(300);
      const bar = await pg.evaluate(() => { const b = document.querySelector('.rbar'), r = b.getBoundingClientRect(); const h = b.querySelector('[data-e="😂"]'); return { es: [...b.querySelectorAll('[data-e]')].map((x) => x.dataset.e), svg: !!(h && h.querySelector('.emj')), cabe: r.left >= 0 && r.right <= innerWidth }; });
      check(`chat (${tela}): menu de reações tem o 😂 desenhado, inteiro na tela`, bar.es.join() === '⚡,❤️,😂,👏,😮,🤝' && bar.svg && bar.cabe, JSON.stringify(bar));
      await pg.click('.rbar [data-e="😂"]'); await sleep(1200);
      const rx = await pg.evaluate((id) => { const r = document.querySelector(`.rx[data-mid="${id}"] span[data-e="😂"]`); return !!(r && r.querySelector('.emj')); }, mid);
      check(`chat (${tela}): a reação aparece na mensagem com o 😂 desenhado`, rx);
      const db = rows(`SELECT emoji FROM msg_reactions WHERE message_id = '${mid}' AND user_id = '${A.id}'`);
      check(`chat (${tela}): guardada como 😂, uma por pessoa`, db.length === 1 && db[0].emoji === '😂', JSON.stringify(db));
      await api(A.pg, 'POST', `/api/chats/${cid}/messages/${mid}/react`, { emoji: '' });
      await c.close();
    }
    /* "Suas reações", no topo do "+": sempre tem o 😂, mesmo com outras 6 usadas antes */
    const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    check('chat: 😂 fica em "Suas reações" mesmo com 6 outras usadas antes', /q\.includes\('😂'\) \? q : \[\.\.\.q\.slice\(0, 5\), '😂'\]/.test(app));
  }

  if (PARTES.includes('3') && P3.includes('status')) {
    const sto = await api(Bp.pg, 'POST', '/api/stories', { text: 'Plantão tranquilo hoje ' + stamp, bg: 3, anon: false });
    const sid = sto.d && (sto.d.id || (sto.d.story && sto.d.story.id));
    check('status publicado', !!sid, sto.tx.slice(0, 120));
    sql(`DELETE FROM notifications WHERE user_id = '${Bp.id}' AND type IN ('zapstory', 'hahastory')`);
    for (const [tela, opt] of TELAS) {
      const { c, pg } = await nova(tela, opt, 'claro');
      const g = await pg.evaluate((nome) => { const b = [...document.querySelectorAll('[data-action="st-open"]')].find((x) => (x.getAttribute('aria-label') || '').includes(nome)); return b ? b.dataset.g : null; }, 'Irene Lobato');
      await pg.click(`[data-action="st-open"][data-g="${g}"]`); await pg.waitForSelector('.stfoot [data-r="haha"]', { timeout: 10000 }); await sleep(500);
      const ft = await pg.evaluate(() => { const f = document.querySelector('.stfoot'), h = f.querySelector('[data-r="haha"]'), z = f.querySelector('[data-r="raio"]'), i = f.querySelector('#strin'), r = f.getBoundingClientRect(); return { svg: !!h.querySelector('.emj'), lado: !!z && z.nextElementSibling === h, cabe: [...f.children].every((x) => { const q = x.getBoundingClientRect(); return q.right <= innerWidth + 0.5 && q.left >= -0.5; }), inp: i ? Math.round(i.getBoundingClientRect().width) : 999 }; });
      check(`status (${tela}): botão 😂 desenhado ao lado do raio, tudo inteiro na tela`, ft.svg && ft.lado && ft.cabe && ft.inp >= 110, JSON.stringify(ft));
      await pg.click('.stfoot [data-r="haha"]'); await sleep(900);
      const on = await pg.evaluate(() => ({ h: document.querySelector('.stfoot [data-r="haha"]').classList.contains('on'), z: document.querySelector('.stfoot [data-r="raio"]').classList.contains('on') }));
      let db = rows(`SELECT zap FROM story_views WHERE story_id = '${sid}' AND user_id = '${A.id}'`);
      check(`status (${tela}): 😂 marcado e guardado (zap = 2)`, on.h && !on.z && db[0] && db[0].zap === 2, JSON.stringify({ on, db }));
      await pg.click('.stfoot [data-r="raio"]'); await sleep(900);
      db = rows(`SELECT zap FROM story_views WHERE story_id = '${sid}' AND user_id = '${A.id}'`);
      const on2 = await pg.evaluate(() => ({ h: document.querySelector('.stfoot [data-r="haha"]').classList.contains('on'), z: document.querySelector('.stfoot [data-r="raio"]').classList.contains('on') }));
      check(`status (${tela}): tocar no raio troca (uma reação só)`, on2.z && !on2.h && db[0].zap === 1, JSON.stringify({ on2, db }));
      await pg.click('.stfoot [data-r="raio"]'); await sleep(700);
      db = rows(`SELECT zap FROM story_views WHERE story_id = '${sid}' AND user_id = '${A.id}'`);
      check(`status (${tela}): tocar de novo tira a reação`, db[0].zap === 0);
      await c.close();
    }
    await api(A.pg, 'POST', `/api/stories/${sid}/zap`, { reaction: 'haha' });
    await api(Cp.pg, 'POST', `/api/stories/${sid}/zap`, { reaction: 'haha' });
    const ns = (await notifs(Bp)).filter((x) => x.type === 'hahastory');
    check('status: avisos de 😂 agrupados ("2 pessoas reagiram com 😂 ao seu status")', ns.length === 1 && ns[0].n >= 2 && /reagiram com 😂 ao seu status/.test(ns[0].text), JSON.stringify(ns.map((x) => [x.n, x.text])));
    const vw = await api(Bp.pg, 'GET', `/api/stories/${sid}/views`);
    const hv = (vw.d.views || []).filter((v) => v.haha).length;
    check('status: em "Quem viu" o dono vê quem reagiu com 😂', hv === 2, JSON.stringify(vw.d).slice(0, 200));
    const lst = await api(Bp.pg, 'GET', '/api/stories');
    const mineS = JSON.stringify(lst.d).match(new RegExp(`"id":"${sid}"[^}]*"zaps":(\\d+)`));
    check('status: a contagem do dono inclui o 😂', mineS && Number(mineS[1]) === 2, mineS && mineS[0].slice(0, 80));
  }

  if (PARTES.includes('3') && P3.includes('comentario')) {
    const po = await api(Bp.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post com comentário para reagir ' + stamp });
    const pid = po.d.id;
    const cm = await api(Cp.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'Hoje o plantão rendeu boas histórias.', anon: false });
    const cid = cm.d && (cm.d.id || (cm.d.comment && cm.d.comment.id));
    check('comentário criado', !!cid, cm.tx.slice(0, 100));
    sql(`DELETE FROM notifications WHERE user_id = '${Cp.id}' AND type IN ('clike', 'chaha')`);
    for (const [tela, opt] of TELAS) {
      const { c, pg } = await nova(tela, opt, 'claro');
      await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="open-comments"]`, { timeout: 15000 });
      await pg.$eval(`article.post[data-pid="${pid}"] [data-action="open-comments"]`, (e) => e.click());
      const cb = `.clike[data-id="${cid}"]`;
      await pg.waitForSelector(cb, { timeout: 10000 }); await sleep(700);
      const h0 = await pg.$eval(cb, (b) => Math.round(b.getBoundingClientRect().height));
      await pg.$eval(cb, (b) => b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
      await pg.waitForSelector('#rxpick', { timeout: 5000 });
      const menu = await pg.evaluate(() => { const m = document.getElementById('rxpick'), r = m.getBoundingClientRect(); return { ops: [...m.querySelectorAll('[data-r]')].map((b) => b.dataset.r + ':' + b.dataset.action), svg: !!m.querySelector('[data-r="haha"] .emj'), cabe: r.left >= 0 && r.right <= innerWidth && r.top >= 0 }; });
      check(`comentário (${tela}): segurar o raio mostra a mesma barra do post, inteira na tela`, menu.ops.join() === ['raio', '❤️', 'haha', '👏', '😮', 'apoio'].map((k) => k + ':crx-pick').join() && menu.svg && menu.cabe, JSON.stringify(menu));
      await sleep(650);
      await pg.click('#rxpick [data-r="haha"]'); await sleep(900);
      const bt = await pg.$eval(cb, (b) => ({ em: !!b.querySelector('.rxem .emj'), n: b.textContent.trim(), on: b.classList.contains('liked'), h: Math.round(b.getBoundingClientRect().height) }));
      let db = rows(`SELECT reaction FROM comment_likes WHERE comment_id = '${cid}' AND user_id = '${A.id}'`);
      check(`comentário (${tela}): botão vira 😂 desenhado, conta 1, guardado como haha`, bt.em && bt.on && bt.n === '1' && db.length === 1 && db[0].reaction === 'haha', JSON.stringify({ bt, db }));
      check(`comentário (${tela}): o botão não muda de altura`, Math.abs(bt.h - h0) <= 1, `${h0} → ${bt.h}`);
      await pg.click(cb); await sleep(900);
      db = rows(`SELECT reaction FROM comment_likes WHERE comment_id = '${cid}' AND user_id = '${A.id}'`);
      const b2 = await pg.$eval(cb, (b) => ({ bolt: !!b.querySelector('svg:not(.emj)'), on: b.classList.contains('liked') }));
      check(`comentário (${tela}): tocar de novo tira o 😂`, !db.length && !b2.on && b2.bolt, JSON.stringify({ db, b2 }));
      await pg.click(cb); await sleep(900);
      db = rows(`SELECT reaction FROM comment_likes WHERE comment_id = '${cid}' AND user_id = '${A.id}'`);
      check(`comentário (${tela}): tocar continua dando raio`, db.length === 1 && db[0].reaction === 'raio', JSON.stringify(db));
      await api(A.pg, 'POST', `/api/comments/${cid}/like`);
      await c.close();
    }
    /* trocar e avisos */
    sql(`DELETE FROM notifications WHERE user_id = '${Cp.id}' AND type IN ('clike', 'chaha')`);
    await api(A.pg, 'POST', `/api/comments/${cid}/like`);
    await api(A.pg, 'POST', `/api/comments/${cid}/like`, { reaction: 'haha' });
    const db = rows(`SELECT reaction FROM comment_likes WHERE comment_id = '${cid}'`);
    check('comentário: trocar raio por 😂 substitui (uma reação por pessoa)', db.length === 1 && db[0].reaction === 'haha', JSON.stringify(db));
    await api(Bp.pg, 'POST', `/api/comments/${cid}/like`, { reaction: 'haha' });
    const nc = (await notifs(Cp)).filter((x) => x.type === 'chaha');
    check('comentário: avisos de 😂 agrupados, com quem reagiu e o destino do post', nc.length === 1 && nc[0].n === 2 && /reagiram com 😂 ao seu comentário/.test(nc[0].text) && nc[0].who && nc[0].ref === pid, JSON.stringify(nc.map((x) => [x.n, x.text, x.who && x.who.name, x.ref])));
    const fd = await api(Bp.pg, 'GET', `/api/posts?scope=8&cat=tudo`);
    const lp = ((fd.d && (fd.d.posts || fd.d.items)) || []).find((x) => x.id === pid), cc = lp && (lp.comments || []).find((x) => x.id === cid);
    check('comentário: o feed traz a contagem de 😂 e a minha reação', !!cc && cc.myRx === 'haha' && cc.hahas === 2, JSON.stringify(cc || Object.keys(fd.d || {})).slice(0, 200));
    /* anônimo: reação em comentário anônimo não revela o autor; e quem está bloqueado não reage */
    await api(Cp.pg, 'POST', `/api/users/${A.id}/block`);
    await api(A.pg, 'POST', `/api/comments/${cid}/like`, { reaction: 'haha' }); /* tirar sempre pode */
    const bl = await api(A.pg, 'POST', `/api/comments/${cid}/like`, { reaction: 'haha' });
    check('comentário: bloqueio continua valendo para o 😂', bl.s === 404, String(bl.s));
    await api(Cp.pg, 'DELETE', `/api/users/${A.id}/block`);
  }

  check('sem erro de JS', !erros.length, erros.slice(0, 3).join(' | '));
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FALHA parou com erro:', String(e && e.stack || e).slice(0, 500)); console.log(`\n${ok} ok, ${fail + 1} falhas`); process.exit(1); });
