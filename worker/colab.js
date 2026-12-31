/* COLABORADOR NA PUBLICAÇÃO (migração 0075): até 3 pessoas assinam a publicação junto com quem publicou.
   Regras: só pessoa que o autor segue ou que segue o autor; nunca em post anônimo, oficial ou de comunidade; nunca suspensa nem bloqueada.
   Antes do aceite a publicação é comum (o convidado também a vê) e só o autor vê "Aguardando aceite". Depois do aceite, ela entra no
   perfil do convidado e o nome dele no cabeçalho. O convite sem resposta vence em 7 dias: a conta é feita na leitura (criado_em).
   status: pendente | aceito | recusado | saiu. Convite retirado pelo autor: a linha sai.
   Leitura: posts.colab = 0 em quase todos os posts, e aí nada desta tabela é lido. */
import { SELO_COL, seloDe } from './selo.js';
import { notify } from './notify.js';
import { escolher } from './listas.js';

export const COLAB_MAX = 3, COLAB_VALE = 7 * 86400000;
export const COLAB_TXT = 'Convite para colaborar numa publicação';
const ID_RE = /^[0-9a-f-]{36}$/;
const LIGA = (a, b) => `(EXISTS (SELECT 1 FROM follows f1 WHERE f1.follower_id = ${a} AND f1.followee_id = ${b} AND f1.status = 'ok') OR EXISTS (SELECT 1 FROM follows f2 WHERE f2.follower_id = ${b} AND f2.followee_id = ${a} AND f2.status = 'ok'))`;
const LIVRE = (a, b) => `NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ${a} AND k.blocked_id = ${b}) OR (k.blocker_id = ${b} AND k.blocked_id = ${a}))`;
let colabOk = false;
export async function hasColab(env) { if (!colabOk) { try { await env.DB.prepare('SELECT p.colab, c.status FROM posts p, colaboradores c LIMIT 0').all(); colabOk = true; } catch { /* 0075 ainda não aplicada */ } } return colabOk; }

/* pendente há mais de 7 dias = vencido */
const estado = (r, agora = Date.now()) => (r.status === 'aceito' ? 'ok' : r.status === 'recusado' ? 'nao' : r.status === 'saiu' ? 'saiu' : r.criado_em > agora - COLAB_VALE ? 'pend' : 'venc');

/* quem aparece em cada post (só os marcados com colab = 1). Chave da tabela: no máximo 3 linhas por post, mais a pessoa de cada uma.
   Suspenso ou bloqueado (por quem vê) não aparece. A espera só vai para o autor. */
export async function colabsDos(env, user, posts) {
  const out = new Map(), l = posts.filter((p) => p.colab && !p.anon && !p.official);
  if (!l.length) return out;
  const r = await env.DB.prepare(`SELECT c.post_id, c.user_id, c.status, c.criado_em, u.name, u.avatar, ${SELO_COL('u')} AS sel
    FROM colaboradores c JOIN users u ON u.id = c.user_id WHERE c.post_id IN (SELECT value FROM json_each(?2)) AND c.status IN ('aceito', 'pendente') AND u.suspended = 0 AND ${LIVRE('?1', 'c.user_id')}
    ORDER BY c.criado_em, c.user_id`).bind(user.id, JSON.stringify([...new Set(l.map((p) => p.id))])).all();
  const dono = new Map(l.map((p) => [p.id, p.user_id]));
  for (const x of r.results) {
    const st = estado(x), meu = dono.get(x.post_id) === user.id;
    if (st !== 'ok' && !(st === 'pend' && meu)) continue;
    if (!out.has(x.post_id)) out.set(x.post_id, {});
    const o = out.get(x.post_id), k = st === 'ok' ? 'colabs' : 'colabEspera';
    (o[k] = o[k] || []).push({ id: x.user_id, name: x.name, avatar: x.avatar || null, ...seloDe(x.sel), ...(x.user_id === user.id ? { me: true } : {}) });
  }
  return out;
}
/* o colaborador e o convidado veem a publicação mesmo quando o perfil do autor é privado */
export async function ehColab(env, uid, postId) {
  if (!postId || !(await hasColab(env))) return false;
  const r = await env.DB.prepare('SELECT status, criado_em FROM colaboradores WHERE post_id = ? AND user_id = ?').bind(postId, uid).first();
  return !!r && ['ok', 'pend'].includes(estado(r));
}
/* a pessoa colabora em alguma publicação? 1 linha de idx_colab_user: sem isso o perfil é lido como sempre */
export async function temColab(env, uid) {
  return (await hasColab(env)) && !!(await env.DB.prepare("SELECT 1 AS x FROM colaboradores WHERE user_id = ? AND status = 'aceito' LIMIT 1").bind(uid).first());
}
/* estado do convite em cada aviso e em cada cartão do chat (chave post_id + user_id) */
export async function estadosDe(env, uids, postIds) {
  const m = new Map(); if (!postIds.length || !(await hasColab(env))) return m;
  const r = await env.DB.prepare('SELECT post_id, user_id, status, criado_em FROM colaboradores WHERE post_id IN (SELECT value FROM json_each(?1)) AND user_id IN (SELECT value FROM json_each(?2))').bind(JSON.stringify(postIds), JSON.stringify(uids)).all();
  for (const x of r.results) m.set(`${x.post_id}|${x.user_id}`, x);
  return m;
}
/* t = quando este aviso ou cartão foi feito: convite refeito depois não reabre o cartão antigo */
export const estadoDo = (r, t) => (r && t >= r.criado_em ? estado(r) : t < Date.now() - COLAB_VALE ? 'venc' : 'canc');

