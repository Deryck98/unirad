/* Polimento visual, lotes 1 a 3 (só celular): formulários com os botões fixos no fim, perigo vermelho no claro e no
   escuro, comunidade sem cortar o ⋮, "Qual o motivo?" como as outras janelas, um só botão secundário, uma só busca,
   um só jeito de escolher e fotos de 44 nas listas. No computador (1280) o botão secundário continua com contorno.
   Precisa do wrangler dev em :8787. Uso: node testes/polimento-lotes.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --command "${q}"`, { cwd: ROOT, stdio: 'pipe' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const act = async (pg, a, d = {}, ms = 900) => { await pg.evaluate(({ a, d }) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); (document.querySelector('#app') || document.body).appendChild(b); b.click(); b.remove(); }, { a, d }); await sleep(ms); };
/* cores: tudo passa por um canvas, então color-mix() e rgba() também viram números */
const UTIL = () => {
  window.cor = (c, fundo = '#fff') => { const k = document.createElement('canvas'); k.width = k.height = 1; const x = k.getContext('2d', { willReadFrequently: true }); x.fillStyle = fundo; x.fillRect(0, 0, 1, 1); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const L = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  window.contraste = (a, b) => { const [x, y] = [L(a), L(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  window.R = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  window.letra = (e) => { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return { x: r.x, r: r.right, w: r.width }; };
};

(async () => {
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const errs = [];
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `pl${k++}x${stamp}@ex.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    return { c, pg, s: r.s, id: ((await api(pg, 'GET', '/api/me')).d.user || {}).id };
  };
  const A = await conta('Ana Exemplo'), Bt = await conta('Bruno Modelo'), C = await conta('Carla Amostra');
  for (const X of [Bt, C]) await api(X.pg, 'POST', `/api/users/${A.id}/follow`);
  await api(A.pg, 'POST', `/api/users/${Bt.id}/follow`);
  await api(Bt.pg, 'POST', '/api/stories', { text: 'Bom dia', bg: 1, anon: false }); /* Bruno com anel, Carla sem */
  const com = (await api(A.pg, 'POST', '/api/communities', { name: `Plantão ${String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('')}`, description: 'Grupo de exemplo.', color: 1 })).d.id;
  const cid = (await api(A.pg, 'POST', '/api/chats', { userId: Bt.id })).d.id; await api(Bt.pg, 'POST', `/api/chats/${cid}/messages`, { text: 'Oi, tudo bem?' });
  check('dados prontos', [A, Bt, C].every((x) => x.s === 201) && !!com && !!cid);
  const ck = await A.c.cookies();
  const abre = async (w, tema, logado = true, extra = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: w >= 1024 ? 800 : 664 }, serviceWorkers: 'block', ...extra });
    if (logado) await c.addCookies(ck);
    await c.addInitScript(`localStorage.setItem('unirad-tema', '${tema}');`); await c.addInitScript(UTIL);
    const pg = await c.newPage(); pg.on('pageerror', (e) => errs.push(e.message)); pg.on('dialog', (d) => d.dismiss());
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main,.welcome')); await sleep(700);
    return { c, pg };
  };
  const nova = async (pg) => { await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('main')); await sleep(600); };

  const roda = async (w, tema) => {
    const t = `${w} ${tema}`; const { c, pg } = await abre(w, tema);
    /* LOTE 1.1 e 1.6: botões fixos no fim, de ponta a ponta, sem nada por baixo, e alinhados */
    for (const [nome, a, aba] of [['Divulgar evento', 'ev-new'], ['Nova publicação', 'new-post'], ['Editar perfil', 'edit-profile', 'perfil'], ['Relatar atraso', 'new-delay', 'atrasos']]) {
      await nova(pg); if (aba) await act(pg, 'tab', { t: aba }); await act(pg, a, {}, 1100);
      const r = await pg.evaluate(() => {
        const s = document.getElementById('gsheet'), b = s && s.querySelector('.stickybtns'); if (!b) return null;
        s.scrollTop = Math.min(80, (s.scrollHeight - s.clientHeight) / 2); const S = R(s), q = R(b), bt = [...b.querySelectorAll('.btn')].map(R);
        const dentro = (x) => { const e = document.elementFromPoint(x, S.b - 3); return !!e && !!e.closest('.stickybtns'); };
        return { fim: S.b - q.b, esq: q.x - S.x, dir: S.r - q.r, cobre: [S.x + 6, S.x + S.w / 2, S.r - 6].every(dentro), topo: Math.abs(bt[0].y - bt[1].y), h: bt.map((x) => x.h) };
      });
      check(`${t}: ${nome}: botões encostam no fim e nada aparece por baixo`, r && Math.abs(r.fim) <= 1 && r.esq <= 1 && r.dir <= 1 && r.cobre, JSON.stringify(r));
      check(`${t}: ${nome}: os dois botões na mesma linha e com 48`, r && r.topo < 1 && r.h.every((h) => Math.round(h) === 48), r ? `${r.topo} ${r.h}` : 'sem botões');
    }
    /* LOTE 2: escolhas e título, na Nova publicação */
    await nova(pg); await act(pg, 'new-post', {}, 1100);
    const n = await pg.evaluate(() => {
      const s = document.getElementById('gsheet'), h = s.querySelector('h3'), l = letra(h), x = R(s.querySelector('.row.between .ghost')), S = R(s), g = R(s.querySelector('.grab i')), on = s.querySelector('.chip2.on'), of = s.querySelector('.chip2:not(.on)');
      return { fs: getComputedStyle(h).fontSize, meio: Math.abs((l.x + l.w / 2) - (S.x + S.w / 2)), fechar: S.r - x.r, linha: getComputedStyle(h.parentElement).borderBottomWidth, alca: g.w, chip: [R(on).h, R(of).h], raio: parseFloat(getComputedStyle(on).borderRadius), bg: cor(getComputedStyle(on).backgroundColor).join(), fg: cor(getComputedStyle(on).color).join(), borda: getComputedStyle(of).borderTopWidth };
    });
    check(`${t}: janela: alça de 36, título de 18 no meio, fechar à direita, linha embaixo`, n.alca === 36 && n.fs === '18px' && n.meio < 2 && n.fechar < 12 && n.linha === '1px', JSON.stringify(n));
    check(`${t}: escolhas: pílula de 36, marcada em ${tema === 'escuro' ? 'amarelo' : 'azul-marinho'}`, n.chip.every((h) => h === 36) && n.raio >= 18 && n.borda === '0px' && n.bg === (tema === 'escuro' ? '245,179,1' : '11,31,58'), JSON.stringify(n));
    /* LOTE 1.2 */
    await nova(pg); await act(pg, 'ask-delete');
    const d = await pg.evaluate(() => { const b = [...document.querySelectorAll('.sheet .btn')].find((x) => /Apagar tudo/.test(x.textContent)); const s = getComputedStyle(b), f = cor(s.backgroundColor), l = cor(s.color); return { f, l, k: contraste(f, l) }; });
    check(`${t}: "Apagar tudo" vermelho com letra branca`, d.f[0] > 180 && d.f[1] < 70 && d.f[2] < 70 && d.l.join() === '255,255,255' && d.k >= 4.5, JSON.stringify(d));
    /* LOTE 1.3 */
    await nova(pg); await act(pg, 'open-comms');
    const bu = await pg.evaluate(() => { const i = document.querySelector('.sheet input.csearch, .sheet .searchbar'); if (!i) return null; const s = getComputedStyle(i); return { h: R(i).h, r: parseFloat(s.borderRadius), b: s.borderTopWidth, lupa: i.matches('.searchbar') || /svg/.test(s.backgroundImage) }; });
    check(`${t}: Comunidades: busca de 44, pílula, sem contorno e com lupa`, bu && bu.h === 44 && bu.r >= 22 && bu.b === '0px' && bu.lupa, JSON.stringify(bu));
    await act(pg, 'comm-open', { id: com }, 1100);
    const m = await pg.evaluate(() => { const s = R(document.getElementById('gsheet')); const L = [...document.querySelector('.sheet [data-action="comm-leave"]').parentElement.querySelectorAll('.btn')].map(R); return { sobra: s.r - Math.max(...L.map((x) => x.r)), topo: Math.max(...L.map((x) => x.y)) - Math.min(...L.map((x) => x.y)), n: L.length }; });
    check(`${t}: comunidade: ⋮ inteiro dentro da janela e na mesma linha`, m.n === 4 && m.sobra >= 12 && m.topo < 1, JSON.stringify(m));
    /* LOTE 1.4 */
    await nova(pg); await act(pg, 'tab', { t: 'perfil' }, 1300);
    const e = await pg.evaluate(() => { const L = [...document.querySelectorAll('.phero.ig .pstats.rede span')].map(letra); return L.length < 3 ? null : L.slice(1).map((x, i) => x.x - L[i].r); });
    check(`${t}: perfil: "publicações" não encosta em "seguidores"`, e && e.every((v) => v >= 6), JSON.stringify(e));
    /* LOTE 1.8 e busca de Configurações */
    await act(pg, 'cfg-open');
    const g = await pg.evaluate(() => { const s = [...document.querySelectorAll('.sheet input.sw')].find((x) => !x.checked), S = document.querySelector('.sheet'), q = document.querySelector('.sheet .cfgbusca'); const f = cor(getComputedStyle(S).backgroundColor); return { k: contraste(cor(getComputedStyle(s).backgroundColor), f), bola: contraste(cor(getComputedStyle(s, '::after').backgroundColor), cor(getComputedStyle(s).backgroundColor)), h: R(q).h, b: getComputedStyle(q).borderTopWidth }; });
    if (tema === 'escuro') check(`${t}: chave desligada aparece no fundo escuro`, g.k >= 3 && g.bola >= 3, JSON.stringify(g));
    check(`${t}: Configurações: busca de 44 sem contorno`, g.h === 44 && g.b === '0px', JSON.stringify(g));
    /* LOTE 1.5 */
    await nova(pg);
    const v = await pg.evaluate(() => { const q = document.querySelector('.vtabs'); return { mg: [...q.querySelectorAll('label')].map((x) => getComputedStyle(x).marginTop + getComputedStyle(x).marginBottom), h: R(q).h }; });
    check(`${t}: abas de região sem os 24 px sobrando`, v.mg.length > 0 && v.mg.every((x) => x === '0px0px') && v.h <= 52, JSON.stringify(v));
    /* LOTE 3: listas e botão secundário */
    await act(pg, 'open-followers', {}, 1300);
    const f = await pg.evaluate(() => { const L = [...document.querySelectorAll('.sheet .frow')].filter((x) => /Bruno|Carla/.test(x.textContent)); return { n: L.length, anel: L.map((x) => !!x.querySelector('.avring')), foto: L.map((x) => R(x.querySelector('.avring') || x.querySelector('.avatar')).w), nome: L.map((x) => Math.round(letra(x.querySelector('.fname b, .fname')).x)), bt: [...document.querySelectorAll('.sheet .frow .btn.out')].slice(0, 2).map((b) => { const s = getComputedStyle(b); return { h: R(b).h, r: parseFloat(s.borderRadius), borda: cor(s.borderTopColor, '#f0f').join() === '255,0,255' || s.borderTopWidth === '0px', cinza: s.backgroundColor !== 'rgba(0, 0, 0, 0)' }; }) }; });
    check(`${t}: Seguidores: foto de 44 com e sem anel, nomes alinhados`, f.n >= 2 && f.anel.includes(true) && f.anel.includes(false) && f.foto.every((x) => x === 44) && new Set(f.nome).size === 1, JSON.stringify(f));
    check(`${t}: botão secundário: cinza, sem contorno, pílula de 40`, f.bt.length > 0 && f.bt.every((b) => b.h === 40 && b.r >= 20 && b.borda && b.cinza), JSON.stringify(f.bt));
    /* LOTE 1.9: "Qual o motivo?" */
    const perfil = () => pg.evaluate(() => ({ motivo: !!document.querySelector('.reasonbox'), perfil: !!document.querySelector('#gsheet .uhero') }));
    await nova(pg); await act(pg, 'view-user', { id: Bt.id }, 1300);
    await act(pg, 'report-user', { id: Bt.id }, 600);
    check(`${t}: "Qual o motivo?" tem alça`, await pg.evaluate(() => { const i = document.querySelector('.reasonbox .grab i'); return !!i && R(i).w === 36; }));
    await pg.evaluate(() => history.back()); await sleep(600);
    let p = await perfil(); check(`${t}: voltar fecha só o motivo, o perfil continua`, !p.motivo && p.perfil, JSON.stringify(p));
    if (p.perfil) {
      await act(pg, 'report-user', { id: Bt.id }, 600);
      const q = await pg.evaluate(() => R(document.querySelector('.reasonbox'))); const cdp = await c.newCDPSession(pg);
      const tp = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: w / 2, y }] });
      await tp('touchStart', q.y + 20); for (let y = 40; y <= 180; y += 20) await tp('touchMove', q.y + y); await tp('touchEnd'); await sleep(800);
      p = await perfil(); check(`${t}: deslizar para baixo fecha só o motivo`, !p.motivo && p.perfil, JSON.stringify(p));
      let corpo = null; await pg.route('**/api/users/*/report', (r) => { corpo = r.request().postDataJSON(); r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
      await act(pg, 'report-user', { id: Bt.id }, 600); await pg.click('.reasonbox [data-why="Perfil falso"]'); await sleep(700);
      p = await perfil(); check(`${t}: escolher o motivo envia a denúncia e mantém o perfil`, JSON.stringify(corpo || '').includes('Perfil falso') && !p.motivo && p.perfil, JSON.stringify(corpo));
      await pg.evaluate(() => history.back()); await sleep(700);
      p = await perfil(); check(`${t}: o voltar seguinte fecha o perfil (nenhum passo sobrando)`, !p.perfil, JSON.stringify(p));
    }
    /* denunciar pelo menu da conversa: o menu fecha, o motivo abre, e o histórico não perde nem ganha passo */
    await nova(pg); await act(pg, 'open-inbox'); await act(pg, 'chat-open', { id: cid }, 1300);
    const conv = () => pg.evaluate(() => ({ conversa: !!document.querySelector('textarea[placeholder="Mensagem"], [data-action="chat-conv-menu"]'), motivo: !!document.querySelector('.reasonbox') }));
    const c0 = await conv(); let env = 0; await pg.route('**/api/chats/*/messages/*/report', (r) => { env++; r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
    for (const sai of ['voltar', 'motivo']) {
      await act(pg, 'chat-conv-menu'); await pg.evaluate(() => document.querySelector('[data-action="chat-report"]').click()); await sleep(800);
      const c1 = await conv(); if (sai === 'voltar') await pg.evaluate(() => history.back()); else await pg.click('.reasonbox [data-why="Outro"]'); await sleep(700);
      const c2 = await conv(); check(`${t}: conversa: denunciar e ${sai === 'voltar' ? 'desistir pelo voltar' : 'escolher o motivo'} deixa a conversa aberta`, c0.conversa && c1.motivo && !c2.motivo && c2.conversa && env === (sai === 'voltar' ? 0 : 1), JSON.stringify([c0, c1, c2, env]));
    }
    await pg.evaluate(() => history.back()).catch(() => {}); await sleep(800);
    const c3 = await pg.evaluate(() => ({ app: !!document.querySelector('main, .sheet, [data-action="chat-open"]'), conversa: !!document.querySelector('[data-action="chat-conv-menu"]') })).catch(() => ({ app: false }));
    check(`${t}: conversa: depois da denúncia, o voltar fecha só a conversa e não sai do app`, c3.app && !c3.conversa && pg.url().startsWith(B), JSON.stringify(c3));
    await c.close();
    /* LOTE 1.7 */
    const Z = await abre(w, tema, false); await act(Z.pg, 'go-login');
    const z = await Z.pg.evaluate(() => { const b = [...document.querySelectorAll('.linkbtn')].find((x) => /Esqueci/.test(x.textContent)); return contraste(cor(getComputedStyle(b).color), cor(getComputedStyle(document.body).backgroundColor)); });
    check(`${t}: "Esqueci minha senha" com contraste de 4,5 ou mais`, z >= 4.5, z.toFixed(2)); await Z.c.close();
  };
  await Promise.all([[360, 'claro'], [360, 'escuro'], [390, 'claro'], [390, 'escuro']].map(([w, t]) => roda(w, t).catch((e) => check(`${w} ${t}: rodou até o fim`, false, e.message.slice(0, 200)))));
  const Y = await abre(1280, 'claro', true, { isMobile: false, hasTouch: false }); await act(Y.pg, 'open-followers', {}, 1300);
  const y = await Y.pg.evaluate(() => { const b = document.querySelector('.frow .btn.out'); return b ? cor(getComputedStyle(b).borderTopColor, '#f0f').join() : 'sem botão'; });
  check('computador (1280): o botão secundário continua com contorno', y !== '255,0,255' && y !== 'sem botão', y);
  check('nenhum erro de página', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(`\n${ok} OK, ${fail} falha(s)`); await br.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
