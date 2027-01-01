/* Pergunta do dia sobre o plantão sem valores em reais (v391): texto e opções novas, sai pelo Painel, só quem tem CRTR vota,
   e a publicação antiga com a pergunta de antes fica como está. Nomes inventados.
   Uso: node testes/pergunta-plantao.cjs (servidor local ligado) */
const { chromium, devices } = require('playwright'), { execSync } = require('child_process'), path = require('path'), { pathToFileURL } = require('url');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), st = Date.now(), sleep = (m) => new Promise((r) => setTimeout(r, m));
const sql = (q) => { const t = execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString(); return JSON.parse(t.slice(t.indexOf('[')))[0].results; };
const NOVA = 'O que você recebe por plantão de 12h é justo?', OPS = ['Sim, é justo', 'Quase justo', 'É pouco', 'Prefiro não dizer'], VELHA = 'Pergunta do dia: Quanto você recebe por plantão de 12h?', VOPS = ['Menos de R$ 150', 'R$ 150 a R$ 250', 'R$ 250 a R$ 400', 'Mais de R$ 400'];
let ok = 0, ruim = 0; const check = (n, c, x = '') => { if (c) ok++; else ruim++; console.log(`${c ? 'OK   ' : 'FALHA'} ${n}${c || x === '' ? '' : `  — ${JSON.stringify(x).slice(0, 300)}`}`); };
(async () => {
  const fonte = require('fs').readFileSync(path.join(ROOT, 'worker/perguntas.js'), 'utf8').replace(/^import .*$/m, '');
  const { PERGUNTAS } = await import('data:text/javascript;base64,' + Buffer.from(fonte).toString('base64'));
  check('a fila continua com 22 perguntas de 4 opções', PERGUNTAS.length === 22 && PERGUNTAS.every((q) => q[1].length === 4), PERGUNTAS.length);
  check('a primeira é a nova, com as 4 opções aprovadas', PERGUNTAS[0][0] === NOVA && JSON.stringify(PERGUNTAS[0][1]) === JSON.stringify(OPS), PERGUNTAS[0]);
  check('nenhuma pergunta da fila traz valor em reais', !/R\$|\breais\b/i.test(JSON.stringify(PERGUNTAS)));
  const br = await chromium.launch(); let n = 0; sql('DELETE FROM pw_log');
  const conta = async (nome, extra) => { const c = await br.newContext(); let r; for (let i = 0; i < 6; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `pp${st}x${n++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 8e4)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'segredo123', consent: true, fill: 5000, anon: false, ...extra } }); if (r.status() < 300) break; } const ck = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], id = (await r.json()).user.id; await c.clearCookies(); await c.addCookies([{ name: 'unirad_session', value: ck, url: B }]);
    return { id, ck, api: async (m, u, d) => { const x = await c.request.fetch(B + '/api' + u, { method: m, data: d }); return { s: x.status(), d: await x.json().catch(() => null) }; } }; };
  const eu = await conta('Celeste Moringa'), col = await conta('Bento Graviola'), est = await conta('Iara Tucumã', { kind: 'estudante', crtr: undefined, role: undefined, mat: String(st).slice(-9), school: 'Escola de Exemplo', course: 'Técnico em Radiologia', decl: true });
  sql(`UPDATE users SET verified = 1, email_ok_at = 1 WHERE id IN ('${eu.id}','${col.id}','${est.id}'); UPDATE users SET is_admin = 1 WHERE id = '${eu.id}'`);
  const antes = sql("SELECT k, v FROM config WHERE k IN ('pq_idx','pq_day')"), velho = `pp-velha-${st}`, novo = require('crypto').randomUUID();
  const q = (s) => s.replace(/"/g, '\\"').replace(/\$/g, '\\$');
  sql(q(`INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, created_at, poll, official) VALUES ('${velho}', '${eu.id}', 'enquete', 'brasil', 7, 0, 'UniRad', '${VELHA}', ${st - 1000}, '${JSON.stringify(VOPS)}', 1); INSERT INTO config (k, v) VALUES ('pq_idx', '0') ON CONFLICT(k) DO UPDATE SET v = '0'`));
  try {
    const foto = () => JSON.stringify(sql(`SELECT * FROM posts WHERE id = '${velho}'`)), f0 = foto();
    const abre = async (Q, w, tema) => { const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 800 }, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' }); await c.addCookies([{ name: 'unirad_session', value: Q.ck, url: B }]); c.setDefaultTimeout(9000);
      await c.addInitScript(([t, id]) => { const o = { 'unirad-tema': t, 'unirad-onb': '1', 'unirad-push-ask': String(Date.now()), unirad_feliz_visto: '2027', unirad_retro2026_x: '1', ['unirad_sino_p_' + id]: '99', ['unirad_sino_p_' + id + 'b']: '99' }; for (const k in o) localStorage.setItem(k, o[k]); }, [tema, Q.id]);
      const p = await c.newPage(); p.erros = []; p.on('pageerror', (e) => p.erros.push(String(e))); await p.goto(B + '/'); await p.waitForFunction(() => !document.querySelector('.splash') && document.querySelector('.nav [data-t=direitos]')); await sleep(900); return p; };
    const ac = (p, a, d = {}) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.body.appendChild(b); b.click(); b.remove(); }, [a, d]).then(() => sleep(900));
    let p = await abre(eu, 360, 'escuro'); await ac(p, 'open-admin'); await p.click('.utabs.adm [data-v=avi]'); await sleep(900);
    const t = await p.evaluate(() => [...document.querySelectorAll('.acard')].map((e) => e.textContent).find((x) => x.startsWith('Pergunta do dia')) || '');
    check('Painel › Mais mostra a pergunta nova como próxima', t.includes(NOVA) && OPS.every((o) => t.includes(o)) && !/R\$/.test(t), t); await p.context().close();
    const r = await eu.api('POST', '/admin/pergunta-do-dia', { cid: novo }), P = sql(`SELECT id, text, poll, official, scope FROM posts WHERE text = 'Pergunta do dia: ${NOVA}' AND created_at >= ${st}`)[0];
    check('publicar: sai como enquete oficial do Brasil, com as opções novas', r.s === 200 && P && P.poll === JSON.stringify(OPS) && P.official === 1 && P.scope === 'brasil', { r, P });
    check('a fila anda para a segunda pergunta', r.d.next && r.d.next.index === 1, r.d);
    check('a publicação antiga fica como está', foto() === f0);
    if (P) {
      const ve = await est.api('POST', `/posts/${P.id}/vote`, { opt: 0 }), vc = await col.api('POST', `/posts/${P.id}/vote`, { opt: 3 });
      check('estudante não vota nela (só quem tem CRTR)', ve.s === 403 && /CRTR/.test((ve.d || {}).error || ''), ve); check('quem tem CRTR vota', vc.s === 200, vc);
      for (const [w, tema] of [[390, 'claro'], [390, 'escuro'], [360, 'claro'], [360, 'escuro']]) {
        p = await abre(eu, w, tema); await p.goto(`${B}/#/post/${P.id}`); await p.goto(`${B}/?post=${P.id}`).catch(() => {}); await sleep(1500);
        const m = await p.evaluate(([N, O]) => { const a = [...document.querySelectorAll('article,.post')].filter((e) => e.textContent.includes(N)).pop(); if (!a) return { nao: document.body.innerText.slice(0, 200) }; const R = a.getBoundingClientRect(), b = O.map((o) => [...a.querySelectorAll('button')].find((e) => e.textContent.includes(o))); return { faltam: b.filter((x) => !x).length, cabe: b.every((x) => x && x.getBoundingClientRect().right <= R.right + 1 && x.scrollWidth <= x.clientWidth + 1), lado: document.documentElement.scrollWidth - innerWidth, reais: /R\$/.test(a.textContent) }; }, [NOVA, OPS]);
        check(`${w} ${tema}: as 4 opções aparecem e cabem`, m.faltam === 0 && m.cabe && m.lado <= 0 && !m.reais && !p.erros.length, { m, e: p.erros }); if (process.env.FOTO) await p.screenshot({ path: `${process.env.FOTO}/pergunta-${w}-${tema}.png` }); await p.context().close();
      }
    }
  } finally {
    sql(q(`UPDATE users SET is_admin = 0 WHERE id = '${eu.id}'; DELETE FROM config WHERE k IN ('pq_idx','pq_day')${antes.map((c) => `; INSERT INTO config (k, v) VALUES ('${c.k}', '${c.v}')`).join('')}`));
  }
  console.log(`\n${ok} OK, ${ruim} falha(s)`); await br.close(); process.exit(ruim ? 1 : 0);
})().catch((e) => { console.error('ERRO', e.stack); console.log(`${ok} OK, ${ruim} falha(s) e o teste parou`); process.exit(1); });
