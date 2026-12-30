/* BUSCA SEM ACENTO ("jose" acha "José", "sao" acha "São"; maiúsculas e minúsculas iguais).
   Pessoas: a tabela busca_pessoas guarda cada palavra do nome (tipo n) e do local de trabalho (tipo l), sem acento. A busca vai direto
   ao começo da palavra pela chave (palavra, user_id, tipo) e lê só quem combina, em vez de todas as contas.
   Posts: a coluna posts.busca guarda o texto sem acento. Enquanto estiver vazia, vale o texto original.
   Antes da migração 0068 (ou se faltar alguém), tudo continua como era. */
let ligada = false;
export async function hasBusca(env) { if (!ligada) { try { await env.DB.batch([env.DB.prepare('SELECT palavra FROM busca_pessoas LIMIT 0'), env.DB.prepare('SELECT busca FROM posts LIMIT 0')]); ligada = true; } catch { /* ainda sem a migração */ } } return ligada; }
export const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/* as mesmas separações do preenchimento (0069) */
export const palavrasDe = (t) => [...new Set(semAcento(t).replace(/[-.,()/;:_&’"'\s]/g, ' ').split(' ').filter(Boolean))].slice(0, 12);
export const likeDe = (t) => `%${t.replace(/[\\%_]/g, (c) => '\\' + c)}%`;

/* condição "a pessoa `id` tem todas estas palavras (pelo começo)". A palavra mais comprida puxa a lista (lê menos); as outras
   conferem pela segunda chave (user_id, palavra). `ate` = quantas letras depois do começo: nenhuma regra, só o fim da faixa. */
const FIM = '\u{10FFFF}';
export function achaPessoa(q, id, { soNome = false } = {}) {
  const ps = palavrasDe(q).sort((a, b) => b.length - a.length).slice(0, 5); if (!ps.length) return null;
  const tp = soNome ? " AND tipo = 'n'" : '';
  const sql = [`${id} IN (SELECT user_id FROM busca_pessoas WHERE palavra >= ? AND palavra < ?${tp})`,
    ...ps.slice(1).map(() => `EXISTS (SELECT 1 FROM busca_pessoas b WHERE b.user_id = ${id} AND b.palavra >= ? AND b.palavra < ?${soNome ? " AND b.tipo = 'n'" : ''})`)].join(' AND ');
  return { sql: `(${sql})`, args: ps.flatMap((p) => [p, p + FIM]) };
}
/* mesma condição, mas partindo de uma pessoa já escolhida (ex.: quem deu raio): lê só as palavras dela */
export function temPalavras(q, id) {
  const ps = palavrasDe(q).slice(0, 5); if (!ps.length) return null;
  return { sql: '(' + ps.map(() => `EXISTS (SELECT 1 FROM busca_pessoas b WHERE b.user_id = ${id} AND b.palavra >= ? AND b.palavra < ? AND b.tipo = 'n')`).join(' AND ') + ')', args: ps.flatMap((p) => [p, p + FIM]) };
}
const poe = (env, id, tipo, t) => env.DB.prepare('INSERT OR IGNORE INTO busca_pessoas (palavra, user_id, tipo) SELECT value, ?, ? FROM json_each(?)').bind(id, tipo, JSON.stringify(palavrasDe(t)));
/* comandos para gravar as palavras de uma pessoa (conta nova, nome novo ou local novo): entram no mesmo envio de quem chama */
export const gravaPessoa = (env, id, tipo, t) => [env.DB.prepare('DELETE FROM busca_pessoas WHERE user_id = ? AND tipo = ?').bind(id, tipo), poe(env, id, tipo, t)];
export async function buscaDoPost(env, id, text) { if (await hasBusca(env)) await env.DB.prepare('UPDATE posts SET busca = ? WHERE id = ?').bind(semAcento(text), id).run().catch(() => {}); }

/* uma vez por dia: completa quem ficou de fora (entrou entre a migração e esta versão). No máximo 300 contas e 300 posts por vez.
   Leituras por dia: as contas (cada uma com 1 busca na segunda chave) e os posts, uma vez cada. */
export async function completaBusca(env) {
  if (!(await hasBusca(env))) return;
  const us = (await env.DB.prepare('SELECT id, name, workplace FROM users u WHERE NOT EXISTS (SELECT 1 FROM busca_pessoas b WHERE b.user_id = u.id) LIMIT 300').all()).results;
  const ps = (await env.DB.prepare('SELECT id, text FROM posts WHERE busca IS NULL LIMIT 300').all()).results;
  const l = [...us.flatMap((u) => [poe(env, u.id, 'n', u.name), ...(u.workplace ? [poe(env, u.id, 'l', u.workplace)] : [])]), ...ps.map((p) => env.DB.prepare('UPDATE posts SET busca = ? WHERE id = ?').bind(semAcento(p.text), p.id))];
  for (let i = 0; i < l.length; i += 50) await env.DB.batch(l.slice(i, i + 50));
}
