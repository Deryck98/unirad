/* UniRad: ANÚNCIO ÚNICO (v382). Um conteúdo, um botão, uma conferência: o mesmo anúncio aparece no Início e no status, e o vídeo
   só no status. No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/anuncio-unico.cjs (servidor local; PARTE=servidor|tela; TEMA=claro|escuro; CAPTURA=pasta) */
const { chromium, devices } = require('playwright');
const { execSync, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), P = process.env.PARTE || '', CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i) || '').slice(0, 400) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 86400000, st = Date.now();
const sql = (q) => { for (let i = 0; ; i++) try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).at(-1).results; } catch (e) { if (i > 4) throw e; execSync('sleep 1'); } };
const OI = 'https://wa.me/5592900000000?text=' + encodeURIComponent('Olá! Vi seu anúncio no UniRad e gostaria de saber mais.');
const U = 'https://exemplo.com.br/turma', TUDO = ['inicio', 'status'];

(async () => {
  const br = await chromium.launch(); let k = 0;
  const conta = async (nome, region) => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `au${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region, password: 'segredo123', consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; if (r.status() === 429) sql('DELETE FROM pw_log'); }
    const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data, ofc) => { const x = await c.request.fetch(B + url, { method: m, data, headers: ofc ? { 'x-atuar': 'unirad' } : {} }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, c, nome, ck, q, r: c.request };
  };
  const zera = () => sql('DELETE FROM pw_log; DELETE FROM stories; DELETE FROM story_views; DELETE FROM loja_compras; DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias; DELETE FROM story_videos');
  zera(); sql('DELETE FROM vendedores; UPDATE users SET is_admin = 0');
  const pg0 = await (await br.newContext()).newPage(); await pg0.setContent('<canvas id=c width=720 height=1280></canvas>');
  const foto = Buffer.from((await pg0.evaluate(() => { const c = document.getElementById('c'), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 720, 1280); g.addColorStop(0, '#10264d'); g.addColorStop(1, '#2e7fb8'); x.fillStyle = g; x.fillRect(0, 0, 720, 1280); x.strokeStyle = '#9fd0f5'; x.lineWidth = 24; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(360, 640, 90 + i * 70, 0, 7); x.stroke(); } return c.toDataURL('image/jpeg', 0.9); })).split(',')[1], 'base64');
  const mp4 = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'au-')), 'v.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=duration=4:size=360x640:rate=15', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]); const VID = fs.readFileSync(mp4);
  const sobe = async (q) => (await (await q.r.post(B + '/api/upload', { data: foto, headers: { 'content-type': 'image/jpeg' } })).json()).key;
  const sobeV = async (q, ofc) => (await (await q.r.post(B + '/api/status-video?seg=4', { data: VID, headers: { 'content-type': 'video/mp4', ...(ofc ? { 'x-atuar': 'unirad' } : {}) } })).json()).key;
  const post = async (q, text, mais = {}, ofc) => (await q.q('POST', '/api/posts', { text, cat: 'geral', scope: 'brasil', anon: false, ...mais }, ofc)).d.id;
  const lia = await conta('Lia Moraes', 19), beto = await conta('Beto Prado', 19), nina = await conta('Nina Prates', 19), rui = await conta('Rui Sala', 5), adm = await conta('Davi Melo', 19);
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${adm.id}'; INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${lia.id}', ${st + 20 * DIA}, 1)`);
  { const r = await adm.r.post(B + '/api/ofc/unlock', { data: { password: 'segredo123' } }), s = /unirad_ofc=([^;]+)/.exec(r.headers()['set-cookie'] || ''); adm.ck2 = [{ name: 'unirad_ofc', value: s[1], url: B, secure: false }]; await adm.c.addCookies(adm.ck2); }
  const cid = crypto.randomUUID(); sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at) VALUES ('${cid}', 'tomo-${st}', '${lia.id}', 'Tomografia do zero', 'Curso de exemplo.', 'online', 9700, 'https://exemplo.com.br/curso', 'aprovado', ${st}, ${st})`);
  sql(`INSERT OR IGNORE INTO loja_produtos (id, nome, descricao, categoria, ativo, ordem, criado_em, atualizado_em) VALUES ('colinha-essencial', 'Colinha de Posicionamento Essencial', 'Posicionamento de bolso.', 'digital', 1, 1, ${st}, ${st}), ('colinha-completa', 'Colinha de Posicionamento Completa', 'Tudo da Essencial e mais.', 'digital', 1, 2, ${st}, ${st}); UPDATE loja_produtos SET ativo = 1; UPDATE loja_produtos SET upgrade_de = 'colinha-essencial' WHERE id = 'colinha-completa'`);
  const feed = async (q) => (await q.q('GET', '/api/anuncios')).d.anuncios || [];
  const fileira = async (q) => ((await q.q('GET', '/api/stories')).d.groups || []).flatMap((g) => g.stories.filter((x) => x.venda).map((x) => ({ ...x, g })));
  const meus = async (q, ofc) => (await q.q('GET', '/api/anuncios/meus', undefined, ofc)).d.anuncios || [];
  const fila = async () => (await adm.q('GET', '/api/anuncios/admin')).d.fila || [];
  const aprova = async (id) => { const x = (await fila()).find((y) => y.id === id); return x ? adm.q('POST', `/api/anuncios/${id}/decisao`, { acao: 'aprovar', v: x.v }) : { s: 0, d: 'não está na fila' }; };
  const amanha = () => sql('DELETE FROM anuncio_pessoas');
  const cria = (q, d, ofc) => q.q('POST', '/api/anuncios', d, ofc);

  if (P !== 'tela') {
    console.log('\n== um anúncio de foto, nos dois lugares ==');
    const pid = await post(lia, 'Turma de janeiro aberta: tomografia do zero.', { image: await sobe(lia) }), A = { tipo: 'post', alvo: pid, botao: 'Chamar no WhatsApp', destino: '(92) 90000-0000', onde: 'meu', lugares: TUDO };
    let r = await cria(lia, { ...A, lugares: [] }); check('os dois lugares desmarcados: não deixa enviar', r.s === 400 && /Início, Status/.test(r.d.error || ''), r);
    r = await cria(lia, A); const id = r.d.id; check('um envio só, uma conferência só', r.d.estado === 'fila' && (await fila()).length === 1, r);
    check('antes da conferência não aparece em lugar nenhum', !(await feed(beto)).length && !(await fileira(beto)).length);
    await aprova(id); let f = await feed(beto), s = await fileira(beto); const img = sql(`SELECT image FROM posts WHERE id = '${pid}'`)[0].image;
    check('aprovado: está no Início', f.length === 1 && f[0].id === id && f[0].t === 'Chamar no WhatsApp', f);
    check('e no status, com a mesma imagem e o mesmo botão', s.length === 1 && s[0].id === id && s[0].image === img && s[0].venda.t === 'Chamar no WhatsApp' && s[0].venda.u === OI, s);
    check('sem criar status no banco (não vence em 24 horas)', !sql('SELECT 1 FROM stories').length);
    check('fora da região não aparece; quem anuncia vê o próprio (v384)', !(await fileira(rui)).length && (await fileira(lia)).length === 1);
    await beto.q('POST', '/api/anuncios/vistos', { ids: [id], l: 's' });
    check('viu no status: some do status até amanhã e continua no Início', (await feed(beto)).length === 1 && !(await fileira(beto)).length); await beto.q('POST', `/api/anuncios/${id}/toque`, { l: 's' });
    await beto.q('POST', '/api/anuncios/vistos', { ids: [id] }); await nina.q('POST', '/api/anuncios/vistos', { ids: [id] });
    check('viu no Início: continua no status', (await fileira(nina)).length === 1);
    let m = (await meus(lia)).find((x) => x.id === id); check('painel: um anúncio só, com a soma e os dois lugares separados (quem tocou viu de novo no Início: v384)', m.vistas === 3 && m.toques === 1 && m.ni.join() === '2,0' && m.ns.join() === '1,1', m);
    amanha(); check('no outro dia volta', (await fileira(beto)).length === 1);
    r = await cria(lia, { id, botao: 'Chamar no WhatsApp', destino: '(92) 90000-0000', onde: 'meu', lugares: ['inicio'] }); check('desmarcou Status: continua no ar, só no Início', r.d.estado === 'ar' && (await feed(beto)).length === 1 && !(await fileira(beto)).length, r);
    r = await cria(lia, { id, botao: 'Chamar no WhatsApp', destino: '(92) 90000-0000', onde: 'meu', lugares: ['status'] }); check('só Status: sai do Início', r.d.estado === 'ar' && !(await feed(beto)).length && (await fileira(beto)).length === 1, r);
    r = await cria(lia, { id, botao: 'Saiba mais', destino: U, onde: 'meu', lugares: TUDO }); check('link novo: volta para a fila e sai dos dois lugares', r.d.estado === 'fila' && !(await feed(beto)).length && !(await fileira(beto)).length, r); await aprova(id);
    r = await cria(lia, { id, botao: 'Ver oferta', destino: U, onde: 'meu', lugares: TUDO }); s = await fileira(beto); check('só o texto do botão mudou: continua no ar', r.d.estado === 'ar' && s[0] && s[0].venda.t === 'Ver oferta' && s[0].venda.d === 'link', [r, s]);
    r = await beto.q('POST', '/api/anuncios', { id, botao: 'Ver oferta', destino: U, onde: 'meu' }); check('ninguém edita o anúncio dos outros', r.s >= 400, r);
    await lia.q('PATCH', `/api/posts/${pid}`, { text: 'Turma de janeiro: texto trocado.' }); check('editou a publicação: sai dos dois até a conferência', !(await feed(beto)).length && !(await fileira(beto)).length); await aprova(id);
    await beto.q('POST', `/api/anuncios/${id}/ocultar`, { v: true }); check('ocultou: some dos dois lugares', !(await feed(beto)).length && !(await fileira(beto)).length); await beto.q('POST', `/api/anuncios/${id}/ocultar`, { v: false });

    console.log('\n== o que já existia ==');
    sql(`UPDATE anuncios SET onde = 'BR' WHERE id = '${id}'`); await lia.q('POST', `/api/anuncios/${id}/pausa`, { pausar: true }); await lia.q('POST', `/api/anuncios/${id}/pausa`, { pausar: false });
    check('anúncio criado antes desta versão: continua no Início e ganha o status', (await feed(rui)).length === 1 && (await fileira(rui)).length === 1);
    sql(`INSERT INTO anuncios (id, user_id, tipo, alvo, botao, destino, onde, estado, criado_em) VALUES ('${crypto.randomUUID()}', '${lia.id}', 'link', '${U}', 'Saiba mais', '${U}', 'BR', 'ar', ${st})`);
    const velho = (await lia.q('POST', '/api/stories', { image: await sobe(lia), bg: 0, venda: { t: 'Saiba mais', d: 'link', u: U, onde: 'br' } })).d.id; s = await fileira(beto);
    check('quem já tem um status com botão no ar não aparece duas vezes', s.length === 1 && s[0].id === velho, s.map((x) => x.id));
    await beto.q('POST', `/api/stories/${velho}/view`); check('viu esse status: o Início conta separado', (await feed(beto)).length === 1); sql('DELETE FROM stories'); amanha();

    console.log('\n== limites ==');
    sql('DELETE FROM pw_log'); r = []; for (let i = 0; i < 4; i++) r.push((await cria(lia, { tipo: 'post', alvo: await post(lia, 'Texto de exemplo ' + i), botao: 'Saiba mais', destino: U, onde: 'br', lugares: TUDO })).s); check('até 3 com status por dia por anunciante', r.join() === '201,201,201,429', r);
    r = await cria(lia, { tipo: 'post', alvo: await post(lia, 'Texto só no Início'), botao: 'Saiba mais', destino: U, onde: 'br', lugares: ['inicio'] }); check('só no Início não gasta essa cota', r.s === 201, r);

    console.log('\n== vídeo ==');
    sql('DELETE FROM pw_log'); const capa = await sobe(lia), V = { tipo: 'video', video: await sobeV(lia), capa, botao: 'Saiba mais', destino: U, onde: 'br', lugares: ['status'] };
    r = await cria(lia, { ...V, lugares: TUDO }); check('vídeo no Início não entra', r.s === 400 && /só no status/.test(r.d.error || ''), r);
    r = await cria(lia, V); const iv = r.d.id; check('vídeo vai para a mesma fila', r.d.estado === 'fila' && (await fila()).some((x) => x.id === iv && x.video && x.imagem === capa), r);
    await lia.q('DELETE', `/api/anuncios/${id}`); for (const x of await meus(lia)) if (x.tipo === 'post') await lia.q('DELETE', '/api/anuncios/' + x.id);
    await aprova(iv); s = await fileira(beto); check('aprovado: vídeo no status, com botão e capa', s.length === 1 && s[0].video && s[0].vseg === 4 && s[0].image === capa && s[0].venda.u === U, s); check('vídeo não entra no Início', !(await feed(beto)).length);
    const kv = s[0] && s[0].video, toca = async () => (await beto.r.get(`${B}/api/status-video/${kv}`)).status(); check('o vídeo toca', (await toca()) === 200);
    sql('UPDATE story_videos SET created_at = 1'); await beto.r.get(B + '/__scheduled?cron=*/10+*+*+*+*'); await sleep(1500); check('a limpeza das 27 horas não apaga o vídeo do anúncio', !sql('SELECT 1 FROM story_videos').length && (await toca()) === 200);
    r = (await lia.q('GET', '/api/status-video')).d; check('conta no limite de vídeos do dia (3 sem plano)', r.usados === 1 && r.max === 3, r);
    for (let i = 0; i < 2; i++) await cria(lia, { ...V, video: await sobeV(lia), capa: await sobe(lia) }); sql('DELETE FROM pw_log'); r = await lia.r.post(B + '/api/status-video?seg=4', { data: VID, headers: { 'content-type': 'video/mp4' } }); check('o 4º vídeo do dia é recusado', r.status() === 429, r.status());
    await lia.q('DELETE', `/api/anuncios/${iv}`); check('excluiu o anúncio: o arquivo do vídeo sai', (await toca()) === 404);

    console.log('\n== conta oficial ==');
    zera(); await lia.q('DELETE', '/api/anuncios/' + crypto.randomUUID());
    r = await cria(adm, { tipo: 'loja', alvo: 'colinha-essencial', lugares: TUDO }, true); const le = r.d.id; check('Colinha com imagem: mesma conferência', r.d.estado === 'fila', r); await aprova(le);
    f = await feed(beto); s = await fileira(beto); check('Colinha com imagem: Início e status, "Ver na Loja"', f.length === 1 && f[0].produto === 'colinha-essencial' && s.length === 1 && s[0].loja && s[0].venda.t === 'Ver na Loja' && s[0].venda.p === 'colinha-essencial' && s[0].g.official, [f, s]);
    r = await cria(adm, { tipo: 'video', produto: 'colinha-completa', video: await sobeV(adm, true), capa: await sobe(adm), lugares: ['status'] }, true); const lv = r.d.id; check('Colinha com vídeo: também passa pela conferência', r.d.estado === 'fila', r); await aprova(lv);
    await adm.q('POST', `/api/anuncios/${le}/pausa`, { pausar: true }, true); s = await fileira(beto); check('status oficial com vídeo e botão "Ver na Loja"', s.length === 1 && s[0].video && s[0].venda.t === 'Ver na Loja' && s[0].venda.p === 'colinha-completa', s);
    sql(`INSERT INTO loja_compras (user_id, produto_id, pedido_id, criado_em) VALUES ('${nina.id}', 'colinha-completa', 'X', ${st})`); await adm.q('POST', `/api/anuncios/${le}/pausa`, { pausar: false }, true); check('quem tem a Completa não vê nem ela nem a Essencial', !(await fileira(nina)).length && !(await feed(nina)).length);
    sql(`UPDATE loja_compras SET produto_id = 'colinha-essencial'`); s = await fileira(nina); check('quem tem a Essencial só vê a da Completa', s.length === 1 && s[0].venda.p === 'colinha-completa', s);
    r = await cria(lia, { tipo: 'video', produto: 'colinha-completa', video: await sobeV(lia), capa: await sobe(lia), lugares: ['status'], botao: 'Ver na Loja' }); check('"Ver na Loja" é só da conta oficial', r.s === 400, r);
    const po = await post(adm, 'Aviso do UniRad para todo o Brasil.', { asOfc: true, official: true }, true); r = await cria(adm, { tipo: 'post', alvo: po, botao: 'Saiba mais', destino: U, lugares: TUDO }, true); check('publicação oficial com "Saiba mais", como qualquer anunciante', r.d.estado === 'fila', r);
  }

  if (P !== 'servidor') {
    if (CAP) fs.mkdirSync(CAP, { recursive: true });
    const abre = async (q, tema, mais = {}) => {
      const c = await br.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: CAP ? 2 : 1 }); await c.addCookies([q.ck, ...(q.ck2 || [])]);
      await c.addInitScript(([t, m]) => { for (const [a, v] of Object.entries(m)) try { sessionStorage.setItem(a, v); } catch {} for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027', ...m })) try { localStorage.setItem(a, v); } catch {} const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }, [tema, mais]);
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); p.on('console', (m) => { if (/Content Security/.test(m.text()) && !/cloudflare/.test(m.text())) p.erros.push(m.text()); }); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, tema); await sleep(700);
      p.foto = async (n) => { if (CAP) { await sleep(450); await p.screenshot({ path: path.join(CAP, `${n}-${tema}.png`), animations: n.includes('status') ? 'allow' : 'disabled' }); } }; return p;
    };
    const vai = async (p, acao, dados = {}) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.action = a; Object.assign(b.dataset, d); document.querySelector('main').appendChild(b); b.click(); b.remove(); }, [acao, dados]);
    for (let i = 0; i < 14; i++) { await post([rui, nina][i % 2], ['Dica do dia: confira a identificação antes de cada exame.', 'Alguém tem um resumo de protocolo de tórax?', 'Plantão tranquilo por aqui. Bom descanso a todos!'][i % 3] + ' ' + (i + 1)); if (i % 5 === 4) sql('DELETE FROM pw_log'); }
    const pz = await post(lia, 'Turma de janeiro aberta. Tomografia do zero, com aulas curtas.', { image: await sobe(lia) }); sql(`UPDATE posts SET created_at = created_at - 9000000 WHERE id = '${pz}'`);
    for (const tema of process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro']) {
      const T = tema + ': '; console.log(`\n== tela, ${tema} ==`); zera(); await lia.q('DELETE', '/api/anuncios/' + crypto.randomUUID()); await sleep(200);
      let p = await abre(lia, tema); await vai(p, 'pt-painel'); await p.waitForSelector('[data-action=pt-criar]'); await p.click('[data-action=pt-criar]'); await p.waitForSelector('.ptck');
      check(T + '"Onde aparece": Início e Status, os dois marcados', (await p.$$('.ptck[aria-checked=true]:not([data-k=lc])')).length === 2 && /Onde aparece/.test(await p.textContent('#gsheet'))); await p.fill('#ptLink', U);
      await p.click('[data-k=li]'); await p.click('[data-k=ls]'); await p.click('[data-action=pt-envia]'); check(T + 'desmarcou os dois: não deixa enviar', /Marque Início/.test(await p.textContent('#ptErr'))); await p.foto('02-nenhum-marcado');
      await p.click('[data-k=li]'); await p.click('[data-k=ls]'); await p.evaluate(() => document.querySelector('.ptck').scrollIntoView({ block: 'center' })); await p.foto('01-onde-aparece'); check(T + 'o link digitado continua lá', (await p.inputValue('#ptLink')) === U);
      check(T + 'nada passa da largura da tela', await p.evaluate(() => [...document.querySelectorAll('#gsheet *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)));
      await p.click('[data-action=pt-envia]'); await p.waitForSelector('.ptbl'); check(T + 'vai para a conferência', /Em conferência/.test(await p.textContent('.ptbl')) && /Início e status/.test(await p.textContent('.ptbl'))); const id = (await meus(lia))[0].id; await aprova(id);
      /* vídeo */
      await p.click('[data-action=pt-criar]'); await p.waitForSelector('.ptck'); await p.click('[data-k=q][data-v=video]'); check(T + 'vídeo: "Vídeo aparece só no status"', /Vídeo aparece só no status/.test(await p.textContent('.ptso')) && (await p.$$('.ptck[aria-checked=true]:not([data-k=lc])')).length === 1);
      await p.fill('#ptLink', U); await p.click('[data-action=pt-envia]'); check(T + 'sem vídeo escolhido: avisa', /Escolha o vídeo/.test(await p.textContent('#ptErr')));
      await p.click('.ptvid'); await p.waitForSelector('.vidfolha'); await p.waitForFunction(() => !document.querySelector('[data-action=vid-galeria]').disabled); await p.foto('04-escolher-video'); await p.goBack(); await sleep(400); check(T + 'voltar: do vídeo para o anúncio, sem perder nada', !(await p.$('.vidfolha')) && (await p.inputValue('#ptLink')) === U);
      await p.click('.ptvid'); await p.waitForFunction(() => { const b = document.querySelector('[data-action=vid-galeria]'); return b && !b.disabled; }); await p.setInputFiles('#vidGal', mp4); await sleep(1500); const semCodec = await p.evaluate(() => !document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'));
      if (semCodec) console.log('     (este navegador não abre MP4: o resto do vídeo é conferido na parte do servidor)');
      else { await p.click('[data-action=vid-usar]'); await p.waitForSelector('.ptvid.on', { timeout: 30000 }); await p.evaluate(() => document.querySelector('.ptvid').scrollIntoView({ block: 'center' })); await p.foto('03-video-escolhido'); await p.click('[data-action=pt-envia]'); await p.waitForFunction(() => document.querySelectorAll('.ptbl').length === 2, null, { timeout: 20000 }); check(T + 'vídeo enviado para a conferência', /Só no status/.test(await p.textContent('.ptbl'))); }
      check(T + 'criar sem erro', !p.erros.length, p.erros); await p.context().close();
      if (semCodec) await cria(lia, { tipo: 'video', video: await sobeV(lia), capa: await sobe(lia), botao: 'Saiba mais', destino: U, onde: 'br', lugares: ['status'] });
      p = await abre(adm, tema); await vai(p, 'open-admin'); await p.waitForSelector('[data-action=adm-tab]'); await p.click('[data-action=adm-tab][data-v=cur]'); await p.waitForSelector('.ptvv'); await p.evaluate(() => document.querySelector('.ptvv').scrollIntoView({ block: 'center' })); await p.foto('05-conferir-video'); check(T + 'conferência: dá para assistir o vídeo antes de aprovar', !!(await p.$('video.ptvv[controls]'))); await p.context().close();
      /* status e Início */
      const ver = async (q, nome) => { const p = await abre(q, tema); await p.waitForSelector('.svgr'); await p.foto(nome + '-fileira'); await p.click('.svgr [data-action=st-open]'); await p.waitForSelector('#stv .svbot'); await sleep(500); return p; };
      p = await abre(beto, tema); await p.waitForSelector('article[data-ad]', { state: 'attached' }); check(T + 'mesmo anúncio no Início e na fileira', (await p.$$('.svgr')).length === 1); await p.click('.svgr [data-action=st-open]'); await p.waitForSelector('#stv .svbot'); await p.foto('06-status-imagem');
      check(T + 'status: "Patrocinado" embaixo do nome, com a barra de um status comum', (await p.textContent('.sthead small')) === 'Patrocinado' && !!(await p.$('.stfoot #strin')) && !!(await p.$('.stfoot [data-action=st-zap]'))); await sleep(2900); /* só conta depois de 2,5 s */
      if (await p.$('#stv')) await p.click('#stv [data-action=close-modal]'); await sleep(600); check(T + 'visto no status: continua no Início', !!(await p.$('article[data-ad]'))); check(T + 'status sem erro', !p.erros.length, p.erros); await p.context().close();
      let m = (await meus(lia)).find((x) => x.id === id); check(T + 'contou 1 no status', m.ns[0] === 1 && m.ni[0] === 0, m);
      p = await abre(nina, tema); await p.waitForSelector('article[data-ad]', { state: 'attached' }); await p.evaluate(() => document.querySelector('article[data-ad]').scrollIntoView({ block: 'center' })); await sleep(1700); check(T + 'visto no Início: continua na fileira de status', !!(await p.$('.svgr'))); await p.foto('07-inicio'); await p.context().close();
      { const d = Math.floor((Date.now() - 3 * 36e5) / DIA); sql(`INSERT OR REPLACE INTO anuncio_dias (anuncio_id, dia, vistas, toques) VALUES ('${id}', ${d - 1}, 820, 21), ('${id}:s', ${d - 1}, 410, 15)`); }
      p = await abre(lia, tema); await vai(p, 'pt-painel'); await p.waitForSelector('.ptsep'); const L = p.locator(`.ptbl[data-id="${id}"]`); await L.scrollIntoViewIfNeeded(); const tx = (await L.textContent()).replace(/\s+/g, ' '); check(T + 'painel: soma e separado', /1\.232/.test(tx) && /Início: 821 aparições, 21 toques/.test(tx) && /Status: 411 aparições, 15 toques/.test(tx), tx); await L.evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.foto('08-painel');
      await L.locator('[data-action=pt-edita]').click(); await p.waitForSelector('.ptck'); check(T + 'Editar traz o que já estava', (await p.inputValue('#ptLink')) === U && (await p.$$('.ptck[aria-checked=true]:not([data-k=lc])')).length === 2); await p.foto('09-editar'); await p.click('[data-k=ls]'); await p.click('[data-action=pt-envia]'); await p.waitForFunction(() => /Só no Início/.test(document.querySelector('#gsheet').textContent)); check(T + 'desmarcar Status vale na hora', (await meus(lia)).find((x) => x.id === id).estado === 'ar'); await p.context().close();
      /* WhatsApp no status: abre direto, com a mensagem pronta */
      await lia.q('POST', '/api/anuncios', { id, botao: 'Chamar no WhatsApp', destino: '(92) 90000-0000', onde: 'meu', lugares: ['status'] }); await aprova(id); amanha();
      p = await abre(beto, tema); await p.waitForSelector('.svgr'); await p.click('.svgr [data-action=st-open]'); await p.waitForSelector('#stv .svbot'); await sleep(400); await p.evaluate(() => { window.open = (u) => { window.__u = u; return { opener: 1 }; }; }); await p.click('.svbot'); await sleep(400); check(T + 'WhatsApp no status abre direto, com a mensagem pronta', (await p.evaluate(() => window.__u || '')) === OI && !(await p.$('.stlinku'))); await p.context().close(); amanha();
      /* conta oficial */
      zera(); await lia.q('DELETE', '/api/anuncios/' + crypto.randomUUID()); p = await abre(adm, tema, { 'unirad-atuar': '1' }); await vai(p, 'pt-painel'); await p.waitForSelector('[data-action=pt-criar]'); await p.click('[data-action=pt-criar]'); await p.waitForSelector('.ptck'); check(T + 'oficial: Colinha com "Usar vídeo"', /Usar vídeo/.test(await p.textContent('#gsheet')) && /Ver na Loja/.test(await p.textContent('#gsheet'))); await p.foto('10-oficial-criar'); await p.click('[data-k=uv][data-v="1"]'); check(T + 'oficial com vídeo: só no status', /Vídeo aparece só no status/.test(await p.textContent('#gsheet'))); await p.foto('11-oficial-video'); await p.click('[data-k=uv][data-v=""]'); await p.click('[data-action=pt-envia]'); await p.waitForSelector('.ptbl'); check(T + 'não existe mais o botão "Publicar no status"', !/Publicar no status/.test(await p.textContent('#gsheet'))); check(T + 'oficial sem erro', !p.erros.length, p.erros); await p.context().close();
      const o = (await meus(adm, true))[0]; await aprova(o.id); p = await ver(beto, '12-status-colinha'); await p.foto('13-status-colinha'); check(T + 'Colinha no status: arte, "Patrocinado" e "Ver na Loja"', !!(await p.$('.ptlj')) && (await p.textContent('.sthead small')) === 'Patrocinado' && /Ver na Loja/.test(await p.textContent('.svbot')));
      await p.click('.svbot'); await p.waitForSelector('.ljcapa'); check(T + 'o botão abre o produto na Loja', true); await p.context().close(); amanha();
      await adm.q('DELETE', '/api/anuncios/' + o.id, undefined, true); { const r = await cria(adm, { tipo: 'video', produto: 'colinha-essencial', video: await sobeV(adm, true), capa: await sobe(adm), lugares: ['status'] }, true); await aprova(r.d.id); }
      p = await ver(beto, '14-status-video'); await p.foto('15-status-video'); check(T + 'status oficial com vídeo e botão', !!(await p.$('#stv.tv .svbot')) && /Ver na Loja/.test(await p.textContent('.svbot'))); await p.click('.sthead [data-action=st-den]'); await p.click('#msheet [data-action=pt-oculta]'); await p.waitForFunction(() => !document.getElementById('stv')); await sleep(300); check(T + '"Não tenho interesse" tira da fileira', !(await p.$('.svgr'))); check(T + 'vídeo sem erro', !p.erros.length, p.erros); await p.context().close();
    }
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('PAROU: ' + (e.stack || e.message).slice(0, 900)); console.log(`${ok} OK, ${fail} falha(s) e o teste parou`); process.exit(1); });
