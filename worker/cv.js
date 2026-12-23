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
/* migração 0057: resumo curto, chave "Disponível para o mercado" e os pedidos de contato ("Tenho interesse").
   Sem ela, o currículo continua como antes (sem resumo, sem o botão). */
let cv2 = false;
export async function hasCv2(env) {
  if (!cv2) { try { await env.DB.prepare('SELECT resumo, disponivel FROM curriculos LIMIT 0').all(); await env.DB.prepare('SELECT id FROM cv_interesses LIMIT 0').all(); cv2 = true; } catch { /* sem a 0057 */ } }
  return cv2;
}
const RES_MAX = 300, MSG_MAX = 300;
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
    /* só o selo: o número do CRTR, e-mail e telefone nunca saem */
    ...(u.verified ? { verificado: String(u.role || '').startsWith('Tecnólogo') ? 'Tecnólogo verificado' : 'Técnico verificado' } : {}),
    ...(c.resumo ? { resumo: String(c.resumo) } : {}), disponivel: !!c.disponivel,
    ...(m.r ? { regiao: u.region } : {}), ...(m.b && u.bio ? { bio: u.bio } : {}),
    foto: !!(m.a && u.avatar && KEY_RE.test(u.avatar)),
    formacao: F.filter((x) => m.f.includes(x)),
    locais: [...(m.w && u.workplace ? [u.workplace] : []), ...T.filter((x) => m.t.includes(x))]
  };
}
/* currículo aberto pelo link: só se a pessoa ainda tem o Plus (o selo verde vem da mesma regra) */
async function cvPorSlug(env, slug) {
  if (!SLUG_RE.test(String(slug)) || !(await hasCv(env))) return null;
  const r = await env.DB.prepare(`SELECT c.user_id, c.slug, c.mostrar${(await hasCv2(env)) ? ', c.resumo, c.disponivel' : ''}, ${COLS} FROM curriculos c JOIN users u ON u.id = c.user_id WHERE c.slug = ?`).bind(slug).first();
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
  const im = p.match(/^\/api\/cv\/s\/([a-z0-9-]{1,60})\/interesse$/);
  if (im && m === 'POST') return await interesse(req, env, im[1], user, h);
  const pm = p.match(/^\/api\/cv\/pedidos(?:\/([0-9a-f-]{36}))?$/);
  if (pm) return await pedidos(req, env, user, pm[1] || '', m, h);
  if (sm && m === 'GET') {
    const cv = await cvPublico(env, sm[1], { contar: true, quem: user.id });
    if (!cv) throw new HttpError(404, 'Este currículo não está disponível.');
    return json({ cv });
  }
  if (p !== '/api/cv/meu') return null;
  const u = await env.DB.prepare(`SELECT ${COLS} FROM users u WHERE u.id = ?`).bind(user.id).first();
  const plus = temPlano(u, 'plus');
  const v2 = await hasCv2(env);
  let c = await env.DB.prepare(`SELECT slug, mostrar, visitas${v2 ? ', resumo, disponivel' : ''} FROM curriculos WHERE user_id = ?`).bind(user.id).first();
  if (m === 'PUT') {
    if (!plus) throw new HttpError(403, 'O currículo digital é um benefício do plano Plus.');
    const b = await readJson(req), x = b.mostrar || {};
    const F = linhas(u.trainings), T = linhas(u.experience);
    const mostrar = JSON.stringify({ a: !!x.a, r: !!x.r, b: !!x.b, w: !!x.w, f: (Array.isArray(x.f) ? x.f : []).map(String).filter((s) => F.includes(s)).slice(0, MAX_ITENS), t: (Array.isArray(x.t) ? x.t : []).map(String).filter((s) => T.includes(s)).slice(0, MAX_ITENS) });
    const now = Date.now();
    const resumo = String(b.resumo || '').replace(/\s+\n/g, '\n').trim().slice(0, RES_MAX), disp = b.disponivel === true ? 1 : 0;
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
    if (v2) { await env.DB.prepare('UPDATE curriculos SET resumo = ?, disponivel = ? WHERE user_id = ?').bind(resumo || null, disp, user.id).run(); c.resumo = resumo; c.disponivel = disp; }
    c.mostrar = mostrar;
  } else if (m !== 'GET') return null;
  return json({
    /* ainda sem currículo: já vem tudo marcado (preenchido sozinho com o perfil); "Disponível" começa desligado */
    plus, slug: c ? c.slug : null, visitas: c ? c.visitas : 0, mostrar: c ? lerMostrar(c.mostrar) : { a: !!u.avatar, r: true, b: !!u.bio, w: !!u.workplace, f: linhas(u.trainings), t: linhas(u.experience) },
    v2, resumo: (c && c.resumo) || '', disponivel: !!(c && c.disponivel),
    opcoes: { foto: !!u.avatar, regiao: u.region, bio: u.bio || '', local: u.workplace || '', formacao: linhas(u.trainings), locais: linhas(u.experience) },
    ...(c ? { cv: cvOut(u, c) } : {})
  });
}

