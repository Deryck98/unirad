/* Loja UniRad (migração 0067): produtos oficiais que a pessoa DESBLOQUEIA e abre dentro do app.
   Compra por Pix manual na mesma fila dos planos (tabela pedidos, produto = 'loja', plano = id do produto).
   O arquivo do produto fica fechado no depósito (R2), nunca no repositório, e só sai por aqui, para quem tem conta:
   o completo só para quem comprou (ou o fundador); a amostra para qualquer conta. */
import { notify } from './notify.js';
import { hasSelo, chavePix, codigoDe, novoCodigo, idFundador } from './selo.js';

const CATS = ['digital', 'concurso', 'oficial'];
const MAX_ARQ = 20 * 1024 * 1024;
const PID = /^[a-z0-9-]{3,60}$/;

let tem = false;
export async function hasLoja(env) {
  if (!tem) { try { await env.DB.prepare('SELECT (SELECT 1 FROM loja_produtos LIMIT 0), (SELECT 1 FROM loja_compras LIMIT 0)').all(); tem = true; } catch { /* ainda sem a migração */ } }
  return tem;
}

/* os dois produtos da Colinha, criados DESLIGADOS e sem preço: o fundador define o preço, envia os arquivos e liga */
const INICIAIS = [
  { id: 'colinha-essencial', nome: 'Colinha de Posicionamento Essencial', descricao: 'Os exames do dia a dia, para consultar no plantão.\n• 35 exames, PA/AP e perfil\n• Boneco, onde apontar o raio e como a imagem sai\n• Glossário, erros comuns e proteção\nPara quem: técnicos e estudantes de radiologia.', ordem: 1, upgrade: null },
  { id: 'colinha-completa', nome: 'Colinha de Posicionamento Completa', descricao: 'Todas as incidências, com os exames especiais.\n• 85 exames, incluindo os especiais\n• Boneco, onde apontar o raio e como a imagem sai\n• Glossário, erros comuns e proteção\nPara quem: quem quer tudo à mão no plantão.', ordem: 2, upgrade: 'colinha-essencial' }
];

/* o atalho da Loja só aparece quando há produto à venda (o fundador vê sempre). Guardado 1 minuto em memória. */
let aberta = false, abertaT = 0;
export async function lojaAberta(env) {
  if (Date.now() - abertaT > 60000 && (await hasLoja(env))) { aberta = !!(await env.DB.prepare('SELECT 1 AS x FROM loja_produtos WHERE ativo = 1 LIMIT 1').first()); abertaT = Date.now(); }
  return aberta;
}

