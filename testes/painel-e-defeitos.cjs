/* Lote 1 da varredura visual (v391): "Onde denunciar" com o CRTR de cada região; Conversas e Loja sem internet com "Tentar de novo"; ícone das dicas do
   chat à vista no claro; Painel do fundador com campos no padrão, nada encavalado, nada vazando e todas as abas à vista. Nomes inventados.
   Uso: node testes/painel-e-defeitos.cjs (servidor local ligado). LARGURA=390|360, TEMA=claro|escuro */
const { chromium, devices } = require('playwright'), { execSync } = require('child_process'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), W = Number(process.env.LARGURA || 390), TEMA = process.env.TEMA || 'claro', st = Date.now(), sleep = (m) => new Promise((r) => setTimeout(r, m));
const sql = (q) => { const t = execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString(); return JSON.parse(t.slice(t.indexOf('[')))[0].results; };
let ok = 0, ruim = 0; const check = (n, c, x = '') => { if (c) ok++; else ruim++; console.log(`${c ? 'OK   ' : 'FALHA'} ${TEMA}, ${W}: ${n}${c || x === '' ? '' : `  — ${JSON.stringify(x).slice(0, 400)}`}`); };
(async () => {
  const br = await chromium.launch(); let n = 0; sql('DELETE FROM pw_log');
  const conta = async (nome, region) => { const c = await br.newContext(); let r; for (let i = 0; i < 6; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `pd${st}${W}${TEMA}x${n++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 8e4)) + 'T', role: 'Técnico em Radiologia', region, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; } const ck = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], id = (await r.json()).user.id; await c.clearCookies(); await c.addCookies([{ name: 'unirad_session', value: ck, url: B }]);
    return { id, ck, post: async (u, d) => (await c.request.post(B + '/api' + u, { data: d || {} })).json().catch(() => ({})) }; };
  const eu = await conta('Celeste Moringa', 8), par = await conta('Bento Graviola', 14), man = await conta('Nadir Cupuaçu', 19);
  sql(`UPDATE users SET verified = 1, email_ok_at = 1 WHERE id IN ('${eu.id}','${par.id}','${man.id}'); UPDATE users SET is_admin = 1 WHERE id = '${eu.id}'`);
  const cur = `pd-${st}-${W}-${TEMA}`; sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at) VALUES ('${cur}', '${cur}', '${eu.id}', 'Posicionamento radiográfico sem medo para iniciantes', 'Curso de exemplo.', 'online', 9700, 'https://exemplo.com.br/curso', 'aprovado', ${st}, ${st})`);
  await par.post(`/users/${eu.id}/follow`); await eu.post(`/users/${par.id}/follow`); const cid = (await eu.post('/chats', { userId: par.id })).id; await eu.post(`/chats/${cid}/messages`, { text: 'Troca o plantão de sábado?' });
  const abre = async (Q, semRegiao) => { const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: W === 390 ? 844 : 740 }, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies([{ name: 'unirad_session', value: Q.ck, url: B }]); c.setDefaultTimeout(9000);
    await c.addInitScript(([t, id]) => { const o = { 'unirad-tema': t, 'unirad-onb': '1', 'unirad-push-ask': String(Date.now()), unirad_feliz_visto: '2027', unirad_retro2026_x: '1', unirad_mconv_chk: String(Date.now()), ['unirad_sino_p_' + id]: '99', ['unirad_sino_p_' + id + 'b']: '99' }; for (const k in o) localStorage.setItem(k, o[k]); }, [TEMA, Q.id]);
    if (semRegiao) await c.route('**/api/me*', async (r) => { const x = await r.fetch(), j = await x.json(); if (j.user) j.user.region = null; await r.fulfill({ response: x, json: j }); });
    const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e))); p.on('console', (m) => { if (/Content Security/i.test(m.text())) p.erros.push(m.text()); }); await p.goto(B + '/'); await p.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('.nav [data-t=direitos]')); await sleep(900); return p; };
  const ac = (p, a, d = {}) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, [a, d]).then(() => sleep(900));
  /* A) Onde denunciar */
  const den = async (Q, x) => { const p = await abre(Q, x); await p.click('.nav [data-t=direitos]'); await p.waitForSelector('.drden'); await sleep(900); const r = await p.evaluate(() => { const e = [...document.querySelectorAll('.drden')], d = e[0]; return { t: d.textContent, l: [...d.querySelectorAll('a')].map((a) => a.href), todos: e.map((y) => y.textContent).join(' ') }; }); r.erros = p.erros; await p.context().close(); return r; };
  const [a7, a14, a19, a0] = await Promise.all([den(eu), den(par), den(man), den(eu, true)]);
  check('8ª Região: mostra o CRTR da 8ª e nada da 19ª', /CRTR da 8ª Região \(BA, AL e SE\)/.test(a7.t) && !/19|Manaus/.test(a7.todos) && a7.l.length === 2 && /crtr08\.org\.br/.test(a7.l[0]) && /conter\.gov\.br/.test(a7.l[1]), a7);
  check('14ª Região: mostra o site do CRTR 14', /CRTR da 14ª Região/.test(a14.t) && a14.l.some((l) => /crtr14/.test(l)) && !a14.l.some((l) => /crtr19/.test(l)), a14);
  check('19ª Região: continua com o site do CRTR 19', /CRTR da 19ª Região/.test(a19.t) && a19.l.some((l) => /crtr19/.test(l)), a19);
  check('sem região: só o caminho pelo CONTER', /No site do CONTER você encontra o CRTR da sua região/.test(a0.t) && !/\dª|undefined|null/.test(a0.t) && a0.l.length === 1, a0);
  /* C) sem internet */
  let p = await abre(man); const corta = (r) => r.abort(); await p.context().route('**/api/chats*', corta); await p.context().route('**/api/loja*', corta);
  const av = () => p.evaluate(() => ({ t: (document.querySelector('.sheet,#chlist,.chbody') || document.body).textContent, nc: !!document.querySelector('.naocar [data-action=tenta]'), comece: /Comece uma conversa/.test(document.body.textContent) }));
  await ac(p, 'open-inbox'); let r = await av(); check('Conversas sem internet: "Não carregou" com "Tentar de novo"', r.nc && !r.comece, r);
  await p.click('.naocar [data-action=tenta]').catch(() => {}); await sleep(1100); r = await av(); check('Conversas: tentou e continua sem internet, o aviso fica', r.nc && !r.comece, r);
  await p.context().unroute('**/api/chats*', corta); await p.click('.naocar [data-action=tenta]').catch(() => {}); await sleep(1400); r = await av(); check('Conversas: a internet voltou, "Tentar de novo" carrega (e vazia de verdade diz "Comece uma conversa")', !r.nc && r.comece, r);
  await p.goBack(); await sleep(500); await ac(p, 'lj-abrir'); r = await av(); check('Loja sem internet: "Não carregou" com "Tentar de novo"', r.nc, r);
  await p.context().unroute('**/api/loja*', corta); await p.click('.naocar [data-action=tenta]').catch(() => {}); await sleep(1400); check('Loja: a internet voltou, "Tentar de novo" mostra os produtos', !(await p.$('.naocar')) && !!(await p.$('.sheet .chip2')), await av());
  check('sem erro na página', !p.erros.length, p.erros); await p.context().close();
  p = await abre(eu); await ac(p, 'open-inbox'); await ac(p, 'chat-open', { id: cid }); await p.waitForSelector('.chtic').catch(() => {});
  const ct = await p.evaluate(() => { const e = document.querySelector('.chtic'); if (!e) return null; const s = getComputedStyle(e), f = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), l = (c) => { const [a, b, d] = f(c); return 0.2126 * a + 0.7152 * b + 0.0722 * d; }, a = l(s.color), b = l(s.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
  check('dicas do chat: ícone com contraste', ct > 3, ct); await p.context().close();
  /* D) Painel do fundador */
  p = await abre(eu); await ac(p, 'open-admin'); await sleep(600);
  const abas = await p.evaluate(() => { const u = document.querySelector('.utabs.adm'), R = u.getBoundingClientRect(); return [...u.children].map((b) => { const r = b.getBoundingClientRect(); return { v: b.dataset.v, dentro: r.left >= R.left - 1 && r.right <= R.right + 1 && r.right <= innerWidth, alt: r.height }; }); });
  check('as 11 abas à vista, sem rolar para o lado, com 44 px de toque', abas.length === 11 && abas.every((x) => x.dentro && x.alt >= 44), abas);
  for (const v of abas.map((x) => x.v)) {
    await p.click(`.utabs.adm [data-v=${v}]`); await p.waitForFunction(() => !document.querySelector('#gsheet .skel'), null, { timeout: 6000 }).catch(() => {}); await sleep(350);
    const m = await p.evaluate(() => { const g = document.getElementById('gsheet'), G = g.getBoundingClientRect(), vis = (e) => { const r = e.getBoundingClientRect(); return r.width && r.height; };
      const campos = [...g.querySelectorAll('.acard input:not([type=checkbox]):not([type=file]),.acard select,.acard textarea')].filter(vis).filter((e) => { const s = getComputedStyle(e); return parseFloat(s.borderRadius) < 12 || e.offsetHeight < 44 || /mono/.test(s.fontFamily) || s.borderTopStyle !== 'solid'; }).map((e) => e.id || e.dataset.k || e.tagName);
      const vaza = [...g.querySelectorAll('.acard *,.astat *')].filter(vis).filter((e) => { const c = e.closest('.acard,.astat').getBoundingClientRect(), r = e.getBoundingClientRect(); return r.right > c.right + 1 || r.left < c.left - 1 || r.right > G.right + 1; }).filter((e) => !e.closest('.agdex')).map((e) => (e.className || e.tagName) + ':' + e.textContent.slice(0, 20));
      const txt = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
      const encavala = [...g.querySelectorAll('.arow2')].filter(vis).filter((l) => { const k = [...l.children].map(txt); return k.some((a, i) => k.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); }).map((l) => l.textContent.slice(0, 60));
      return { campos, vaza: [...new Set(vaza)].slice(0, 5), encavala: encavala.slice(0, 4), lado: g.scrollWidth - g.clientWidth }; });
    check(`aba ${v}: campos no padrão, nada encavalado nem vazando`, !m.campos.length && !m.vaza.length && !m.encavala.length && m.lado <= 1, m);
  }
  check('Painel sem erro na página', !p.erros.length, p.erros); await p.context().close();
  sql(`DELETE FROM cursos WHERE id = '${cur}'; UPDATE users SET is_admin = 0 WHERE id = '${eu.id}'`);
  console.log(`\n${ok} OK, ${ruim} falha(s)`); await br.close(); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); console.log(`${ok} OK, ${ruim} falha(s) e o teste parou`); process.exit(1); });