/* ---------- "Tenho interesse" (migração 0057) ----------
   Com conta: vira pedido de contato com o nome da pessoa. Sem conta: nome, um contato e a mensagem.
   Limite contra spam (pw_log): sem conta, 3 por hora e 6 por dia por aparelho/rede (IP com hash); com conta, 5 por hora;
   cada currículo recebe no máximo 10 por hora. O dono recebe aviso no sino (e no celular) e decide.
   Nada do dono sai sem ele aprovar: "Liberar meu contato" envia só o que ele digitar, e só para quem tem conta. */
async function interesse(req, env, slug, user, h) {
  const { json, bad, readJson, HttpError, pwAllow, notify, ipHash } = h;
  if (!(await hasCv2(env))) throw new HttpError(409, 'Este recurso chega em breve.');
  const r = await cvPorSlug(env, slug);
  if (!r || !r.disponivel) throw new HttpError(404, 'Este currículo não está recebendo mensagens.');
  if (user && user.id === r.user_id) throw bad('Este é o seu currículo.');
  const b = await readJson(req);
  const msg = String(b.msg || '').replace(/\s+/g, ' ').trim().slice(0, MSG_MAX);
  if (msg.length < 5) throw bad('Escreva uma mensagem curta.');
  let nome = null, contato = null;
  if (!user) {
    nome = String(b.nome || '').replace(/\s+/g, ' ').trim().slice(0, 60); contato = String(b.contato || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (nome.length < 2 || contato.length < 5) throw bad('Preencha seu nome e um contato.');
    const ip = await ipHash(req);
    if (!(await pwAllow(env, 'cvi:ip:' + ip, 3, 3600000)) || !(await pwAllow(env, 'cvi:ipd:' + ip, 6, 86400000))) throw new HttpError(429, 'Muitas mensagens em pouco tempo. Tente de novo mais tarde.');
  } else if (!(await pwAllow(env, 'cvi:u:' + user.id, 5, 3600000))) throw new HttpError(429, 'Muitas mensagens em pouco tempo. Tente de novo mais tarde.');
  if (!(await pwAllow(env, 'cvi:cv:' + r.user_id, 10, 3600000))) throw new HttpError(429, 'Este currículo recebeu muitas mensagens agora. Tente mais tarde.');
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO cv_interesses (id, dono_id, de_user_id, nome, contato, msg, situacao, criado_em) VALUES (?, ?, ?, ?, ?, ?, 0, ?)')
    .bind(id, r.user_id, user ? user.id : null, nome, contato, msg, Date.now()).run();
  await notify(env, { to: r.user_id, type: 'cvint', ref: id, snippet: msg, ...(user ? { actorId: user.id, actorName: user.name } : {}) });
  return json({ ok: true, nome: r.name }, 201);
}
/* pedidos de contato: só o dono vê e decide (situação 0 novo, 1 contato liberado, 2 respondeu sem liberar, 3 recusou) */
async function pedidos(req, env, user, id, m, h) {
  const { json, bad, readJson, HttpError, notify } = h;
  if (!(await hasCv2(env))) throw new HttpError(409, 'Este recurso chega em breve.');
  const out = (x) => ({ id: x.id, comConta: !!x.de_user_id, de: x.de_user_id || null, nome: x.de_user_id ? x.dname || 'Profissional' : x.nome, avatar: x.de_user_id ? x.davatar || null : null, contato: x.de_user_id ? null : x.contato, msg: x.msg, situacao: x.situacao, t: x.criado_em });
  const SEL = 'SELECT i.*, u.name AS dname, u.avatar AS davatar FROM cv_interesses i LEFT JOIN users u ON u.id = i.de_user_id';
  if (!id && m === 'GET') {
    const r = await env.DB.prepare(SEL + ' WHERE i.dono_id = ? ORDER BY i.criado_em DESC LIMIT 50').bind(user.id).all();
    return json({ pedidos: r.results.map(out) });
  }
  const x = id ? await env.DB.prepare(SEL + ' WHERE i.id = ? AND i.dono_id = ?').bind(id, user.id).first() : null;
  if (!x) throw new HttpError(404, 'Pedido não encontrado.');
  if (m === 'GET') return json({ pedido: out(x) });
  if (m !== 'POST') return null;
  const b = await readJson(req), acao = String(b.acao || '');
  if (acao === 'liberar') {
    if (!x.de_user_id) throw bad('Quem escreveu não tem conta: use o contato que a pessoa deixou.');
    const contato = String(b.contato || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (contato.length < 5) throw bad('Escreva o contato que você quer enviar.');
    await env.DB.prepare('UPDATE cv_interesses SET situacao = 1 WHERE id = ?').bind(id).run();
    await notify(env, { to: x.de_user_id, type: 'cvlib', ref: id, snippet: contato, actorId: user.id, actorName: user.name });
  } else if (acao === 'responder') await env.DB.prepare('UPDATE cv_interesses SET situacao = 2 WHERE id = ?').bind(id).run();
  else if (acao === 'recusar') await env.DB.prepare('UPDATE cv_interesses SET situacao = 3 WHERE id = ?').bind(id).run();
  else throw bad('Ação inválida.');
  return json({ ok: true });
}
export async function cvInteressePub(req, env, slug, h) { return interesse(req, env, slug, null, h); }
