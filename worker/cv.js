/* Plano Plus: currículo digital (unirad.app.br/cv/NOME) e o contador de visitas.
   O membro escolhe o que fica público: foto, região, bio e cada linha de formação (Capacitações) e de local de trabalho
   (Experiências e o local atual). Nome e função sempre aparecem (é um currículo). Nada que não foi marcado sai do app.
   A página só abre enquanto a pessoa tem o Plus (ou o Fundador); vencido, o link mostra "indisponível" e nada é apagado.
   O contador soma cada abertura do link por outra pessoa (com ou sem conta). A prévia do WhatsApp não conta
   (ela só lê o HTML, sem os dados). Só o dono vê o número.
   Custo no D1: abrir o currículo = 2 leituras (currículo pelo índice idx_curriculos_slug e a pessoa pela chave) e
   1 gravação (visitas + 1); salvar = 2 leituras e 1 gravação; a tela do dono = 2 leituras. */
import { temPlano } from './selo.js';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const KEY_RE = /^[0-9a-f-]{36}(_\d{2,5}x\d{2,5})?\.(jpg|png|webp)$/;
const MAX_ITENS = 30;

let cvCols = false;
/* a migração 0048 já foi aplicada? Antes dela, o Plus continua fechado ("Em breve"). */
export async function hasCv(env) {
  if (!cvCols) { try { await env.DB.prepare('SELECT user_id, slug, mostrar, visitas FROM curriculos LIMIT 0').all(); cvCols = true; } catch { /* sem a migração */ } }
  return cvCols;
}
export const linhas = (t) => String(t || '').split('\n').map((s) => s.replace(/^[-•*\s]+/, '').trim()).filter(Boolean);
const slugDe = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'curriculo';
function lerMostrar(v) {
  let m = {}; try { m = JSON.parse(v || '{}') || {}; } catch { /* vazio */ }
  const arr = (x) => (Array.isArray(x) ? x.map((s) => String(s).slice(0, 200)).slice(0, MAX_ITENS) : []);
  return { a: !!m.a, r: !!m.r, b: !!m.b, w: !!m.w, f: arr(m.f), t: arr(m.t) };
}
const COLS = 'u.id, u.name, u.role, u.region, u.bio, u.trainings, u.experience, u.workplace, u.avatar, u.verified, u.suspended, u.selo_ate, u.selo_plano, u.cortesia';
/* o que a página pública mostra: só o que foi marcado. A linha precisa existir hoje no perfil (editou ou apagou: sai). */
function cvOut(u, c) {
  const m = lerMostrar(c.mostrar), F = linhas(u.trainings), T = linhas(u.experience);
  return {
    slug: c.slug, nome: u.name, funcao: u.role,
    ...(m.r ? { regiao: u.region } : {}), ...(m.b && u.bio ? { bio: u.bio } : {}),
    foto: !!(m.a && u.avatar && KEY_RE.test(u.avatar)),
    formacao: F.filter((x) => m.f.includes(x)),
    locais: [...(m.w && u.workplace ? [u.workplace] : []), ...T.filter((x) => m.t.includes(x))]
  };
}
/* currículo aberto pelo link: só se a pessoa ainda tem o Plus (o selo verde vem da mesma regra) */
async function cvPorSlug(env, slug) {
  if (!SLUG_RE.test(String(slug)) || !(await hasCv(env))) return null;
  const r = await env.DB.prepare(`SELECT c.user_id, c.slug, c.mostrar, ${COLS} FROM curriculos c JOIN users u ON u.id = c.user_id WHERE c.slug = ?`).bind(slug).first();
  if (!r || r.suspended || !r.verified || !temPlano(r, 'plus')) return null;
  return r;
}
const conta = (env, uid) => env.DB.prepare('UPDATE curriculos SET visitas = visitas + 1 WHERE user_id = ?').bind(uid).run();

