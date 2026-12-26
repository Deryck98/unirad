/* Post oficial: Notícia × Novidade do UniRad (pedido de 08/12/2026).
   1) Na tela de post oficial (Painel do fundador → Mais → Escrever notícia) há duas escolhas no topo: "Notícia" e
      "Novidade do UniRad". Notícia continua igual (imagem e fonte obrigatórias). Novidade: sem campo Fonte,
      imagem opcional; sai como UniRad com o selo verde e a etiqueta "Novidade".
   2) Só a conta oficial publica "Novidade" (usuário comum recebe erro).
   3) Posts programados aceitam o tipo "novidade", sem fonte.
   4) A tela não mostra mais a imagem quebrada "Prévia da notícia" antes de escolher a foto.
   5) Vídeo ou arquivo que não é foto: aviso claro "Aqui só entra foto. Escolha uma foto." (antes: aviso em branco).
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/novidade-oficial.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const ROOT = path.join(__dirname, '..');
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MSG = 'Aqui só entra foto. Escolha uma foto.';
const VIDEO = { name: 'plantao.mp4', mimeType: 'video/mp4', buffer: Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex') };
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome) => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript(() => { localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
    const pg = await c.newPage(); pg.setDefaultTimeout(5000); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) if ((await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `nv${n++}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false })).s === 201) break;
    return { c, pg, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const toasts = async (pg) => { const t = []; await pg.exposeFunction('_tt', (x) => t.push(x)); await pg.evaluate(() => { new MutationObserver(() => { const e = document.getElementById('toast'); if (e && e.textContent) window._tt(e.textContent); }).observe(document.body, { subtree: true, childList: true, characterData: true }); }); return t; };
  const btn = (pg, action, data = {}) => pg.evaluate(({ action, data }) => { const b = document.createElement('button'); b.dataset.action = action; Object.assign(b.dataset, data); document.body.appendChild(b); b.click(); b.remove(); }, { action, data });
  const fecha = async (pg) => { for (let k = 0; k < 5; k++) { await pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b) b.click(); }); await sleep(300); } };

  const F = await conta('Fundadora Novidade'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const U = await conta('Usuario Comum');
  const texto = `Novidade ${tag}: agora dá para mandar foto nas conversas.`;

  /* ---------- 1 e 4: a tela ---------- */
  try {
    await F.pg.goto(B + '/'); await sleep(3500);
    await btn(F.pg, 'open-news'); await sleep(1200);
    const t0 = await F.pg.evaluate(() => { const f = document.querySelector('form[data-form=news]'); const im = document.getElementById('newsPrev'); return { f: !!f, chips: [...document.querySelectorAll('[data-action="news-kind"]')].map((b) => b.textContent.trim()), on: (document.querySelector('[data-action="news-kind"].on') || {}).textContent, src: !!(f && f.querySelector('input[name=src]')), prev: im ? getComputedStyle(im).display : 'sem' }; });
    check('tela oficial: escolhas "Notícia" e "Novidade do UniRad" no topo, começa em Notícia', JSON.stringify(t0.chips) === '["Notícia","Novidade do UniRad"]' && t0.on === 'Notícia', JSON.stringify(t0));
    check('Notícia: campo Fonte continua', t0.src);
    check('sem imagem quebrada "Prévia da notícia" antes de escolher a foto', t0.prev === 'none', t0.prev);
    /* notícia sem fonte continua barrada */
    await F.pg.evaluate(() => { document.querySelector('form[data-form=news] textarea[name=cap]').value = 'Texto de notícia com mais de dez letras.'; });
    await F.pg.locator('form[data-form=news] button[type=submit]').tap(); await sleep(600);
    const e1 = await F.pg.evaluate(() => [...document.querySelectorAll('.cpmsg,#formError')].map((x) => x.textContent).join(' '));
    check('Notícia sem imagem/fonte continua barrada como hoje', /imagem da notícia|fonte/i.test(e1), e1);
    /* troca para Novidade (o texto digitado fica) */
    await F.pg.locator('[data-action="news-kind"][data-v="novidade"]').tap(); await sleep(600);
    const t1 = await F.pg.evaluate(() => { const f = document.querySelector('form[data-form=news]'); return { kind: f && f.dataset.kind, src: !!(f && f.querySelector('input[name=src]')), cap: f && f.querySelector('textarea[name=cap]').value, title: (document.querySelector('.sheet h2, .sheet .shead b, .sheet header') || {}).textContent || '', pick: (document.querySelector('[data-action="news-pick"]') || {}).textContent || '' }; });
    check('Novidade: sem campo Fonte e imagem opcional', t1.kind === 'novidade' && !t1.src && /opcional/i.test(t1.pick), JSON.stringify(t1));
    check('trocar de Notícia para Novidade não apaga o texto digitado', t1.cap === 'Texto de notícia com mais de dez letras.', t1.cap);
    await F.pg.fill('form[data-form=news] textarea[name=cap]', texto);
    await F.pg.locator('form[data-form=news] button[type=submit]').tap(); /* antes de enviar, mostra quantas pessoas recebem */ await F.pg.waitForSelector('#motivo [data-why="ok"]'); await sleep(300); await F.pg.click('#motivo [data-why="ok"]'); await sleep(2500);
    const feed = await api(F.pg, 'GET', '/api/posts?scope=brasil&cat=tudo');
    const po = (feed.d && feed.d.posts || []).find((p) => p.text === texto);
    check('Novidade publicada sem fonte, como UniRad oficial, tipo "novidade"', !!po && po.official && po.cat === 'novidade' && !/Fonte:/.test(po.text), JSON.stringify(po && { official: po.official, cat: po.cat, author: po.author }));
    await U.pg.goto(B + '/'); await sleep(3000);
    await U.pg.locator('[data-action="view"][data-v="brasil"]').first().tap(); await sleep(3000);
    const card = await U.pg.evaluate((tx) => { const a = [...document.querySelectorAll('article.post')].find((x) => x.textContent.includes(tx)); if (!a) return null; const ch = a.querySelector('.chip.c-novidade'); return { chip: ch && ch.textContent.trim(), selo: !!a.querySelector('.ochk'), nome: a.textContent.includes('UniRad') }; }, texto);
    check('no feed: autor UniRad, selo verde e etiqueta "Novidade"', !!card && card.chip === 'Novidade' && card.selo && card.nome, JSON.stringify(card));
  } catch (e) { check('tela oficial: parou com erro', false, String(e.message).split('\n')[0]); await fecha(F.pg).catch(() => {}); }

  /* ---------- 2: só a conta oficial ---------- */
  try {
    const r = await api(U.pg, 'POST', '/api/posts', { cat: 'novidade', scope: 'brasil', anon: false, text: 'Tentando publicar novidade como comum.' });
    check('usuário comum não publica "Novidade"', r.s === 400, String(r.s));
    const r2 = await api(U.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Post comum ${tag} continua normal.` });
    check('post comum continua normal', r2.s === 201, String(r2.s));
  } catch (e) { check('regras: parou com erro', false, String(e.message).split('\n')[0]); }

  /* ---------- 3: posts programados ---------- */
  try {
    const d = new Date(Date.now() - 4 * 3600e3 + 5 * 86400e3); const dia = `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
    const ruim = await api(F.pg, 'POST', '/api/admin/agenda/conferir', { csv: `data,horario,tipo,titulo,texto,opcoes,fonte\n${dia},09:00,novidade,Novidade,Texto da novidade programada.,,Instagram` });
    const ruimS = ruim.s === 400 || (ruim.d && ruim.d.erros && ruim.d.erros.length);
    const sv = await api(F.pg, 'POST', '/api/admin/agenda', { csv: `data,horario,tipo,titulo,texto,opcoes,fonte\n${dia},09:00,novidade,Novidade ${tag},Agora dá para mandar foto nas conversas.,,` });
    check('agenda aceita o tipo "novidade" sem fonte', sv.s === 201 && sv.d.itens[0].tipo === 'novidade', JSON.stringify(sv.d).slice(0, 160));
    check('agenda: "novidade" com fonte é recusada com explicação', !!ruimS && /fonte/i.test(JSON.stringify(ruim.d.erros)), JSON.stringify(ruim.d).slice(0, 160));
    const it = sv.d.itens[0];
    const pub = await api(F.pg, 'POST', `/api/admin/agenda/${it.id}/publicar`);
    const pid = pub.d && pub.d.item && pub.d.item.postId;
    const p2 = await api(F.pg, 'GET', `/api/posts?one=${pid}`);
    const po2 = (p2.d && p2.d.posts || []).find((p) => p.id === pid);
    check('post programado "novidade" sai como UniRad, tipo novidade, sem "Fonte:"', !!po2 && po2.official && po2.cat === 'novidade' && !/Fonte:/.test(po2.text), JSON.stringify(po2 && { cat: po2.cat, official: po2.official }));
    const img = await F.pg.evaluate(async () => { try { const { MODELOS } = await import('/cartaz.js'); return MODELOS.novidade ? MODELOS.novidade.tag : null; } catch (e) { return String(e); } });
    check('cartaz do tipo novidade: "NOVIDADE DO UNIRAD"', img === 'NOVIDADE DO UNIRAD', String(img));
  } catch (e) { check('agenda: parou com erro', false, String(e.message).split('\n')[0]); }

  /* ---------- 5: vídeo ---------- */
  try {
    await U.pg.goto(B + '/'); await sleep(3500); const T = await toasts(U.pg);
    await btn(U.pg, 'new-post'); await sleep(1200); await U.pg.setInputFiles('#photoIn', VIDEO); await sleep(1500);
    check('post: vídeo mostra "Aqui só entra foto. Escolha uma foto."', T.includes(MSG), JSON.stringify(T));
    await fecha(U.pg); T.length = 0;
    await btn(U.pg, 'new-story'); await sleep(1500); await U.pg.setInputFiles('#snFile', VIDEO); await sleep(1500);
    check('status: vídeo mostra a mesma frase', T.includes(MSG), JSON.stringify(T));
    await fecha(U.pg);
  } catch (e) { check('vídeo: parou com erro', false, String(e.message).split('\n')[0]); }

  sql(`UPDATE users SET is_admin = 0 WHERE id = '${F.me.id}'`);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
