/* AVISOS QUE SOMEM JUNTO com o que os gerou: comentário, publicação, reação, compartilhamento, seguir, mensagem, status e conta.
   O aviso de comentário, resposta e menção guarda um trecho do texto: apagou o comentário, o aviso (lido ou não) sai com ele.
   Sem coluna nova: o aviso é achado pela publicação (idx_notif_ref), por quem comentou e pela hora (ele nasce logo depois do comentário).
   Aviso agrupado ("Ana e mais 2 comentaram"): diminui e passa a mostrar o último comentário que ficou. */
import { figDoTexto, figSnippet } from './figs.js';
const JANELA = 30000; /* na produção, o aviso nasce até 2 segundos depois do comentário */
const trecho = (t) => (figDoTexto(t) ? figSnippet(figDoTexto(t)) : String(t)).slice(0, 100);
const mesmo = (x, c) => (c.anon ? x.actor_id == null : x.actor_id === c.user_id);
/* de qual comentário é este aviso (num grupo: o último) */
const dono = (x, cs) => { const l = cs.filter((c) => c.user_id !== x.user_id && mesmo(x, c) && c.created_at <= x.created_at && x.created_at - c.created_at < JANELA), t = l.find((c) => trecho(c.text) === x.snippet); return t || (x.type === 'mention' ? null : l[0]) || null; };
const avisosDe = async (env, postId) => (await env.DB.prepare("SELECT id, user_id, type, actor_id, snippet, n, created_at FROM notifications WHERE ref = ? AND type IN ('comment', 'reply', 'mention') ORDER BY created_at DESC").bind(postId).all()).results;
const comentariosDe = async (env, postId) => (await env.DB.prepare('SELECT * FROM comments WHERE post_id = ? ORDER BY created_at DESC LIMIT 2000').bind(postId).all()).results.filter((c) => !c.tirado_por);

/* comentários que vão sumir (ids): devolve os comandos, para irem no MESMO lote que apaga. Chamar antes de apagar.
   Custo: avisos e comentários daquela publicação, só ao apagar */
export async function avisosDoComentario(env, postId, ids) {
  const fora = new Set(ids), out = [env.DB.prepare("DELETE FROM notifications WHERE ref IN (SELECT value FROM json_each(?)) AND type IN ('clike', 'chaha')").bind(JSON.stringify(ids))];
  const av = await avisosDe(env, postId); if (!av.length) return out;
  const cs = await comentariosDe(env, postId), de = new Map(av.map((x) => [x.id, dono(x, cs)]));
  const tira = (x) => out.push(env.DB.prepare('DELETE FROM notifications WHERE id = ?').bind(x.id));
  for (const x of av) {
    const c = de.get(x.id);
    if (x.type !== 'comment' || x.n <= 1) { if (c && fora.has(c.id)) tira(x); continue; }
    /* grupo: os últimos n comentários que avisaram esta pessoa, depois do aviso anterior dela e sem os que viraram resposta ou menção */
    const meus = av.filter((y) => y.user_id === x.user_id && y.id !== x.id), antes = meus.find((y) => y.type === 'comment' && y.created_at < x.created_at), outros = new Set(meus.map((y) => de.get(y.id)).filter(Boolean).map((y) => y.id));
    const g = cs.filter((y) => y.user_id !== x.user_id && y.created_at <= x.created_at && (!antes || y.created_at > antes.created_at) && !outros.has(y.id)).slice(0, x.n), fica = g.filter((y) => !fora.has(y.id));
    if (fica.length === g.length) continue;
    if (!fica.length) { tira(x); continue; }
    const u = fica[0];
    out.push(env.DB.prepare('UPDATE notifications SET n = ?, snippet = ?, actor_id = ?, actor_name = ?, created_at = ? WHERE id = ?').bind(fica.length, trecho(u.text), u.anon ? null : u.user_id, u.anon ? null : u.author_name, c && !fora.has(c.id) ? x.created_at : u.created_at, x.id));
  }
  return out;
}
/* comentário editado: o aviso mostra o texto novo (o antigo também não fica guardado) */
export async function avisoEditado(env, c, texto) {
  const av = await avisosDe(env, c.post_id); if (!av.length) return;
  const cs = await comentariosDe(env, c.post_id), l = av.filter((x) => (dono(x, cs) || {}).id === c.id);
  if (l.length) await env.DB.batch(l.map((x) => env.DB.prepare('UPDATE notifications SET snippet = ? WHERE id = ?').bind(trecho(texto), x.id)));
}

/* reação, compartilhamento, comentário ou pergunta de status: o aviso nunca conta mais gente do que existe agora.
   Saiu quem dá nome ao aviso: entra outra pessoa que continua, ou o aviso some */
