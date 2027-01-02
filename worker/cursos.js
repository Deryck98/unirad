/* UniRad Cursos, fase 1: vitrine. O UniRad só mostra o curso; a compra é no link externo do vendedor
   (nada é cobrado nem processado aqui, e o curso não é hospedado aqui).
   Quem vende: quem tem CRTR (estudante não vende). Todo curso, grátis ou pago, passa pela aprovação do fundador
   antes de aparecer. Destaque: plano único por vendedor, ativado à mão pelo fundador (sem cobrança nesta fase);
   curso de vendedor em Destaque vem primeiro na vitrine; quando vence, o curso continua, só sai do topo.

   Custo no D1 (o que cada uso lê e grava):
   - Vitrine (30 por página): 1 consulta pelo índice idx_cursos_estado (estado, updated_at), só os cursos aprovados,
     com a pessoa e o vendedor pela chave. Lê os cursos aprovados uma vez para ordenar (Destaque primeiro).
   - Abrir um curso: 1 leitura pelo índice idx_cursos_slug.
   - Publicar um curso: 2 leituras (nome do link) e 1 gravação, mais o limite de 10 por dia.
   - "Ver curso": 1 gravação em curso_cliques (chave curso + pessoa); só quando passaram 24 horas desde o último
     clique daquela pessoa naquele curso, mais 1 gravação que soma no curso. Vários toques no mesmo dia: só a primeira.
   - Meus cursos (painel do vendedor): 1 consulta pelo índice idx_cursos_user (só os cursos dele) e 1 leitura em vendedores.
     Para quem ainda não usou o mês grátis do Destaque, mais 1 consulta (idx_feedback_time) para lembrar do pedido:
     lê os recados em aberto e os vistos nos últimos 30 dias. Nenhuma gravação a mais.
   - Painel do fundador, aba Cursos (só quando ele abre): fila pelo índice idx_cursos_estado ('analise'); vendedores e
     cliques numa leitura de todos os cursos (até 1000), agrupada aqui; preço do plano: 1 leitura em config.
   - Pedir o mês grátis: 3 consultas (vendedores pela chave, cursos por idx_cursos_user_estado, recados por idx_feedback_time),
     1 gravação do pedido e, só no primeiro pedido do dia, 1 na config e o aviso no sino do fundador.
   - "Pedidos de Destaque" (só quando o fundador abre a aba): 2 consultas (idx_feedback_time e idx_pedidos_sit).
   - Aprovar, recusar ou pedir correção: 1 leitura, 1 gravação e o aviso no sino de quem vende. */
import { DEST_PEDIDO, DEST_SEM_CURSO } from '../limites.js';
import { VERDE, idFundador } from './selo.js';
import { hasAnuncio, ondeDe } from './anuncio.js';
import { notify } from './notify.js';

const DAY = 86400000;
export const MODS = ['online', 'presencial', 'ebook'];
const ID_RE = /^[0-9a-f-]{36}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEY_RE = /^[0-9a-f-]{36}(_\d{2,5}x\d{2,5})?\.(jpg|png|webp)$/;
const ROLE_EST = 'Estudante de Radiologia';
const POR_PAGINA = 30;
const MES = 30 * DAY;
const CFG_PRECO = 'cursos:destaque_preco'; /* preço do plano Destaque (centavos), escolhido pelo fundador no Painel; o app não cobra sozinho: é Pix manual */
const PRECO_PADRAO = 2990; /* R$ 29,90 por mês enquanto o fundador não salvar outro. Apagado no Painel (guarda 'x'): a definir, "Em breve" */
const ESTADOS = { aprovar: 'aprovado', recusar: 'recusado', corrigir: 'correcao', retirar: 'retirado' };
/* loja do vendedor: /loja/nome-da-pessoa-1a2b3c4d (os 8 primeiros caracteres da conta identificam; o nome é só para ler) */
export const lojaSlug = (u) => `${slugDe(u.name).slice(0, 40)}-${String(u.id).slice(0, 8)}`;
const LOJA_RE = /^(?:[a-z0-9-]{0,60}-)?([0-9a-f]{8})$/;
/* avisos do fim do Destaque, uma vez por dia (agendamento das 11h que já existe, junto com os avisos do selo).
   Sem coluna nova: cada aviso tem uma janela de 24 horas, então sai uma vez só (5 dias antes, no dia, e depois de vencer).
   Lê só os vendedores com Destaque entre ontem e daqui a 5 dias (tabela pequena: um registro por vendedor). */
export async function avisosDestaque(env, now = Date.now()) {
  if (!(await hasCursos(env))) return 0;
  const r = await env.DB.prepare('SELECT v.user_id, v.destaque_ate FROM vendedores v JOIN users u ON u.id = v.user_id WHERE v.destaque_ate > ? AND v.destaque_ate <= ? AND u.suspended = 0').bind(now - DAY, now + 5 * DAY).all();
  let n = 0;
  for (const x of r.results) {
    const falta = x.destaque_ate - now;
    const tipo = falta <= 0 ? 'destx' : falta <= DAY ? 'dest0' : falta > 4 * DAY ? 'dest5' : null;
    if (!tipo) continue;
    await notify(env, { to: x.user_id, type: tipo, snippet: DEST_AVISO[tipo], go: 'meuscursos' }).catch(() => {});
    n++;
  }
  return n;
}
const DEST_AVISO = {
  dest5: 'Seu Destaque dos cursos vence em 5 dias. Renove para continuar no topo da vitrine.',
  dest0: 'Seu Destaque dos cursos vence hoje. Renove para não perder o topo da vitrine.',
  destx: 'Seu Destaque dos cursos venceu. Seus cursos continuam na vitrine, no cartão compacto. Renove para voltar ao topo.',
  destlemb: 'Lembrete do UniRad: renove o Destaque para seus cursos voltarem ao topo da vitrine.'
};
/* Destaque para quem tem Plus: metade do preço do Painel, em centavos (R$ 29,90 → R$ 14,95). Sempre calculado, nunca fixo. */
export const precoComPlus = (c) => (c == null ? null : Math.round(c / 2));
export async function precoDestaque(env) { const r = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(CFG_PRECO).first(); if (!r) return PRECO_PADRAO; const n = Number(r.v); return Number.isInteger(n) && n >= 0 ? n : null; }