/* página /cv/NOME e a foto /cv/NOME/foto (só se a foto foi marcada) */
export async function cvPublico(env, slug, { contar = false, quem = null } = {}) {
  const r = await cvPorSlug(env, slug);
  if (!r) return null;
  if (contar && quem !== r.user_id) await conta(env, r.user_id).catch(() => {});
  return cvOut(r, r);
}
export async function cvFoto(env, slug) {
  const r = await cvPorSlug(env, slug);
  if (!r || !lerMostrar(r.mostrar).a || !r.avatar || !KEY_RE.test(r.avatar)) return new Response('Não encontrado', { status: 404 });
  const obj = await env.PHOTOS.get(r.avatar);
  if (!obj) return new Response('Não encontrado', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'image/jpeg', 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' } });
}

/* rotas com conta: a tela do dono (Perfil › Currículo digital) e abrir o currículo de outra pessoa */
export async function cvApi(req, env, user, p, m, h) {
  if (!p.startsWith('/api/cv')) return null;
  const { json, bad, readJson, HttpError } = h;
  if (!(await hasCv(env))) throw new HttpError(409, 'O currículo digital chega em breve.');
  const sm = p.match(/^\/api\/cv\/s\/([a-z0-9-]{1,60})$/);
  if (sm && m === 'GET') {
    const cv = await cvPublico(env, sm[1], { contar: true, quem: user.id });
    if (!cv) throw new HttpError(404, 'Este currículo não está disponível.');
    return json({ cv });
  }
  if (p !== '/api/cv/meu') return null;
  const u = await env.DB.prepare(`SELECT ${COLS} FROM users u WHERE u.id = ?`).bind(user.id).first();
  const plus = temPlano(u, 'plus');
  let c = await env.DB.prepare('SELECT slug, mostrar, visitas FROM curriculos WHERE user_id = ?').bind(user.id).first();
  if (m === 'PUT') {
    if (!plus) throw new HttpError(403, 'O currículo digital é um benefício do plano Plus.');
    const b = await readJson(req), x = b.mostrar || {};
    const F = linhas(u.trainings), T = linhas(u.experience);
    const mostrar = JSON.stringify({ a: !!x.a, r: !!x.r, b: !!x.b, w: !!x.w, f: (Array.isArray(x.f) ? x.f : []).map(String).filter((s) => F.includes(s)).slice(0, MAX_ITENS), t: (Array.isArray(x.t) ? x.t : []).map(String).filter((s) => T.includes(s)).slice(0, MAX_ITENS) });
    const now = Date.now();
    if (c) await env.DB.prepare('UPDATE curriculos SET mostrar = ?, atualizado_em = ? WHERE user_id = ?').bind(mostrar, now, user.id).run();
    else {
      /* link pelo nome (como o dos cursos); nome repetido ganha -2, -3... e não muda depois */
      const base = slugDe(u.name);
      const usados = await env.DB.prepare("SELECT slug FROM curriculos WHERE slug = ? OR slug LIKE ? ESCAPE '\\'").bind(base, base.replace(/[\\%_]/g, (k) => '\\' + k) + '-%').all();
      const tem = new Set(usados.results.map((r) => r.slug));
      let slug = base; for (let i = 2; tem.has(slug); i++) slug = `${base}-${i}`;
      await env.DB.prepare('INSERT INTO curriculos (user_id, slug, mostrar, visitas, criado_em, atualizado_em) VALUES (?, ?, ?, 0, ?, ?)').bind(user.id, slug, mostrar, now, now).run();
      c = { slug, mostrar, visitas: 0 };
    }
    c.mostrar = mostrar;
  } else if (m !== 'GET') return null;
  return json({
    plus, slug: c ? c.slug : null, visitas: c ? c.visitas : 0, mostrar: lerMostrar(c ? c.mostrar : '{}'),
    opcoes: { foto: !!u.avatar, regiao: u.region, bio: u.bio || '', local: u.workplace || '', formacao: linhas(u.trainings), locais: linhas(u.experience) },
    ...(c ? { cv: cvOut(u, c) } : {})
  });
}