const VIVOS = {
  post: ['like', 'haha', "SELECT user_id AS id, reaction = 'haha' AS h FROM likes WHERE post_id = ?"], coment: ['clike', 'chaha', "SELECT user_id AS id, reaction = 'haha' AS h FROM comment_likes WHERE comment_id = ?"],
  status: ['zapstory', 'hahastory', 'SELECT user_id AS id, zap = 2 AS h FROM story_views WHERE story_id = ? AND zap > 0'], repost: ['repost', '', 'SELECT user_id AS id, 0 AS h FROM reposts WHERE post_id = ?'],
  stcom: ['stcomment', '', 'SELECT user_id AS id, 0 AS h FROM story_comments WHERE story_id = ?'], stper: ['stpergunta', '', 'SELECT user_id AS id, 0 AS h FROM story_perguntas WHERE story_id = ?']
};
export async function acertaAviso(env, oque, ref) {
  const [a, b, q] = VIVOS[oque], rows = (await env.DB.prepare('SELECT id, user_id, type, actor_id, n FROM notifications WHERE ref = ? AND type IN (?, ?) ORDER BY created_at DESC').bind(ref, a, b).all()).results;
  if (!rows.length) return;
  const gente = (await env.DB.prepare(q).bind(ref).all()).results, out = [];
  for (const tipo of [a, b]) {
    const l = rows.filter((x) => x.type === tipo), vivos = l.length ? gente.filter((g) => !!g.h === (tipo === b) && g.id !== l[0].user_id).map((g) => g.id) : [], era = l.map((x) => x.n + '|' + x.actor_id);
    for (const x of l) if (x.actor_id && !vivos.includes(x.actor_id)) { x.n--; x.actor_id = vivos.find((v) => !l.some((y) => y.n > 0 && y.actor_id === v)) || null; }
    for (let sobra = l.reduce((s, x) => s + Math.max(0, x.n), 0) - vivos.length; sobra > 0; sobra--) { const x = l.find((y) => y.n > 1) || l.find((y) => y.n > 0); x.n--; }
    l.forEach((x, i) => { if (x.n <= 0) out.push(env.DB.prepare('DELETE FROM notifications WHERE id = ?').bind(x.id)); else if (era[i] !== x.n + '|' + x.actor_id) out.push(env.DB.prepare('UPDATE notifications SET n = ?, actor_id = ?, actor_name = NULL WHERE id = ?').bind(x.n, x.actor_id, x.id)); });
  }
  if (out.length) await env.DB.batch(out);
}

/* publicações que vão sumir (P = consulta dos ids). Aviso do UniRad que juntou 2 ou mais: diminui e passa a abrir a última que ficou */
export const avisosDaPublicacao = (env, P, a) => [
  env.DB.prepare(`UPDATE notifications SET n = n - 1, (type, ref, snippet) = (SELECT CASE WHEN cat = 'novidade' THEN 'novidade' ELSE 'official' END, id, substr(replace(text, char(10), ' '), 1, 140) FROM posts WHERE official = 1 AND id NOT IN ${P} ORDER BY created_at DESC LIMIT 1)
    WHERE type IN ('official', 'novidade') AND n > 1 AND ref IN ${P} AND EXISTS (SELECT 1 FROM posts WHERE official = 1 AND id NOT IN ${P})`).bind(...a, ...a, ...a),
  env.DB.prepare(`DELETE FROM notifications WHERE type IN ('clike', 'chaha') AND ref IN (SELECT id FROM comments WHERE post_id IN ${P})`).bind(...a),
  env.DB.prepare(`DELETE FROM notifications WHERE type IN ('like', 'haha', 'repost', 'mention', 'comment', 'reply', 'colab', 'vaga', 'official', 'novidade') AND ref IN ${P}`).bind(...a)
];
/* deixou de seguir, cancelou o pedido, tirou o seguidor ou bloqueou: o aviso de "seguiu você" e o de "aceitou" saem (idx_notif_user) */
export const avisosDeSeguir = (env, quem, aQuem) => [
  env.DB.prepare("DELETE FROM notifications WHERE user_id = ? AND actor_id = ? AND type IN ('follow', 'followback', 'request')").bind(aQuem, quem),
  env.DB.prepare("DELETE FROM notifications WHERE user_id = ? AND actor_id = ? AND type = 'approved'").bind(quem, aQuem)
];
/* status apagado por quem publicou (o que vence em 24 horas não mexe nos avisos) */
export const avisosDoStatus = (env, sql, ...a) => env.DB.prepare(`DELETE FROM notifications WHERE type IN ('zapstory', 'hahastory', 'stcomment', 'stpergunta', 'stmention', 'stcontagem') AND ref IN (${sql})`).bind(...a);

/* conta que vai sumir. Antes de apagar: os comentários dela (também os anônimos) saem dos avisos dos outros; depois: os grupos se acertam */
export async function avisosDaConta(env, id) {
  const cs = (await env.DB.prepare("SELECT c.id, c.post_id FROM comments c WHERE c.user_id = ? AND EXISTS (SELECT 1 FROM notifications n WHERE (n.ref = c.post_id AND n.type IN ('comment', 'reply', 'mention')) OR (n.ref = c.id AND n.type IN ('clike', 'chaha')))").bind(id).all()).results, por = new Map();
  for (const c of cs) por.set(c.post_id, [...(por.get(c.post_id) || []), c.id]);
  for (const [p, ids] of por) { const l = await avisosDoComentario(env, p, ids).catch(() => []); if (l.length) await env.DB.batch(l); }
  const r = (await env.DB.prepare(`SELECT DISTINCT n.ref, n.type FROM notifications n WHERE n.user_id <> ?1 AND ((n.type IN ('like', 'haha') AND n.ref IN (SELECT post_id FROM likes WHERE user_id = ?1)) OR (n.type IN ('clike', 'chaha') AND n.ref IN (SELECT comment_id FROM comment_likes WHERE user_id = ?1))
    OR (n.type = 'repost' AND n.ref IN (SELECT post_id FROM reposts WHERE user_id = ?1)) OR (n.type IN ('zapstory', 'hahastory') AND n.ref IN (SELECT story_id FROM story_views WHERE user_id = ?1 AND zap > 0))) LIMIT 300`).bind(id).all()).results;
  const faz = new Set(r.map((x) => `${Object.keys(VIVOS).find((k) => VIVOS[k].slice(0, 2).includes(x.type))}|${x.ref}`));
  return async () => { for (const x of faz) { const [k, ref] = x.split('|'); await acertaAviso(env, k, ref).catch(() => {}); } await env.DB.prepare('DELETE FROM notifications WHERE actor_id = ?').bind(id).run(); };
}
