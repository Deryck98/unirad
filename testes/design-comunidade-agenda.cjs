/* Etapa 7, lote A (comunidade e agenda): itens 10 e 12 da revisão de design.
   10) "Apagar comunidade" sai do topo da comunidade e vai para o menu ⋯ (só para quem administra);
       "Criar comunidade" e "Divulgar evento ou curso" vão de ponta a ponta no celular (padrão do polimento, lote 2), com 44 de altura.
   12) Agenda: o local vira um link discreto "Ver no mapa" (com ícone) e "Eu vou" fica como o botão principal.
   Roda igual antes e depois (antes: falha; depois: passa).
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/design-comunidade-agenda.cjs */
const { chromium, devices } = require('playwright');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  await c.addInitScript(() => { localStorage.setItem('unirad-tema', 'claro'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); });
  const pg = await c.newPage(); await pg.goto(B + '/api/health');
  pg.on('dialog', (d) => d.accept());
  let me = null;
  for (let i = 0; i < 5 && !me; i++) { const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `Clara Agenda ${tag}`, email: `ca${i}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) me = r.d.user; }
  const cm = await api(pg, 'POST', '/api/communities', { name: `Grupo ${tag}`, description: 'Comunidade de teste' });
  const amanha = new Date(Date.now() + 3 * 86400e3).toISOString().slice(0, 10);
  await api(pg, 'POST', '/api/events', { title: `Curso ${tag}`, kind: 'Curso', date: amanha, time: '19:00', place: 'Auditório do Conselho Regional, Manaus', scope: 'regiao' });
  await pg.goto(B + '/'); await sleep(3800);
  const click = (sel) => pg.evaluate((sel) => document.querySelector(sel).click(), sel);
  const act = (action, extra = {}) => pg.evaluate(({ action, extra }) => { const b = document.createElement('button'); b.dataset.action = action; Object.assign(b.dataset, extra); document.body.appendChild(b); b.click(); b.remove(); }, { action, extra });

  console.log('— 10) Comunidades —');
  await act('open-comms'); await sleep(1500);
  const cr = await pg.evaluate(() => { const b = document.querySelector('[data-action="comm-new"]'), sh = b.closest('.sheet'); const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), sw: Math.round(sh.getBoundingClientRect().width) }; });
  check('"Criar comunidade" vai na largura da janela (mais de 85%)', cr.w > cr.sw * 0.85, `${cr.w} de ${cr.sw} px`);
  check('"Criar comunidade" tem pelo menos 44 px de altura para o toque', cr.h >= 44, `${cr.h} px`);
  await act('comm-open', { id: cm.d.id }); await sleep(1800);
  const vis = await pg.evaluate(() => [...document.querySelectorAll('.sheet button')].filter((b) => /Apagar comunidade/.test(b.textContent) && b.offsetParent).length);
  check('na comunidade, "Apagar comunidade" não fica à vista no topo', vis === 0, `${vis} à vista`);
  const more = await pg.$('.sheet [data-action="comm-menu"]');
  check('quem administra tem o botão ⋯ (mais opções)', !!more);
  if (more) {
    await click('.sheet [data-action="comm-menu"]'); await sleep(500);
    const del = await pg.$('.sheet [data-action="comm-delete"]');
    check('no menu ⋯ aparece "Apagar comunidade"', !!del && /Apagar comunidade/.test(await del.textContent()));
    if (del) { await click('.sheet [data-action="comm-delete"]'); await pg.click('#motivo [data-why="ok"]', { timeout: 3000 }).catch(() => {}); /* v342: a pergunta é uma janela do app */ await sleep(1800); }
    const r = await api(pg, 'GET', `/api/communities/${cm.d.id}`);
    check('apagar pelo menu continua funcionando', r.s === 404, r.s);
  }
  await pg.goto(B + '/'); await sleep(3500);

  console.log('— 10 e 12) Agenda —');
  await act('open-agenda'); await sleep(1800);
  const ag = await pg.evaluate(() => { const b = document.querySelector('[data-action="ev-new"]'), sh = b.closest('.sheet'); return { w: Math.round(b.getBoundingClientRect().width), sw: Math.round(sh.getBoundingClientRect().width) }; });
  check('"Divulgar evento ou curso" vai na largura da janela (mais de 85%)', ag.w > ag.sw * 0.85, `${ag.w} de ${ag.sw} px`);
  const ev = await pg.evaluate(() => {
    const m = document.querySelector('.evcard .evmap'), go = document.querySelector('.evcard [data-action="ev-going"]');
    const cs = (e) => getComputedStyle(e);
    return m && go ? { mBtn: m.classList.contains('btn'), mBorder: cs(m).borderTopWidth, mBg: cs(m).backgroundColor, mH: Math.round(m.getBoundingClientRect().height), mTxt: m.textContent.trim(), goBg: cs(go).backgroundColor } : null;
  });
  check('o local do evento é um link discreto (sem caixa de botão)', ev && !ev.mBtn && (ev.mBorder === '0px') && /rgba\(0, 0, 0, 0\)|transparent/.test(ev.mBg), JSON.stringify(ev));
  check('o link do mapa diz "Ver no mapa" e tem 44 px de altura para o toque', ev && /Ver no mapa/.test(ev.mTxt) && ev.mH >= 44, ev && `${ev.mTxt} · ${ev.mH} px`);
  check('"Eu vou" é o botão principal (preenchido) enquanto a pessoa não confirmou', ev && !/rgba\(0, 0, 0, 0\)|transparent/.test(ev.goBg), ev && ev.goBg);
  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
