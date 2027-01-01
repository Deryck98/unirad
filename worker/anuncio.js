/* Status para quem vende: botão de venda, etiqueta "Patrocinado" e onde o anúncio aparece.
   - Só para quem tem o plano Destaque dos cursos ativo (vendedores.destaque_ate). O plano é conferido ao publicar E toda vez
     que o status é entregue: venceu, o botão, a etiqueta e o alcance extra somem na hora, sem gravar nada.
   - Fileira: quem a pessoa segue nunca some; além deles, até 5 anunciantes por vez, girando (não visto primeiro; depois quem
     apareceu menos). A contagem é por amostra (1 em cada 20 aberturas, valendo 20) e só quando há mais anunciantes que vagas.
   Custo no D1: ao abrir a fileira, 1 consulta que lê só os anúncios no ar (idx_stories_anuncio) e, para cada um, o vendedor,
   a pessoa, se segue, se bloqueou e se já viu, sempre pela chave. Toque no botão: 1 gravação por pessoa por status. */
import { regHoje } from './regioes.js';
import { VENDA_TEXTOS, VENDA_REGIOES_MAX, linkCurto, zapVenda, zapLink } from '../limites.js';
export const VAGAS = 5;
const AMOSTRA = 20, DEN_MAX = 3;
const ID = /^[0-9a-f-]{36}$/;

let pronto = false;
export async function hasAnuncio(env) {
  if (!pronto) { try { await env.DB.batch([env.DB.prepare('SELECT anuncio_onde, anuncio_mostras FROM stories LIMIT 0'), env.DB.prepare('SELECT toque FROM story_views LIMIT 0'), env.DB.prepare('SELECT destaque_onde FROM cursos LIMIT 0'), env.DB.prepare('SELECT botao_off FROM vendedores LIMIT 0'), env.DB.prepare('SELECT 1 FROM story_botao_den LIMIT 0')]); pronto = true; } catch { /* migração 0065 ainda não aplicada */ } }
  return pronto;
}
/* anúncio valendo agora (s = stories) */
export const AD_OK = (now) => `(s.anuncio_onde IS NOT NULL AND (s.user_id = 'unirad' OR EXISTS (SELECT 1 FROM vendedores vd WHERE vd.user_id = s.user_id AND vd.destaque_ate > ${Number(now)} AND vd.botao_off = 0)))`; /* a conta oficial não tem plano: o status dela só é anúncio com um produto da Loja aprovado */

/* onde aparece: 'br', 'meu' ou lista de regiões do CRTR -> texto guardado no banco */
export function ondeDe(v, region, bad) {
  if (v === 'br') return 'BR';
  if (v === 'meu') return `,${Number(region)},`;
  const l = Array.isArray(v) ? [...new Set(v.map((x) => regHoje(Number(x))))] : [];
  if (!l.length || l.some((r) => !Number.isInteger(r) || r < 1 || r > 19)) throw bad('Escolha onde o anúncio aparece.');
  if (l.length > VENDA_REGIOES_MAX) throw bad(`Escolha no máximo ${VENDA_REGIOES_MAX} regiões.`);
  return `,${l.join(',')},`;
}
export const valeEm = (onde, region) => onde === 'BR' || String(onde || '').includes(`,${Number(region)},`);

/* confere o botão pedido no editor; devolve { item, onde } para guardar no status */
export async function vendaDoStatus(env, user, b, { bad, HttpError, linkSeguro, anon, oficial, foto }) {
  if (!(await hasAnuncio(env))) throw new HttpError(409, 'O botão de venda chega em breve.');
  if (anon) throw bad('O botão de venda não vai em status anônimo.');
  if (oficial || !foto) throw bad('O botão de venda vai só em status seu, de foto ou vídeo.');
  const v = await env.DB.prepare('SELECT destaque_ate, botao_off FROM vendedores WHERE user_id = ?').bind(user.id).first();
  if (!v || !(v.destaque_ate > Date.now())) throw new HttpError(403, 'O botão de venda é de quem tem o plano Destaque dos cursos.');
  if (v.botao_off) throw new HttpError(403, 'Seu botão de venda foi desligado pelo UniRad.');
  const t = VENDA_TEXTOS.indexOf(b.t), d = b.d;
  if (t < 0) throw bad('Escolha o texto do botão.');
  if (t === VENDA_TEXTOS.length - 1 && d !== 'zap') throw bad('Este texto leva só para o WhatsApp.');
  let item;
  if (d === 'curso') {
    const c = ID.test(String(b.c)) ? await env.DB.prepare("SELECT slug FROM cursos WHERE id = ? AND user_id = ? AND estado = 'aprovado'").bind(b.c, user.id).first() : null;
    if (!c) throw bad('Escolha um curso seu que já esteja na vitrine.');
    item = { k: 'venda', t, d, c: c.slug };
  } else if (d === 'zap') {
    const n = zapVenda(b.u); if (!n) throw bad('Número inválido');
    item = { k: 'venda', t, d, u: 'https://wa.me/' + n };
  } else if (d === 'link') {
    const u = linkSeguro(b.u); if (!u) throw bad('O link precisa começar com https://');
    if (linkCurto(u)) throw bad('Link encurtado não vai no botão. Cole o endereço completo.');
    item = { k: 'venda', t, d, u };
  } else throw bad('Escolha para onde o botão leva.');
  return { item, onde: ondeDe(b.onde, user.region, bad) };
}
const itemDe = (stickers) => { if (!stickers || !stickers.includes('"venda"')) return null; try { return (JSON.parse(stickers).items || []).find((x) => x.k === 'venda') || null; } catch { return null; } };
/* o botão que vai para a tela: só quando o anúncio está valendo (r.adok) */
export function vendaOut(r) {
  if (!r.adok && r.meu && !r.anon && r.aonde === null) { const e = itemDe(r.stickers); return e && e.o ? { vendaEspera: true } : {}; } /* só o dono sabe que o endereço espera conferência */
  const x = r.adok && !r.anon ? itemDe(r.stickers) : null; if (!x) return {};
  /* q: por que a pessoa está vendo ("Por que estou vendo este anúncio?"); a: o anúncio, para ocultar */
  const pq = r.meu ? {} : { q: r.aonde === 'BR' ? 'br' : valeEm(r.aonde, r.minhaReg) ? 'reg' : 'seg', ...(x.a ? { a: x.a } : {}) };
  if (x.d === 'loja') return { venda: { t: 'Ver na Loja', d: 'loja', p: x.p, ...pq } };
  return { venda: { ...pq, t: VENDA_TEXTOS[x.t] || VENDA_TEXTOS[0], d: x.d, ...(x.d === 'curso' ? { c: x.c } : { u: x.d === 'zap' ? zapLink(x.u) : x.u }) } };
}

