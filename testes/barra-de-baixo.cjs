/* Barra de baixo nova (pedido de 22/12/2026), só celular (até 1023 px):
   fundo liso (branco no claro, #0c111c no escuro) com linha fina em cima, sem pílula nem sombra; ícones de contorno de 26 px,
   inativo cinza, ativo azul-marinho (branco no escuro) com traço amarelo curto embaixo (16x3); todos reservam o espaço do traço (nada pula);
   + amarelo 46x34 (raio 14) dentro da barra; Alertas com bolinha vermelha e o número de novidades de Atrasos (máx. "9+"), sem avisos nada;
   Perfil com a foto pequena (26 px) no lugar do ícone, anel fino quando ativo; sem foto, ícone de pessoa; toque de 44 px.
   A barra continua escondida no status em tela cheia e na câmera. Telas 390x844 e 360x780, claro e escuro. Contas e textos inventados.
   Antes: falha. Depois: passa.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/barra-de-baixo.cjs  (CAPTURA=1 salva as capturas) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), DIR = path.join(ROOT, 'previas', 'barra-de-baixo'), CAP = !!process.env.CAPTURA;
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const stamp = Date.now(); const R = 2 + (Math.floor(stamp / 8) % 8);
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  const limpa = () => { try { sql('DELETE FROM pw_log'); } catch {} };
  let n = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    for (let i = 0; i < 5; i++) { limpa(); const rs = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `bb${n++}x${stamp}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: R, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (rs.s === 200 || rs.s === 201) break; await sleep(400); }
    return { c, pg, nome, me: (await api(pg, 'GET', '/api/me')).d.user };
  };
  const EU = await conta('Leitora Barra Inventada');
  const SF = await conta('Sem Foto Barra Inventada');
  const AM = await conta('Amiga Status Inventada');
  limpa(); const k = await EU.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#3a6ea5'; x.fillRect(0, 0, 300, 300); x.fillStyle = '#f5b301'; x.beginPath(); x.arc(150, 130, 70, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); const r = await fetch('/api/upload?w=300&h=300', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b }); return (await r.json()).key; });
  await api(EU.pg, 'PATCH', '/api/me', { avatar: k });
  limpa(); await api(EU.pg, 'POST', `/api/users/${AM.me.id}/follow`);
  limpa(); await api(AM.pg, 'POST', '/api/stories', { text: 'Status inventado para a tela cheia', bg: 1 });
  const avisos = (uid, q) => { sql(`DELETE FROM notifications WHERE user_id = '${uid}'`); for (let i = 0; i < q; i++) sql(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) VALUES ('bb${stamp}${uid.slice(0, 6)}${i}', '${uid}', 'notice', NULL, 'UniRad', '', 'Aviso inventado ${i}', 1, ${Date.now() - i * 1000}, 0)`); };
  if (CAP) fs.mkdirSync(DIR, { recursive: true });

  const TELAS = [[390, 844, 'claro'], [360, 780, 'escuro'], [390, 844, 'escuro'], [360, 780, 'claro']];
  for (const [W, H, tema] of TELAS) {
    const tag = `${W} ${tema}`, escuro = tema === 'escuro';
    const abre = async (P) => {
      const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies(await P.c.cookies());
      await c.addInitScript((tm) => { try { localStorage.setItem('unirad-tema', tm); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-onb', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_retro2026_x', '1'); } catch {} }, tema);
      const pg = await c.newPage(); const err = []; pg.on('pageerror', (e) => err.push(String(e)));
      await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 25000 }); await sleep(1200);
      return { c, pg, err };
    };
    const toque = async (pg, sel) => { const el = await pg.locator(sel).locator('visible=true').first().elementHandle({ timeout: 8000 }); const b = await el.boundingBox(); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(1000); };
    const barra = (pg) => pg.evaluate(() => {
      const nv = document.querySelector('nav.nav'), rn = nv.getBoundingClientRect(), cs = getComputedStyle(nv);
      const its = [...nv.children].filter((b) => b.getClientRects().length && getComputedStyle(b).display !== 'none');
      return { bg: cs.backgroundColor, bt: cs.borderTopWidth + ' ' + cs.borderTopColor, sombra: cs.boxShadow, h: Math.round(rn.height), top: Math.round(rn.top),
        itens: its.map((b) => { const a = getComputedStyle(b, '::after'), bf = getComputedStyle(b, '::before'), ico = [...b.children].find((e) => e.getClientRects().length && (e.tagName === 'svg' || e.tagName === 'IMG')), r = b.getBoundingClientRect(), ri = ico ? ico.getBoundingClientRect() : null;
          return { t: b.dataset.t || b.dataset.action, on: b.classList.contains('on'), aria: b.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), btop: Math.round(r.top), bbot: Math.round(r.bottom), traco: a.content !== 'none' ? `${a.width}x${a.height} ${a.backgroundColor}` : 'nenhum', pilula: bf.content !== 'none' && bf.content !== '' && bf.backgroundColor !== 'rgba(0, 0, 0, 0)', icoBg: ico ? getComputedStyle(ico).backgroundColor : '', ico: ico ? ico.tagName : '', ix: ri && Math.round(ri.left), iy: ri && Math.round(ri.top), iw: ri && Math.round(ri.width), cor: ico ? getComputedStyle(ico).color : '', anel: ico && ico.tagName === 'IMG' ? getComputedStyle(ico).boxShadow : '', bg: getComputedStyle(b).backgroundColor, raio: getComputedStyle(b).borderRadius }; }) };
    });
    /* ===== cada aba ativa ===== */
    avisos(EU.me.id, 0);
    let { c, pg, err } = await abre(EU);
    try {
      const pos = [];
      for (const t of ['inicio', 'atrasos', 'direitos', 'perfil']) {
        await toque(pg, `nav.nav [data-t="${t}"]`); await sleep(500);
        const b = await barra(pg); pos.push(JSON.stringify(b.itens.map((x) => [x.ix, x.iy, x.iw])) + b.h);
        const ab = b.itens.filter((x) => x.t !== 'new-post'), plus = b.itens.find((x) => x.t === 'new-post');
        check(`${tag}: aba ${t}: só ela com o traço amarelo 16x3; as outras reservam o espaço sem cor`, ab.length === 4 && ab.every((x) => (x.t === t) === x.on) && ab.every((x) => x.traco === (x.on ? '16pxx3px rgb(245, 179, 1)' : '16pxx3px rgba(0, 0, 0, 0)')), JSON.stringify(ab.map((x) => [x.t, x.on, x.traco])));
        const ativoCor = escuro ? 'rgb(255, 255, 255)' : 'rgb(11, 31, 58)', inCor = escuro ? 'rgb(139, 148, 165)' : 'rgb(107, 114, 128)';
        check(`${tag}: aba ${t}: ativo ${escuro ? 'branco' : 'azul-marinho'}, inativos cinza, sem pílula`, ab.every((x) => !x.pilula && x.icoBg === 'rgba(0, 0, 0, 0)' && x.bg === 'rgba(0, 0, 0, 0)' && (x.ico === 'IMG' || x.cor === (x.on ? ativoCor : inCor))), JSON.stringify(ab.map((x) => [x.t, x.cor, x.pilula, x.icoBg, x.bg])));
        check(`${tag}: aba ${t}: fundo liso, linha fina em cima, sem sombra, 56 a 60 px`, b.bg === (escuro ? 'rgb(12, 17, 28)' : 'rgb(255, 255, 255)') && /^1px /.test(b.bt) && b.sombra === 'none' && b.h >= 56 && b.h <= 60, JSON.stringify([b.bg, b.bt, b.sombra, b.h]));
        check(`${tag}: aba ${t}: + amarelo 46x34 raio 14 dentro da barra; toque de 44 px em cada item`, !!plus && plus.w === 46 && plus.h === 34 && plus.raio === '14px' && plus.bg === 'rgb(245, 179, 1)' && plus.btop >= b.top && ab.every((x) => x.w >= 44 && x.h >= 44 && x.aria), JSON.stringify([plus, ab.map((x) => [x.w, x.h, x.aria])]));
        if (t === 'perfil') check(`${tag}: Perfil ativo: a foto pequena (26 px) com anel fino ${escuro ? 'branco' : 'azul-marinho'}`, ab[3].ico === 'IMG' && ab[3].iw === 26 && ab[3].anel.includes(escuro ? 'rgb(255, 255, 255)' : 'rgb(11, 31, 58)'), JSON.stringify(ab[3]));
        if (t === 'inicio') { const p = ab.find((x) => x.t === 'perfil'); check(`${tag}: Perfil inativo: a foto, sem anel`, p.ico === 'IMG' && p.iw === 26 && p.anel === 'none', JSON.stringify(p)); }
        if (CAP && W === 390 && (t === 'inicio' || t === 'perfil')) await pg.screenshot({ path: path.join(DIR, `${t === 'inicio' ? '1-inicio-ativo' : '2-perfil-ativo'}-${tema}.png`), clip: { x: 0, y: H - 160, width: W, height: 160 } });
      }
      check(`${tag}: trocar de aba não mexe nos ícones nem na altura`, pos.every((x) => x === pos[0]), pos.join(' | '));
      /* + abre publicar */
      await toque(pg, 'nav.nav .navplus'); await sleep(800);
      check(`${tag}: o + continua abrindo publicar`, await pg.evaluate(() => !!document.querySelector('.sheet textarea, .overlay textarea')));
      /* status em tela cheia esconde a barra */
      await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('.stbar'), null, { timeout: 25000 }); await sleep(1200);
      const am = await pg.evaluate(() => { const b = document.querySelector('.stbar [aria-label*="Amiga"]'); if (b) b.id = 'stAm'; return !!b; });
      if (am) { await toque(pg, '#stAm'); await sleep(1200); }
      const cob = async () => pg.evaluate(() => { const r = document.querySelector('nav.nav').getBoundingClientRect(); return [0.2, 0.5, 0.8].every((f) => { const e = document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2); return e && !e.closest('nav.nav'); }); });
      check(`${tag}: status em tela cheia: a barra fica escondida`, am && (await cob()));
      /* câmera (novo status) esconde a barra */
      await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('.stbar'), null, { timeout: 25000 }); await sleep(1200);
      await toque(pg, '.stbar > :first-child'); await sleep(1500);
      check(`${tag}: câmera (novo status): a barra fica escondida`, await cob());
    } catch (e) { check(`${tag}: tela`, false, e.message.split('\n')[0]); }
    check(`${tag}: sem erro na página`, !err.length, err.join(' | ')); await c.close();
    /* ===== contador de alertas ===== */
    /* desde 22/12/2026 o número de Alertas conta o que é novo em Atrasos (relatos da região) desde a última visita,
       não os Avisos (⚡); por isso 5 avisos não lidos ficam fora do número */
    for (const [q, esp] of [[3, '3'], [12, '9+'], [0, null]]) {
      avisos(EU.me.id, 5); ({ c, pg, err } = await abre(EU)); await sleep(1500); await pg.close();
      for (let i = 0; i < q; i++) sql(`INSERT INTO delays (id, user_id, region, hospital, type, month, days, created_at) VALUES ('bbd${stamp}${W}${tema}${q}${i}', '${AM.me.id}', ${R}, 'Hospital Inventado', 'Salário atrasado', '2026-11', 10, ${Date.now()})`);
      pg = await c.newPage(); pg.on('pageerror', (e) => err.push(String(e)));
      await pg.goto(B + '/', { waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('nav.nav'), null, { timeout: 25000 }); await sleep(1800);
      const bd = await pg.evaluate(() => { const b = document.querySelector('nav.nav [data-t="atrasos"] .nbt'); if (!b || !b.getClientRects().length) return null; const r = b.getBoundingClientRect(), i = b.parentElement.querySelector('svg').getBoundingClientRect(); return { t: b.textContent, bg: getComputedStyle(b).backgroundColor, canto: r.left > i.left + i.width / 2 - 2 && r.top < i.top + 8 }; });
      check(`${tag}: Alertas com ${q} relatos novos (e 5 avisos fora da conta): ${esp ? `bolinha vermelha "${esp}" no canto do ícone` : 'nada'}`, esp ? !!bd && bd.t === esp && /rgb\(2[0-5][0-9], [0-9]{1,2}, [0-9]{1,3}\)/.test(bd.bg) && bd.canto : !bd, JSON.stringify(bd));
      if (CAP && W === 390 && q === 3) await pg.screenshot({ path: path.join(DIR, `3-contador-de-alertas-${tema}.png`), clip: { x: 0, y: H - 160, width: W, height: 160 } });
      await c.close();
    }
    /* ===== sem foto: ícone de pessoa ===== */
    ({ c, pg, err } = await abre(SF));
    const sf = await barra(pg); const p = sf.itens.find((x) => x.t === 'perfil');
    check(`${tag}: Perfil sem foto: ícone de pessoa`, p.ico === 'svg' && p.iw === 26, JSON.stringify(p));
    await c.close();
  }
  for (const P of [EU, SF, AM]) await P.c.close();
  try { sql(`DELETE FROM delays WHERE id LIKE 'bbd${stamp}%'`); } catch {}
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
