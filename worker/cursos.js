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
     clique daquela pessoa naquele curso, mais 1 gravação que soma no curso. Vários toques no mesmo dia: só a primeira. */
import { VERDE } from './selo.js';

const DAY = 86400000;
export const MODS = ['online', 'presencial', 'ebook'];
const ID_RE = /^[0-9a-f-]{36}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEY_RE = /^[0-9a-f-]{36}(_\d{2,5}x\d{2,5})?\.(jpg|png|webp)$/;
const ROLE_EST = 'Estudante de Radiologia';
const POR_PAGINA = 30;

let cursosCols = false;
/* a migração 0047 já foi aplicada? Antes dela, a vitrine mostra "em breve" e nada é gravado. */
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

const COLS = (now) => `c.id, c.slug, c.user_id, c.titulo, c.descricao, c.imagem, c.modalidade, c.preco, c.link, c.cidade, c.estado, c.motivo, c.cliques, c.created_at, c.updated_at,
  u.name, u.avatar, u.is_private, u.verified, ${VERDE('u')} AS verde, v.conferido_at, (COALESCE(v.destaque_ate, 0) > ${Number(now)}) AS dest`;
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
  const now = Date.now();
  if (p === '/api/cursos' && m === 'GET') {
    const mod = url.searchParams.get('m'), off = Math.max(0, Math.min(3000, Number(url.searchParams.get('o')) | 0));
    const where = ["c.estado = 'aprovado'", 'u.suspended = 0', 'NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ?1 AND b.blocked_id = c.user_id) OR (b.blocker_id = c.user_id AND b.blocked_id = ?1))'];
    const args = [user.id];
    if (MODS.includes(mod)) { where.push('c.modalidade = ?2'); args.push(mod); }
    const r = await env.DB.prepare(`SELECT ${COLS(now)} ${FROM} WHERE ${where.join(' AND ')} ORDER BY dest DESC, c.updated_at DESC LIMIT ${POR_PAGINA + 1} OFFSET ${off}`).bind(...args).all();
    const l = r.results;
    return json({ cursos: l.slice(0, POR_PAGINA).map((x) => cursoOut(x, { dono: x.user_id === user.id })), more: l.length > POR_PAGINA, pode: user.role !== ROLE_EST });
  }
  const sm = p.match(/^\/api\/cursos\/s\/([a-z0-9-]{1,80})$/);
  if (sm && m === 'GET') {
    const r = await env.DB.prepare(`SELECT ${COLS(now)}, u.suspended ${FROM} WHERE c.slug = ?`).bind(sm[1]).first();
    const dono = !!r && (r.user_id === user.id || !!user.is_admin);
    if (!r || (!dono && (r.estado !== 'aprovado' || r.suspended))) throw new HttpError(404, 'Este curso não está disponível.');
    return json({ curso: cursoOut(r, { dono }) });
  }
  if (p === '/api/cursos' && m === 'POST') {
    if (user.role === ROLE_EST) throw new HttpError(403, 'Estudante não vende cursos. Divulgar curso é para quem tem CRTR.');
    const b = await readJson(req);
    const c = limpa(b, { str, bad });
    if (c.imagem) await ownUpload(env, user, c.imagem);
    if (!(await pwAllow(env, 'cu:' + user.id, 10, DAY))) throw new HttpError(429, 'Você já enviou 10 cursos hoje. Tente de novo amanhã.');
    const id = crypto.randomUUID(), slug = await slugLivre(env, c.titulo);
    await env.DB.prepare('INSERT INTO cursos (id, slug, user_id, titulo, descricao, imagem, modalidade, preco, link, cidade, estado, cliques, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'analise\', 0, ?, ?)')
      .bind(id, slug, user.id, c.titulo, c.descricao, c.imagem, c.modalidade, c.preco, c.link, c.cidade, now, now).run();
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
  if (ID_RE.test(p.split('/')[3] || '')) throw new HttpError(404, 'Não encontrado.');
  return null;
}