/* anunciantes que aparecem agora para esta pessoa, fora os que ela segue: Set com os ids dos status */
export async function anunciosDaVez(env, user, ctx, desde, noblk) {
  const now = Date.now();
  const r = await env.DB.prepare(`SELECT s.id, s.user_id, s.anuncio_onde AS onde, s.anuncio_mostras AS n,
      EXISTS (SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?) AS visto,
      EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.followee_id = s.user_id AND f.status = 'ok') AS segue, u.is_private AS priv
    FROM stories s JOIN vendedores vd ON vd.user_id = s.user_id JOIN users u ON u.id = s.user_id
    WHERE s.anuncio_onde IS NOT NULL AND s.created_at > ? AND s.user_id <> ? AND s.anon = 0 AND vd.destaque_ate > ? AND vd.botao_off = 0 AND u.suspended = 0 AND ${noblk('s.user_id')}
    ORDER BY s.created_at DESC LIMIT 500`).bind(user.id, user.id, desde, user.id, now, user.id, user.id).all();
  const segue = new Set(), gente = new Map();
  for (const x of r.results) {
    if (x.segue) { segue.add(x.user_id); continue; }
    if (x.priv || !valeEm(x.onde, user.region)) continue;
    const g = gente.get(x.user_id) || { ids: [], visto: 1, n: 0, sorte: Math.random() };
    g.ids.push(x.id); if (!x.visto) g.visto = 0; g.n = Math.max(g.n, x.n); gente.set(x.user_id, g);
  }
  const vagas = Math.max(0, VAGAS - segue.size);
  const ids = [...gente.values()].sort((a, b) => (a.visto - b.visto) || (a.n - b.n) || (a.sorte - b.sorte)).slice(0, vagas).flatMap((g) => g.ids);
  if (ids.length && gente.size > vagas && Math.random() < 1 / AMOSTRA) {
    const job = env.DB.prepare(`UPDATE stories SET anuncio_mostras = anuncio_mostras + ${AMOSTRA} WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(ids)).run().catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(job); else await job;
  }
  return new Set(ids);
}

/* toque no botão: no máximo uma gravação por pessoa por status (vale na linha de "quem viu") */
export async function tocouVenda(env, user, st) {
  if (!itemDe(st.stickers)) return;
  const r = await env.DB.prepare('INSERT INTO story_views (story_id, user_id, created_at, zap, toque) VALUES (?, ?, ?, 0, 1) ON CONFLICT (story_id, user_id) DO UPDATE SET toque = 1 WHERE story_views.toque = 0').bind(st.id, user.id, Date.now()).run();
  return !!(r.meta && r.meta.changes);
}
/* números para o dono (mesma conta de "quem viu"); continuam mesmo depois que o plano vence */
export async function numerosVenda(env, st, viewerOk) {
  if (!itemDe(st.stickers) || !(await hasAnuncio(env))) return {};
  const n = await env.DB.prepare(`SELECT COUNT(*) AS viram, COALESCE(SUM(v.toque), 0) AS tocaram FROM story_views v JOIN stories s ON s.id = v.story_id WHERE v.story_id = ? AND ${viewerOk}`).bind(st.id).first();
  return { numeros: { viram: n.viram, tocaram: n.tocaram } };
}
/* denúncia por "Golpe ou spam" num status com botão: com 3 pessoas diferentes, o botão sai. Devolve true quando saiu agora */
export async function denunciaVenda(env, user, st) {
  if (!(await hasAnuncio(env)) || !st.anuncio_onde) return false;
  const r = await env.DB.prepare('INSERT OR IGNORE INTO story_botao_den (story_id, user_id, created_at) VALUES (?, ?, ?)').bind(st.id, user.id, Date.now()).run();
  if (!(r.meta && r.meta.changes)) return false;
  const n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM story_botao_den WHERE story_id = ?').bind(st.id).first()).n;
  if (n < DEN_MAX) return false;
  const u = await env.DB.prepare('UPDATE stories SET anuncio_onde = NULL WHERE id = ? AND anuncio_onde IS NOT NULL').bind(st.id).run();
  return !!(u.meta && u.meta.changes);
}