/* apaga tudo destes posts (junto com o post): primeiro os avisos dos convidados, depois as linhas. ids vem do próprio servidor */
export const colabPurge = (env, P, a) => (colabOk ? [
  env.DB.prepare(`DELETE FROM notifications WHERE type = 'colab' AND user_id IN (SELECT user_id FROM colaboradores WHERE post_id IN ${P}) AND ref IN ${P}`).bind(...a, ...(P.includes('?') ? a : [])),
  env.DB.prepare(`DELETE FROM colaboradores WHERE post_id IN ${P}`).bind(...a)
] : []);
/* bloqueio: a colaboração entre as duas pessoas acaba, nos dois sentidos (como o seguir). Desbloquear não refaz */
export async function colabBloqueio(env, a, b) {
  if (!(await hasColab(env))) return;
  const q = 'DELETE FROM colaboradores WHERE user_id = ? AND post_id IN (SELECT id FROM posts WHERE user_id = ?)';
  await env.DB.batch([env.DB.prepare(q).bind(a, b), env.DB.prepare(q).bind(b, a)]);
}

/* o cartão do convite vai na conversa das duas pessoas (abre uma se não houver). Elas se seguem: nunca é pedido de mensagem */
async function cartaoNoChat(env, user, outro, postId, t) {
  const [a, b] = user.id < outro ? [user.id, outro] : [outro, user.id], meu = a === user.id ? 'a_read' : 'b_read';
  const acha = () => env.DB.prepare('SELECT id FROM convs WHERE user_a = ? AND user_b = ?').bind(a, b).first();
  let c = await acha();
  if (!c) { await env.DB.prepare('INSERT OR IGNORE INTO convs (id, user_a, user_b, created_at, last_at) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), a, b, t - 1, t - 1).run(); c = await acha(); }
  await env.DB.batch([
    env.DB.prepare("INSERT INTO messages (id, conv_id, sender_id, text, created_at, kind, ref) VALUES (?, ?, ?, ?, ?, 'colab', ?)").bind(crypto.randomUUID(), c.id, user.id, COLAB_TXT, t, postId),
    env.DB.prepare(`UPDATE convs SET last_at = ?, ${meu} = ?, pedido = 0 WHERE id = ?`).bind(t, t, c.id)
  ]);
}
/* muda o carimbo da conversa (edited_at da mensagem do convite, achada por idx_msgs_sender): quem abrir de novo vê a resposta */
const tocaCartao = (env, autor, postId, t) => env.DB.prepare("UPDATE messages SET edited_at = ? WHERE sender_id = ? AND created_at = ? AND kind = 'colab' AND ref = ?").bind(Date.now(), autor, t, postId);

/* convida (na publicação nova ou pelo Editar). Quem não pode ser convidado fica de fora em silêncio; devolve quantos convites saíram */
export async function convidar(env, user, post, ids, h) {
  ids = [...new Set((Array.isArray(ids) ? ids : []).map(String))].filter((x) => ID_RE.test(x) && x !== user.id).slice(0, COLAB_MAX);
  if (!ids.length || !(await hasColab(env))) return 0;
  if (post.anon || post.official || post.community_id) throw h.bad(post.anon ? 'Publicação anônima não pode ter colaborador.' : 'Esta publicação não pode ter colaborador.');
  const ja = (await env.DB.prepare('SELECT user_id, status, criado_em FROM colaboradores WHERE post_id = ?').bind(post.id).all()).results;
  const novos = ids.filter((id) => { const r = ja.find((x) => x.user_id === id); return !r || estado(r) === 'venc'; });
  if (!novos.length) return 0;
  if (ja.filter((r) => ['ok', 'pend'].includes(estado(r))).length + novos.length > COLAB_MAX) throw h.bad(`Até ${COLAB_MAX} colaboradores por publicação.`);
  const ok = (await env.DB.prepare(`SELECT u.id FROM users u WHERE u.id IN (SELECT value FROM json_each(?2)) AND u.suspended = 0 AND ${LIVRE('?1', 'u.id')} AND ${LIGA('?1', 'u.id')}`).bind(user.id, JSON.stringify(novos)).all()).results.map((x) => x.id);
  if (!ok.length) return 0;
  await h.limit(env, 'cb', user.id);
  let t = Date.now(), n = 0;
  for (const id of ok) {
    t = Math.max(t + 1, Date.now()); /* uma hora diferente para cada convite: é ela que acha o cartão certo no chat */
    const g = await env.DB.batch([
      env.DB.prepare(`INSERT INTO colaboradores (post_id, user_id, status, post_em, criado_em) VALUES (?1, ?2, 'pendente', (SELECT created_at FROM posts WHERE id = ?1), ?3)
        ON CONFLICT (post_id, user_id) DO UPDATE SET criado_em = ?3 WHERE status = 'pendente' AND criado_em <= ?4`).bind(post.id, id, t, t - COLAB_VALE),
      env.DB.prepare('UPDATE posts SET colab = 1 WHERE id = ? AND colab = 0').bind(post.id)
    ]);
    if (!g[0].meta.changes) continue; /* dois envios ao mesmo tempo: só o primeiro avisa */
    n++;
    await cartaoNoChat(env, user, id, post.id, t);
    await notify(env, { to: id, type: 'colab', actorId: user.id, actorName: user.name, ref: post.id, snippet: post.text });
  }
  return n;
}

export async function colabApi(req, env, user, id, h) {
  const { json, bad, HttpError } = h;
  if (!(await hasColab(env))) throw new HttpError(409, 'Colaborador chega em breve.');
  const p = await env.DB.prepare('SELECT id, user_id, anon, official, community_id, text FROM posts WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Esta publicação foi apagada.');
  /* janela "Colaboradores": quem publicou e quem aceitou, com o estado do Seguir (até 4 pessoas) */
  if (req.method === 'GET') {
    await h.seePost(env, user, id);
    if (p.anon || p.official) throw new HttpError(404, 'Esta publicação não tem colaboradores.');
    const r = await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.role, u.region, u.is_private, ${SELO_COL('u')} AS sel, (u.id = ?3) AS dono, (SELECT status FROM follows f WHERE f.follower_id = ?1 AND f.followee_id = u.id) AS seg
      FROM users u WHERE (u.id = ?3 OR u.id IN (SELECT user_id FROM colaboradores WHERE post_id = ?2 AND status = 'aceito')) AND u.suspended = 0 AND ${LIVRE('?1', 'u.id')} ORDER BY dono DESC, u.name`).bind(user.rxId || user.id, id, p.user_id).all();
    return json({ people: r.results.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar || '', role: x.role || '', region: x.region || 0, private: !!x.is_private, ...seloDe(x.sel), dono: !!x.dono, me: x.id === user.id, state: x.seg === 'pending' ? 'pending' : x.seg ? 'ok' : 'none' })) });
  }
  const b = await h.readJson(req), agora = Date.now();
  if (b.r) {
    if (!['ok', 'nao', 'sair'].includes(b.r)) throw bad('Resposta inválida.');
    const c = await env.DB.prepare('SELECT status, criado_em FROM colaboradores WHERE post_id = ? AND user_id = ?').bind(id, user.id).first();
    if (!c) throw new HttpError(404, 'Este convite foi cancelado.');
    const st = estado(c);
    if (b.r === 'sair' ? st !== 'ok' : st !== 'pend') return json({ st }); /* já respondido ou vencido: o app mostra como está */
    const novo = b.r === 'ok' ? 'aceito' : b.r === 'nao' ? 'recusado' : 'saiu';
    await env.DB.batch([
      env.DB.prepare('UPDATE colaboradores SET status = ?, respondido_em = ? WHERE post_id = ? AND user_id = ? AND status = ?').bind(novo, agora, id, user.id, c.status),
      tocaCartao(env, p.user_id, id, c.criado_em)
    ]);
    return json({ st: estado({ status: novo }) });
  }
  if (p.user_id !== user.id) throw new HttpError(403, 'Só quem publicou pode convidar.');
  const tira = [...new Set((Array.isArray(b.tira) ? b.tira : []).map(String))].filter((x) => ID_RE.test(x)).slice(0, COLAB_MAX);
  for (const x of tira) {
    const c = await env.DB.prepare("DELETE FROM colaboradores WHERE post_id = ? AND user_id = ? AND status IN ('aceito', 'pendente') RETURNING criado_em").bind(id, x).first();
    if (c) await tocaCartao(env, user.id, id, c.criado_em).run();
  }
  return json({ ok: true, convites: await convidar(env, user, p, b.convida, h) });
}

/* pesquisa do convite: a mesma lista de "escolher pessoas", só com quem o autor segue ou quem o segue */
export async function colabPessoas(env, user, url) {
  const r = await escolher(env, user.id, url, { rel: true, extra: `AND ${LIGA('?1', 'u.id')}` });
  if (r.people.length) {
    const x = await env.DB.prepare('SELECT id, role, region FROM users WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(r.people.map((p) => p.id))).all();
    const m = new Map(x.results.map((u) => [u.id, u]));
    for (const p of r.people) { const u = m.get(p.id) || {}; p.role = u.role || ''; p.region = u.region || 0; }
  }
  return r;
}
