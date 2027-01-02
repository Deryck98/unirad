/* Acrescenta ao banco LOCAL os contatos, publicações e cartões de exemplo desta prévia (nomes inventados, fotos desenhadas).
   Rodar depois de ../chat-layout/exemplo.cjs. Grava os ids em compartilhar.json, na pasta temporária SAIDA. */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', SAIDA = process.env.SAIDA, X = JSON.parse(fs.readFileSync(path.join(SAIDA, 'exemplo.json'), 'utf8'));
const uid = () => require('crypto').randomUUID(), q = (s) => `'${String(s).replace(/'/g, "''")}'`, MIN = 60000;
const sqlFile = (t) => { const f = path.join(SAIDA, 'compartilhar.sql'); fs.writeFileSync(f, t); execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--file', f], { stdio: 'pipe' }); };
(async () => {
  sqlFile('DELETE FROM pw_log;');
  const br = await chromium.launch(), stamp = Date.now(), c = await br.newContext({ serviceWorkers: 'block' }); await c.addCookies(X.nina);
  const pg = await c.newPage(); await pg.goto(B + '/api/health');
  const api = (p, m, u, b) => p.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); return r.json(); }, { m, u, b });
  const eu = (await api(pg, 'GET', '/api/me')).user.id, U = {};
  for (const x of (await api(pg, 'GET', '/api/chats')).chats) U[x.other.name.split(' ')[0]] = x.other.id;
  const novos = ['Júlia Modelo', 'Kauê Exemplo', 'Lia Amostra', 'Miro Exemplo', 'Noel Modelo', 'Olga Amostra', 'Rui Modelo'];
  for (const [i, n] of novos.entries()) {
    const k = await br.newContext({ serviceWorkers: 'block' }), p = await k.newPage(); await p.goto(B + '/api/health');
    const r = await api(p, 'POST', '/api/signup', { idade: true, name: n, email: `cp${i}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.user) throw new Error(JSON.stringify(r)); U[n.split(' ')[0]] = r.user.id; await k.close();
  }
  const desenha = (tipo, cor) => pg.evaluate(async ({ tipo, cor }) => {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    if (tipo === 'rosto') {
      c.width = c.height = 320; x.fillStyle = cor[0]; x.fillRect(0, 0, 320, 320); x.fillStyle = cor[1]; x.beginPath(); x.ellipse(160, 330, 118, 100, 0, 0, 7); x.fill();
      x.fillStyle = cor[3]; x.beginPath(); x.arc(160, 138, 76, 0, 7); x.fill(); x.fillRect(84, 138, 152, cor[4]); x.fillStyle = cor[2]; x.beginPath(); x.ellipse(160, 152, 56, 66, 0, 0, 7); x.fill(); x.fillRect(138, 200, 44, 46);
      x.fillStyle = cor[3]; x.beginPath(); x.ellipse(160, 98, 60, 28, 0, 0, 7); x.fill(); x.fillStyle = '#2a1c14'; for (const e of [138, 182]) { x.beginPath(); x.arc(e, 152, 6, 0, 7); x.fill(); }
      x.strokeStyle = '#8a3b2a'; x.lineWidth = 5; x.beginPath(); x.arc(160, 168, 22, .4, 2.74); x.stroke();
    } else {
      const [W, H] = tipo === 'cafe' ? [1080, 1080] : tipo === 'livros' ? [1080, 1200] : [1200, 960]; c.width = W; c.height = H;
      const g = x.createLinearGradient(0, 0, 0, H); cor.slice(0, 3).forEach((k, i) => g.addColorStop(i / 2, k)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      if (tipo === 'serra') { x.fillStyle = '#fff3c9'; x.beginPath(); x.arc(W * .7, H * .38, 84, 0, 7); x.fill(); for (const [k, h, a] of [['#7a4f96', .56, 60], ['#4b3a7c', .68, 46], ['#252a56', .82, 34]]) { x.fillStyle = k; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 10) x.lineTo(i, H * h + Math.sin(i / 130 + h * 9) * a + Math.sin(i / 47) * a / 4); x.lineTo(W, H); x.fill(); } }
      if (tipo === 'cafe') { x.fillStyle = '#a5673f'; x.fillRect(0, 760, W, 320); x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(540, 850, 330, 44, 0, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 44; x.beginPath(); x.arc(745, 640, 92, -1.5, 1.6); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(320, 470, 420, 370, [16, 16, 130, 130]); x.fill(); x.fillStyle = '#4a2a1a'; x.beginPath(); x.ellipse(530, 480, 194, 34, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.65)'; x.lineWidth = 16; x.lineCap = 'round'; for (const d of [450, 530, 610]) { x.beginPath(); x.moveTo(d, 410); x.bezierCurveTo(d - 50, 350, d + 50, 310, d, 240); x.stroke(); } }
      if (tipo === 'livros') { x.fillStyle = '#5b3b2a'; x.fillRect(0, 960, W, 240); let y = 960; for (const [k, w, d] of [['#17437f', 700, 180], ['#f5b301', 620, 230], ['#b8475a', 660, 200], ['#2f6f73', 540, 260]]) { y -= 104; x.fillStyle = k; x.beginPath(); x.roundRect(d, y, w, 104, 12); x.fill(); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(d + 60, y + 44, w * .4, 14); } }
    }
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', .88));
    return (await (await fetch('/api/upload' + (tipo === 'rosto' ? '' : `?w=${c.width}&h=${c.height}`), { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b })).json()).key;
  }, { tipo, cor });
  const rostos = { Júlia: ['#ffe3b8', '#7b4bb0', '#b97a50', '#2a1710', 95], Lia: ['#cfeaf5', '#d2603a', '#f1c9a8', '#6b3a1e', 80], Miro: ['#dfe3ea', '#2f6f4f', '#a86f48', '#15100d', 10], Olga: ['#f8d3dc', '#23406e', '#edbf9b', '#b9b2a8', 60] };
  const S = [], now = Date.now(), P = {};
  for (const [n, r] of Object.entries(rostos)) S.push(`UPDATE users SET avatar = ${q(await desenha('rosto', r))} WHERE id = ${q(U[n])};`);
  const serra = await desenha('serra', ['#ffb45e', '#ff7f6b', '#6d4aa8']), cafe = await desenha('cafe', ['#ffe2b0', '#f7c48a', '#e9a66b']), livros = await desenha('livros', ['#cfe8ee', '#a9d2de', '#8bbccb']);
  /* o servidor cria os posts; o dono de exemplo é trocado só no banco local */
  const post = async (k, dono, nome, text, image, anon) => { const r = await api(pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: !!anon, text, image }); P[k] = r.id; S.push(`UPDATE posts SET user_id = ${q(dono)}${anon ? '' : `, author_name = ${q(nome)}`} WHERE id = ${q(r.id)};`); };
  await post('livros', U.Elisa, 'Elisa Modelo Fictícia da Amostra', 'Montei minha pilha de leitura para o mês. Alguém quer trocar livro?', livros);
  await post('anonimo', U.Hugo, '', 'Primeira semana no turno da noite. O café virou meu melhor amigo.', cafe, true);
  await post('privado', U.Rui, 'Rui Modelo', 'Só para quem me segue.', cafe);
  await post('texto', U.Beto, 'Beto Modelo', 'Qual foi a melhor dica de estudo que você já recebeu de um colega?', '');
  await post('serra', U.Ana, 'Ana Exemplo', 'Fim de turno com essa vista. Quem mais para um minuto para olhar o céu?', serra);
  /* quem sigo, quem me segue; Rui tem perfil privado e eu não sigo */
  for (const [n, a, b] of [['Júlia', 1, 1], ['Kauê', 1, 1], ['Lia', 1, 0], ['Miro', 1, 1], ['Noel', 0, 1], ['Olga', 1, 1]]) { if (a) S.push(`INSERT OR REPLACE INTO follows (follower_id, followee_id, created_at, status) VALUES (${q(eu)},${q(U[n])},${now},'ok');`); if (b) S.push(`INSERT OR REPLACE INTO follows (follower_id, followee_id, created_at, status) VALUES (${q(U[n])},${q(eu)},${now},'ok');`); }
  S.push(`UPDATE users SET is_private = 1 WHERE id = ${q(U.Rui)};`);
  for (const [n, d] of [['Júlia', 0], ['Kauê', 12], ['Lia', 0], ['Miro', 55], ['Noel', 600], ['Olga', 300]]) S.push(`UPDATE users SET show_presence = 1, last_seen = ${now - d * MIN} WHERE id = ${q(U[n])};`);
  const ids = {}, conversa = (k, o, msgs) => {
    const cid = uid(), a = eu < o ? eu : o, b = a === eu ? o : eu, ult = now - msgs[msgs.length - 1][2] * MIN; ids[k] = cid;
    S.push(`INSERT INTO convs (id, user_a, user_b, created_at, last_at, a_read, b_read) VALUES (${q(cid)},${q(a)},${q(b)},${now - 9000 * MIN},${ult},${ult + 1},${ult + 1});`);
    for (const [e, t, h, p] of msgs) S.push(`INSERT INTO messages (id, conv_id, sender_id, text, kind, ref, created_at) VALUES (${q(uid())},${q(cid)},${q(e ? eu : o)},${q(t)},${p ? "'post'" : 'NULL'},${p ? q(p) : 'NULL'},${now - h * MIN});`);
  };
  conversa('com', U.Júlia, [[0, 'Oi! Conseguiu descansar no fim de semana?', 190], [1, 'Consegui sim, e você?', 188], [0, 'Também! Fui caminhar cedo', 186], [0, 'Estava um dia lindo', 185], [1, 'Que delícia', 180], [0, 'Da próxima vez você vem junto', 178], [1, 'Combinado', 176], [1, 'Lembrei de você quando vi essa 😍', 60, P.serra], [0, 'Que vista!', 52], [0, 'Vou deixar um comentário lá', 51], [1, 'Ela vai adorar', 40], [0, 'E esse sábado, você está livre?', 34], [1, 'Estou!', 30], [0, 'Então fechou, saímos cedo', 28], [1, 'Me chama às 7h', 27], [0, 'Pode deixar ☀️', 26]]);
  conversa('sem', U.Kauê, [[0, 'Você gosta de ler, né?', 70], [1, 'Muito!', 66], [0, '', 45, P.livros], [1, 'Quero todos 😂', 41]]);
  conversa('anonimo', U.Lia, [[1, 'Alguém aí se identifica?', 95, P.anonimo], [0, 'Eu todinha 😂', 90]]);
  conversa('privado', U.Miro, [[0, 'Olha que legal', 130, P.privado], [1, 'Aqui não abre para mim', 120]]);
  conversa('apagado', U.Noel, [[0, 'Viu isso?', 210, uid()], [1, 'Acho que já tiraram', 200]]);
  conversa('texto', U.Olga, [[0, 'Responde lá também', 240, P.texto], [1, 'Vou responder agora', 235]]);
  sqlFile(S.join('\n'));
  fs.writeFileSync(path.join(SAIDA, 'compartilhar.json'), JSON.stringify({ ids, P, U, eu }));
  await br.close(); console.log('exemplos prontos');
})().catch((e) => { console.error(e.stderr ? e.stderr.toString() + e.stdout : e); process.exit(1); });
