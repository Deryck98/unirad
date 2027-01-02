/* PESSOAS EM COMUM (jan/2027): com 50 ou mais colegas parecidos, a rota dava erro 500 em toda abertura do Início e o cartão sumia.
   Aqui: 58 colegas inventados, a rota responde, guarda o resultado e não refaz a conta; no app, o cartão tem carregando, erro com a causa
   e "Tentar de novo". No código antigo falha; no novo passa. Uso: node testes/pessoas-em-comum.cjs (servidor local ligado)
   CAPTURA=pasta salva as telas; SO=390-claro roda só um tamanho/tema */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), CAP = process.env.CAPTURA || '', SO = process.env.SO || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + JSON.stringify(i).slice(0, 700) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), st = Date.now();
const sql = (q) => { const f = path.join(ROOT, `.pc-${st}.sql`); fs.writeFileSync(f, q); try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --file "${f}"`, { cwd: ROOT, stdio: 'pipe', maxBuffer: 3e7 }).toString()).pop().results; } finally { fs.unlinkSync(f); } };
const ROTA = /\/api\/gostos\/sugestoes/;

(async () => {
  const br = await chromium.launch(); if (CAP) fs.mkdirSync(CAP, { recursive: true });
  const c0 = await br.newContext(); let r; sql('DELETE FROM pw_log');
  r = await c0.request.post(B + '/api/signup', { data: { idade: true, name: 'Pessoa Teste', email: `pc${st}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', consent: true, fill: 5000, anon: false } });
  if (r.status() !== 201) throw new Error('cadastro: ' + await r.text());
  const eu = (await r.json()).user, ck = { name: 'unirad_session', value: /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1], url: B, secure: false }; await c0.clearCookies(); await c0.addCookies([ck]);
  const q = async (m, u, data) => { const x = await c0.request.fetch(B + u, { method: m, data }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };

  /* 58 colegas inventados, cópias da conta de teste com outro nome; 30 da mesma região. Três ficam de fora: suspenso, bloqueado e já seguido */
  const cols = sql('PRAGMA table_info(users)').map((x) => x.name), NOMES = ['Ana', 'Beto', 'Caio', 'Dora', 'Enzo', 'Flor', 'Gael', 'Hilda', 'Igor', 'Jade'], GO = ['futebol', 'guitarra', 'sertanejo', 'rock', 'suspense'];
  const gente = Array.from({ length: 58 }, (_, i) => ({ id: crypto.randomUUID(), nome: `${NOMES[i % 10]} Exemplo ${String.fromCharCode(65 + i % 26)}`, reg: i < 30 ? 5 : 3, it: i < 12 ? GO : GO.slice(0, 1 + i % 3) }));
  const troca = (g, i) => ({ id: `'${g.id}'`, name: `'${g.nome}'`, email: `'pc${st}x${i}@exemplo.com'`, crtr: `'${200000 + i}${st % 1000}T'`, region: g.reg });
  const unicos = new Set(sql("SELECT ii.name AS c FROM pragma_index_list('users') il, pragma_index_info(il.name) ii WHERE il.[unique] = 1").map((x) => x.c));
  sql(gente.map((g, i) => { const t = troca(g, i); return `INSERT INTO users (${cols.join(',')}) SELECT ${cols.map((c) => (c in t ? t[c] : unicos.has(c) ? 'NULL' : c)).join(',')} FROM users WHERE id = '${eu.id}'; ` + g.it.map((x) => `INSERT INTO gostos (user_id, item, region) VALUES ('${g.id}', '${x}', ${g.reg});`).join(' '); }).join('\n')
    + `\nUPDATE users SET suspended = 1 WHERE id = '${gente[0].id}'; INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES ('${gente[1].id}', '${eu.id}', 1); INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES ('${eu.id}', '${gente[2].id}', 1); INSERT INTO follows (follower_id, followee_id, created_at) VALUES ('${eu.id}', '${gente[3].id}', 1); UPDATE users SET verified = 1, presenca_perguntada = 1 WHERE id = '${eu.id}';`);
  await q('PUT', '/api/gostos', { itens: GO, mostrar: true, sugerir: true });
  const guard = () => sql(`SELECT lista, feito_em FROM gostos_sugestoes WHERE user_id = '${eu.id}'`)[0];
  const a = await q('GET', '/api/gostos/sugestoes'), ids = (a.d.people || []).map((x) => x.id);
  check('58 colegas parecidos: a rota responde, sem erro 500', a.s === 200, [a.s, a.d]);
  check('vêm 10 pessoas, as mais parecidas primeiro', ids.length === 10 && gente.slice(4, 12).every((g) => ids.slice(0, 8).includes(g.id)), ids.length);
  check('suspenso, bloqueado (nos dois sentidos) e já seguido ficam de fora', ids.length > 0 && !gente.slice(0, 4).some((g) => ids.includes(g.id)));
  check('cada uma tem nome, função e motivo', ids.length > 0 && a.d.people.every((x) => /Exemplo/.test(x.name) && x.role && x.motivo.length && typeof x.regiao === 'boolean'), a.d.people);
  const g1 = guard(); check('o resultado fica guardado (não refaz a conta a cada abertura)', !!g1);
  const b = await q('GET', '/api/gostos/sugestoes'), g2 = guard(); check('abrir de novo usa o guardado e dá a mesma lista', !!g1 && g2.feito_em === g1.feito_em && JSON.stringify(b.d) === JSON.stringify(a.d));
  sql(`UPDATE gostos_sugestoes SET feito_em = 1 WHERE user_id = '${eu.id}'`); const v = await q('GET', '/api/gostos/sugestoes'); check('guardado vencido (12 horas): refaz e responde', v.s === 200 && (v.d.people || []).length === 10 && guard().feito_em > 1, v.s);
  await q('POST', `/api/users/${gente[5].id}/block`); const w = await q('GET', '/api/gostos/sugestoes'); check('bloqueei agora: some na hora, mesmo com a lista guardada', w.s === 200 && (w.d.people || []).length === 9 && !w.d.people.some((x) => x.id === gente[5].id), w.s);
  await q('POST', '/api/posts', { cat: 'geral', scope: 'brasil', text: 'Publicação de exemplo para o teste' });

  const roda = async ([W, H, tema]) => {
    const n = `${W} ${tema}: `, c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, screen: { width: W, height: H }, serviceWorkers: 'block' }); await c.addCookies([ck]); c.setDefaultTimeout(9000);
    await c.addInitScript((t) => { for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()), unirad_inst_hide: String(Date.now() + 9e9), unirad_relatou: '1', unirad_ofc_sg: '1', unirad_feliz_visto: '2027' })) localStorage.setItem(a, v); }, tema);
    const p = await c.newPage(), erros = []; p.on('pageerror', (e) => erros.push(String(e)));
    const ver = () => p.evaluate(() => { const s = document.querySelector('.gppl'), e = s && s.querySelector('.naocar'), b = e && e.querySelector('button'); return { tem: !!s, pes: s ? s.querySelectorAll('.gpc').length : 0, carrega: !!(s && s.querySelector('.skel')), tit: e ? e.querySelector('b').textContent : '', b: b ? b.textContent.trim() : '', off: !!(b && b.disabled), alt: b ? b.getBoundingClientRect().height : 0, vaza: document.documentElement.scrollWidth - innerWidth }; });
    const foto = async (nome) => { if (CAP) { await p.evaluate(() => { const s = document.querySelector('.gppl'); if (s) s.scrollIntoView({ block: 'center' }); }); await sleep(nome.startsWith('3') ? 0 : 400); await p.screenshot({ path: path.join(CAP, `${nome}-${W}-${tema}.png`) }); } };
    const abre = async () => { await p.goto(B + '/'); await p.waitForSelector('article.post', { timeout: 20000 }); await p.waitForSelector('.splash', { state: 'detached' }).catch(() => {}); await sleep(900); };
    let solta; const espera = new Promise((ok) => { solta = ok; }); await p.route(ROTA, async (rt) => { await espera; rt.continue().catch(() => {}); });
    await abre(); let j = await ver(); check(n + 'enquanto busca, o cartão mostra carregando', j.tem && j.carrega && j.vaza <= 0, j); await foto('1-carregando');
    solta(); await p.waitForSelector('.gpc').catch(() => {}); j = await ver(); check(n + 'o cartão mostra as pessoas', j.pes === 9 && !j.carrega && !j.b && j.vaza <= 0, j); await foto('2-pessoas'); await p.unroute(ROTA);
    for (const [cod, fn, tit] of [['servidor', (rt) => rt.fulfill({ status: 500, json: { error: 'x' } }), 'Algo deu errado do nosso lado'], ['internet', (rt) => rt.abort(), 'Sem internet']]) {
      let k = 0; await p.route(ROTA, async (rt) => { k++; if (k > 1) await sleep(700); return fn(rt); }); await abre(); j = await ver();
      check(`${n}${cod}: o erro diz a causa, com "Tentar de novo"`, j.tit === tit && j.b === 'Tentar de novo' && !j.off && j.alt >= 44 && j.vaza <= 0, j); await foto(`3-erro-${cod}`); if (!j.b) { await p.unroute(ROTA); continue; }
      await p.locator('.gppl .naocar button').click(); await sleep(120); j = await ver(); check(`${n}${cod}: ao tocar, "Carregando…" na hora e o botão trava`, j.b === 'Carregando…' && j.off, j);
      await p.waitForFunction(() => { const b = document.querySelector('.gppl .naocar button'); return b && !b.disabled; }).catch(() => {}); j = await ver(); check(`${n}${cod}: falhou de novo: o erro volta, uma tentativa só`, j.tit === tit && !j.off && k === 2, [j, k]);
      await p.unroute(ROTA); if (cod === 'internet') await p.evaluate(() => window.dispatchEvent(new Event('online'))); else await p.locator('.gppl .naocar button').click();
      await p.waitForSelector('.gpc').catch(() => {}); j = await ver(); check(`${n}${cod}: voltou${cod === 'internet' ? ' sozinho quando a internet voltou' : ''}: as pessoas aparecem`, j.pes === 9 && !j.b, j);
    }
    check(n + 'nenhum erro no app', !erros.length, erros); await c.close();
  };
  for (const T of [[390, 844, 'claro'], [390, 844, 'escuro'], [360, 780, 'claro'], [360, 780, 'escuro']]) if (!SO || SO === `${T[0]}-${T[2]}`) await roda(T).catch((e) => check(`${T[0]} ${T[2]}: sem erro no teste`, false, String(e)));
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
