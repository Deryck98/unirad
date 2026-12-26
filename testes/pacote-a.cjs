/* Pacote A (dez/2026).
   Confere:
   1) sem faixa fixa no topo do Início, para ninguém: o servidor não manda mais "announcement" no feed e a tela não mostra
      a faixa, mesmo com um aviso fixo ATIVO no banco (que continua lá, sem ser apagado nem desativado);
   2) "Publicar aviso do UniRad" (Perfil > Configurações e Painel) abre o post normal já com Aviso, "Publicar como UniRad"
      e Brasil todo; o post sai oficial, categoria Aviso, Brasil todo e aparece em TODAS as regiões (por 30 dias) e no Brasil todo;
      selo verde no Aviso oficial; Aviso de pessoa comum continua amarelo;
   3) ícone ativo da barra de baixo (celular): claro = pílula amarela com ícone azul-marinho; escuro = ícone amarelo;
      sem mudar a posição dos ícones; computador (1280) igual ao de antes;
   4) sw.js v199; sem estouro e sem erro de JS.
   Antes (main): falha. Depois (branch): passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/pacote-a.cjs */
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
const DAY = 86400000;

(async () => {
  check('sw.js v199 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 199);
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, region, dev, tema = 'claro') => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...(dev || {}), serviceWorkers: 'block' });
    await c.addInitScript((t) => { if (!localStorage.getItem('unirad-tema')) localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, tema);
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `pa${n++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me, errs };
  };
  const ids = async (pg, scope, cat = 'tudo') => ((await api(pg, 'GET', `/api/posts?scope=${scope}&cat=${cat}`)).d.posts || []).map((p) => p.id);

  const F = await conta('Fundadora Pacote', 8, devices['iPhone 13']);
  rows(`UPDATE users SET is_admin = 1 WHERE id = '${F.me.id}'`);
  const U = await conta('Ana Pacote', 5, devices['iPhone 13']);
  const V = await conta('Vitor Pacote', 12);

  /* 1) aviso fixo antigo ATIVO no banco: não aparece em lugar nenhum, e continua no banco */
  const textoAntigo = `Aviso fixo antigo ${tag}`;
  const an = await api(F.pg, 'POST', '/api/announcement', { text: textoAntigo });
  check('aviso fixo antigo criado e ativo no banco (situação de hoje na produção)', an.s === 201 && rows(`SELECT COUNT(*) AS n FROM announcements WHERE active = 1 AND text = '${textoAntigo}'`)[0].n === 1, String(an.s));
  const feed = (await api(U.pg, 'GET', '/api/posts?scope=5&cat=tudo')).d;
  check('servidor: o feed não traz mais o aviso fixo', feed && !('announcement' in feed), feed ? Object.keys(feed).join(',') : '');
  for (const tema of ['claro', 'escuro']) {
    await U.pg.evaluate((t) => localStorage.setItem('unirad-tema', t), tema);
    await U.pg.goto(B + '/'); await sleep(2500);
    const t = await U.pg.evaluate((txt) => ({ faixa: !!document.querySelector('.annc'), texto: document.body.innerText.includes(txt) }), textoAntigo);
    check(`${tema}: sem faixa fixa no topo do Início e o texto antigo não aparece no feed`, !t.faixa && !t.texto, JSON.stringify(t));
  }

  /* 2) "Publicar aviso do UniRad" abre o post normal já preenchido */
  await F.pg.goto(B + '/'); await sleep(2500);
  await F.pg.click('[data-action="tab"][data-t="perfil"]'); await sleep(900);
  await F.pg.click('.lrow[data-action="open-announce"]'); await sleep(800);
  const fm = await F.pg.evaluate(() => ({ cat: (document.getElementById('catSel') || {}).value, ofc: !!(document.getElementById('ofcChk') || {}).checked, scope: (document.getElementById('scopeSel') || {}).value, anonHidden: !!(document.getElementById('anonBox') || { hidden: true }).hidden, titulo: (document.querySelector('#gsheet h3') || {}).textContent }));
  check('Configurações > "Publicar aviso do UniRad" abre o post com Aviso, UniRad oficial e Brasil todo', fm.cat === 'aviso' && fm.ofc && fm.scope === 'brasil' && fm.anonHidden, JSON.stringify(fm));
  const textoNovo = `Reunião da categoria ${tag}`;
  await F.pg.fill('#gsheet textarea[name="text"]', textoNovo);
  await F.pg.click('#gsheet button[type="submit"]'); await sleep(2500);
  const pr = rows(`SELECT id, official, cat, scope, region FROM posts WHERE text = '${textoNovo}'`)[0] || {};
  check('o post sai oficial, categoria Aviso, Brasil todo e região 0 (todas)', pr.official === 1 && pr.cat === 'aviso' && pr.scope === 'brasil' && pr.region === 0, JSON.stringify(pr));
  check('aviso fixo antigo continua ativo no banco (não foi apagado nem desativado)', rows(`SELECT COUNT(*) AS n FROM announcements WHERE active = 1 AND text = '${textoAntigo}'`)[0].n === 1);
  check('Aviso do UniRad aparece no feed da 5ª Região', (await ids(U.pg, 5)).includes(pr.id));
  check('Aviso do UniRad aparece no feed da 12ª Região', (await ids(V.pg, 12)).includes(pr.id));
  check('Aviso do UniRad aparece em uma região sem ninguém (19ª)', (await ids(V.pg, 19)).includes(pr.id));
  check('Aviso do UniRad aparece no Brasil todo', (await ids(V.pg, 'brasil')).includes(pr.id));
  check('filtro "Avisos" da região mostra o Aviso do UniRad', (await ids(U.pg, 5, 'aviso')).includes(pr.id));
  check('filtro "Vagas" da região não mostra o Aviso', !(await ids(U.pg, 5, 'vagas')).includes(pr.id));
  const fd = (await ids(U.pg, 5)); check('sem duplicar o Aviso no feed da região', fd.filter((x) => x === pr.id).length === 1);
  /* quem publica pelo Painel também cai no mesmo formulário */
  await F.pg.evaluate(() => { const b = document.querySelector('[data-action="close-modal"]'); if (b) b.click(); }); await sleep(400);
  await F.pg.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-admin'; document.body.appendChild(b); b.click(); b.remove(); }); await sleep(1500);
  await F.pg.click('[data-action="adm-tab"][data-v="avi"]'); await sleep(1200);
  const pb = await F.pg.$('.btn[data-action="open-announce"]');
  if (pb) { await pb.click(); await sleep(800); }
  const fm2 = await F.pg.evaluate(() => ({ cat: (document.getElementById('catSel') || {}).value, ofc: !!(document.getElementById('ofcChk') || {}).checked }));
  check('Painel > "Publicar aviso do UniRad" abre o mesmo formulário', !!pb && fm2.cat === 'aviso' && fm2.ofc, JSON.stringify(fm2));
  await F.pg.evaluate(() => { const b = document.querySelector('#gsheet [data-action="close-modal"]'); if (b) b.click(); }); await sleep(500);
  check('cancelar volta ao Painel', await F.pg.evaluate(() => /Painel/i.test((document.querySelector('#gsheet h3') || {}).textContent || '') || !!document.querySelector('[data-action="open-announce"].btn')));

  /* aviso de pessoa comum: só na região dela e com a cor de sempre */
  const pc = await api(U.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: `Aviso comum ${tag}` }); sql(`UPDATE posts SET cat = 'aviso' WHERE text = 'Aviso comum ${tag}'`); /* Aviso de pessoa: só existe de antes (hoje é só da conta oficial) */
  const pcId = pc.d && (pc.d.id || (pc.d.post && pc.d.post.id));
  const pcRow = rows(`SELECT id, region, official FROM posts WHERE text = 'Aviso comum ${tag}'`)[0] || {};
  check('Aviso de pessoa comum continua na região dela (5ª) e não vai para a 12ª', pcRow.region === 5 && pcRow.official === 0 && !(await ids(V.pg, 12)).includes(pcRow.id), JSON.stringify(pcRow) + ' ' + pcId);

  for (const tema of ['claro', 'escuro']) {
    await U.pg.evaluate((t) => localStorage.setItem('unirad-tema', t), tema);
    await U.pg.goto(B + '/'); await sleep(2800);
    const cores = await U.pg.evaluate(({ a, b }) => {
      const chipOf = (id) => { const art = document.querySelector(`article.post[data-pid="${id}"]`); const ch = art && art.querySelector('.chip.c-aviso'); return ch ? getComputedStyle(ch).backgroundColor : null; };
      return { ofc: chipOf(a), comum: chipOf(b) };
    }, { a: pr.id, b: pcRow.id });
    const verde = tema === 'claro' ? 'rgb(227, 244, 234)' : 'rgb(23, 55, 38)';
    check(`${tema}: selo verde no Aviso do UniRad`, cores.ofc === verde, JSON.stringify(cores));
    check(`${tema}: Aviso de pessoa comum continua com a cor de antes (não verde)`, !!cores.comum && cores.comum !== verde, JSON.stringify(cores));

    /* 3) ícone ativo da barra de baixo */
    const nv = await U.pg.evaluate(() => {
      const vis = (e) => e.getBoundingClientRect().width > 0; const on = [...document.querySelectorAll('.nav button.on svg')].find(vis), off = [...document.querySelectorAll('.nav button:not(.on):not(.navplus) svg')].find(vis);
      const a = on.getBoundingClientRect(), b = off.getBoundingClientRect(), cs = getComputedStyle(on);
      return { bg: cs.backgroundColor, cor: getComputedStyle(on.closest('button')).color, raio: cs.borderTopLeftRadius, dy: Math.abs((a.top + a.height / 2) - (b.top + b.height / 2)), w: Math.round(b.width), h: Math.round(b.height), btnH: Math.round(on.closest('button').getBoundingClientRect().height), offBtnH: Math.round(off.closest('button').getBoundingClientRect().height) };
    });
    if (tema === 'claro') check('claro: ícone ativo azul-marinho sobre pílula amarela', nv.bg === 'rgb(245, 179, 1)' && nv.cor === 'rgb(11, 31, 58)' && nv.raio === '999px', JSON.stringify(nv));
    else check('escuro: ícone ativo amarelo, sem pílula', nv.cor === 'rgb(245, 179, 1)' && (nv.bg === 'rgba(0, 0, 0, 0)' || nv.bg === 'transparent'), JSON.stringify(nv));
    check(`${tema}: ícones continuam na mesma linha e com a mesma altura da barra`, nv.dy < 1 && nv.btnH === nv.offBtnH, JSON.stringify(nv));
    check(`${tema}: sem estouro e sem erro de JS`, !(await U.pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && U.errs.length === 0, U.errs[0] || '');
  }

  /* Aviso do UniRad com mais de 30 dias sai do feed das regiões, mas fica no Brasil todo */
  rows(`UPDATE posts SET created_at = ${Date.now() - 31 * DAY} WHERE id = '${pr.id}'`);
  check('mais de 30 dias: sai do feed das regiões', !(await ids(V.pg, 12)).includes(pr.id));
  check('mais de 30 dias: continua no Brasil todo', (await ids(V.pg, 'brasil')).includes(pr.id) || (await api(V.pg, 'GET', `/api/posts?one=${pr.id}`)).s === 200);

  /* computador: barra lateral igual à de antes (sem pílula amarela, fundo suave no item ativo) */
  const D = await conta('Dora Desktop', 5, { viewport: { width: 1280, height: 900 } });
  await D.pg.goto(B + '/'); await sleep(2500);
  const dk = await D.pg.evaluate(() => { const b = document.querySelector('.nav button.on'); const s = b.querySelector('svg'); return { svgBg: getComputedStyle(s).backgroundColor, btnBg: getComputedStyle(b).backgroundColor, faixa: !!document.querySelector('.annc') }; });
  check('computador: item ativo como antes (fundo suave, sem pílula amarela) e sem faixa fixa', (dk.svgBg === 'rgba(0, 0, 0, 0)' || dk.svgBg === 'transparent') && dk.btnBg !== 'rgb(245, 179, 1)' && dk.btnBg !== 'rgba(0, 0, 0, 0)' && !dk.faixa, JSON.stringify(dk));
  check('computador: sem estouro e sem erro de JS', !(await D.pg.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && D.errs.length === 0 && F.errs.length === 0, (D.errs[0] || F.errs[0] || ''));

  await br.close();
  console.log(`\n${ok} OK / ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); console.log(`\n${ok} OK / ${fail + 1} falhas`); process.exit(1); });
