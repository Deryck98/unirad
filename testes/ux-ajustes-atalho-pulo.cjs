/* Ajustes (dez/2026):
   1) Atalho "Vagas" ligado fica selecionado de forma discreta: anel azul no círculo (sem fundo preenchido), sem "✕" (pedido do dono)
      e estado lido pelo leitor de tela. Os atalhos que só abrem tela não ficam marcados. Fileira inteira em 390 e 360 px.
   2) Pulo da reação ⚡ bem visível: o raio cresce 30–40% e volta com mola em 250–300 ms; o número desliza para cima.
      Post, comentário e conversa. Desfazer não anima. "Reduzir movimento" do aparelho: sem animação.
   Toque de verdade, 390 e 360 px, claro e escuro. Uso: node testes/ux-ajustes-atalho-pulo.cjs (CAPTURA=1 salva em previas/ux-ajustes) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => { try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString())[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'ux-ajustes');
const lum = (c) => { const v = (c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v289 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 289);
  sql('DELETE FROM pw_log');
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `uxa${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 13, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  const EU = await conta('Jurema Pitanga'), OU = await conta('Abel Caramelo'); /* nomes inventados */
  const novoPost = async () => { const q = await api(OU.pg, 'POST', '/api/posts', { text: 'Alguém de plantão hoje à noite? ' + Math.random().toString(36).slice(2, 6), cat: 'geral' }); const id = q.d && (q.d.id || (q.d.post && q.d.post.id)); await api(OU.pg, 'POST', `/api/posts/${id}/comments`, { text: 'Eu, até as sete' }); return id; };

  const tela = async (W, H, tema, reduz = false) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, reducedMotion: reduz ? 'reduce' : 'no-preference' }); await c.addCookies(await EU.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad-abriu', '1'); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_mconv_x', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await pg.waitForSelector('.post', { timeout: 10000 }).catch(() => {}); await sleep(600);
    const tap = async (sel, w = 0) => { const p = await pg.$eval(sel, (e) => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await pg.touchscreen.tap(p[0], p[1]); await sleep(w); };
    return { c, pg, av, tap };
  };
  /* animações do pulo logo depois do toque: nome, duração, maior escala e se tem mola (volta abaixo de 1 e passa de 1 de novo) */
  const pulo = (pg, sel) => pg.evaluate((sel) => {
    const b = document.querySelector(sel); if (!b) return null;
    return b.getAnimations({ subtree: true }).map((a) => {
      const sc = a.effect.getKeyframes().map((f) => { const m = /scale\(([\d.]+)\)/.exec(f.transform || ''); return m ? Number(m[1]) : (f.transform === 'none' ? 1 : null); }).filter((x) => x !== null);
      let mola = false; for (let i = 1; i < sc.length; i++) if (sc[i - 1] < 1 && sc.slice(i).some((x) => x > 1.01)) mola = true;
      return { nome: a.animationName, ms: a.effect.getTiming().duration, max: sc.length ? Math.max(...sc) : 0, mola, alvo: a.effect.target.tagName.toLowerCase() };
    });
  }, sel);

  for (const [W, H] of [[390, 844], [360, 780]]) for (const tema of ['claro', 'escuro']) {
    const t = `${W} ${tema}`;
    const PID = await novoPost();
    const T = await tela(W, H, tema);
    /* ---- 1) atalho Vagas */
    const antes = await T.pg.$$eval('main.feed .pills .atb.on', (a) => a.length);
    await T.tap('main.feed .pills [data-c="vagas"]', 900);
    const v = await T.pg.evaluate(() => {
      const b = document.querySelector('main.feed .pills .atb.on'); if (!b) return null;
      const d = document.createElement('div'); d.style.color = 'var(--blue)'; document.body.appendChild(d); const azul = getComputedStyle(d).color; d.remove(); const ic = getComputedStyle(b.querySelector('.atic'));
      const cs = getComputedStyle(b), lab = b.querySelector('.atl'), W = document.documentElement.clientWidth;
      const bs = [...document.querySelectorAll('main.feed .pills .atb')];
      return { bg: cs.backgroundColor, azul, borda: ic.borderTopColor, anel: ic.boxShadow, xcor: getComputedStyle(b.querySelector('.atx') || b).color, fundoPag: getComputedStyle(document.body).backgroundColor, cor: getComputedStyle(lab).color, txt: lab.textContent.trim(), pressed: b.getAttribute('aria-pressed'), lab: b.getAttribute('aria-label') || '', marcados: document.querySelectorAll('main.feed .pills .atb.on, main.feed .pills .atb[aria-pressed="true"]').length,
        inteiros: bs.every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= W + 0.5; }), cortado: bs.some((x) => { const l = x.querySelector('.atl'); return l.scrollWidth > l.clientWidth + 0.5; }) };
    });
    check(`${t}: nada marcado antes de filtrar`, antes === 0, String(antes));
    check(`${t}: Vagas ligado: discreto, sem fundo preenchido`, !!v && /rgba\(0, 0, 0, 0\)|transparent/.test(v.bg), v && v.bg);
    check(`${t}: Vagas ligado: anel azul no círculo`, !!v && v.borda === v.azul && v.anel.includes(v.azul), JSON.stringify(v && { b: v.borda, a: v.anel, azul: v.azul }));
    check(`${t}: Vagas ligado: nome limpo, sem "✕"`, !!v && v.txt === 'Vagas', v && v.txt);
    check(`${t}: leitor de tela: "pressionado" e "filtro ligado"`, !!v && v.pressed === 'true' && /filtro ligado/.test(v.lab), v && `${v.pressed} | ${v.lab}`);
    check(`${t}: só o filtro fica marcado; fileira inteira e sem corte`, !!v && v.marcados === 1 && v.inteiros && !v.cortado, JSON.stringify(v && { m: v.marcados, i: v.inteiros, c: v.cortado }));
    if (CAP && W === 390) { fs.mkdirSync(DIR, { recursive: true }); await T.pg.evaluate(() => window.scrollTo(0, 0)); await sleep(200); await T.pg.screenshot({ path: path.join(DIR, `depois-vagas-ligado-${W}-${tema}.png`) }); }
    await T.tap('main.feed .pills .atb.on', 300); await T.pg.waitForFunction(() => !document.querySelector('main.feed .pills .atb.on'), null, { timeout: 5000 }).catch(() => {});
    check(`${t}: tocar de novo desliga (nada marcado)`, (await T.pg.$$eval('main.feed .pills .atb.on', (a) => a.length)) === 0);
    /* ---- 2) pulo da reação no post */
    const sel = `.post [data-action="like"][data-id="${PID}"]`;
    await T.pg.waitForSelector(sel, { timeout: 8000 }).catch(() => {});
    await T.tap(sel, 25);
    let a = await pulo(T.pg, sel) || [];
    const ic = a.find((x) => x.nome === 'rxpop'), nu = a.find((x) => x.nome === 'numup');
    check(`${t}: post: o raio cresce 30–40% e volta com mola em 250–300 ms`, !!ic && ic.max >= 1.3 && ic.max <= 1.41 && ic.mola && ic.ms >= 250 && ic.ms <= 300, JSON.stringify(ic));
    check(`${t}: post: o número desliza para cima (200–300 ms)`, !!nu && nu.ms >= 200 && nu.ms <= 300, JSON.stringify(nu));
    await sleep(700); await T.tap(sel, 25);
    a = await pulo(T.pg, sel) || [];
    check(`${t}: post: desfazer não anima`, !a.some((x) => x.nome === 'rxpop'), JSON.stringify(a));
    await sleep(600);
    /* ---- comentário */
    await T.tap(`.post [data-action="open-comments"][data-id="${PID}"]`, 900); await T.pg.waitForSelector('.clike', { timeout: 8000 }).catch(() => {}); await sleep(400);
    await T.tap('.clike', 25);
    a = await pulo(T.pg, '.clike') || [];
    const cc = a.find((x) => x.nome === 'rxpop');
    check(`${t}: comentário: o raio cresce e volta com mola em 250–300 ms`, !!cc && cc.max >= 1.3 && cc.mola && cc.ms >= 250 && cc.ms <= 300, JSON.stringify(cc));
    await sleep(600); await T.tap('.clike', 25);
    check(`${t}: comentário: desfazer não anima`, !((await pulo(T.pg, '.clike')) || []).some((x) => x.nome === 'rxpop'));
    /* ---- conversa: a reação nova (mesma regra de CSS que o app aplica) */
    const ch = await T.pg.evaluate(() => { const r = document.createElement('div'); r.className = 'rx me'; r.innerHTML = '<span class="rxchip" data-e="x">👍<i>2</i></span>'; document.body.appendChild(r); const sp = r.querySelector('span'), i = r.querySelector('i'); const o = { a: getComputedStyle(sp).animationName, d: parseFloat(getComputedStyle(sp).animationDuration) * 1000, n: getComputedStyle(i).animationName, nd: parseFloat(getComputedStyle(i).animationDuration) * 1000 }; r.remove(); return o; });
    check(`${t}: conversa: a reação pula em 250–300 ms e o número desliza`, ch.a === 'rxchip' && ch.d >= 250 && ch.d <= 300 && ch.n === 'numup' && ch.nd >= 200, JSON.stringify(ch));
    check(`${t}: sem erros nem bloqueio de segurança`, !T.av.length, T.av.join(' | '));
    await T.c.close();
  }
  /* "reduzir movimento" do aparelho: sem pulo */
  {
    const PID = await novoPost();
    const R = await tela(390, 844, 'claro', true);
    const sel = `.post [data-action="like"][data-id="${PID}"]`;
    await R.pg.waitForSelector(sel, { timeout: 8000 }).catch(() => {});
    await R.tap(sel, 25);
    const a = (await pulo(R.pg, sel)) || [];
    check('reduzir movimento: sem pulo nem deslize', !a.some((x) => x.nome === 'rxpop' || x.nome === 'numup'), JSON.stringify(a));
    await R.c.close();
  }
  await br.close();
  console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
