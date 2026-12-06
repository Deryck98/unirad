/* Status de presença ("online" / "ativo há X").
   Regras: só aparece se as DUAS pessoas ligaram "Mostrar quando estou online";
   nunca com bloqueio (em qualquer sentido); perfil privado só para seguidores aprovados;
   no perfil, só para quem segue. Nunca é ligado a conteúdo anônimo (posts, comentários, status).
   O tempo vai arredondado (5 em 5 min na primeira hora, depois horas cheias) e some após 24 h. */
export const ONLINE_MS = 5 * 60 * 1000;
export const SHOW_MS = 24 * 60 * 60 * 1000;
export const SEEN_EVERY = 2 * 60 * 1000;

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
