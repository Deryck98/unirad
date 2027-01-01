/* UniRad: PATROCINADO (v379). Anúncio no feed e no status, Painel do anunciante, conferência do UniRad, Loja, WhatsApp com
   mensagem pronta, limites por pessoa, ocultar e denunciar. No código antigo falha; no novo passa. Só nomes inventados.
   Uso: node testes/patrocinado.cjs (servidor local, migração 0076 no banco local; PARTE=servidor|tela; TEMA=claro|escuro; CAPTURA=pasta) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const B = process.env.BASE || 'http://127.0.0.1:8787', ROOT = path.join(__dirname, '..'), P = process.env.PARTE || '', CAP = process.env.CAPTURA || '';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (!c && i !== '' ? '  — ' + (typeof i === 'string' ? i : JSON.stringify(i)).slice(0, 400) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), DIA = 86400000, st = Date.now();
const sql = (q) => { const f = path.join(require('os').tmpdir(), `pt-${process.pid}.sql`); fs.writeFileSync(f, q); for (let i = 0; ; i++) try { return JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString()).pop().results; } catch (e) { if (i > 1) throw e; } };
const OI = 'https://wa.me/5592900000000?text=' + encodeURIComponent('Olá! Vi seu anúncio no UniRad e gostaria de saber mais.');

(async () => {
  /* sorteio: regras puras */
  if (P !== 'tela') {
    let m = null; try { m = await import(path.join(ROOT, 'worker', 'anuncios.js')); } catch (e) { check('o sorteio existe', false, e.message); }
    if (m) {
      const an = (u, hoje, mais = {}) => ({ id: u, user_id: u, hoje, onde: 'BR', region: 5, den: 0, ativo: st, ...mais }), N = 4000;
      const conta = (l, n = 1) => { const c = {}; for (let i = 0; i < N; i++) for (const a of m.sorteia(l, n, 19)) c[a.user_id] = (c[a.user_id] || 0) + 1; return c; };
      let c = conta([an('a', 50), an('b', 25), an('c', 25)]); check('sorteio: com 3 anunciantes, quem passou de 4 em cada 10 espera a vez', !c.a && c.b && c.c, c);
      c = conta([an('a', 9), an('b', 1)]); check('sorteio: com 2 anunciantes os dois aparecem', c.a > 500 && c.b > 500, c);
      c = conta([an('a', 0), an('b', 0, { den: 2 })]); check('sorteio: denúncia diminui, sem tirar', c.b > 100 && c.b < c.a * 0.7, c);
      c = conta([an('a', 0), an('unirad', 0, { ativo: null })]); check('sorteio: a conta oficial não passa na frente', c.unirad < N * 0.6 && c.unirad > N * 0.25, c);
      check('sorteio: um anúncio por anunciante', m.sorteia([an('a', 0), { ...an('a', 0), id: 'a2' }, an('b', 0)], 3, 19).length === 2);
      check('peso: região certa pesa mais, parado pesa menos', m.peso(an('a', 0, { onde: ',19,' }), 19) > m.peso(an('a', 0), 19) && m.peso(an('a', 0, { ativo: st - 30 * DIA }), 19) < m.peso(an('a', 0), 19));
      const l = await import(path.join(ROOT, 'limites.js')); check('"Comprar agora" está reservado e desligado; ligado, vale para o curso que já existe', l.BOTAO_COMPRA === 'Comprar agora' && l.COMPRA_LIGADA === false && l.botaoAnuncio('curso', 'Saiba mais') === 'Saiba mais' && l.botaoAnuncio('curso', 'Saiba mais', true) === 'Comprar agora' && l.botaoAnuncio('post', 'Saiba mais', true) === 'Saiba mais');
      const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), bl = src.slice(src.indexOf('/* ===== PATROCINADO'), src.indexOf('MODAIS_EXTRA.colabs')); check('sem código dentro do HTML e sem as partes cortadas', !/\son[a-z]+="/.test(bl) && !/Aumentar investimento|Perdendo espaço|Saldo/.test(bl));
    }
  }
  const br = await chromium.launch(); let k = 0;
  const conta = async (nome, region, senha = 'segredo123') => {
    const c = await br.newContext(); let r;
    for (let i = 0; i < 8; i++) { r = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `pt${st}x${k++}@exemplo.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region, password: senha, consent: true, fill: 5000, anon: false } }); if (r.status() < 300) break; if (r.status() === 429) sql('DELETE FROM pw_log'); await sleep(200); }
    if (r.status() >= 300) throw new Error('conta: ' + r.status() + ' ' + (await r.text()).slice(0, 300)); const u = (await r.json()).user, s = /unirad_session=([^;]+)/.exec(r.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]);
    const q = async (m, url, data, ofc) => { const x = await c.request.fetch(B + url, { method: m, data, headers: ofc ? { 'x-atuar': 'unirad' } : {} }); let d = {}; try { d = await x.json(); } catch {} return { s: x.status(), d }; };
    return { id: u.id, c, nome, ck, q, r: c.request, senha };
  };
  sql('DELETE FROM pw_log; DELETE FROM stories; DELETE FROM story_views; DELETE FROM vendedores; DELETE FROM loja_compras; UPDATE users SET is_admin = 0');
  try { sql('DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias'); } catch {}
  const pg0 = await (await br.newContext()).newPage(); await pg0.setContent('<canvas id=c width=720 height=1280></canvas>');
  const foto = Buffer.from((await pg0.evaluate(() => { const c = document.getElementById('c'), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 720, 1280); g.addColorStop(0, '#10264d'); g.addColorStop(1, '#2e7fb8'); x.fillStyle = g; x.fillRect(0, 0, 720, 1280); x.strokeStyle = '#9fd0f5'; x.lineWidth = 26; x.beginPath(); x.arc(360, 560, 170, 0, 7); x.stroke(); x.fillStyle = '#fff'; x.font = '700 54px sans-serif'; x.textAlign = 'center'; x.fillText('Turma de janeiro', 360, 880); return c.toDataURL('image/jpeg', 0.8).split(',')[1]; })), 'base64');
  const sobe = async (q) => (await (await q.r.post(B + '/api/upload', { data: foto, headers: { 'content-type': 'image/jpeg' } })).json()).key;
  const LINK = { t: 'Saiba mais', d: 'link', u: 'https://exemplo.com.br/turma', onde: 'br' };
  const status = async (q, venda, ofc) => q.q('POST', '/api/stories', { image: await sobe(q), bg: 0, venda, ...(ofc ? { asOfc: true } : {}) }, ofc);
  const acha = (l, id) => { for (const g of [l.mine, ...l.groups]) for (const s of g.stories) if (s.id === id) return s; return null; };
  const ve = async (q, id) => acha((await q.q('GET', '/api/stories')).d, id);
  const post = async (q, text, mais = {}) => (await q.q('POST', '/api/posts', { text, cat: 'geral', scope: 'brasil', anon: false, ...mais })).d.id;

  const lia = await conta('Lia Moraes', 19), beto = await conta('Beto Prado', 19), rui = await conta('Rui Sala', 5), nina = await conta('Nina Prates', 19), adm = await conta('Davi Melo', 19);
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${adm.id}'; INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${lia.id}', ${st + 20 * DIA}, 1)`);
  { const r = await adm.r.post(B + '/api/ofc/unlock', { data: { password: adm.senha } }), s = /unirad_ofc=([^;]+)/.exec(r.headers()['set-cookie'] || ''); adm.ck2 = [{ name: 'unirad_ofc', value: s[1], url: B, secure: false }]; await adm.c.addCookies(adm.ck2); }
  const pid = await post(lia, 'Turma de janeiro aberta: tomografia do zero, com aulas curtas e exercícios.'), pan = await post(lia, 'Isto foi escrito sem nome', { anon: true });
  const cid = crypto.randomUUID(); sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at) VALUES ('${cid}', 'tomo-${st}', '${lia.id}', 'Tomografia do zero', 'Curso de exemplo, com aulas curtas.', 'online', 9700, 'https://exemplo.com.br/curso', 'aprovado', ${st}, ${st})`);
  sql(`INSERT OR IGNORE INTO loja_produtos (id, nome, descricao, categoria, ativo, ordem, criado_em, atualizado_em) VALUES ('colinha-essencial', 'Colinha de Posicionamento Essencial', 'Posicionamento de bolso.', 'digital', 1, 1, ${st}, ${st}), ('colinha-completa', 'Colinha de Posicionamento Completa', 'Tudo da Essencial e mais.', 'digital', 1, 2, ${st}, ${st}); UPDATE loja_produtos SET ativo = 1; UPDATE loja_produtos SET upgrade_de = 'colinha-essencial' WHERE id = 'colinha-completa'`);
  const meus = async (q, ofc) => (await q.q('GET', '/api/anuncios/meus', undefined, ofc)).d.anuncios || [];
  const vez = async (q) => (await q.q('GET', '/api/anuncios')).d.anuncios || [];
  const fila = async () => (await adm.q('GET', '/api/anuncios/admin')).d;
  const aprova = async (id) => { const x = ((await fila()).fila || []).find((y) => y.id === id); return x ? adm.q('POST', `/api/anuncios/${id}/decisao`, { acao: 'aprovar', v: x.v }) : { s: 0, d: 'não está na fila' }; };
  const zeraPessoas = () => sql('DELETE FROM anuncio_pessoas');

  if (P !== 'tela') {
    console.log('\n== criar e conferir ==');
    const A = { tipo: 'post', alvo: pid, botao: 'Chamar no WhatsApp', destino: '(92) 90000-0000', onde: 'meu' };
    let r = await beto.q('POST', '/api/anuncios', { ...A }); check('sem o plano Destaque não cria', r.s === 403, r);
    r = await lia.q('POST', '/api/anuncios', { ...A, alvo: pan }); check('publicação anônima nunca vira anúncio', r.s === 400 && /anônima/i.test(r.d.error || ''), r);
    r = await lia.q('GET', '/api/anuncios/opcoes'); check('a lista para anunciar não traz a anônima', r.d.posts && r.d.posts.some((x) => x.id === pid) && !r.d.posts.some((x) => x.id === pan) && r.d.cursos.length === 1, r.d);
    const ruins = []; for (const d of ['123', '(92) 1000-0000', '92 9000A-0000', '', '(00) 90000-0000']) { const x = await lia.q('POST', '/api/anuncios', { ...A, destino: d }); if (x.s !== 400 || x.d.error !== 'Número inválido') ruins.push([d, x]); } check('número errado: "Número inválido"', !ruins.length, ruins);
    r = await lia.q('POST', '/api/anuncios', { ...A, botao: 'Saiba mais', destino: 'https://bit.ly/x' }); check('link encurtado não entra', r.s === 400, r);
    r = await lia.q('POST', '/api/anuncios', A); const id = r.d.id; check('cria e vai para a fila', r.s === 201 && r.d.estado === 'fila', r);
    check('antes da conferência não aparece para ninguém', !(await vez(beto)).length);
    check('o destino guardado é o link pronto, com a mensagem', sql(`SELECT destino FROM anuncios WHERE id = '${id}'`)[0].destino === OI);
    r = await adm.q('GET', '/api/notifications'); check('o fundador recebe aviso', JSON.stringify(r.d).includes('espera conferência'));
    r = await beto.q('GET', '/api/anuncios/admin'); check('só o fundador vê a fila', r.s === 403, r);
    { const x = (await fila()).fila.find((y) => y.id === id); await lia.q('PATCH', `/api/posts/${pid}`, { text: 'Turma de janeiro aberta: tomografia do zero, vagas abertas.' }); r = await adm.q('POST', `/api/anuncios/${id}/decisao`, { acao: 'aprovar', v: x.v }); check('mudou enquanto conferia: pede para olhar de novo', r.s === 409, r); }
    r = await aprova(id); check('aprovado', r.s === 200, r);
    let v = await vez(beto); check('aparece para quem é da região, com o post inteiro e o botão', v.length === 1 && v[0].post && v[0].post.id === pid && v[0].u === OI && v[0].t === 'Chamar no WhatsApp', v);
    check('fora da região não aparece', !(await vez(rui)).length); { const l = await vez(lia); check('quem anuncia também vê o próprio (v384)', l.length === 1 && l[0].meu === true, l); }
    r = await lia.q('POST', '/api/anuncios', A); check('o mesmo número de novo: continua no ar', r.d.estado === 'ar', r);
    sql(`UPDATE anuncios SET destino = 'https://wa.me/5592900000000?text=outra' WHERE id = '${id}'`); r = await lia.q('POST', '/api/anuncios', A); check('só a frase mudou: continua no ar', r.d.estado === 'ar', r);
    r = await lia.q('POST', '/api/anuncios', { ...A, destino: '(92) 91111-0000' }); check('o número mudou: volta para a fila', r.d.estado === 'fila' && !(await vez(beto)).length, r); await lia.q('POST', '/api/anuncios', A); await aprova(id);

    console.log('\n== limites por pessoa e números ==');
    for (let i = 0; i < 2; i++) await beto.q('POST', '/api/anuncios/vistos', { ids: [id] }); check('já viu hoje: o mesmo anunciante não volta', !(await vez(beto)).length); for (let i = 0; i < 3; i++) await beto.q('POST', `/api/anuncios/${id}/toque`);
    let m = (await meus(lia)).find((x) => x.id === id); check('painel: 1 aparição e 1 toque (repetir não conta)', m && m.vistas === 1 && m.toques === 1, m);
    check('tocou no botão: este anúncio pode voltar (v384)', (await vez(beto)).length === 1);
    check('o painel só tem totais, sem nome de quem viu', !JSON.stringify(await meus(lia)).includes(beto.id) && !JSON.stringify(await meus(lia)).includes('Beto'));
    const s0 = (await status(lia, { t: 'Ver oferta', d: 'curso', c: cid, onde: 'br' })).d.id; let s = await ve(beto, s0); check('status de quem já apareceu no feed hoje não entra de novo', !s, s);
    zeraPessoas(); s = await ve(beto, s0); check('status de curso aprovado entra direto', s && s.venda && s.venda.d === 'curso', s);
    await beto.q('POST', `/api/stories/${s0}/view`); check('viu no status: o anunciante não aparece no feed hoje', !(await vez(beto)).length);
    sql('UPDATE anuncio_pessoas SET dia = dia - 1'); check('no dia seguinte aparece de novo', (await vez(beto)).length === 1);
    for (const [q, d] of [[beto.id, lia.id], [lia.id, beto.id]]) { sql(`INSERT INTO blocks (blocker_id, blocked_id, created_at) VALUES ('${q}', '${d}', ${st})`); check(q === beto.id ? 'bloqueou quem anuncia: não vê o anúncio' : 'foi bloqueado por quem anuncia: também não vê', !(await vez(beto)).length); sql(`DELETE FROM blocks WHERE blocker_id = '${q}' AND blocked_id = '${d}'`); }
    await beto.q('POST', `/api/anuncios/${id}/ocultar`, { v: true }); check('ocultou: não vê mais', !(await vez(beto)).length); await beto.q('POST', `/api/anuncios/${id}/ocultar`, { v: false }); check('desfez: volta', (await vez(beto)).length === 1);
    r = await lia.q('POST', `/api/anuncios/${id}/pausa`, { pausar: true }); check('Pausar tira do ar na hora', r.d.estado === 'pausado' && !(await vez(beto)).length, r); await lia.q('POST', `/api/anuncios/${id}/pausa`, { pausar: false }); check('Voltar ao ar', (await vez(beto)).length === 1);
    r = await beto.q('POST', `/api/anuncios/${id}/pausa`, { pausar: true }); check('ninguém pausa o anúncio dos outros', r.s === 404, r);
    sql(`UPDATE vendedores SET destaque_ate = ${st - 1} WHERE user_id = '${lia.id}'`); check('Destaque venceu: sai na hora', !(await vez(beto)).length); sql(`UPDATE vendedores SET destaque_ate = ${st + 20 * DIA} WHERE user_id = '${lia.id}'`);
    await lia.q('PATCH', `/api/posts/${pid}`, { text: 'Turma de janeiro: texto trocado depois de aprovado.' }); m = (await meus(lia)).find((x) => x.id === id); check('editou a publicação: volta para a fila', m.estado === 'fila' && !(await vez(beto)).length, m); await aprova(id);
    { const den = [beto, nina, await conta('Caio Lemos', 19)]; await den[0].q('POST', `/api/anuncios/${id}/denunciar`, { motivo: 'golpe' }); await den[0].q('POST', `/api/anuncios/${id}/denunciar`, { motivo: 'golpe' }); await den[1].q('POST', `/api/anuncios/${id}/denunciar`, { motivo: 'outro' }); m = (await meus(lia)).find((x) => x.id === id); check('2 pessoas denunciaram: ainda no ar', m.estado === 'ar', m); await den[2].q('POST', `/api/anuncios/${id}/denunciar`, { motivo: 'falso' }); m = (await meus(lia)).find((x) => x.id === id); check('3 pessoas: sai do ar até conferir', m.estado === 'fila', m); }
    r = await adm.q('POST', `/api/anuncios/${id}/decisao`, { acao: 'recusar', motivo: 'Texto confuso' }); m = (await meus(lia)).find((x) => x.id === id); check('recusado: quem anuncia vê o motivo', m.estado === 'recusado' && m.motivo === 'Texto confuso', m);

    console.log('\n== curso e Loja ==');
    zeraPessoas(); r = await lia.q('POST', '/api/anuncios', { tipo: 'curso', alvo: cid, botao: 'Chamar no WhatsApp', destino: '(92) 90000-0000', onde: 'br' }); check('curso não leva WhatsApp: o botão abre a página do curso', r.s === 400, r);
    r = await lia.q('POST', '/api/anuncios', { tipo: 'curso', alvo: cid, botao: 'Saiba mais', onde: 'br' }); check('curso também passa pela conferência', r.d.estado === 'fila' && !(await vez(rui)).length, r); await aprova(r.d.id); const ic = r.d.id;
    v = await vez(rui); check('curso no feed: abre a página do curso, sem link de fora', v.length === 1 && v[0].slug === 'tomo-' + st && !v[0].u && v[0].t === 'Saiba mais', v);
    r = await lia.q('POST', '/api/anuncios', { tipo: 'loja', alvo: 'colinha-completa' }); check('produto da Loja: só a conta oficial', r.s === 400, r);
    r = await adm.q('POST', '/api/anuncios', { tipo: 'loja', alvo: 'colinha-essencial' }, true); const le = r.d.id; check('conta oficial cria o anúncio da Colinha, e ele também vai para a fila', r.d.estado === 'fila', r);
    r = await status(adm, { d: 'loja', p: 'colinha-essencial' }, true); check('status da Colinha só depois de aprovado', r.s === 400, r); await aprova(le);
    r = await adm.q('POST', '/api/anuncios', { tipo: 'loja', alvo: 'colinha-completa' }, true); const lc = r.d.id; await aprova(lc);
    v = await vez(nina); check('as duas Colinhas dividem a vez: só uma por pessoa', v.filter((x) => x.tipo === 'loja').length === 1 && v.length === 2, v.map((x) => [x.tipo, x.titulo]));
    sql(`INSERT INTO loja_compras (user_id, produto_id, pedido_id, criado_em) VALUES ('${nina.id}', 'colinha-essencial', 'X', ${st})`); let so = true; for (let i = 0; i < 6; i++) if ((await vez(nina)).some((x) => x.produto === 'colinha-essencial')) so = false; check('quem comprou a Essencial só vê a da Completa', so);
    sql(`INSERT INTO loja_compras (user_id, produto_id, pedido_id, criado_em) VALUES ('${beto.id}', 'colinha-completa', 'Y', ${st})`); check('quem tem a Completa não vê nenhuma das duas', !(await vez(beto)).some((x) => x.tipo === 'loja'));
    r = await status(adm, { d: 'loja', p: 'colinha-essencial' }, true); const sl = r.d.id; s = await ve(rui, sl); check('status da Colinha: "Ver na Loja" leva ao produto', s && s.venda && s.venda.t === 'Ver na Loja' && s.venda.p === 'colinha-essencial', [r, s]); check('status da Colinha: quem já tem não vê', !(await ve(beto, sl)) && !(await ve(nina, sl)));
    await rui.q('POST', `/api/stories/${sl}/view`); await rui.q('POST', `/api/stories/${sl}/toque`); await rui.q('POST', `/api/stories/${sl}/toque`); m = (await meus(adm, true)).find((x) => x.id === le); check('o painel soma o status: 1 aparição e 1 toque', m.vistas === 1 && m.toques === 1, m);
    check('o painel da pessoa não mistura com o da conta oficial', !(await meus(adm)).length);

    console.log('\n== status: endereço conferido uma vez ==');
    zeraPessoas(); sql(`DELETE FROM stories WHERE user_id = '${lia.id}'; DELETE FROM pw_log`);
    r = await status(lia, LINK); const l1 = r.d.id; check('endereço novo: o status sai sem botão e avisa que espera', r.s === 201 && r.d.espera && !(await ve(beto, l1)).venda && (await ve(lia, l1)).vendaEspera, r);
    const lk = (await fila()).fila.find((x) => x.tipo === 'link'); check('o endereço está na fila', lk && lk.u === LINK.u, lk); await aprova(lk.id); check('aprovado: o botão aparece no status que já estava no ar', ((await ve(beto, l1)).venda || {}).u === LINK.u, await ve(beto, l1));
    r = await status(lia, LINK); const l2 = r.d.id; check('o mesmo endereço: entra direto', !r.d.espera && !!(await ve(beto, l2)).venda, r);
    r = await status(lia, { ...LINK, u: LINK.u + '/outra' }); check('endereço diferente volta para a fila', r.d.espera && !(await ve(beto, r.d.id)).venda, r);
    await beto.q('POST', `/api/stories/${l1}/denunciar`, { motivo: 'outro' }); check('denunciado: a aprovação cai em todos os status com esse endereço', !(await ve(nina, l1)).venda && !(await ve(nina, l2)).venda && (await fila()).fila.some((x) => x.id === lk.id));
    await aprova(lk.id); await beto.q('POST', `/api/stories/${l1}/denunciar`, { motivo: 'golpe' }); check('reaprovado: a mesma pessoa não derruba de novo', !!(await ve(nina, l2)).venda); check('dois status com botão do mesmo anunciante: a pessoa vê um por dia, o mais novo', !(await ve(nina, l1)));
    sql('DELETE FROM pw_log'); r = await status(lia, { ...LINK, t: 'Chamar no WhatsApp', d: 'zap', u: '(92) 90000-0000' }); await aprova((await fila()).fila.find((x) => (x.u || '').includes('wa.me')).id); check('WhatsApp no status: abre com a mensagem pronta', ((await ve(beto, r.d.id)).venda || {}).u === OI, await ve(beto, r.d.id));
    r = await status(lia, { ...LINK, t: 'Chamar no WhatsApp', d: 'zap', u: '123' }); check('WhatsApp no status: "Número inválido"', r.d.error === 'Número inválido', r);

    console.log('\n== apagar ==');
    r = await lia.q('DELETE', `/api/anuncios/${ic}`); check('Excluir: sai do painel e somem os números', !(await meus(lia)).some((x) => x.id === ic) && !sql(`SELECT 1 FROM anuncio_dias WHERE anuncio_id = '${ic}'`).length, r);
    await lia.q('DELETE', `/api/posts/${pid}`); check('apagou a publicação: o anúncio dela sai junto', !(await meus(lia)).some((x) => x.tipo === 'post'));
    r = await lia.q('DELETE', '/api/me', { password: lia.senha }); const z = sql(`SELECT (SELECT COUNT(*) FROM anuncios WHERE user_id = '${lia.id}') + (SELECT COUNT(*) FROM anuncio_pessoas WHERE user_id = '${lia.id}') AS n`)[0].n; check('excluiu a conta: nada de anúncio fica', r.s === 200 && z === 0, [r, z]);
  }

  if (P !== 'servidor') {
    const zeca = await conta('Zeca Lima', 19); sql(`DELETE FROM pw_log; DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias; DELETE FROM stories; DELETE FROM loja_compras; DELETE FROM posts; INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${zeca.id}', ${st + 20 * DIA}, 1); INSERT OR REPLACE INTO config (k, v) VALUES ('cursos:destaque_preco', '2990')`);
    const cz = crypto.randomUUID(); sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, modalidade, preco, link, estado, created_at, updated_at) VALUES ('${cz}', 'posic-${st}', '${zeca.id}', 'Posicionamento na prática', 'Curso de exemplo, com aulas curtas.', 'online', 9700, 'https://exemplo.com.br/curso', 'aprovado', ${st}, ${st})`);
    const pz = await post(zeca, 'Turma de janeiro aberta. Tomografia do zero, com aulas curtas e exercícios para praticar no plantão.', { image: await sobe(zeca) });
    sql(`UPDATE posts SET created_at = created_at - 9000000 WHERE id = '${pz}'`);
    const outros = [rui, nina]; for (let i = 0; i < 32; i++) await post(outros[i % 2], ['Dica do dia: confira a identificação antes de cada exame.', 'Alguém tem um resumo de protocolo de tórax?', 'Plantão tranquilo por aqui. Bom descanso a todos!', 'Conferi a tela de proteção hoje cedo e deu tudo certo.'][i % 4] + ' ' + (i + 1));
    sql('DELETE FROM pw_log');
    if (CAP) fs.mkdirSync(CAP, { recursive: true });
    const LAR = Number(process.env.LARGURA) || 0, PC = LAR >= 1024;
    const abre = async (q, tema, mais = {}) => {
      const c = await br.newContext({ ...(PC ? { viewport: { width: LAR, height: 850 } } : { ...devices['iPhone 13'], ...(LAR ? { viewport: { width: LAR, height: 664 } } : {}) }), defaultBrowserType: undefined, locale: 'pt-BR', serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: CAP ? 2 : 1 }); await c.addCookies([q.ck, ...(q.ck2 || [])]);
      await c.addInitScript(([t, m]) => { for (const [a, v] of Object.entries(m)) try { sessionStorage.setItem(a, v); } catch {} for (const [a, v] of Object.entries({ 'unirad-tema': t, 'unirad-theme': t, 'unirad-install-x': '1', unirad_feliz_visto: '2027', ...m })) try { localStorage.setItem(a, v); } catch {} const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('unirad-exame-visto') ? '1' : g.call(this, k); }; }, [tema, mais]);
      const p = await c.newPage(); p.setDefaultTimeout(9000); p.erros = []; p.on('pageerror', (e) => p.erros.push(e.message)); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('article.post') && !document.querySelector('.splash')); await p.evaluate((t) => { document.documentElement.dataset.theme = t === 'escuro' ? 'dark' : 'light'; }, tema); await sleep(700);
      p.foto = async (n) => { if (CAP) { await sleep(450); await p.screenshot({ path: path.join(CAP, `${n}-${tema}.png`), animations: n.includes('status') ? 'allow' : 'disabled' }); } }; return p;
    };
    const um = async (tema) => {
      const T = tema + ': '; sql('DELETE FROM anuncios; DELETE FROM anuncio_dias; DELETE FROM anuncio_pessoas; DELETE FROM anuncio_denuncias; DELETE FROM pw_log; DELETE FROM stories'); await zeca.q('DELETE', '/api/anuncios/' + crypto.randomUUID());
      /* sem anúncio: o espaço não existe */
      let p = await abre(beto, tema); check(T + 'sem anúncio o feed é o de sempre', !(await p.$('[data-ad]'))); await p.context().close();
      /* criar */
      p = await abre(zeca, tema); await p.click('[data-action="cu-vitrine"]:visible'); await p.click('[data-action=cu-meus]'); await p.waitForSelector('.ptent'); await sleep(400); await p.foto('01-meus-cursos'); await p.click('.ptent'); await p.waitForSelector('[data-action=pt-criar]'); await p.foto('02-painel-vazio');
      check(T + 'faixa "Poucos anunciantes por enquanto", sem prometer venda', /Poucos anunciantes por enquanto: seu anúncio aparece bastante[\s\S]*não garante venda/.test(await p.textContent('.ptpou')));
      await p.click('[data-action=pt-criar]'); await p.waitForSelector('.ptop'); await p.foto('03-criar'); check(T + 'criar: publicação ou curso, sem saldo nem período', !/Saldo|dias|Mercado/.test((await p.textContent('#gsheet')).replace(/há \d+ dias?/g, '')));
      await p.click('[data-k=t][data-v="2"]'); await p.waitForSelector('.ptcv'); check(T + 'WhatsApp: mostra como a mensagem vai aparecer', (await p.textContent('.ptcv p')) === 'Olá! Vi seu anúncio no UniRad e gostaria de saber mais.');
      await p.fill('#ptZap', '9290'); await p.click('[data-action=pt-envia]'); check(T + 'número errado: "Número inválido"', (await p.textContent('#ptErr')) === 'Número inválido'); await p.evaluate(() => document.querySelector('.ptcv').scrollIntoView({ block: 'center' })); await p.fill('#ptZap', '(92) 90000-0000'); check(T + 'corrigiu: o aviso some', (await p.textContent('#ptErr')) === ''); await p.foto('04-criar-whatsapp');
      await p.click('[data-action=pt-o][data-v=br]'); check(T + 'o número digitado não se perde', (await p.inputValue('#ptZap')) === '(92) 90000-0000'); await p.click('[data-action=pt-envia]'); await p.waitForSelector('.ptest'); await sleep(500); check(T + 'vai para a conferência', (await p.textContent('.ptest')).includes('Em conferência')); await p.foto('05-em-conferencia');
      await p.click('[data-action=pt-criar]'); await p.waitForSelector('.ptop'); await p.click('[data-k=q][data-v=curso]'); check(T + 'curso: "Saiba mais" abre a página do curso, sem WhatsApp', (await p.$$('[data-k=t]')).length === 2 && /página do curso no UniRad/.test(await p.textContent('#gsheet'))); await p.foto('06-criar-curso'); await p.click('[data-action=pt-envia]'); await p.waitForFunction(() => document.querySelectorAll('.ptbl').length === 2);
      if (!PC) { await p.goBack(); await sleep(500); check(T + 'voltar: do painel para Meus cursos', !!(await p.$('.ptent'))); } check(T + 'sem erro na tela', !p.erros.length, p.erros); await p.context().close();
      /* conferir no Painel */
      p = await abre(adm, tema); await p.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-admin'; b.id = 'tst'; document.querySelector('main').appendChild(b); b.click(); }); await p.waitForSelector('.tabs2, .atabs, [data-action=adm-tab]'); await p.click('[data-action=adm-tab][data-t=cur], [data-action=adm-tab][data-v=cur]'); await p.waitForSelector('[data-action=pt-ad-ok]'); await p.foto('07-conferir'); check(T + 'Painel › Cursos: os 2 anúncios esperam', (await p.$$('[data-action=pt-ad-ok]')).length === 2);
      for (let i = 0; i < 2; i++) { const n = (await p.$$('[data-action=pt-ad-ok]')).length; await p.click('[data-action=pt-ad-ok]'); await p.waitForFunction((x) => document.querySelectorAll('[data-action=pt-ad-ok]').length < x, n); } await sleep(300); await p.foto('08-no-ar'); check(T + 'aprovados: vão para "Anúncios no ar"', /Anúncios no ar \(2\)/.test(await p.textContent('#gsheet'))); check(T + 'Painel sem erro', !p.erros.length, p.erros); await p.context().close();
      const ads = (await zeca.q('GET', '/api/anuncios/meus')).d.anuncios, ipost = ads.find((x) => x.tipo === 'post').id;
      await zeca.q('POST', `/api/anuncios/${ads.find((x) => x.tipo === 'curso').id}/pausa`, { pausar: true });
      /* feed */
      p = await abre(beto, tema); await p.waitForSelector('article[data-ad]', { state: 'attached' }); const ord = await p.evaluate(() => [...document.querySelectorAll('main.feed article.post')].findIndex((e) => e.dataset.ad)); check(T + 'o 1º anúncio vem depois do 4º post', ord === 4, ord);
      const dup = await p.evaluate((x) => document.querySelectorAll(`article.post[data-pid="${x}"]`).length, pz); check(T + 'a publicação anunciada não aparece duas vezes', dup === 1, dup);
      await p.evaluate(() => { const e = document.querySelector('article[data-ad]'), t = document.querySelector('header'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - (t ? t.offsetHeight : 60) - 10); }); await sleep(1600); await p.foto('09-feed-publicacao');
      check(T + '"Patrocinado" logo abaixo do nome', await p.evaluate(() => { const e = document.querySelector('article[data-ad]'), n = e.querySelector('.name').getBoundingClientRect(), s = e.querySelector('.ptsel').getBoundingClientRect(); return e.querySelector('.ptsel').textContent === 'Patrocinado' && s.top >= n.bottom - 4 && s.top - n.bottom < 12; }));
      check(T + 'ficou à vista: conta 1 aparição', (await zeca.q('GET', '/api/anuncios/meus')).d.anuncios.find((x) => x.id === ipost).vistas === 1);
      check(T + 'botão com toque de 44 px ou mais', (await p.evaluate(() => document.querySelector('.ptcta').getBoundingClientRect().height)) >= 44);
      await p.evaluate(() => { window.__u = ''; window.open = (u) => { window.__u = u; return { opener: 1 }; }; }); await p.click('.ptcta'); check(T + 'tocar abre o WhatsApp com a mensagem pronta', (await p.evaluate(() => window.__u)) === OI);
      await p.evaluate(() => { window.open = () => null; }); await p.click('.ptcta'); await p.waitForFunction(() => /Não deu certo/.test((document.getElementById('toast') || {}).textContent || '')).then(() => check(T + 'não abriu: "Não deu certo"', true), () => check(T + 'não abriu: "Não deu certo"', false)); await p.foto('10-nao-deu-certo');
      await p.click('article[data-ad] [data-action=menu-post]'); await p.waitForSelector('[data-action=pt-porque]'); await p.foto('11-menu'); await p.click('[data-action=pt-porque]'); await p.waitForSelector('.ptpq'); await p.foto('12-por-que'); check(T + 'explica e lembra que quem anuncia só vê totais', /todo o Brasil[\s\S]*só totais/.test(await p.textContent('#gsheet')));
      await p.click('#gsheet [data-action=pt-oculta]'); await p.waitForSelector('.ptocu'); await sleep(400); await p.foto('13-oculto'); await p.click('[data-action=pt-volta]'); await p.waitForSelector('article[data-ad] .ptcta'); check(T + 'Ocultar e Desfazer', true); check(T + 'feed sem erro', !p.erros.length, p.erros); await p.context().close();
      /* curso e Loja no feed */
      await zeca.q('POST', `/api/anuncios/${ipost}/pausa`, { pausar: true }); await zeca.q('POST', `/api/anuncios/${ads.find((x) => x.tipo === 'curso').id}/pausa`, { pausar: false }); sql('DELETE FROM anuncio_pessoas');
      p = await abre(beto, tema); await p.waitForSelector('article[data-ad]', { state: 'attached' }); await p.locator('article[data-ad]').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('article[data-ad]').scrollIntoView({ block: 'center' })); await sleep(1400); await p.foto('14-feed-curso'); await p.click('.ptcta'); await sleep(900); await p.foto('15-pagina-do-curso'); check(T + 'curso: "Saiba mais" abre a página do curso dentro do UniRad', /Posicionamento na prática/.test(await p.evaluate(() => (document.querySelector('.overlay') || {}).textContent || '')) && !(await p.$('.stlinku'))); await p.context().close();
      for (const x of ['colinha-essencial', 'colinha-completa']) { const r = await adm.q('POST', '/api/anuncios', { tipo: 'loja', alvo: x }, true); await aprova(r.d.id); } await zeca.q('POST', `/api/anuncios/${ads.find((x) => x.tipo === 'curso').id}/pausa`, { pausar: true }); sql('DELETE FROM anuncio_pessoas');
      p = await abre(beto, tema); await p.waitForSelector('article[data-ad]', { state: 'attached' }); await p.evaluate(() => document.querySelector('article[data-ad]').scrollIntoView({ block: 'center' })); await sleep(1400); await p.foto('16-feed-loja'); check(T + 'Loja: conta oficial também com "Patrocinado"', (await p.textContent('article[data-ad] .ptsel')) === 'Patrocinado' && (await p.textContent('.ptcta')).includes('Ver na Loja')); await p.click('.ptcta'); await sleep(900); await p.foto('17-produto'); check(T + '"Ver na Loja" abre a página do produto', /Colinha de Posicionamento/.test(await p.evaluate(() => (document.querySelector('.overlay') || {}).textContent || ''))); check(T + 'Loja sem erro', !p.erros.length, p.erros); await p.context().close();
      /* painel com números e status */
      const d = Math.floor((Date.now() - 3 * 36e5) / DIA); sql(`UPDATE anuncios SET estado = 'ar' WHERE id = '${ipost}'; INSERT OR REPLACE INTO anuncio_dias (anuncio_id, dia, vistas, toques) VALUES ('${ipost}', ${d - 1}, 1200, 36), ('${ipost}', ${d - 8}, 999, 99); DELETE FROM anuncio_dias WHERE dia = ${d}`);
      p = await abre(zeca, tema); await p.click('[data-action="cu-vitrine"]:visible'); await p.click('[data-action=cu-meus]'); await p.click('.ptent'); await p.waitForSelector('.ptk'); await sleep(400); const nn = await p.evaluate((x) => [...document.querySelectorAll(`.ptbl[data-id="${x}"] .ptk b`)].map((e) => e.textContent), ipost); check(T + 'painel: aparições e toques a cada 100, só dos últimos 7 dias', nn[1] === '1.200' && nn[3] === '3', nn); await p.evaluate((x) => document.querySelector(`.ptbl[data-id="${x}"]`).scrollIntoView({ block: 'center' }), ipost); await p.foto('18-painel'); await p.click(`.ptbl[data-id="${ipost}"] [data-action=pt-pausa]`); await p.waitForFunction((x) => /Pausado/.test(document.querySelector(`.ptbl[data-id="${x}"]`).textContent), ipost); await sleep(300); await p.foto('19-pausado'); check(T + 'Pausar', true);
      check(T + 'nada passa da largura da tela', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#gsheet *')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1))); await p.context().close();
      p = await abre(adm, tema, { 'unirad-atuar': '1' }); await p.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'open-admin'; document.querySelector('main').appendChild(b); b.click(); }); await p.waitForSelector('[data-action=adm-tab]'); await p.click('[data-action=adm-tab][data-v=loj]'); await p.waitForSelector('.ptent, .ljform'); await sleep(500);
      if (!(await p.$('.ptent'))) check(T + 'conta UniRad: entrada do painel na aba Loja', false, await p.evaluate(() => JSON.stringify(Object.entries(localStorage)) + sessionStorage.length)); else { await p.foto('22-aba-loja'); await p.click('.ptent'); await p.waitForSelector('.ptbl'); await p.foto('23-painel-unirad'); check(T + 'painel do UniRad: as duas Colinhas e as regras', (await p.$$('.ptbl')).length === 2 && /não passa na frente de ninguém/.test(await p.textContent('#gsheet')));
        check(T + 'o botão separado "Publicar no status" não existe mais (o anúncio já vai para lá)', !(await p.$('[data-action=pt-status]'))); check(T + 'UniRad sem erro', !p.erros.length, p.erros); sql("DELETE FROM stories WHERE user_id = 'unirad'"); }
      await p.context().close();
      { const le = sql("SELECT id FROM anuncios WHERE alvo = 'colinha-essencial'")[0].id, r = await status(adm, { d: 'loja', p: 'colinha-essencial' }, true); check(T + 'status da Colinha publicado', r.s === 201 && le, r); await status(zeca, LINK); sql('DELETE FROM anuncio_pessoas'); }
      p = await abre(nina, tema); await p.evaluate(() => { const e = [...document.querySelectorAll('.stitem [data-action=st-open]')].find((x) => /unirad/i.test(x.closest('.stitem').textContent)); e.click(); }); await p.waitForSelector('#stv .svbot'); await p.foto('20-status-loja'); check(T + 'status: "Patrocinado" e "Ver na Loja"', (await p.textContent('.sthead small')) === 'Patrocinado' && (await p.textContent('.svbot')).includes('Ver na Loja')); await p.click('.svbot'); await p.waitForFunction(() => /Colinha/.test((document.querySelector('.overlay') || {}).textContent || '') && !document.querySelector('#stv')); check(T + 'do status para o produto, sem erro', !p.erros.length, p.erros); await p.context().close();
      p = await abre(zeca, tema); await p.click('.stitem [data-action=st-open]'); await p.waitForSelector('#stv'); await p.foto('21-status-espera'); check(T + 'dono vê "Botão em conferência"', (await p.textContent('.sthead small')).includes('Botão em conferência')); await p.context().close();
    };
    for (const t of (process.env.TEMA ? [process.env.TEMA] : ['claro', 'escuro'])) { console.log(`\n== tela, ${t} ==`); await um(t); }
  }
  await br.close(); console.log(`\n${ok} OK, ${fail} falha(s)`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('PAROU: ' + (e.stack || e.message).slice(0, 900)); console.log(`${ok} OK, ${fail} falha(s) e o teste parou`); process.exit(1); });