/* Destaque pago pelo Pix manual (Painel › Selos › "Confirmar pagamento"): mais 30 dias a partir de hoje, ou do fim do
   Destaque que ainda está valendo. Grava junto o pedido como pago (ou tudo, ou nada). O mês grátis continua sendo pelo Painel › Cursos. */
export async function destaquePago(env, uid, pedidoSt) {
  const now = Date.now();
  const v = await env.DB.prepare('SELECT destaque_ate FROM vendedores WHERE user_id = ?').bind(uid).first();
  const ate = Math.max(now, (v && v.destaque_ate) || 0) + MES;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES (?, ?, 1) ON CONFLICT (user_id) DO UPDATE SET destaque_ate = excluded.destaque_ate').bind(uid, ate),
    pedidoSt
  ]);
  return ate;
}
/* quem tem curso no UniRad (recusado ou tirado da vitrine não conta). Índice idx_cursos_user_estado */
const CURSO_NAO = ['recusado', 'retirado'];
const TEM_CURSO = (u) => `EXISTS (SELECT 1 FROM cursos k WHERE k.user_id = ${u} AND k.estado NOT IN ('${CURSO_NAO.join("', '")}'))`;
export const temCurso = async (env, uid) => !!(await env.DB.prepare(`SELECT ${TEM_CURSO('?1')} AS x`).bind(uid).first()).x;
export const SEM_CURSO = `${DEST_SEM_CURSO}. O botão fica em Cursos, Meus cursos.`;
/* pedidos do mês grátis: os em aberto e os marcados como vistos nos últimos 30 dias (índice idx_feedback_time) */
const PEDIDOS = (f = '') => `(${f}done = 0 OR (${f}done = 1 AND ${f}created_at > ?)) AND ${f}text = ?`;
/* avisa no sino só o fundador, no máximo 1 vez por dia (horário de Brasília), some quantos pedidos forem */
export async function avisaPedidoDestaque(env, de) {
  const f = idFundador(); if (!f || f === de) return;
  const r = await env.DB.prepare("INSERT INTO config (k, v) VALUES ('destaque:aviso', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v WHERE config.v <> excluded.v").bind(new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10)).run();
  if (r.meta && r.meta.changes) await notify(env, { to: f, type: 'notice', snippet: 'Há pedido de Destaque para ver. Painel, aba Cursos.' }).catch(() => {});
}
/* "Quero o mês grátis": o pedido chega pela mesma rota das sugestões (o app antigo também usa). Repetir não duplica */
export async function pedeDestaque(env, user, HttpError) {
  const now = Date.now();
  if (user.role === ROLE_EST) throw new HttpError(403, 'Estudante não vende cursos.');
  const v = await env.DB.prepare('SELECT gratis_usado FROM vendedores WHERE user_id = ?').bind(user.id).first();
  if (v && v.gratis_usado) throw new HttpError(409, 'Você já usou o mês grátis. Renove em Cursos, Meus cursos.');
  if (!(await temCurso(env, user.id))) throw new HttpError(409, SEM_CURSO);
  if (await env.DB.prepare(`SELECT 1 AS x FROM feedback WHERE ${PEDIDOS()} AND user_id = ? LIMIT 1`).bind(now - MES, DEST_PEDIDO, user.id).first()) return false;
  await env.DB.prepare("INSERT INTO feedback (id, user_id, kind, text, done, created_at) VALUES (?, ?, 'sugestao', ?, 0, ?)").bind(crypto.randomUUID(), user.id, DEST_PEDIDO, now).run();
  await avisaPedidoDestaque(env, user.id);
  return true;
}
/* situação do Destaque de uma pessoa (para a tela de pagar) */
export async function destaqueDe(env, uid) {
  const v = await env.DB.prepare('SELECT destaque_ate, gratis_usado FROM vendedores WHERE user_id = ?').bind(uid).first();
  return { ate: v && v.destaque_ate > Date.now() ? v.destaque_ate : null, gratisUsado: !!(v && v.gratis_usado), ...((await temCurso(env, uid)) ? {} : { semCurso: true }), anuncio: await hasAnuncio(env) };
}

let cursosCols = false;
/* a migração 0047 já foi aplicada? Antes dela, a vitrine mostra "em breve" e nada é gravado. */
/* turbinar curso (Plus): coluna cursos.turbo_ate, da migração 0057 (antes dela, nada muda) */
let cursoTurboCol = null;
export async function hasCursoTurbo(env) {
  if (cursoTurboCol === null) { try { await env.DB.prepare('SELECT turbo_ate FROM cursos LIMIT 0').all(); cursoTurboCol = true; } catch { cursoTurboCol = false; } }
  return cursoTurboCol;
}
export async function hasCursos(env) {
  if (!cursosCols) { try { await env.DB.prepare('SELECT (SELECT 1 FROM cursos LIMIT 0), (SELECT 1 FROM curso_cliques LIMIT 0), (SELECT 1 FROM vendedores LIMIT 0)').all(); cursosCols = true; } catch { /* ainda sem a migração */ } }
  return cursosCols;
}

