/* "@Nome" digitado na edição de um post quando mais de 50 pessoas têm o mesmo primeiro nome.
   Antes: a busca só olhava as 50 primeiras pessoas com aquele primeiro nome; a pessoa certa ficava de fora e não era marcada.
   Depois: a busca vai direto no nome completo escrito depois do "@".
   Também confere que as regras de antes continuam: nome mais longo vence, nome repetido por duas pessoas não marca ninguém,
   pontuação depois do nome não atrapalha e só o primeiro nome não marca ninguém.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node testes/mencoes-homonimos.cjs */
const { chromium } = require('playwright');
const { execSync } = require('child_process');
const B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q.replace(/"/g, '\\"')}"`, { cwd: __dirname + '/..', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString())[0].results;
(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  sql("DELETE FROM pw_log WHERE k LIKE 'su%'");
  const tag = 'Z' + String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let nUser = 0;
  const mk = async (name) => {
    const c = await br.newContext(); const pg = await c.newPage();
    await pg.goto(B + '/api/health'); nUser++;
    for (let i = 0; i < 5; i++) {
      const r = await api(pg, 'POST', '/api/signup', { idade: true, name, email: `mh${nUser}x${stamp}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role: 'Técnico em Radiologia', region: 1, password: 'senha12345', consent: true, fill: 5000, anon: false });
      if (r.s === 201) return { pg, u: r.d.user, name };
      if (r.s !== 409) throw new Error(`cadastro de teste falhou (${r.s}): ${JSON.stringify(r.d)}`);
    }
    throw new Error('CRTR repetido 5 vezes');
  };
  /* 60 pessoas com o mesmo primeiro nome, criadas ANTES da pessoa que vai ser marcada (só no banco local de teste) */
  const hex = (n) => [...Array(n)].map(() => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
  const rows = [...Array(60)].map((_, i) => `('${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}', '${tag} Outro${'abcdefghij'[Math.floor(i / 10)]}${'abcdefghij'[i % 10]}', 'mhf${i}x${stamp}@ex.com', '${90000 + i}F${stamp % 1000}', 'Técnico em Radiologia', 1, 0, 'x', 'x', ${stamp})`);
  sql(`INSERT INTO users (id, name, email, crtr, role, region, anon_default, pass_hash, pass_salt, created_at) VALUES ${rows.join(', ')}`);
  try { sql(`INSERT OR IGNORE INTO busca_pessoas (palavra, user_id, tipo) SELECT j.value, u.id, 'n' FROM users u, json_each('["' || replace(lower(u.name), ' ', '","') || '"]') j WHERE u.email LIKE 'mhf%x${stamp}@ex.com'`); } catch { /* banco ainda sem a busca sem acento */ }
  const A = await mk(`Autor ${tag}`);
  const Alvo = await mk(`${tag} Souza`);
  const Curto = await mk(`${tag}`); /* alguém chamado só pelo primeiro nome */
  const G1 = await mk(`${tag} Gemea`), G2 = await mk(`${tag} Gemea`);
  const n = sql(`SELECT COUNT(*) AS n FROM users WHERE name LIKE '${tag}%'`)[0].n;
  check('preparação: mais de 50 pessoas com o mesmo primeiro nome', n > 50, n);

  const mentionsOf = async (pid) => { const r = await api(A.pg, 'GET', `/api/posts?one=${pid}`); const p = (r.d.posts || [])[0]; return (p && p.mentions || []).map((x) => x.id); };
  const notifs = async (U, pid) => ((await api(U.pg, 'GET', '/api/notifications')).d.items || []).filter((x) => x.type === 'mention' && x.ref === pid);
  const edit = (pid, text) => api(A.pg, 'PATCH', `/api/posts/${pid}`, { text });
  const pid = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Escala de hoje ${stamp}`, mentions: [] })).d.id;

  const r1 = await edit(pid, `Escala de hoje com @${Alvo.name}, até mais ${stamp}`);
  check('edição salva', r1.s === 200, r1.s);
  const m1 = await mentionsOf(pid);
  check('edição com "@Nome Sobrenome": a pessoa certa é marcada (link no post)', m1.includes(Alvo.u.id), JSON.stringify(m1));
  check('a pessoa marcada recebe o aviso', (await notifs(Alvo, pid)).length === 1);
  check('nome mais longo vence: quem se chama só pelo primeiro nome não é marcado junto', !m1.includes(Curto.u.id));

  await edit(pid, `Escala de hoje com @${Alvo.name.toUpperCase()} ${stamp}`);
  check('letras maiúsculas/minúsculas diferentes: continua marcada', (await mentionsOf(pid)).includes(Alvo.u.id));

  const p2 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Outro post ${stamp}`, mentions: [] })).d.id;
  await edit(p2, `Outro post para @${Curto.name}. ${stamp}`);
  const m2 = await mentionsOf(p2);
  check('"@PrimeiroNome" marca só quem tem exatamente esse nome', m2.includes(Curto.u.id) && !m2.includes(Alvo.u.id), JSON.stringify(m2));

  const p3 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Terceiro ${stamp}`, mentions: [] })).d.id;
  await edit(p3, `Terceiro com @${G1.name} ${stamp}`);
  const m3 = await mentionsOf(p3);
  check('nome repetido por duas pessoas: nenhuma das duas é marcada por engano', !m3.includes(G1.u.id) && !m3.includes(G2.u.id) && (await notifs(G1, p3)).length === 0, JSON.stringify(m3));

  const p4 = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Quarto ${stamp}`, mentions: [] })).d.id;
  await edit(p4, `Quarto com @${tag}inho ${stamp}`);
  check('"@NomeInventado" que só começa igual a um nome: ninguém é marcado', (await mentionsOf(p4)).length === 0, JSON.stringify(await mentionsOf(p4)));

  await br.close();
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
