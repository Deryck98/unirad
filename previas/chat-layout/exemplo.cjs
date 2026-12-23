/* Cria no banco LOCAL as contas e conversas de exemplo das capturas (nomes inventados, fotos desenhadas).
   Só aceita o servidor local. Grava os cookies e os ids em exemplo.json, na pasta temporária passada em SAIDA. */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', SAIDA = process.env.SAIDA || require('os').tmpdir();
const uid = () => require('crypto').randomUUID();
const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;
const sqlFile = (txt) => { const f = path.join(SAIDA, 'exemplo.sql'); fs.writeFileSync(f, txt); execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--file', f], { stdio: 'pipe' }); };
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

(async () => {
  sqlFile('DELETE FROM pw_log;');
  const br = await chromium.launch(), stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, d: await r.json().catch(() => null) }; }, { m, u, b });
  const conta = async (nome, i) => {
    const c = await br.newContext({ serviceWorkers: 'block' }), pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `cl${i}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
    if (!r.d || !r.d.user) throw new Error('cadastro falhou: ' + JSON.stringify(r));
    return { c, pg, id: r.d.user.id, nome };
  };
  const nomes = ['Nina Exemplo', 'Ana Exemplo', 'Beto Modelo', 'Cida Amostra', 'Davi Exemplo', 'Elisa Modelo Fictícia da Amostra', 'Fábio Amostra', 'Gil Exemplo', 'Hugo Modelo', 'Iara Amostra', 'Novata Exemplo'];
  const P = []; for (let i = 0; i < nomes.length; i += 4) P.push(...await Promise.all(nomes.slice(i, i + 4).map((n, j) => conta(n, i + j))));
  const [N, A, Be, C, D, E, F, G, H, I, V] = P;

  /* fotos desenhadas na hora (nenhuma foto de verdade) */
  const desenha = (pessoa, tipo, cor) => pessoa.pg.evaluate(async ({ tipo, cor }) => {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    if (tipo === 'rosto') {
      c.width = c.height = 320; x.fillStyle = cor[0]; x.fillRect(0, 0, 320, 320);
      x.fillStyle = cor[1]; x.beginPath(); x.ellipse(160, 330, 118, 100, 0, 0, 7); x.fill();
      x.fillStyle = cor[3]; x.beginPath(); x.arc(160, 138, 76, 0, 7); x.fill(); x.fillRect(84, 138, 152, cor[4]);
      x.fillStyle = cor[2]; x.beginPath(); x.ellipse(160, 152, 56, 66, 0, 0, 7); x.fill(); x.fillRect(138, 200, 44, 46);
      x.fillStyle = cor[3]; x.beginPath(); x.ellipse(160, 98, 60, 28, 0, 0, 7); x.fill();
      x.fillStyle = '#2a1c14'; for (const e of [138, 182]) { x.beginPath(); x.arc(e, 152, 6, 0, 7); x.fill(); }
      x.strokeStyle = '#8a3b2a'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.arc(160, 168, 22, .4, 2.74); x.stroke();
    } else {
      c.width = tipo === 'alta' ? 900 : 1200; c.height = tipo === 'alta' ? 1200 : 800; const W = c.width, Hh = c.height;
      const g = x.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#ffb45e'); g.addColorStop(.55, '#ff7f6b'); g.addColorStop(1, '#6d4aa8'); x.fillStyle = g; x.fillRect(0, 0, W, Hh);
      x.fillStyle = '#fff3c9'; x.beginPath(); x.arc(W * .68, Hh * .4, 82, 0, 7); x.fill();
      for (const [k, h, a] of [['#7a4f96', .56, 60], ['#4b3a7c', .68, 46], ['#252a56', .82, 34]]) { x.fillStyle = k; x.beginPath(); x.moveTo(0, Hh); for (let i = 0; i <= W; i += 10) x.lineTo(i, Hh * h + Math.sin(i / 130 + h * 9) * a + Math.sin(i / 47) * a / 4); x.lineTo(W, Hh); x.fill(); }
    }
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', .88));
    const r = await fetch('/api/upload' + (tipo === 'rosto' ? '' : `?w=${c.width}&h=${c.height}`), { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: b });
    return (await r.json()).key;
  }, { tipo, cor });
  const [aA, aC, aE, aI, foto, foto2, fotoPost] = await Promise.all([
    desenha(A, 'rosto', ['#ffd9c2', '#2f6f73', '#e8b08a', '#3a2418', 90]), desenha(C, 'rosto', ['#cfe3ff', '#b8475a', '#8d5a3b', '#1c1412', 20]),
    desenha(E, 'rosto', ['#e6dcff', '#3b5ba9', '#f0c3a0', '#a4532a', 100]), desenha(I, 'rosto', ['#d8f0dc', '#e0a020', '#c98d63', '#20160f', 70]),
    desenha(A, 'larga'), desenha(E, 'alta'), desenha(A, 'larga')]);
  const pid = (await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Pôr do sol no fim do turno: quem mais para um minuto para olhar o céu?', image: fotoPost })).d.id;

  const now = Date.now(), S = [], ids = {};
  const amigos = [N, A, Be, C, D, E, F, I];
  for (const a of amigos) for (const b of amigos) if (a !== b) S.push(`INSERT OR REPLACE INTO follows (follower_id, followee_id, created_at, status) VALUES (${q(a.id)},${q(b.id)},${now},'ok');`);
  const vistos = [[N, 0], [A, 0], [Be, 25 * MIN], [C, 3 * HORA], [D, 0], [E, 5 * HORA], [F, 9 * HORA], [I, 40 * MIN]];
  for (const [p, d] of vistos) S.push(`UPDATE users SET show_presence = 1, last_seen = ${now + (d ? -d : 2 * HORA * 0)} WHERE id = ${q(p.id)};`);
  for (const [p, k] of [[A, aA], [C, aC], [E, aE], [I, aI]]) S.push(`UPDATE users SET avatar = ${q(k)} WHERE id = ${q(p.id)};`);

  /* conversa: [quem, texto, há quanto tempo, extras]; quem = 1 (eu) ou 0 (a outra pessoa) */
  const conversa = (nome, o, msgs, { naoLidas = 0, lida = true, pedido = 0, mudo = 0 } = {}) => {
    const cid = uid(), a = N.id < o.id ? N.id : o.id, b = a === N.id ? o.id : N.id, euA = a === N.id; ids[nome] = cid;
    const l = msgs.map((m) => ({ id: uid(), eu: m[0], tx: m[1], t: now - m[2], ...(m[3] || {}) }));
    const ult = l.length ? l[l.length - 1].t : now, meu = naoLidas ? l[l.length - naoLidas].t - 1 : ult, dela = lida ? ult + 1 : (l.length > 1 ? l[l.length - 2].t : 0);
    S.push(`INSERT INTO convs (id, user_a, user_b, created_at, last_at, a_read, b_read, a_mute, b_mute, pedido) VALUES (${q(cid)},${q(a)},${q(b)},${now - 9 * DIA},${ult},${euA ? meu : dela},${euA ? dela : meu},${euA ? mudo : 0},${euA ? 0 : mudo},${pedido ? (euA ? 1 : 2) : 0});`);
    for (const m of l) {
      const rp = m.re !== undefined ? q(l[m.re].id) : 'NULL';
      S.push(`INSERT INTO messages (id, conv_id, sender_id, text, image, reply_to, kind, ref, created_at, edited_at) VALUES (${q(m.id)},${q(cid)},${q(m.eu ? N.id : o.id)},${q(m.tx)},${m.img ? q(m.img) : 'NULL'},${rp},${m.fig ? "'fig'" : 'NULL'},${m.fig ? q(m.fig) : 'NULL'},${m.t},${m.ed ? m.t + 1000 : 'NULL'});`);
      for (const [quem, e] of m.rx || []) S.push(`INSERT INTO msg_reactions (message_id, user_id, emoji, created_at) VALUES (${q(m.id)},${q(quem ? N.id : o.id)},${q(e)},${m.t + 500});`);
    }
    return cid;
  };
  const O = DIA; /* ontem */
  conversa('muitas', A, [
    [0, 'Oi! Você vai no encontro de sábado?', O + 60 * MIN], [1, 'Vou sim', O + 58 * MIN], [1, 'Já separei a manhã inteira', O + 57 * MIN], [0, '😍', O + 55 * MIN],
    [0, 'Boa tarde!', 150 * MIN], [0, 'Consegui os dois lugares na frente', 149 * MIN, { rx: [[1, '❤️']] }], [0, 'Só falta confirmar o horário', 148 * MIN],
    [1, 'Que ótimo!', 140 * MIN], [1, 'Acho que começa às 9h, mas vou olhar de novo no convite para ter certeza', 139 * MIN], [0, 'Pode ser', 130 * MIN, { re: 8 }],
    [1, 'É às 9h mesmo', 120 * MIN, { ed: 1, rx: [[0, '👍']] }], [1, 'ok', 119 * MIN], [0, 'Combinado então', 60 * MIN], [0, 'Levo o café ☕', 59 * MIN], [1, 'Fechado, até sábado!', 34 * MIN]]);
  conversa('poucas', Be, [[1, 'Oi, Beto! Tudo bem?', 50 * MIN], [0, 'Tudo certo, e você?', 47 * MIN], [1, 'Tudo ótimo', 46 * MIN], [1, 'Viu a prova de concurso que saiu hoje?', 45 * MIN]], { lida: false });
  conversa('naolidas', C, [[1, 'Conseguiu trocar a folga?', O + 90 * MIN], [0, 'Ainda não', O + 80 * MIN], [1, 'Me avisa se precisar', O + 79 * MIN],
    [0, 'Oi, bom dia!', 25 * MIN], [0, 'Consegui trocar com a turma da tarde', 24 * MIN], [0, 'Fico com a sexta e você com a quinta, pode ser?', 23 * MIN], [0, 'Me responde quando puder 🙏', 12 * MIN]], { naoLidas: 4 });
  conversa('longa', D, [[0, 'Me conta como foi a aula', 200 * MIN],
    [1, 'Foi muito boa! A professora começou pelo básico, explicou com calma cada posição e mostrou os erros mais comuns.\n\nDepois teve uma parte prática: a turma se dividiu em grupos e cada um montou um posicionamento completo, com direito a correção na hora.\n\nNo fim ela passou uma lista de leitura e avisou que a próxima aula vai ser sobre incidências menos usadas, aquelas que quase ninguém lembra na prova. Vale muito a pena ir, até para quem já trabalha há bastante tempo.', 190 * MIN],
    [0, 'Nossa, que completo! Quero ir na próxima. Você sabe se ainda tem vaga e se precisa levar alguma coisa de casa, como caderno ou avental?', 185 * MIN], [1, 'Tem vaga sim. Só caderno 😉', 184 * MIN]]);
  conversa('foto', E, [[0, 'Olha a vista de hoje', 6 * HORA], [0, '', 6 * HORA - MIN, { img: foto }], [1, 'Que lindo! 😍', 6 * HORA - 3 * MIN], [1, '', 5 * HORA, { img: foto2 }], [0, '', 5 * HORA - 2 * MIN, { fig: null }]].slice(0, 4));
  conversa('link', F, [[1, 'Você viu essa publicação?', 7 * HORA], [1, `Achei a sua cara https://unirad.app.br/s/${pid}`, 7 * HORA - MIN], [0, 'Adorei! Vou comentar lá', 7 * HORA - 9 * MIN], [0, 'O site do evento é https://www.exemplo.com/programacao-completa', 7 * HORA - 10 * MIN]], { mudo: 1 });
  conversa('desafio', I, [[0, 'Duvido você ganhar de mim', O + 3 * HORA], [0, '⚔️ Te desafio no “Que exame é esse?” do UniRad! 5 perguntas, vale por 24 horas: https://unirad.app.br/desafio/AbCdEfGhIjKlMnOpQrSt', O + 3 * HORA - MIN], [1, 'Aceito! 😎', O + 3 * HORA - 5 * MIN], [1, '⚡', O + 3 * HORA - 6 * MIN]]);
  conversa('pedido1', G, [[0, 'Oi! Vi a sua resposta na comunidade e queria tirar uma dúvida sobre os estudos.', 3 * HORA]], { naoLidas: 1, pedido: 1 });
  conversa('pedido2', H, [[0, 'Olá, tudo bem? Podemos conversar?', 26 * HORA]], { naoLidas: 1, pedido: 1 });
  sqlFile(S.join('\n'));
  fs.writeFileSync(path.join(SAIDA, 'exemplo.json'), JSON.stringify({ nina: await N.c.cookies(), novata: await V.c.cookies(), ids, uids: { beto: Be.id } }));
  await br.close(); console.log('contas e conversas de exemplo prontas');
})().catch((e) => { console.error(e.stderr ? e.stderr.toString() + e.stdout : e); process.exit(1); });