const escH = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/* marca d'água de cada pessoa: nome e código da compra em diagonal suave no fundo, sem pegar toque */
function marca(nome, codigo, produto) {
  const quem = escH(`${String(nome).trim().slice(0, 40)} · ${codigo}`);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='220'><text x='150' y='115' text-anchor='middle' transform='rotate(-28 150 110)' font-family='sans-serif' font-size='13' font-weight='700' fill='rgb(128,128,128)' fill-opacity='0.17'>${quem}</text></svg>`;
  return `<meta name="unirad-compra" content="${escH(codigo)} · ${escH(produto)}">`
    + `<div aria-hidden="true" style="position:fixed;inset:0;z-index:2147483646;pointer-events:none;background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}&quot;)"></div>`
    + `<a href="/" style="position:fixed;right:10px;top:calc(8px + env(safe-area-inset-top));z-index:2147483647;background:#0b1f3a;color:#f5b301;border:1px solid #f5b301;border-radius:20px;padding:7px 13px;font:700 13px system-ui,sans-serif;text-decoration:none">✕ Sair</a>`;
}
/* o arquivo passa direto do depósito para a pessoa (sem carregar na memória do servidor, que a Completa é grande);
   a marca vai no fim, e o navegador a coloca dentro da página do mesmo jeito */
const marcar = (corpo, fim) => corpo.pipeThrough(new TransformStream({ flush(c) { c.enqueue(new TextEncoder().encode(fim)); } }));

/* a página do produto roda isolada: os scripts dela não enxergam a conta nem a API (sandbox sem mesma origem) */
const CSP = "sandbox allow-scripts allow-top-navigation-by-user-activation; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src data: https://fonts.gstatic.com; img-src data: blob:; base-uri 'none'; form-action 'none'";
const pagina = (body) => new Response(body, { headers: { 'x-loja': '1', 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' } });

/* Preço de lançamento (guardado em config, sem migração e sem valor no código): o preço normal fica no produto;
   o de lançamento, as datas e o texto do selo ficam em 'loja:lanc'. As datas são dias de Manaus, e o último dia vale inteiro. */
const K_LANC = 'loja:lanc', SELO_PADRAO = 'Preço de lançamento até {data}', VALE_COT = 48 * 3600000;
const DIA_RE = /^\d{4}-\d{2}-\d{2}$/;
const diaM = (t) => new Date(t - 4 * 3600000).toISOString().slice(0, 10);
const maisDias = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const entre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const ddmm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
async function lerLanc(env) {
  const r = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(K_LANC).first();
  let c = {}; try { c = JSON.parse(r.v) || {}; } catch { /* ainda sem lançamento */ }
  return { inicio: DIA_RE.test(c.inicio) ? c.inicio : '', fim: DIA_RE.test(c.fim) ? c.fim : '', selo: c.selo || SELO_PADRAO, precos: c.precos || {} };
}
const gravarLanc = (env, c) => env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(K_LANC, JSON.stringify(c)).run();
function fase(c, now) {
  const hoje = diaM(now);
  return { antes: !!c.inicio && hoje < c.inicio, durante: !!c.inicio && !!c.fim && hoje >= c.inicio && hoje <= c.fim, hoje };
}
/* preço que vale agora para um produto */
function vigente(x, c, f) {
  const l = c.precos[x.id];
  return f.durante && l > 0 && l < x.centavos ? l : x.centavos;
}

/* preço para esta pessoa: quem já tem o produto de baixo paga só a diferença entre os preços que valem agora.
   "normal" só vem no lançamento (é o preço riscado). */
function precoDe(x, meus, todos, c, f) {
  if (x.centavos == null) return { centavos: null };
  const base = x.upgrade_de && meus.has(x.upgrade_de) ? todos.find((y) => y.id === x.upgrade_de) : null;
  let agora = vigente(x, c, f), normal = x.centavos, cheio = null;
  if (base && base.centavos != null) {
    const d = agora - vigente(base, c, f);
    if (d > 0) { cheio = agora; agora = d; normal = x.centavos - base.centavos; }
  }
  return { centavos: agora, ...(cheio ? { cheio } : {}), ...(f.durante && normal > agora ? { normal } : {}) };
}
/* preço guardado no clique em Comprar (vale 48 horas), para a virada não prejudicar quem já tinha clicado */
const kCot = (uid, pid) => `loja:cot:${uid}:${pid}`;
async function lerCot(env, uid, pid, now) {
  const r = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(kCot(uid, pid)).first();
  try { const q = JSON.parse(r.v); return q.c > 0 && now - q.t < VALE_COT ? q : null; } catch { return null; }
}
const vende = (x) => !!(x.ativo && x.centavos > 0 && x.conteudo);

export async function lojaApi(req, env, user, url, p, m, H) {
  if (!p.startsWith('/api/loja') && !p.startsWith('/api/admin/loja')) return null;
  const admin = p.startsWith('/api/admin/');
  if (admin && !user.is_admin) throw new H.HttpError(403, 'Só o fundador mexe na Loja.');
  if (!(await hasLoja(env)) || !(await hasSelo(env))) throw new H.HttpError(503, 'A Loja ainda não está ligada.');
  const now = Date.now();

  /* vitrine + meus produtos + pagamento aguardando */
  if (p === '/api/loja' && m === 'GET') {
    const [pr, co, pe, n] = await env.DB.batch([
      env.DB.prepare('SELECT * FROM loja_produtos ORDER BY ordem, criado_em LIMIT 50'),
      env.DB.prepare('SELECT produto_id, pedido_id FROM loja_compras WHERE user_id = ?').bind(user.id),
      env.DB.prepare("SELECT id, plano, centavos, criado_em FROM pedidos WHERE user_id = ? AND situacao = 'aguardando' AND produto = 'loja' ORDER BY criado_em DESC LIMIT 1").bind(user.id), /* índice idx_pedidos_user */
      env.DB.prepare('SELECT COUNT(*) AS n FROM pedidos WHERE user_id = ?').bind(user.id)
    ]);
    const meus = new Map(co.results.map((r) => [r.produto_id, r.pedido_id])), ped = pe.results[0];
    const c = await lerLanc(env), f = fase(c, now);
    return H.json({
      chave: await chavePix(env), codigo: await codigoDe(user.id, (n.results[0] || {}).n || 0),
      pedido: ped ? { id: ped.id, produto: ped.plano, centavos: ped.centavos, t: ped.criado_em } : null,
      ...(f.durante ? { selo: c.selo.replace('{data}', ddmm(c.fim)) } : {}), ...(f.antes ? { abre: ddmm(c.inicio) } : {}),
      produtos: pr.results.filter((x) => x.ativo || meus.has(x.id)).map((x) => ({
        id: x.id, nome: x.nome, descricao: x.descricao, categoria: x.categoria, ...precoDe(x, meus, pr.results, c, f),
        amostra: !!(x.ativo && x.amostra), vende: vende(x) && !f.antes, ...(meus.has(x.id) ? { meu: true, codigo: meus.get(x.id) } : {}),
        /* quem já tem um produto maior não precisa comprar o menor */
        ...(!meus.has(x.id) && pr.results.some((y) => y.upgrade_de === x.id && meus.has(y.id)) ? { incluido: true } : {})
      }))
    });
  }

  const ler = p.match(/^\/api\/loja\/(ler|amostra)\/([a-z0-9-]{3,60})$/);
  if (ler && m === 'GET') {
    const [, tipo, id] = ler;
    const x = await env.DB.prepare('SELECT nome, ativo, conteudo, amostra FROM loja_produtos WHERE id = ?').bind(id).first();
    let codigo = 'AMOSTRA';
    if (tipo === 'ler') {
      const c = await env.DB.prepare('SELECT pedido_id FROM loja_compras WHERE user_id = ? AND produto_id = ?').bind(user.id, id).first();
      if (!c && !user.is_admin) throw new H.HttpError(403, 'Este produto ainda não está desbloqueado na sua conta.');
      codigo = c ? c.pedido_id : 'FUNDADOR';
    } else if (x && !x.ativo && !user.is_admin) throw new H.HttpError(404, 'Amostra indisponível.');
    const key = x && (tipo === 'ler' ? x.conteudo : x.amostra);
    const obj = key ? await env.PHOTOS.get(key) : null;
    if (!obj) throw new H.HttpError(404, 'Arquivo indisponível.');
    return pagina(marcar(obj.body, marca(user.name, codigo, x.nome)));
  }

  /* clique em Comprar: devolve o preço que vale para esta pessoa. No lançamento, guarda esse preço por 48 horas */
  if (p === '/api/loja/cotar' && m === 'POST') {
    const b = await H.readJson(req), id = String(b.produto || '');
    const todos = (await env.DB.prepare('SELECT * FROM loja_produtos LIMIT 50').all()).results, x = todos.find((y) => y.id === id);
    const c = await lerLanc(env), f = fase(c, now);
    if (!x || !vende(x) || f.antes) throw new H.HttpError(409, 'Este produto não está à venda agora.');
    const meus = new Set((await env.DB.prepare('SELECT produto_id FROM loja_compras WHERE user_id = ?').bind(user.id).all()).results.map((r) => r.produto_id));
    const { centavos } = precoDe(x, meus, todos, c, f), q = await lerCot(env, user.id, id, now);
    if (q && q.c <= centavos) return H.json({ centavos: q.c, ...(q.c < centavos ? { guardado: true } : {}) });
    if (f.durante) await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(kCot(user.id, id), JSON.stringify({ c: centavos, t: now })).run();
    return H.json({ centavos });
  }

  /* "Já paguei" */
  if (p === '/api/loja/pedido' && m === 'POST') {
    const b = await H.readJson(req), id = String(b.produto || '');
    const pagador = String(b.pagador || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (pagador && pagador.length < 3) throw H.bad('Escreva o nome como aparece no Pix, ou deixe em branco.');
    const todos = (await env.DB.prepare('SELECT * FROM loja_produtos LIMIT 50').all()).results, x = todos.find((y) => y.id === id);
    const c = await lerLanc(env), f = fase(c, now);
    if (!x || !vende(x) || f.antes) throw new H.HttpError(409, 'Este produto não está à venda agora.');
    const meus = new Set((await env.DB.prepare('SELECT produto_id FROM loja_compras WHERE user_id = ?').bind(user.id).all()).results.map((r) => r.produto_id));
    if (meus.has(id) || todos.some((y) => y.upgrade_de === id && meus.has(y.id))) throw new H.HttpError(409, 'Você já tem este produto.');
    if (!(await chavePix(env))) throw new H.HttpError(409, 'O pagamento por Pix ainda não está aberto. Em breve.');
    if (await env.DB.prepare("SELECT 1 AS x FROM pedidos WHERE user_id = ? AND situacao = 'aguardando' AND produto = 'loja' LIMIT 1").bind(user.id).first()) throw new H.HttpError(409, 'Você já tem um pagamento aguardando a conferência. Assim que ele for conferido, você recebe um aviso.');
    const q = await lerCot(env, user.id, id, now), agora = precoDe(x, meus, todos, c, f).centavos;
    const centavos = q ? Math.min(q.c, agora) : agora;
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM pedidos WHERE user_id = ?').bind(user.id).first();
    for (let i = 0; i < 5; i++) {
      const pid = i === 0 ? await codigoDe(user.id, (n && n.n) || 0) : novoCodigo();
      if (await env.DB.prepare('SELECT 1 AS x FROM pedidos WHERE id = ?').bind(pid).first()) continue;
      await env.DB.prepare("INSERT INTO pedidos (id, user_id, produto, plano, meses, centavos, gratis, pagador, situacao, criado_em) VALUES (?, ?, 'loja', ?, 1, ?, 0, ?, 'aguardando', ?)").bind(pid, user.id, id, centavos, pagador, now).run();
      const f = idFundador();
      if (f && f !== user.id) await notify(env, { to: f, type: 'notice', snippet: `Loja: pagamento para conferir (${pid}). Painel, aba Loja.` }).catch(() => {});
      return H.json({ ok: true, pedido: { id: pid, produto: id, centavos, t: now } }, 201);
    }
    throw new Error('código de pedido');
  }

  if (!admin) return null;

  if (p === '/api/admin/loja' && m === 'GET') {
    const [pr, ag, ok] = await env.DB.batch([
      env.DB.prepare('SELECT * FROM loja_produtos ORDER BY ordem, criado_em LIMIT 50'),
      env.DB.prepare("SELECT p.id, p.plano, p.centavos, p.pagador, p.criado_em, u.name FROM pedidos p JOIN users u ON u.id = p.user_id WHERE p.situacao = 'aguardando' AND p.produto = 'loja' ORDER BY p.criado_em LIMIT 100"), /* índice idx_pedidos_sit */
      env.DB.prepare("SELECT p.id, p.plano, p.centavos, p.resolvido_em, u.name FROM pedidos p JOIN users u ON u.id = p.user_id WHERE p.situacao = 'ativado' AND p.produto = 'loja' ORDER BY p.criado_em DESC LIMIT 100")
    ]);
    const c = await lerLanc(env), f = fase(c, now);
    const nv = (await env.DB.prepare("SELECT plano, COUNT(*) AS n FROM pedidos WHERE situacao = 'ativado' AND produto = 'loja' GROUP BY plano").all()).results; /* índice idx_pedidos_sit */
    return H.json({
      lanc: { inicio: c.inicio, fim: c.fim, selo: c.selo, ...(f.durante ? { faltam: entre(f.hoje, c.fim) + 1 } : {}), fase: !c.inicio ? 'sem' : f.antes ? 'antes' : f.durante ? 'durante' : 'fim' },
      pix: !!(await chavePix(env)),
      produtos: pr.results.map((x) => ({ id: x.id, nome: x.nome, descricao: x.descricao, categoria: x.categoria, centavos: x.centavos, ativo: !!x.ativo, conteudo: !!x.conteudo, amostra: !!x.amostra, upgradeDe: x.upgrade_de || '', lancamento: c.precos[x.id] || null, vendas: (nv.find((r) => r.plano === x.id) || { n: 0 }).n })),
      pendentes: ag.results.map((r) => ({ id: r.id, produto: r.plano, centavos: r.centavos, pagador: r.pagador || '', name: r.name, t: r.criado_em })),
      confirmados: ok.results.map((r) => ({ id: r.id, produto: r.plano, centavos: r.centavos, name: r.name, t: r.resolvido_em }))
    });
  }
  if (p === '/api/admin/loja/iniciar' && m === 'POST') {
    await env.DB.batch(INICIAIS.map((x) => env.DB.prepare("INSERT OR IGNORE INTO loja_produtos (id, nome, descricao, categoria, ativo, upgrade_de, ordem, criado_em, atualizado_em) VALUES (?, ?, ?, 'digital', 0, ?, ?, ?, ?)").bind(x.id, x.nome, x.descricao, x.upgrade, x.ordem, now, now)));
    return H.json({ ok: true });
  }
  if (p === '/api/admin/loja/lancamento' && m === 'POST') {
    const b = await H.readJson(req), c = await lerLanc(env);
    const dia = (v) => { const d = String(v || ''); if (d && !(DIA_RE.test(d) && maisDias(d, 0) === d)) throw H.bad('Confira a data.'); return d; };
    const inicio = dia(b.inicio); let fim = dia(b.fim);
    const selo = String(b.selo || '').replace(/\s+/g, ' ').trim().slice(0, 80) || SELO_PADRAO;
    /* sem data final, ou com a final automática (7 dias) e a abertura mudada: recalcula */
    if (inicio && (!fim || (inicio !== c.inicio && c.inicio && fim === c.fim && c.fim === maisDias(c.inicio, 6)))) fim = maisDias(inicio, 6);
    if (inicio && fim < inicio) throw H.bad('A data final não pode ser antes da abertura.');
    await gravarLanc(env, { ...c, inicio, fim: inicio ? fim : '', selo });
    return H.json({ ok: true });
  }
  if (p === '/api/admin/loja/produto' && m === 'POST') {
    const b = await H.readJson(req);
    const nome = String(b.nome || '').replace(/\s+/g, ' ').trim().slice(0, 80), descricao = String(b.descricao || '').trim().slice(0, 400);
    const categoria = CATS.includes(b.categoria) ? b.categoria : 'digital';
    const cent = (v) => { if (v === null || v === '' || v === undefined) return null; const n = Number(v); if (!Number.isInteger(n) || n < 100 || n > 100000) throw H.bad('Preço entre R$ 1,00 e R$ 1.000,00.'); return n; };
    const centavos = cent(b.centavos), lanc = cent(b.lancamento);
    if (lanc && !(centavos && lanc < centavos)) throw H.bad('O preço de lançamento tem que ser menor que o preço normal.');
    if (nome.length < 3) throw H.bad('Escreva o nome do produto.');
    let id = String(b.id || '');
    const atual = id ? await env.DB.prepare('SELECT conteudo FROM loja_produtos WHERE id = ?').bind(id).first() : null;
    if (id && !atual) throw new H.HttpError(404, 'Produto não encontrado.');
    const ativo = b.ativo ? 1 : 0;
    if (ativo && (!centavos || !(atual && atual.conteudo))) throw new H.HttpError(409, 'Para ligar a venda, defina o preço e envie o arquivo.');
    const up = PID.test(String(b.upgradeDe || '')) && b.upgradeDe !== id ? b.upgradeDe : null;
    if (id) await env.DB.prepare('UPDATE loja_produtos SET nome = ?, descricao = ?, categoria = ?, centavos = ?, ativo = ?, upgrade_de = ?, atualizado_em = ? WHERE id = ?').bind(nome, descricao, categoria, centavos, ativo, up, now, id).run();
    else {
      id = 'p-' + crypto.randomUUID().slice(0, 8);
      await env.DB.prepare('INSERT INTO loja_produtos (id, nome, descricao, categoria, centavos, ativo, upgrade_de, ordem, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, 0, ?, 9, ?, ?)').bind(id, nome, descricao, categoria, centavos, up, now, now).run();
    }
    /* preço de lançamento deste produto; a primeira venda ligada marca o dia da abertura */
    const c = await lerLanc(env), era = c.precos[id] || null, abre = ativo && !c.inicio;
    if (lanc) c.precos[id] = lanc; else delete c.precos[id];
    if (abre) { c.inicio = diaM(now); c.fim = maisDias(c.inicio, 6); }
    if (era !== lanc || abre) await gravarLanc(env, c);
    abertaT = 0; /* ligar ou desligar vale na hora para o atalho */
    return H.json({ ok: true, id });
  }
  if (p === '/api/admin/loja/arquivo' && m === 'PUT') {
    const id = url.searchParams.get('id') || '', tipo = url.searchParams.get('tipo') === 'amostra' ? 'amostra' : 'conteudo';
    const x = await env.DB.prepare('SELECT conteudo, amostra FROM loja_produtos WHERE id = ?').bind(id).first();
    if (!x) throw new H.HttpError(404, 'Produto não encontrado.');
    if (Number(req.headers.get('content-length') || 0) > MAX_ARQ) throw new H.HttpError(413, 'Arquivo grande demais (máximo 20 MB).');
    const buf = await req.arrayBuffer();
    if (!buf.byteLength || buf.byteLength > MAX_ARQ) throw new H.HttpError(413, 'Arquivo vazio ou grande demais (máximo 20 MB).');
    if (!/^\uFEFF?\s*<!doctype html/i.test(new TextDecoder().decode(buf.slice(0, 64)))) throw H.bad('Envie o arquivo da Colinha (termina em .html).');
    const key = `loja/${id}/${tipo}-${crypto.randomUUID()}.html`;
    await env.PHOTOS.put(key, buf, { httpMetadata: { contentType: 'text/html' } });
    await env.DB.prepare(`UPDATE loja_produtos SET ${tipo} = ?, atualizado_em = ? WHERE id = ?`).bind(key, now, id).run();
    if (x[tipo]) await env.PHOTOS.delete(x[tipo]).catch(() => {});
    return H.json({ ok: true });
  }
  if (p === '/api/admin/loja/pedido' && m === 'POST') {
    const b = await H.readJson(req);
    const pe = await env.DB.prepare("SELECT id, user_id, plano, situacao FROM pedidos WHERE id = ? AND produto = 'loja'").bind(String(b.id || '')).first();
    if (!pe) throw new H.HttpError(404, 'Pedido não encontrado.');
    if (pe.situacao !== 'aguardando') throw new H.HttpError(409, 'Este pedido já foi resolvido.');
    const x = await env.DB.prepare('SELECT nome FROM loja_produtos WHERE id = ?').bind(pe.plano).first(), nome = x ? x.nome : 'produto';
    if (b.acao === 'recusar') {
      const motivo = String(b.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 140);
      if (motivo.length < 3) throw H.bad('Escreva o motivo, em poucas palavras.');
      await env.DB.prepare("UPDATE pedidos SET situacao = 'recusado', resolvido_em = ?, resolvido_por = ? WHERE id = ? AND situacao = 'aguardando'").bind(now, user.id, pe.id).run();
      await notify(env, { to: pe.user_id, type: 'notice', snippet: `Seu pagamento (${pe.id}) da ${nome} não foi confirmado: ${motivo}` }).catch(() => {});
      return H.json({ ok: true });
    }
    if (b.acao !== 'ativar') throw H.bad('Ação desconhecida.');
    await env.DB.batch([
      env.DB.prepare("UPDATE pedidos SET situacao = 'ativado', resolvido_em = ?, resolvido_por = ? WHERE id = ?").bind(now, user.id, pe.id),
      env.DB.prepare('INSERT OR IGNORE INTO loja_compras (user_id, produto_id, pedido_id, criado_em) VALUES (?, ?, ?, ?)').bind(pe.user_id, pe.plano, pe.id, now)
    ]);
    await notify(env, { to: pe.user_id, type: 'notice', snippet: `Pagamento confirmado: ${nome} desbloqueada. Abra em Loja, Meus produtos.` }).catch(() => {});
    return H.json({ ok: true });
  }
  return null;
}
