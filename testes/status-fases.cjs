/* Status, Fases 2 a 4 + denúncia. Servidor e tela (iPhone 13 simulado, 390 e 360 px, claro e escuro), toque de verdade.
   Fase 2, caixinha "Pergunta aí": colegas perguntam (até 100 letras, 3 por pessoa em cada status, bloqueio respeitado);
   só o dono vê quem perguntou; o dono responde num status novo com a pergunta na tela, ignora, apaga e denuncia; texto
   sempre escapado; no status anônimo quem pergunta nunca fica sabendo quem é o dono; sem a tabela, "ainda não disponível".
   Fase 3: @ marcado vira botão que abre o perfil; link só https:// (http, javascript: e data: recusados), com o aviso
   "Você está saindo do UniRad" e rel="noopener noreferrer"; link de venda mostra o aviso do feed (Cursos), sem bloquear.
   Fase 4: desenho por cima da foto (cores, espessura, desfazer) salvo como camada do status.
   Denúncia de status e de comentário: motivos fixos, vai para "Problemas e sugestões" como denúncia, sem avisar o dono.
   Uso: node testes/status-fases.cjs (CAPTURA=1 salva as prévias em previas/status-fases) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const linhas = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const recarrega = async () => { const f = path.join(ROOT, 'worker', 'index.js'); const t = new Date(); fs.utimesSync(f, t, t); await sleep(4000); for (let i = 0; i < 30; i++) { try { execSync(`curl -s -o /dev/null -w "%{http_code}" ${B}/api/health`).toString() === '200' && i++; break; } catch { await sleep(500); } } await sleep(1500); };
const CAP = process.env.CAPTURA, DIR = path.join(ROOT, 'previas', 'status-fases');

(async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  check('sw.js v277 ou mais nova', Number((sw.match(/unirad-v(\d+)/) || [])[1]) >= 277);
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0;
  /* v330: a janelinha "Foto de exame?" da primeira foto já foi vista (ela tem o próprio teste: aviso-foto-exame) */
  { const nova = br.newContext.bind(br); br.newContext = async (o) => { const c = await nova(o); await c.addInitScript(() => { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }); return c; }; }
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `sf${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 5, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id, nome };
  };
  /* nomes inventados */
  const DONO = await conta('Lívia Torres'), COL = await conta('Caio Menezes'), TER = await conta('Bruna Sales'), BLQ = await conta('Otávio Reis');
  const ADM = await conta('Rita Fontes'); sql(`UPDATE users SET is_admin = 1 WHERE id = '${ADM.id}'`);
  const novo = async (P, corpo) => api(P.pg, 'POST', '/api/stories', corpo);
  const ask = (q) => ({ w: 390, h: 693, items: [{ k: 'ask', x: 0, y: 0, s: 1, r: 0, q }] });

  /* ---------- sem a tabela (migração 0051 ainda não aplicada): "ainda não disponível", nada quebra ---------- */
  sql('ALTER TABLE story_perguntas RENAME TO story_perguntas_off'); await recarrega();
  let r = await novo(DONO, { text: 'Teste sem tabela', bg: 1, stickers: ask('Pergunta aí') });
  check('sem a tabela: publicar com a caixinha responde 409 "ainda não está disponível"', r.s === 409 && /ainda não está disponível/.test(r.d && r.d.error), r.tx.slice(0, 120));
  r = await novo(DONO, { text: 'Status comum sem tabela', bg: 1 });
  check('sem a tabela: status comum continua publicando', r.s === 201, r.s);
  const sComum = r.d && r.d.id;
  r = await api(COL.pg, 'GET', `/api/stories/${sComum}/perguntas`);
  check('sem a tabela: a lista de perguntas responde 503 com o aviso, sem erro de servidor', r.s === 503 && /ainda não está disponível/.test(r.tx), r.s);
  r = await api(COL.pg, 'GET', '/api/stories');
  check('sem a tabela: a fileira de status abre normalmente', r.s === 200, r.s);
  sql('ALTER TABLE story_perguntas_off RENAME TO story_perguntas'); await recarrega();
  await api(DONO.pg, 'DELETE', `/api/stories/${sComum}`);

  /* ---------- Fase 3: link só https ---------- */
  const lk = (u) => ({ w: 390, h: 693, items: [{ k: 'link', x: 0, y: 0, s: 1, r: 0, u }] });
  for (const u of ['http://exemplo.com.br', 'javascript:alert(1)', 'data:text/html,oi', 'https://usuario:senha@exemplo.com.br', 'https://localhost/x', 'ftp://exemplo.com.br']) {
    r = await novo(DONO, { text: 'Link ruim', bg: 1, stickers: lk(u) });
    check(`link recusado: ${u}`, r.s === 400 && /https:\/\//.test(r.tx), r.s);
  }

  /* ---------- Fase 2: caixinha ---------- */
  r = await novo(DONO, { text: 'Plantão de hoje', bg: 2, stickers: { ...ask('Me pergunte sobre o plantão'), items: [...ask('Me pergunte sobre o plantão').items, { k: 'link', x: 0, y: 0, s: 1, r: 0, u: 'https://exemplo.com.br/aula' }] } });
  check('status com caixinha e link https publica', r.s === 201, r.tx.slice(0, 120));
  const S1 = r.d && r.d.id; const U1 = `/api/stories/${S1}/perguntas`;
  r = await api(COL.pg, 'GET', '/api/stories');
  const g1 = r.d && r.d.groups.find((g) => (g.stories || []).some((s) => s.id === S1)), s1 = g1 && g1.stories.find((s) => s.id === S1);
  const it1 = (s1 && s1.stickers && s1.stickers.items) || [];
  check('colega recebe a caixinha (com o texto do convite) e o link, nada mais', it1.some((x) => x.k === 'ask' && x.q === 'Me pergunte sobre o plantão') && it1.some((x) => x.k === 'link' && x.u === 'https://exemplo.com.br/aula'), JSON.stringify(it1));
  const PERG = '<b>Quanto</b> tempo de "repouso" <img src=x>?';
  r = await api(COL.pg, 'POST', U1, { text: PERG }); check('colega manda a pergunta (201)', r.s === 201 && r.d && r.d.ok === true && Object.keys(r.d).join() === 'ok', r.tx);
  r = await api(COL.pg, 'POST', U1, { text: 'x'.repeat(101) }); check('pergunta com mais de 100 letras é recusada', r.s === 400, r.s);
  r = await api(COL.pg, 'POST', U1, { text: '   ' }); check('pergunta vazia é recusada', r.s === 400, r.s);
  r = await api(COL.pg, 'POST', U1, { text: 'Segunda pergunta' }); r = await api(COL.pg, 'POST', U1, { text: 'Terceira pergunta' });
  r = await api(COL.pg, 'POST', U1, { text: 'Quarta pergunta' }); check('limite: a 4ª pergunta da mesma pessoa no mesmo status é recusada (429)', r.s === 429, r.s);
  r = await api(DONO.pg, 'POST', U1, { text: 'Eu mesmo' }); check('o dono não pergunta no próprio status', r.s === 403, r.s);
  r = await api(COL.pg, 'GET', U1); check('só o dono vê a lista (colega recebe 403)', r.s === 403, r.s);
  /* bloqueio: quem o dono bloqueou não pergunta; quem bloqueou o dono também não */
  await api(DONO.pg, 'POST', `/api/users/${BLQ.id}/block`);
  r = await api(BLQ.pg, 'POST', U1, { text: 'Posso perguntar?' }); check('bloqueado não consegue perguntar', r.s === 404 || r.s === 403, r.s);
  r = await api(TER.pg, 'POST', U1, { text: 'Pergunta da Bruna' }); check('outra colega pergunta', r.s === 201, r.s);
  await api(DONO.pg, 'POST', `/api/users/${TER.id}/block`);
  r = await api(DONO.pg, 'GET', U1);
  let L = (r.d && r.d.perguntas) || [];
  check('dono vê as perguntas com quem perguntou; quem está bloqueado some da lista', r.s === 200 && L.length === 3 && L.every((q) => q.name === 'Caio Menezes' && q.uid === COL.id) && L.some((q) => q.text === PERG), JSON.stringify(L.map((q) => [q.name, q.text])));
  await api(DONO.pg, 'DELETE', `/api/users/${TER.id}/block`);
  r = await api(DONO.pg, 'GET', U1); L = (r.d && r.d.perguntas) || [];
  const qP = L.find((q) => q.text === PERG), q2 = L.find((q) => q.text === 'Segunda pergunta'), q3 = L.find((q) => q.text === 'Terceira pergunta'), qB = L.find((q) => q.text === 'Pergunta da Bruna');
  const nt = linhas(`SELECT type, actor_id, snippet FROM notifications WHERE user_id = '${DONO.id}' AND type = 'stpergunta'`);
  check('o dono recebe o aviso "pergunta na caixinha", sem nome de quem perguntou', nt.length >= 1 && nt.every((x) => !x.actor_id), JSON.stringify(nt));
  /* ignorar, denunciar e apagar */
  r = await api(DONO.pg, 'POST', `${U1}/${q2.id}/ignorar`); check('ignorar tira a pergunta da lista', r.s === 200, r.s);
  r = await api(DONO.pg, 'POST', `${U1}/${q3.id}/denunciar`); check('denunciar a pergunta', r.s === 200, r.s);
  const fq = linhas(`SELECT kind, text FROM feedback WHERE user_id = '${DONO.id}' AND kind = 'denuncia'`);
  check('a pergunta denunciada vai para "Problemas e sugestões" como denúncia', fq.length === 1 && /Terceira pergunta/.test(fq[0].text), JSON.stringify(fq));
  r = await api(DONO.pg, 'DELETE', `${U1}/${qB.id}`); check('apagar a pergunta', r.s === 200, r.s);
  r = await api(COL.pg, 'POST', `${U1}/${qP.id}/ignorar`); check('só o dono mexe nas perguntas', r.s === 403, r.s);
  r = await api(DONO.pg, 'GET', U1); L = (r.d && r.d.perguntas) || [];
  check('sobra só a pergunta que não foi mexida', L.length === 1 && L[0].id === qP.id, JSON.stringify(L.map((q) => q.text)));
  /* responder num status novo, com a pergunta na tela */
  r = await novo(COL, { text: 'Tentando responder', bg: 1, resp: qP.id }); check('outra pessoa não responde a pergunta do dono', r.s === 404, r.s);
  r = await novo(DONO, { text: 'Seis horas, pelo menos', bg: 3, resp: qP.id });
  check('dono responde num status novo', r.s === 201, r.tx.slice(0, 120));
  const SR = r.d && r.d.id;
  r = await api(COL.pg, 'GET', '/api/stories');
  const sR = r.d && [].concat(...r.d.groups.map((g) => g.stories || [])).find((s) => s.id === SR);
  check('o status da resposta leva a pergunta (texto puro) para a tela', sR && sR.stickers && sR.stickers.items.some((x) => x.k === 'resp' && x.t === PERG), JSON.stringify(sR && sR.stickers));
  r = await api(DONO.pg, 'GET', U1); check('a pergunta fica marcada como respondida', r.d && r.d.perguntas[0] && r.d.perguntas[0].resp === true, JSON.stringify(r.d));

  /* status anônimo: quem pergunta nunca descobre o dono */
  r = await novo(DONO, { text: 'Pergunta anônima', bg: 4, anon: true, stickers: ask('Pergunta aí') });
  const SA = r.d && r.d.id;
  r = await api(COL.pg, 'GET', '/api/stories');
  const gA = r.d && r.d.groups.find((g) => (g.stories || []).some((s) => s.id === SA));
  const jA = JSON.stringify(gA || {});
  check('status anônimo: a fileira não traz nome nem id do dono', gA && gA.anon && !jA.includes(DONO.id) && !jA.includes('Lívia'), jA.slice(0, 200));
  r = await api(COL.pg, 'POST', `/api/stories/${SA}/perguntas`, { text: 'Quem é você?' });
  check('status anônimo: a resposta ao perguntar não revela o dono', r.s === 201 && !r.tx.includes(DONO.id) && !r.tx.includes('Lívia'), r.tx);
  r = await api(DONO.pg, 'GET', `/api/stories/${SA}/perguntas`); check('status anônimo: o dono vê a pergunta', r.s === 200 && r.d.perguntas.length === 1, r.s);

  /* ---------- Fase 3: @ marcado vira botão com nome ---------- */
  r = await novo(DONO, { text: 'Com a equipe', bg: 5, stickers: { w: 390, h: 693, items: [], men: [TER.id] } });
  const SM = r.d && r.d.id;
  r = await api(COL.pg, 'GET', '/api/stories');
  const sM = r.d && [].concat(...r.d.groups.map((g) => g.stories || [])).find((s) => s.id === SM);
  const mt = sM && sM.stickers && sM.stickers.items.find((x) => x.k === 'mtag');
  check('quem foi marcado vira um botão com nome (a lista interna de marcados não vai para a tela)', mt && mt.p[0].i === TER.id && mt.p[0].n === 'Bruna Sales' && !JSON.stringify(sM.stickers).includes('"men"'), JSON.stringify(sM && sM.stickers));
  r = await novo(DONO, { text: 'Tentando forjar', bg: 5, stickers: { w: 390, h: 693, items: [{ k: 'mtag', x: 0, y: 0, s: 1, r: 0, p: [{ i: TER.id, n: 'Falso' }] }] } });
  check('ninguém manda o botão de marcado pronto (só o servidor monta)', r.s === 400, r.s);

  /* ---------- Fase 4: camada do desenho ---------- */
  const sobePng = (P) => P.pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 780; c.height = 1386; const x = c.getContext('2d'); x.strokeStyle = '#e53935'; x.lineWidth = 16; x.beginPath(); x.moveTo(100, 100); x.lineTo(600, 900); x.stroke(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const r = await fetch('/api/upload?w=780&h=1386', { method: 'POST', headers: { 'content-type': 'image/png' }, body: b }); return (await r.json()).key; });
  const kCol = await sobePng(COL);
  r = await novo(DONO, { text: 'Desenho alheio', bg: 1, stickers: { w: 390, h: 693, items: [{ k: 'draw', x: 0, y: 0, s: 1, r: 0, key: kCol }] } });
  check('desenho: não usa a imagem enviada por outra pessoa', r.s === 403 || r.s === 404 || r.s === 400, r.s);
  r = await novo(DONO, { text: 'Desenho', bg: 1, stickers: { w: 390, h: 693, items: [{ k: 'draw', x: 0, y: 0, s: 1, r: 0, key: '../x.png' }] } });
  check('desenho: chave estranha é recusada', r.s === 400, r.s);

  /* ---------- Denúncia de status e de comentário ---------- */
  r = await api(TER.pg, 'POST', `/api/stories/${S1}/comments`, { text: 'Comentário ofensivo de teste' });
  const cmT = r.d && ((r.d.comments || []).find((x) => /ofensivo/.test(x.text)) || {}).id;
  const cms = (await api(COL.pg, 'GET', `/api/stories/${S1}/comments`)).d;
  const cId = cmT || (cms && (cms.comments || []).find((x) => /ofensivo/.test(x.text)) || {}).id;
  r = await api(COL.pg, 'POST', `/api/stories/${S1}/denunciar`, { motivo: 'ofensivo', comentario: '00000000-0000-4000-8000-000000000000' }); check('denúncia: comentário que não é deste status é recusado', r.s === 404, r.s);
  r = await api(COL.pg, 'POST', `/api/stories/${S1}/denunciar`, { motivo: 'texto livre' }); check('denúncia: motivo fora da lista é recusado', r.s === 400, r.s);
  r = await api(DONO.pg, 'POST', `/api/stories/${S1}/denunciar`, { motivo: 'golpe' }); check('denúncia: ninguém denuncia o próprio status', r.s === 403, r.s);
  const antes = linhas(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${DONO.id}'`)[0].n;
  r = await api(COL.pg, 'POST', `/api/stories/${S1}/denunciar`, { motivo: 'golpe' }); check('denúncia do status enviada', r.s === 200 || r.s === 201, r.tx);
  r = await api(COL.pg, 'POST', `/api/stories/${S1}/denunciar`, { motivo: 'ofensivo', comentario: cId }); check('denúncia do comentário enviada', r.s === 200 || r.s === 201, r.tx);
  const fd = linhas(`SELECT kind, text FROM feedback WHERE user_id = '${COL.id}' AND kind = 'denuncia' ORDER BY created_at`);
  check('as duas denúncias chegam em "Problemas e sugestões" como denúncia, com o motivo (e o comentário)', fd.length === 2 && /Golpe ou spam/.test(fd[0].text) && /Comentário ofensivo de teste/.test(fd[1].text) && /Ofensivo/.test(fd[1].text), JSON.stringify(fd));
  check('a denúncia não traz o nome de quem denunciou no texto', fd.every((x) => !x.text.includes('Caio')), '');
  const depois = linhas(`SELECT COUNT(*) AS n FROM notifications WHERE user_id = '${DONO.id}'`)[0].n;
  check('o dono do status não recebe aviso nenhum da denúncia', depois === antes, `${antes} → ${depois}`);
  r = await api(ADM.pg, 'GET', '/api/admin/feedback');
  check('o fundador vê as denúncias no Painel (Problemas e sugestões)', r.s === 200 && JSON.stringify(r.d).includes('Status denunciado'), r.s);

  /* ---------- Tela ---------- */
  const tela = async (P, W, H, tema) => {
    const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: W, height: H }, reducedMotion: 'reduce' }); await c.addCookies(await P.c.cookies());
    await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-install-x', '1'); localStorage.setItem('unirad-push-ask', String(Date.now())); } catch {} }, tema);
    const pg = await c.newPage(); const av = [];
    pg.on('pageerror', (e) => av.push(String(e))); pg.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) av.push(m.text().slice(0, 140)); });
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    await pg.addStyleTag({ content: '.stprog i.cur b{animation-duration:900s!important}' });
    const centro = (sel) => pg.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const tap = async (sel) => { const p = await centro(sel); await pg.touchscreen.tap(p[0], p[1]); await sleep(500); };
    const foto = async (nome) => { if (CAP) { fs.mkdirSync(DIR, { recursive: true }); await pg.screenshot({ path: path.join(DIR, nome + '.png') }); } };
    return { c, pg, av, tap, centro, foto };
  };
  /* qual tela está aberta: o visualizador, uma folha (pelo título) ou o editor novo */
  const mod = (pg) => pg.evaluate(() => (document.getElementById('gsheet') ? 'folha:' + document.getElementById('gsheet').getAttribute('aria-label') : document.getElementById('stv') ? 'story' : document.getElementById('snew') ? 'snew' : document.getElementById('sed') ? 'sed' : ''));
  /* abre o status (o único no ar de quem publicou: os outros saem do banco local antes) */
  const soEste = (dono, sid) => sql(`DELETE FROM stories WHERE user_id = '${dono}' AND id <> '${sid}'`);
  const abreSt = async (T, rotulo) => { await T.pg.$eval(`.stbar [data-action="st-open"][aria-label="${rotulo}"]`, (e) => e.click()); await T.pg.waitForSelector('#stv #stcanvas', { timeout: 8000 }); await sleep(900); return true; };
  /* 1. editor da foto (dono, 390, claro): caixinha, link, desenho; publica */
  {
    const T = await tela(DONO, 390, 844, 'claro'), pg = T.pg;
    const F = { name: 'plantao.png', mimeType: 'image/png', buffer: Buffer.from(await pg.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1200; c.height = 1600; const x = c.getContext('2d'); x.fillStyle = '#2d6cdf'; x.fillRect(0, 0, 1200, 1600); x.fillStyle = '#fff'; x.beginPath(); x.arc(600, 800, 300, 0, 7); x.fill(); const b = await new Promise((r) => c.toBlob(r, 'image/png')); const a = new Uint8Array(await b.arrayBuffer()); let s = ''; for (const v of a) s += String.fromCharCode(v); return btoa(s); }), 'base64') };
    await pg.$eval('.stbar .stitem [data-action="new-story"]', (e) => e.click()); await pg.waitForSelector('#snew', { timeout: 8000 }); await sleep(600);
    await pg.setInputFiles('#snFile', F); await pg.waitForSelector('#sed #sedCartao', { timeout: 8000 }); await sleep(800);
    /* desde o PR 2: Desenhar fica na coluna; Caixinha e Link na folha de Figurinhas */
    const ferr = await pg.$$eval('#sed .sed-fx', (bs) => bs.map((b) => b.getAttribute('aria-label')));
    await T.tap('#sed [data-action="sx-fig"]'); const fol = await pg.$$eval('#sxFig .sxpil', (bs) => bs.map((b) => b.dataset.action)); await pg.goBack(); await sleep(400);
    check('editor da foto: Desenhar na coluna; Caixinha de perguntas e Link na folha de Figurinhas', ferr.join() === 'Desenhar' && fol.includes('sx-ask') && fol.includes('sx-link'), ferr.join() + ' | ' + fol.join());
    await T.tap('#sed [data-action="sx-fig"]'); await T.tap('#sxFig [data-action="sx-ask"]'); await pg.fill('#sxAsk', 'Me pergunte sobre o plantão'); await T.tap('[data-action="sx-ask-ok"]');
    check('a caixinha aparece no editor', !!(await pg.$('#sed .stask.prev')), '');
    await T.tap('#sed [data-action="sx-fig"]'); await T.tap('#sxFig [data-action="sx-link"]'); await pg.fill('#sxLink', 'http://exemplo.com.br'); await T.tap('[data-action="sx-link-ok"]');
    const err = await pg.$eval('#sxErr', (e) => e.textContent).catch(() => '');
    check('editor: link com http:// mostra o aviso e não entra', /https:\/\//.test(err) && !(await pg.$('#sed .stlink.prev')), err);
    await pg.fill('#sxLink', 'javascript:alert(1)'); await T.tap('[data-action="sx-link-ok"]');
    check('editor: javascript: também não entra', !(await pg.$('#sed .stlink.prev')), '');
    await pg.fill('#sxLink', 'https://exemplo.com.br/aula'); await T.tap('[data-action="sx-link-ok"]');
    check('editor: link https entra (mostra o endereço)', /exemplo\.com\.br/.test(await pg.$eval('#sed .stlink.prev', (e) => e.textContent).catch(() => '')), '');
    await T.tap('#sed [data-action="sx-draw"]');
    check('desenhar: barra com 6 cores, 3 espessuras e Desfazer (desligado no começo)', (await pg.$$('.sed-drawbar .sxcor')).length === 6 && (await pg.$$('.sed-drawbar .sxesp')).length === 3 && (await pg.$eval('[data-action="sx-desfaz"]', (b) => b.disabled)), '');
    const risca = async (x0, y0, x1, y1) => { await pg.mouse.move(x0, y0); await pg.mouse.down(); for (let i = 1; i <= 8; i++) { await pg.mouse.move(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await sleep(16); } await pg.mouse.up(); await sleep(200); };
    await T.tap('.sxcor[data-v="#e53935"]'); await T.tap('.sxesp[data-v="14"]');
    await risca(80, 250, 300, 450); await T.tap('.sxcor[data-v="#f5b301"]'); await risca(80, 500, 300, 520);
    /* conta os pontos vermelhos e amarelos do desenho (a camada fica por cima da foto) */
    const cores = () => pg.$eval('#sedDraw', (c) => { const g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let v = 0, a = 0; for (let i = 0; i < g.length; i += 4) { if (g[i + 3] < 200) continue; if (g[i] > 200 && g[i + 1] < 90) v++; else if (g[i] > 200 && g[i + 1] > 150 && g[i + 2] < 60) a++; } return { v, a }; });
    let cs = await cores();
    const sel = await pg.evaluate(() => [document.querySelector('.sxcor.on').dataset.v, document.querySelector('.sxesp.on').dataset.v]);
    check('desenhar: dois traços, com a cor e a espessura escolhidas', cs.v > 500 && cs.a > 100 && sel.join() === '#f5b301,14', JSON.stringify({ cs, sel }));
    await T.tap('[data-action="sx-desfaz"]'); const cs2 = await cores();
    check('desenhar: Desfazer tira só o último traço', cs2.a === 0 && cs2.v === cs.v, JSON.stringify(cs2));
    await T.tap('[data-action="sx-desfaz"]');
    check('desenhar: Desfazer até o fim desliga o botão', await pg.$eval('[data-action="sx-desfaz"]', (b) => b.disabled), '');
    await risca(80, 250, 300, 450);
    await T.foto('editor-390-claro');
    await T.tap('.sed-drawbar [data-action="sx-cancel"]');
    check('Pronto fecha a barra e o desenho continua', !(await pg.$('.sed-drawbar')) && (await cores()).a > 100, '');
    const env = []; await pg.route('**/api/stories', async (rt) => { if (rt.request().method() === 'POST') env.push(JSON.parse(rt.request().postData())); return rt.continue(); });
    await T.tap('#sed .sed-enviar'); await pg.waitForFunction(() => !document.getElementById('sed'), null, { timeout: 15000 }).catch(() => {}); await sleep(800);
    const e0 = env[0] || {}, its = (e0.stickers && e0.stickers.items) || [];
    const dk = (its.find((x) => x.k === 'draw') || {}).key || '';
    check('publicar: vai a caixinha, o link e a camada do desenho (PNG enviado antes)', its.some((x) => x.k === 'ask' && x.q === 'Me pergunte sobre o plantão') && its.some((x) => x.k === 'link' && x.u === 'https://exemplo.com.br/aula') && /\.png$/.test(dk), JSON.stringify(its));
    const sid = (linhas(`SELECT id, stickers FROM stories WHERE user_id = '${DONO.id}' AND image IS NOT NULL ORDER BY created_at DESC LIMIT 1`)[0] || {});
    check('o status com a foto foi gravado com a camada do desenho', sid.stickers && sid.stickers.includes(dk), '');
    const img = await api(DONO.pg, 'GET', `/api/img/${dk}`).catch(() => ({ s: 0 }));
    check('a camada do desenho existe no armazenamento', img.s === 200 || (await pg.evaluate(async (k) => (await fetch('/img/' + k)).status, dk)) === 200, img.s);
    globalThis.SF = sid.id; soEste(DONO.id, sid.id); sql(`DELETE FROM stories WHERE user_id = '${COL.id}'`);
    check('editor sem erros nem bloqueios', !T.av.length, T.av.join(' | '));
    await T.c.close();
  }

  /* 2. colega (390, escuro): caixinha, link com aviso, denúncia pelo ⋯ */
  {
    const T = await tela(COL, 390, 844, 'escuro'), pg = T.pg;
    check('colega abre o status com caixinha', await abreSt(T, 'Status de Lívia Torres'));
    const v = await pg.evaluate(() => ({ ask: !!document.querySelector('#stv .stask:not(.dono)'), link: (document.querySelector('#stv .stlink') || {}).textContent || '', draw: !!document.querySelector('#stv img.stdraw'), mais: !!document.querySelector('#stv .stmais') }));
    check('colega vê a caixinha, o link (pelo domínio), o desenho e o ⋯', v.ask && /exemplo\.com\.br/.test(v.link) && v.draw && v.mais, JSON.stringify(v));
    await T.tap('#stv .stlink');
    const sh = await pg.evaluate(() => { const a = document.querySelector('.sheet a.btn, .modal a.btn'); const t = (document.querySelector('.sheet h2, .modal h2, .sheet b, .modal .sheet-t') || {}).textContent; return { titulo: document.body.innerText.includes('Você está saindo do UniRad'), href: a && a.getAttribute('href'), rel: a && a.getAttribute('rel'), alvo: a && a.getAttribute('target'), venda: !!document.querySelector('.vendaav'), t }; });
    check('tocar no link abre "Você está saindo do UniRad" com o endereço, nova aba e rel="noopener noreferrer"', sh.titulo && sh.href === 'https://exemplo.com.br/aula' && sh.rel === 'noopener noreferrer' && sh.alvo === '_blank' && !sh.venda, JSON.stringify(sh));
    await T.foto('link-390-escuro');
    await pg.goBack(); await sleep(700);
    check('voltar fecha o aviso e volta para o status', (await mod(pg)) === 'story', await mod(pg));
    await T.tap('#stv .stask');
    const f = await pg.evaluate(() => { const i = document.getElementById('stcin'); return i && { foco: document.activeElement === i, max: i.maxLength, ph: i.placeholder }; });
    check('tocar na caixinha abre o campo de pergunta (100 letras, aviso de que só quem publicou vê)', f && f.max === 100 && /só quem publicou vê/.test(f.ph), JSON.stringify(f));
    await pg.fill('#stcin', 'Como foi o plantão?'); await pg.keyboard.press('Enter'); await sleep(900);
    const pq = linhas(`SELECT texto FROM story_perguntas WHERE story_id = '${SF}' AND user_id = '${COL.id}'`);
    check('a pergunta pela tela chega ao servidor', pq.length === 1 && pq[0].texto === 'Como foi o plantão?', JSON.stringify(pq));
    await T.tap('#stv .stmais');
    const dn = await pg.evaluate(() => ({ modal: (document.getElementById('gsheet') || {}).ariaLabel, mot: [...document.querySelectorAll('[data-action="st-den-mot"]')].map((b) => b.dataset.m), livre: !!document.querySelector('.modal textarea, .sheet textarea, .modal input[type=text]') }));
    check('⋯ abre "Denunciar" com motivos fixos, sem texto livre', dn.modal === 'Denunciar' && dn.mot.join() === 'ofensivo,assedio,paciente,golpe,falso,outro' && !dn.livre, JSON.stringify(dn));
    await T.foto('denuncia-390-escuro');
    await T.tap('[data-action="st-den-mot"][data-m="paciente"]');
    const fd2 = linhas(`SELECT text FROM feedback WHERE user_id = '${COL.id}' AND kind = 'denuncia' AND text LIKE '%paciente%'`);
    check('escolher o motivo envia a denúncia e volta para o status', fd2.length === 1 && (await mod(pg)) === 'story', JSON.stringify(fd2));
    check('colega sem erros nem bloqueios', !T.av.length, T.av.join(' | '));
    await T.c.close();
  }

  /* 3. dono (360, claro): vê as perguntas (texto escapado) e responde num status novo */
  {
    await api(COL.pg, 'POST', `/api/stories/${SF}/perguntas`, { text: PERG });
    const T = await tela(DONO, 360, 780, 'claro'), pg = T.pg;
    check('dono abre o próprio status', await abreSt(T, 'Ver seu status'));
    await sleep(600);
    const b = await pg.$eval('#stv .stask.dono', (e) => e.textContent).catch(() => '');
    check('dono vê "Ver perguntas" na caixinha', /Ver perguntas/.test(b), b);
    await T.tap('#stv .stask.dono'); await sleep(900);
    const p = await pg.evaluate(() => ({ rows: [...document.querySelectorAll('#stv .staskrow')].map((r) => r.innerText), html: (document.querySelector('#stv .staskrow') || {}).innerHTML || '', img: !!document.querySelector('#stv .staskrow img[src="x"]') }));
    check('as perguntas aparecem com o nome de quem perguntou (só para o dono)', p.rows.length === 2 && p.rows.every((t) => /Caio Menezes/.test(t)), JSON.stringify(p.rows));
    check('o texto da pergunta aparece escapado (nada de HTML)', p.rows.some((t) => t.includes('<b>Quanto</b>') && t.includes('<img src=x>')) && !p.img, '');
    await T.foto('perguntas-360-claro');
    await pg.evaluate(() => { const r = [...document.querySelectorAll('#stv .staskrow')].find((x) => x.innerText.includes('<b>Quanto')); r.querySelector('[data-action="st-ask-resp"]').setAttribute('data-alvo', '1'); });
    await T.tap('#stv [data-action="st-ask-resp"][data-alvo="1"]'); await sleep(800);
    const rp = await pg.evaluate(() => ({ modal: document.getElementById('snew') ? 'snew' : '', card: (document.querySelector('#snew .stresp, .stresp') || {}).innerText || '' }));
    check('Responder abre um status de texto novo com a pergunta na tela', rp.modal === 'snew' && rp.card.includes('<b>Quanto</b>'), JSON.stringify(rp));
    await T.foto('resposta-360-claro');
    await pg.goBack(); await sleep(800);
    check('voltar da resposta volta para o status (um passo)', (await mod(pg)) === 'story', await mod(pg));
    check('dono sem erros nem bloqueios', !T.av.length, T.av.join(' | '));
    await T.c.close();
  }

  /* 4. @ marcado e link de venda (colega, 360, escuro) */
  {
    r = await novo(DONO, { text: 'Curso novo', bg: 2, stickers: { w: 390, h: 693, items: [{ k: 'link', x: 0, y: 0, s: 1, r: 0, u: 'https://pay.hotmart.com/abc' }] } });
    const SV = r.d && r.d.id;
    r = await novo(DONO, { text: 'Com a equipe', bg: 5, stickers: { w: 390, h: 693, items: [], men: [TER.id] } }); const SM2 = r.d && r.d.id; soEste(DONO.id, SM2); sql(`DELETE FROM stories WHERE user_id = '${COL.id}'`);
    const T = await tela(COL, 360, 780, 'escuro'), pg = T.pg;
    check('colega abre o status com a pessoa marcada', await abreSt(T, 'Status de Lívia Torres'));
    const ch = await pg.$eval('#stv .stmt', (e) => ({ t: e.textContent, id: e.dataset.id })).catch(() => null);
    check('o @ marcado aparece como botão', ch && ch.t === '@Bruna Sales' && ch.id === TER.id, JSON.stringify(ch));
    await T.foto('marcado-360-escuro');
    await T.tap('#stv .stmt'); await sleep(800);
    const pf = await pg.evaluate(() => ({ t: (document.getElementById('gsheet') || {}).innerText || '' }));
    check('tocar no @ abre o perfil de quem foi marcado', /Bruna Sales/.test(pf.t), pf.t.slice(0, 80));
    await pg.goBack(); await sleep(800);
    check('voltar do perfil volta para o status', (await mod(pg)) === 'story', await mod(pg));
    await pg.goBack(); await sleep(600);
    sql(`DELETE FROM stories WHERE id = '${SM2}'`); r = await novo(DONO, { text: 'Curso novo', bg: 2, stickers: { w: 390, h: 693, items: [{ k: 'link', x: 0, y: 0, s: 1, r: 0, u: 'https://pay.hotmart.com/abc' }] } }); await pg.reload(); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1200);
    check('colega abre o status com link de venda', await abreSt(T, 'Status de Lívia Torres'));
    await T.tap('#stv .stlink');
    const v = await pg.evaluate(() => ({ venda: (document.querySelector('.vendaav') || {}).innerText || '', abrir: !!document.querySelector('a.btn[href="https://pay.hotmart.com/abc"]') }));
    check('link de venda: mostra o aviso do feed (Cursos) e ainda deixa abrir', /aba Cursos/.test(v.venda) && v.abrir, JSON.stringify(v));
    await T.foto('venda-360-escuro');
    check('sem erros nem bloqueios', !T.av.length, T.av.join(' | '));
    await T.c.close();
  }

  await br.close();
  console.log(`\n${ok} ok, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