/* link do curso: nome em minúsculas, sem acento, com hífen (ex.: "Proteção Radiológica" -> protecao-radiologica) */
export const slugDe = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'curso';

/* preço digitado ("199,90", "R$ 1.299,90", "199") em centavos; vazio = a combinar (null); 0 = grátis */
export function precoDe(v) {
  let s = String(v ?? '').replace(/r\$/gi, '').replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  const c = Math.round(Number(s) * 100);
  return c > 10000000 ? NaN : c;
}

/* reg = região de quem está vendo: fora de onde o Destaque aparece, o curso vem como os comuns. Sem reg (dono, painel, página pública): vale em todo lugar.
   Vazio no banco = a sugestão: online e e-book no Brasil todo; presencial na região de quem vende. */
const ondeCol = "COALESCE(c.destaque_onde, CASE WHEN c.modalidade = 'presencial' THEN ',' || u.region || ',' ELSE 'BR' END)";
const COLS = (now, reg = 0) => `c.id, c.slug, c.user_id, c.titulo, c.descricao, c.imagem, c.modalidade, c.preco, c.link, c.cidade, c.estado, c.motivo, c.cliques, c.created_at, c.updated_at,
  u.name, u.avatar, u.is_private, u.verified, ${VERDE('u')} AS verde, v.conferido_at, (COALESCE(v.destaque_ate, 0) > ${Number(now)}${reg ? ` AND (${ondeCol} = 'BR' OR ${ondeCol} LIKE '%,${Number(reg)},%')` : ''}) AS dest`;
const FROM = 'FROM cursos c JOIN users u ON u.id = c.user_id LEFT JOIN vendedores v ON v.user_id = c.user_id';

/* o que o app recebe. link e imagem só para quem tem conta; o dono (e o fundador) veem também estado, motivo e cliques */
export function cursoOut(r, { conta = true, dono = false } = {}) {
  return {
    id: r.id, slug: r.slug, titulo: r.titulo, descricao: r.descricao, modalidade: r.modalidade, preco: r.preco == null ? null : r.preco,
    ...(r.cidade ? { cidade: r.cidade } : {}), ...(conta ? { link: r.link, ...(r.imagem ? { imagem: r.imagem } : {}) } : { foto: !!r.imagem }),
    destaque: !!r.dest, conferido: !!r.conferido_at,
    vendedor: { id: r.user_id, name: r.name, ...(conta && r.avatar && !r.is_private ? { avatar: r.avatar } : {}), verified: !!r.verified, ...(r.verde ? { verde: r.verde } : {}) },
    ...(dono ? { estado: r.estado, ...(r.motivo ? { motivo: r.motivo } : {}), cliques: r.cliques, t: r.created_at } : {})
  };
}

/* curso aprovado pelo link (para a página pública e a prévia no WhatsApp, sem conta) */
export async function cursoPublico(env, slug) {
  if (!SLUG_RE.test(String(slug)) || !(await hasCursos(env))) return null;
  return env.DB.prepare(`SELECT ${COLS(Date.now())} ${FROM} WHERE c.slug = ? AND c.estado = 'aprovado' AND u.suspended = 0`).bind(slug).first();
}

