/* Status de presença ("online" / "ativo há X").
   Regras: só aparece se as DUAS pessoas ligaram "Mostrar quando estou online"; qualquer pessoa logada vê
   a de perfis públicos; perfil privado só para seguidores aprovados; nunca com bloqueio (em qualquer sentido).
   Nunca é ligado a conteúdo anônimo (posts, comentários, status): publicar como anônimo não conta como uso.
   Ninguém recebe uma lista de "quem está online": só a presença de quem já aparece na tela.
   O tempo vai arredondado (5 em 5 min na primeira hora, depois horas cheias) e some após 24 h.
   O último uso é gravado no máximo 1 vez a cada 5 min; "online" vai até 6 min, para a bolinha não piscar. */
export const SEEN_EVERY = 5 * 60 * 1000;
export const ONLINE_MS = 6 * 60 * 1000;
export const SHOW_MS = 24 * 60 * 60 * 1000;
export const LISTA_MAX = 30;

export function presenceLabel(lastSeen, now = Date.now()) {
  const d = now - (Number(lastSeen) || 0);
  if (!lastSeen || d < 0 || d >= SHOW_MS) return null;
  if (d < ONLINE_MS) return { on: true };
  const min = Math.floor(d / 60000);
  return min < 60 ? { min: Math.floor(min / 5) * 5 } : { h: Math.floor(min / 60) };
}

/* viewer: usuário logado (precisa de id e show_presence). needFollow: exige que o viewer siga a pessoa. */
export async function presenceFor(env, viewer, targetId, needFollow = false) {
  if (!viewer || !viewer.show_presence || !targetId || targetId === viewer.id) return null;
  const t = await env.DB.prepare(
    `SELECT ${PRESENCE_COLS} FROM users u WHERE u.id = ?2`
  ).bind(viewer.id, targetId).first();
  return presenceFromRow(viewer, t, needFollow);
}
/* mesma regra, a partir de uma linha que já trouxe show_presence, last_seen, is_private, suspended, fol e bl */
export function presenceFromRow(viewer, t, needFollow = false) {
  if (!viewer || !viewer.show_presence || !t) return null;
  if (t.suspended || !t.show_presence || t.bl) return null;
  if ((needFollow || t.is_private) && !t.fol) return null;
  return presenceLabel(t.last_seen);
}
/* colunas para pôr num SELECT de users u, com ?1 = id de quem vê */
export const PRESENCE_COLS = `u.show_presence, u.last_seen, u.is_private, u.suspended,
  EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ?1 AND f.followee_id = u.id AND f.status = 'ok') AS fol,
  EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ?1 AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = ?1)) AS bl`;

/* presença de quem aparece na tela (até 30 por vez): lê só essas linhas pela chave do cadastro */
export async function presencaLista(env, viewer, ids) {
  if (!viewer || !viewer.show_presence) return {};
  const lista = [...new Set((ids || []).map(String).filter((x) => /^[\w-]{1,64}$/.test(x) && x !== viewer.id))].slice(0, LISTA_MAX);
  if (!lista.length) return {};
  const r = await env.DB.prepare(`SELECT u.id, ${PRESENCE_COLS} FROM users u WHERE u.id IN (${lista.map((_, i) => '?' + (i + 2)).join(',')})`).bind(viewer.id, ...lista).all();
  const out = {};
  for (const t of r.results) { const p = presenceFromRow(viewer, t); if (p) out[t.id] = p; }
  return out;
}

/* convite único "Mostrar quando estou online?": coluna users.presenca_perguntada (migração 0041) */
let hasPerg = false, pergAt = 0;
export async function perguntadaReady(env) {
  if (hasPerg) return true;
  const now = Date.now();
  if (now - pergAt < 60000) return false;
  pergAt = now;
  try { await env.DB.prepare('SELECT presenca_perguntada FROM users LIMIT 1').first(); hasPerg = true; } catch { hasPerg = false; }
  return hasPerg;
}

/* A coluna users.show_presence chega por migração manual (painel da Cloudflare, D1 › Console).
   Até lá o app funciona igual, só sem presença. Depois de achar a coluna, guarda; enquanto não acha, confere a cada 60 s. */
let hasCol = false, checkedAt = 0;
export async function presenceReady(env) {
  if (hasCol) return true;
  const now = Date.now();
  if (now - checkedAt < 60000) return false;
  checkedAt = now;
  try { await env.DB.prepare('SELECT show_presence FROM users LIMIT 1').first(); hasCol = true; } catch { hasCol = false; }
  return hasCol;
}

/* Anônimo: o horário exato de post/comentário anônimo nunca sai do servidor. Vai só a hora cheia (ta: 1),
   e o app mostra "há menos de 1 h" ou "há N h". A virada acontece na hora cheia do relógio, igual para todos,
   então olhar de novo e de novo não revela o minuto em que foi publicado. */
export const HORA = 3600000;
export const tAnon = (t) => Math.floor((Number(t) || 0) / HORA) * HORA;
export const quando = (anon, t) => (anon ? { t: tAnon(t), ta: 1 } : { t });