function limpa(b, { str, bad }) {
  const titulo = str(b.titulo, 80).replace(/\s+/g, ' ');
  const descricao = str(b.descricao, 300);
  const modalidade = String(b.modalidade || '');
  const link = str(b.link, 300);
  const cidade = str(b.cidade, 60).replace(/\s+/g, ' ');
  if (titulo.length < 5) throw bad('Dê um título de pelo menos 5 letras.');
  if (descricao.length < 10) throw bad('Escreva uma descrição curta (pelo menos 10 letras).');
  if (!MODS.includes(modalidade)) throw bad('Escolha a modalidade: online, presencial ou e-book.');
  let u = null; try { u = new URL(link); } catch { /* inválido */ }
  if (!/^https:\/\//i.test(link) || !u || u.protocol !== 'https:' || !u.hostname.includes('.')) throw bad('Coloque o link de compra completo, começando com https://');
  if (modalidade === 'presencial' && cidade.length < 2) throw bad('Curso presencial: informe a cidade.');
  const preco = precoDe(b.preco);
  if (Number.isNaN(preco)) throw bad('Preço inválido. Exemplo: 199,90. Deixe vazio para "a combinar" ou 0 para grátis.');
  const imagem = b.imagem ? String(b.imagem) : null;
  if (imagem && !KEY_RE.test(imagem)) throw bad('Foto inválida.');
  return { titulo, descricao, modalidade, link: u.href, cidade: modalidade === 'presencial' ? cidade : null, preco, imagem };
}

async function slugLivre(env, titulo) {
  const base = slugDe(titulo);
  const usados = new Set((await env.DB.prepare("SELECT slug FROM cursos WHERE slug = ?1 OR (slug >= ?1 || '-' AND slug < ?1 || '-~') LIMIT 200").bind(base).all()).results.map((r) => r.slug));
  if (!usados.has(base)) return base;
  for (let i = 2; i < 500; i++) if (!usados.has(`${base}-${i}`)) return `${base}-${i}`;
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

/* rotas com conta. Devolve null quando o caminho não é de cursos. */
export async function cursosApi(req, env, user, p, m, url, h) {
  if (!p.startsWith('/api/cursos')) return null;
  const { json, bad, readJson, str, HttpError, pwAllow, ownUpload } = h;
  if (!(await hasCursos(env))) {
    if (p === '/api/cursos' && m === 'GET') return json({ cursos: [], more: false, off: true, pode: user.role !== ROLE_EST });
    throw new HttpError(503, 'A aba Cursos ainda não está disponível. Tente de novo mais tarde.');
  }
  const now = Date.now(), adOn = await hasAnuncio(env), reg = adOn ? user.region : 0;
  if (p === '/api/cursos' && m === 'GET') {
    const mod = url.searchParams.get('m'), off = Math.max(0, Math.min(3000, Number(url.searchParams.get('o')) | 0));
    const where = ["c.estado = 'aprovado'", 'u.suspended = 0', 'NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ?1 AND b.blocked_id = c.user_id) OR (b.blocker_id = c.user_id AND b.blocked_id = ?1))'];
    const args = [user.id];
    if (MODS.includes(mod)) { where.push('c.modalidade = ?2'); args.push(mod); }
    const r = await env.DB.prepare(`SELECT ${COLS(now, reg)} ${FROM} WHERE ${where.join(' AND ')} ORDER BY dest DESC, c.updated_at DESC LIMIT ${POR_PAGINA + 1} OFFSET ${off}`).bind(...args).all();
    const l = r.results;
    let lista = l.slice(0, POR_PAGINA).map((x) => cursoOut(x, { dono: x.user_id === user.id }));
    /* curso turbinado (Plus): logo depois dos cursos com Destaque, por 24 horas, marcado "Em destaque". Só na 1ª página; os outros seguem na mesma ordem
       (quem tem Destaque continua antes de quem não tem). Ninguém some: o curso só sai da posição dele para ir ao topo. */
    if (!off && (await hasCursoTurbo(env))) {
      try {
        const tb = await env.DB.prepare(`SELECT ${COLS(now, reg)} ${FROM} WHERE c.turbo_ate > ?${args.length + 1} AND ${where.join(' AND ')} ORDER BY c.turbo_ate DESC LIMIT 1`).bind(...args, now).first(); /* idx_cursos_turbo */
        if (tb) {
          const sai = lista.findIndex((x) => x.id === tb.id);
          if (sai >= 0) lista.splice(sai, 1); /* se ele estava mais abaixo, a 1ª página só ganha um a mais: ninguém sai da lista */
          /* logo DEPOIS dos cursos com Destaque (quem pagou o Destaque continua na frente); se ele mesmo tem Destaque, fica no começo */
          let k = tb.dest ? 0 : lista.findIndex((x) => !x.destaque); if (k < 0) k = lista.length;
          lista.splice(k, 0, { ...cursoOut(tb, { dono: tb.user_id === user.id }), turbo: true });
        }
      } catch { /* destaque é opcional */ }
    }
    return json({ cursos: lista, more: l.length > POR_PAGINA, pode: user.role !== ROLE_EST });
  }
  const lm = p.match(/^\/api\/cursos\/loja\/([a-z0-9-]{1,80})$/);
  if (lm && m === 'GET') {
    /* loja do vendedor: os cursos aprovados dele (índice idx_cursos_user_estado; antes dele, idx_cursos_user) */
    const k = LOJA_RE.exec(lm[1]); const pre = k ? k[1] : (ID_RE.test(lm[1]) ? lm[1].slice(0, 8) : '');
    if (!pre) throw new HttpError(404, 'Loja não encontrada.');
    const u = await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.is_private, u.verified, u.role, ${VERDE('u')} AS verde, v.conferido_at, (COALESCE(v.destaque_ate, 0) > ?) AS dest FROM users u LEFT JOIN vendedores v ON v.user_id = u.id WHERE u.id >= ? AND u.id < ? AND u.suspended = 0 LIMIT 1`).bind(now, pre, pre + 'g').first();
    if (!u || u.role === ROLE_EST) throw new HttpError(404, 'Loja não encontrada.');
    if (await env.DB.prepare('SELECT 1 AS x FROM blocks WHERE (blocker_id = ?1 AND blocked_id = ?2) OR (blocker_id = ?2 AND blocked_id = ?1)').bind(user.id, u.id).first()) throw new HttpError(404, 'Loja não encontrada.');
    const r = await env.DB.prepare(`SELECT ${COLS(now, reg)} ${FROM} WHERE c.user_id = ? AND c.estado = 'aprovado' ORDER BY c.updated_at DESC LIMIT 60`).bind(u.id).all();
    return json({ vendedor: { id: u.id, name: u.name, ...(u.avatar && !u.is_private ? { avatar: u.avatar } : {}), verified: !!u.verified, ...(u.verde ? { verde: u.verde } : {}), conferido: !!u.conferido_at, destaque: !!u.dest, slug: lojaSlug(u) }, cursos: r.results.map((x) => cursoOut(x)) });
  }
  /* pausar e reativar o próprio curso (sai e volta da vitrine; nada é apagado). Curso retirado pelo UniRad o vendedor não reativa. */
  const pz = p.match(/^\/api\/cursos\/([0-9a-f-]{36})\/pausa$/);
  if (pz && m === 'POST') {
    const b = await readJson(req);
    const cur = await env.DB.prepare('SELECT id, user_id, estado FROM cursos WHERE id = ?').bind(pz[1]).first();
    if (!cur || cur.user_id !== user.id) throw new HttpError(404, 'Curso não encontrado.');
    const para = b.pausar ? 'pausado' : 'aprovado';
    if (b.pausar ? cur.estado !== 'aprovado' : cur.estado !== 'pausado') throw bad(b.pausar ? 'Só um curso aprovado pode ser pausado.' : 'Este curso não está pausado.');
    await env.DB.prepare('UPDATE cursos SET estado = ? WHERE id = ?').bind(para, cur.id).run(); /* updated_at fica: ao reativar volta para o mesmo lugar */
    return json({ ok: true, estado: para });
  }
  const sm = p.match(/^\/api\/cursos\/s\/([a-z0-9-]{1,80})$/);
  if (sm && m === 'GET') {
    const r = await env.DB.prepare(`SELECT ${COLS(now, reg)}, u.suspended ${FROM} WHERE c.slug = ?`).bind(sm[1]).first();
    const dono = !!r && (r.user_id === user.id || !!user.is_admin);
    if (!r || (!dono && (r.estado !== 'aprovado' || r.suspended))) throw new HttpError(404, 'Este curso não está disponível.');
    return json({ curso: cursoOut(r, { dono }) });
  }
  if (p === '/api/cursos' && m === 'POST') {
    if (user.role === ROLE_EST) throw new HttpError(403, 'Estudante não vende cursos. Divulgar curso é para quem tem CRTR.');
    const b = await readJson(req);
    /* código criado no celular: reenviar o mesmo curso (a resposta se perdeu) não cria outro. Uma leitura pela chave da tabela */
    const cid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(b.cid || '')) ? b.cid : null;
    const ja = cid && (await env.DB.prepare('SELECT user_id, slug, estado FROM cursos WHERE id = ?').bind(cid).first());
    if (ja && ja.user_id === user.id) return json({ ok: true, id: cid, slug: ja.slug, estado: ja.estado, dup: true }, 200);
    const c = limpa(b, { str, bad }), onde = adOn && b.onde != null ? ondeDe(b.onde, user.region, bad) : null;
    if (c.imagem) await ownUpload(env, user, c.imagem);
    if (!(await pwAllow(env, 'cu:' + user.id, 10, DAY))) throw new HttpError(429, 'Você já enviou 10 cursos hoje. Tente de novo amanhã.');
    const id = (!ja && cid) || crypto.randomUUID(), slug = await slugLivre(env, c.titulo);
    await env.DB.prepare('INSERT INTO cursos (id, slug, user_id, titulo, descricao, imagem, modalidade, preco, link, cidade, estado, cliques, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'analise\', 0, ?, ?)')
      .bind(id, slug, user.id, c.titulo, c.descricao, c.imagem, c.modalidade, c.preco, c.link, c.cidade, now, now).run();
    if (onde) await env.DB.prepare('UPDATE cursos SET destaque_onde = ? WHERE id = ?').bind(onde, id).run();
    return json({ ok: true, id, slug, estado: 'analise' }, 201);
  }
  const cm = p.match(/^\/api\/cursos\/([0-9a-f-]{36})\/clique$/);
  if (cm && m === 'POST') {
    /* um clique por pessoa por curso a cada 24 horas; o próprio vendedor não conta */
    const c = await env.DB.prepare("SELECT user_id FROM cursos WHERE id = ? AND estado = 'aprovado'").bind(cm[1]).first();
    if (!c || c.user_id === user.id) return json({ ok: true, contou: false });
    const r = await env.DB.prepare('INSERT INTO curso_cliques (curso_id, user_id, at) VALUES (?1, ?2, ?3) ON CONFLICT (curso_id, user_id) DO UPDATE SET at = excluded.at WHERE curso_cliques.at < ?3 - ' + DAY).bind(cm[1], user.id, now).run();
    const contou = !!(r.meta && r.meta.changes);
    if (contou) await env.DB.prepare('UPDATE cursos SET cliques = cliques + 1 WHERE id = ?').bind(cm[1]).run();
    return json({ ok: true, contou });
  }
  /* ---- painel do vendedor: Meus cursos (estado, motivo e cliques de cada um), editar e apagar ---- */
  if (p === '/api/cursos/meus' && m === 'GET') {
    const r = await env.DB.prepare(`SELECT ${COLS(now)} ${FROM} WHERE c.user_id = ? ORDER BY c.created_at DESC LIMIT 100`).bind(user.id).all();
    const v = await env.DB.prepare(`SELECT conferido_at, destaque_ate, gratis_usado${adOn ? ', botao_off' : ''} FROM vendedores WHERE user_id = ?`).bind(user.id).first(), od = new Map();
    if (adOn) for (const x of (await env.DB.prepare('SELECT id, destaque_onde FROM cursos WHERE user_id = ? AND destaque_onde IS NOT NULL').bind(user.id).all()).results) od.set(x.id, x.destaque_onde);
    const ativo = !!(v && v.destaque_ate > now);
    /* sem Destaque, o contador fica trancado: os cliques continuam somando, mas o número não vai para a tela */
    const tb = new Map();
    if (await hasCursoTurbo(env)) { try { for (const x of (await env.DB.prepare('SELECT id, turbo_ate FROM cursos WHERE user_id = ? AND turbo_ate IS NOT NULL').bind(user.id).all()).results) tb.set(x.id, x.turbo_ate); } catch { /* opcional */ } }
    const plus = !!(h.temPlano && h.temPlano(user, 'plus')), pr = await precoDestaque(env);
    /* o mês grátis já foi pedido? (só a tela Meus cursos pergunta, e só de quem ainda não usou o mês grátis).
       Pedido em aberto no Painel vale sempre; marcado como visto, vale por 30 dias e depois a pessoa pode pedir de novo.
       Lê os recados em aberto e os vistos nos últimos 30 dias (índice idx_feedback_time) */
    const pediu = url.searchParams.get('pedido') === '1' && !(v && v.gratis_usado)
      && !!(await env.DB.prepare('SELECT 1 AS x FROM feedback WHERE (done = 0 OR (done = 1 AND created_at > ?)) AND user_id = ? AND text = ? LIMIT 1').bind(now - MES, user.id, DEST_PEDIDO).first());
    /* renovação esperando a conferência do Pix (índice idx_pedidos_user); só de quem já usou o mês grátis */
    const pagando = !!(v && v.gratis_usado) && !!(await env.DB.prepare("SELECT 1 AS x FROM pedidos WHERE user_id = ? AND situacao = 'aguardando' AND produto = 'curso' LIMIT 1").bind(user.id).first().catch(() => null));
    return json({ pediu, ...(pagando ? { pagando } : {}), ...(r.results.some((x) => !CURSO_NAO.includes(x.estado)) ? {} : { semCurso: true }), plusAberto: !!(h.planoAberto && (await h.planoAberto(env, 'plus'))), plus, precoPlus: precoComPlus(pr), turboOk: await hasCursoTurbo(env), cursos: r.results.map((x) => { const o = cursoOut(x, { dono: true }); if (!ativo) delete o.cliques; if (tb.has(x.id)) o.turboAte = tb.get(x.id); if (od.has(x.id)) o.onde = od.get(x.id); return o; }), anuncio: adOn, vendedor: { ...(v && v.botao_off ? { botaoOff: true } : {}), conferido: !!(v && v.conferido_at), destaque: ativo ? v.destaque_ate : null, venceu: !ativo && v && v.destaque_ate ? v.destaque_ate : null, gratis: !(v && v.gratis_usado), loja: lojaSlug(user) }, preco: pr, pode: user.role !== ROLE_EST });
  }
  /* regiões do CRTR onde ainda não há ninguém (até 19 leituras, pelo índice de região), para avisar quem escolhe onde o anúncio aparece */
  if (p === '/api/cursos/regioes' && m === 'GET') {
    const r = await env.DB.prepare('WITH RECURSIVE r(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM r WHERE n < 19) SELECT n FROM r WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.region = r.n)').all();
    return json({ vazias: r.results.map((x) => x.n) });
  }
  const em = p.match(/^\/api\/cursos\/([0-9a-f-]{36})$/);
  if (em && (m === 'PUT' || m === 'DELETE')) {
    const cur = await env.DB.prepare('SELECT id, user_id, imagem, titulo, descricao, link, estado, updated_at FROM cursos WHERE id = ?').bind(em[1]).first();
    if (!cur || (cur.user_id !== user.id && !(m === 'DELETE' && user.is_admin))) throw new HttpError(404, 'Curso não encontrado.');
    if (m === 'DELETE') {
      await env.DB.batch([env.DB.prepare('DELETE FROM curso_cliques WHERE curso_id = ?').bind(cur.id), env.DB.prepare('DELETE FROM cursos WHERE id = ?').bind(cur.id)]);
      if (cur.imagem && h.soltaFoto) await h.soltaFoto(cur.imagem);
      return json({ ok: true });
    }
    if (user.role === ROLE_EST) throw new HttpError(403, 'Estudante não vende cursos. Divulgar curso é para quem tem CRTR.');
    const b = await readJson(req), c = limpa(b, { str, bad }), onde = adOn && b.onde != null ? ondeDe(b.onde, user.region, bad) : null; /* onde o Destaque aparece: muda na hora, sem nova análise */
    if (c.imagem && c.imagem !== cur.imagem) await ownUpload(env, user, c.imagem);
    /* volta para a análise só se mudar título, descrição ou link (ou se o curso ainda não estava aprovado ou pausado);
       preço, tipo, cidade e foto mudam sem nova análise. Curso retirado pelo UniRad volta para a análise. O link /curso/nome não muda. */
    const muda = c.titulo !== cur.titulo || c.descricao !== cur.descricao || c.link !== cur.link;
    const estado = !muda && (cur.estado === 'aprovado' || cur.estado === 'pausado') ? cur.estado : 'analise';
    await env.DB.prepare('UPDATE cursos SET titulo = ?, descricao = ?, imagem = ?, modalidade = ?, preco = ?, link = ?, cidade = ?, estado = ?, motivo = CASE WHEN ? = \'analise\' THEN NULL ELSE motivo END, updated_at = ? WHERE id = ?')
      .bind(c.titulo, c.descricao, c.imagem, c.modalidade, c.preco, c.link, c.cidade, estado, estado, estado === 'analise' ? now : cur.updated_at, cur.id).run();
    if (onde) await env.DB.prepare('UPDATE cursos SET destaque_onde = ? WHERE id = ?').bind(onde, cur.id).run();
    if (cur.imagem && cur.imagem !== c.imagem && h.soltaFoto) await h.soltaFoto(cur.imagem);
    return json({ ok: true, estado });
  }
  /* ---- painel do fundador ---- */
  if (p.startsWith('/api/cursos/admin') || /^\/api\/cursos\/[0-9a-f-]{36}\/decisao$/.test(p) || p.startsWith('/api/cursos/vendedor/')) {
    if (!user.is_admin) throw new HttpError(403, 'Só o fundador aprova cursos.');
    if (p === '/api/cursos/admin' && m === 'GET') {
      const fila = await env.DB.prepare(`SELECT ${COLS(now)} ${FROM} WHERE c.estado = 'analise' ORDER BY c.updated_at ASC LIMIT 50`).all();
      const todos = await env.DB.prepare(`SELECT c.id, c.slug, c.user_id, c.titulo, c.estado, c.cliques, u.name, u.avatar, u.verified, ${VERDE('u')} AS verde, v.conferido_at, v.destaque_ate, v.gratis_usado${adOn ? ', v.botao_off' : ''} ${FROM} ORDER BY c.created_at DESC LIMIT 1000`).all();
      const vend = new Map();
      for (const x of todos.results) {
        let a = vend.get(x.user_id);
        if (!a) vend.set(x.user_id, (a = { id: x.user_id, name: x.name, ...(x.avatar ? { avatar: x.avatar } : {}), verified: !!x.verified, ...(x.verde ? { verde: x.verde } : {}), conferido: !!x.conferido_at, destaque: x.destaque_ate > now ? x.destaque_ate : null, ate: x.destaque_ate || null, gratis: !x.gratis_usado, ...(adOn ? { botao: !x.botao_off } : {}), cliques: 0, cursos: [] }));
        a.cliques += x.cliques; a.cursos.push({ id: x.id, slug: x.slug, titulo: x.titulo, estado: x.estado, cliques: x.cliques });
      }
      /* Pedidos de Destaque: o mês grátis (recados) e as renovações por Pix (a mesma fila da aba Selos) */
      const gr = (await env.DB.prepare(`SELECT f.user_id, MIN(f.created_at) AS t, u.name, u.avatar, u.verified, ${VERDE('u')} AS verde, ${TEM_CURSO('f.user_id')} AS tem FROM feedback f JOIN users u ON u.id = f.user_id LEFT JOIN vendedores v ON v.user_id = f.user_id
        WHERE ${PEDIDOS('f.')} AND COALESCE(v.gratis_usado, 0) = 0 AND u.suspended = 0 GROUP BY f.user_id ORDER BY t LIMIT 50`).bind(now - MES, DEST_PEDIDO).all()).results;
      const px = (await env.DB.prepare(`SELECT p.id, p.user_id, p.centavos, p.pagador, p.criado_em AS t, u.name, u.avatar, u.verified, ${VERDE('u')} AS verde, v.destaque_ate FROM pedidos p JOIN users u ON u.id = p.user_id LEFT JOIN vendedores v ON v.user_id = p.user_id
        WHERE p.situacao = 'aguardando' AND p.produto = 'curso' ORDER BY p.criado_em LIMIT 50`).all().catch(() => ({ results: [] }))).results;
      const quem = (x) => ({ user: x.user_id, name: x.name, ...(x.avatar ? { avatar: x.avatar } : {}), verified: !!x.verified, ...(x.verde ? { verde: x.verde } : {}), t: x.t });
      const pedidos = [...px.map((x) => ({ ...quem(x), pix: x.id, centavos: x.centavos, pagador: x.pagador || '', ate: x.destaque_ate || null })), ...gr.map((x) => ({ ...quem(x), ...(x.tem ? {} : { semCurso: true }) }))];
      return json({ pedidos, fila: fila.results.map((x) => cursoOut(x, { dono: true })), vendedores: [...vend.values()].sort((a, b) => b.cliques - a.cliques || a.name.localeCompare(b.name)), preco: await precoDestaque(env) });
    }
    if (p === '/api/cursos/admin/preco' && m === 'PUT') {
      const b = await readJson(req);
      const c = precoDe(b.preco);
      if (c == null) { await env.DB.prepare("INSERT INTO config (k, v) VALUES (?, 'x') ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(CFG_PRECO).run(); return json({ ok: true, preco: null }); }
      if (Number.isNaN(c)) throw bad('Preço inválido. Exemplo: 29,90.');
      await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(CFG_PRECO, String(c)).run();
      return json({ ok: true, preco: c });
    }
    const dm = p.match(/^\/api\/cursos\/([0-9a-f-]{36})\/decisao$/);
    if (dm && m === 'POST') {
      const b = await readJson(req), estado = ESTADOS[b.acao], motivo = str(b.motivo, 200);
      if (!estado) throw bad('Escolha: aprovar, recusar ou pedir correção.');
      if (estado !== 'aprovado' && estado !== 'retirado' && motivo.length < 3) throw bad(estado === 'recusado' ? 'Escreva o motivo da recusa.' : 'Escreva o que precisa corrigir.');
      const cur = await env.DB.prepare('SELECT id, user_id, titulo, slug FROM cursos WHERE id = ?').bind(dm[1]).first();
      if (!cur) throw new HttpError(404, 'Curso não encontrado.');
      await env.DB.prepare('UPDATE cursos SET estado = ?, motivo = ?, updated_at = ? WHERE id = ?').bind(estado, estado === 'aprovado' ? null : motivo || null, now, cur.id).run();
      const t = `“${cur.titulo.slice(0, 60)}”`;
      await notify(env, { to: cur.user_id, type: 'notice', snippet: estado === 'aprovado' ? `Seu curso ${t} foi aprovado e já aparece na aba Cursos.` : estado === 'retirado' ? `Seu curso ${t} foi tirado da vitrine pelo UniRad${motivo ? '. Motivo: ' + motivo : ''}. Ele continua em Meus cursos; se editar, volta para a análise.` : estado === 'recusado' ? `Seu curso ${t} não foi aprovado. Motivo: ${motivo}` : `Seu curso ${t} precisa de uma correção: ${motivo}. Corrija na aba Cursos, em Meus cursos.` }).catch(() => {});
      return json({ ok: true, estado });
    }
    const vm = p.match(/^\/api\/cursos\/vendedor\/([0-9a-f-]{36})$/);
    if (vm && m === 'POST') {
      const b = await readJson(req), uid = vm[1];
      const u = await env.DB.prepare('SELECT id, role FROM users WHERE id = ?').bind(uid).first();
      if (!u) throw new HttpError(404, 'Pessoa não encontrada.');
      if (u.role === ROLE_EST) throw bad('Estudante não vende cursos.');
      const v = (await env.DB.prepare('SELECT conferido_at, destaque_ate, gratis_usado FROM vendedores WHERE user_id = ?').bind(uid).first()) || { conferido_at: null, destaque_ate: null, gratis_usado: 0 };
      if (typeof b.conferido === 'boolean') {
        v.conferido_at = b.conferido ? now : null;
        if (b.conferido) await notify(env, { to: uid, type: 'notice', snippet: 'Você ganhou o selo Vendedor conferido. Ele aparece nos seus cursos da aba Cursos.' }).catch(() => {});
      }
      let gratis = false;
      const fechaPedido = (tx) => env.DB.prepare(`UPDATE feedback SET done = 1, text = ? WHERE ${PEDIDOS()} AND user_id = ?`).bind(tx, now - MES, DEST_PEDIDO, uid).run();
      /* Recusar o pedido do mês grátis: a pessoa recebe o motivo e pode pedir de novo na hora */
      if (b.destaque === 'recusar') {
        const motivo = str(b.motivo, 140); if (motivo.length < 3) throw bad('Escreva o motivo, em poucas palavras.');
        const f = await fechaPedido(`Pedido de Destaque recusado: ${motivo}`); if (!(f.meta && f.meta.changes)) throw new HttpError(409, 'Este pedido já foi resolvido.');
        await notify(env, { to: uid, type: 'notice', snippet: `Seu pedido do plano Destaque não foi aceito: ${motivo}. Você pode pedir de novo em Cursos, Meus cursos.` }).catch(() => {});
        return json({ ok: true });
      }
      if (b.destaque === 'ativar') {
        /* ate: o vencimento que o Painel mostrava. Se já mudou, este mês já foi dado (tentar de novo não dá dois meses) */
        if (b.ate !== undefined && v.destaque_ate > now && v.destaque_ate !== b.ate) return json({ ok: true, conferido: !!v.conferido_at, destaque: v.destaque_ate, gratis: false, dup: true });
        if (!(await temCurso(env, uid))) throw new HttpError(409, 'Esta pessoa ainda não tem curso cadastrado.');
        if (await env.DB.prepare("SELECT 1 AS x FROM pedidos WHERE user_id = ? AND situacao = 'aguardando' AND produto = 'curso' LIMIT 1").bind(uid).first().catch(() => null)) throw new HttpError(409, 'Esta pessoa tem um Pix para conferir. Resolva em "Pedidos de Destaque", no alto desta aba.');
        await fechaPedido(DEST_PEDIDO);
        /* 1 mês a partir de hoje (ou do fim do Destaque que ainda está valendo); o primeiro é o mês grátis do vendedor novo */
        gratis = !v.gratis_usado; v.destaque_ate = Math.max(now, v.destaque_ate || 0) + MES; v.gratis_usado = 1;
        await notify(env, { to: uid, type: 'notice', snippet: `Seus cursos estão em Destaque${gratis ? ' (1 mês grátis)' : ''}: aparecem primeiro na aba Cursos.` }).catch(() => {});
      } else if (b.destaque === 'tirar') v.destaque_ate = null;
      else if (b.destaque === 'lembrar') { await notify(env, { to: uid, type: 'destlemb', snippet: DEST_AVISO.destlemb, go: 'meuscursos' }).catch(() => {}); return json({ ok: true, lembrado: true }); }
      await env.DB.prepare('INSERT INTO vendedores (user_id, conferido_at, destaque_ate, gratis_usado) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET conferido_at = excluded.conferido_at, destaque_ate = excluded.destaque_ate, gratis_usado = excluded.gratis_usado')
        .bind(uid, v.conferido_at, v.destaque_ate, v.gratis_usado ? 1 : 0).run();
      if (adOn && typeof b.botao === 'boolean') await env.DB.prepare('UPDATE vendedores SET botao_off = ? WHERE user_id = ?').bind(b.botao ? 0 : 1, uid).run(); /* botão de venda no status */
      return json({ ok: true, conferido: !!v.conferido_at, destaque: v.destaque_ate && v.destaque_ate > now ? v.destaque_ate : null, gratis });
    }
    throw new HttpError(404, 'Não encontrado.');
  }
  if (ID_RE.test(p.split('/')[3] || '')) throw new HttpError(404, 'Não encontrado.');
  return null;
}
