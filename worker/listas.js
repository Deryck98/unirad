import { VERDE, comVerde } from './selo.js';
import { hasBusca, achaPessoa } from './busca.js';

/* LISTAS EM PÁGINAS: cada pedido traz até PAGINA pessoas (ou posts) e `next`, o ponto de onde a próxima página continua
   (null = acabou). O app devolve esse ponto em ?antes=. Assim ninguém fica de fora em silêncio e o banco não relê o que já passou. */
export const PAGINA = 30;
export const FIM = 9e15; /* "do começo": maior que qualquer hora ou linha */
/* lê ?antes= com `n` números separados por ponto; sem ponto (ou com ponto estranho), começa do início */
export function pontoDe(url, n, inicio = FIM) {
  const p = String(url.searchParams.get('antes') || '').split('.');
  return p.length === n && p.every((x) => /^\d{1,16}$/.test(x)) ? p.map(Number) : Array(n).fill(inicio);
}
/* a consulta pede uma linha a mais só para saber se há mais */
export function fatia(rows, chave, n = PAGINA) {
  const l = rows.slice(0, n);
  return { l, next: rows.length > n ? chave(l[n - 1]) : null };
}

/* ESCOLHER PESSOAS (mensagem nova, enviar perfil ou publicação, encaminhar, desafiar, marcar).
   Sem busca, vem em fases, cada uma do mais recente para o mais antigo, e ninguém aparece em duas:
     c) com quem eu converso (idx_convs_a e idx_convs_b)   s) quem eu sigo (chave de follows)
     m) quem me segue (idx_follows_followee)                o) os outros, os mais novos primeiro (ordem da própria tabela: lê só a página)
   `next` diz a fase e a linha de onde continuar. Com ?q= (2 letras ou mais): procura pelo nome em todas as contas, sem diferenciar
   maiúscula nem acento; o banco lê só quem combina (worker/busca.js) e a página sai daqui, a partir da última pessoa que já veio.
   Nunca: eu, conta suspensa, bloqueio nos dois sentidos. Conta privada só aparece para quem a segue ou já tem ligação com ela
   (conversa, ou ela me segue); com soSigo, só para quem a segue. rel: nunca desconhecidos (sem a fase o). */
const SEGUE = (a, b) => `EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ${a} AND f.followee_id = ${b} AND f.status = 'ok')`;
const CONVERSA = "EXISTS (SELECT 1 FROM convs c WHERE c.pedido = 0 AND ((c.user_a = ?1 AND c.user_b = u.id) OR (c.user_a = u.id AND c.user_b = ?1)))";
const BUSCA = 20;
export const dobra = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
export async function escolher(env, eu, url, { rel = false, soSigo = false, extra = '' } = {}) {
  const cols = `u.id, u.name, u.avatar, u.verified, (u.role = 'Estudante de Radiologia') AS est, ${VERDE('u')} AS verde`;
  const base = `u.suspended = 0 AND u.id != ?1 AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?1 AND k.blocked_id = u.id) OR (k.blocker_id = u.id AND k.blocked_id = ?1)) ${extra}`;
  const priv = `(u.is_private = 0 OR ${SEGUE('?1', 'u.id')}${soSigo ? '' : ` OR ${SEGUE('u.id', '?1')} OR ${CONVERSA}`})`;
  const pessoa = (u, perto) => comVerde({ id: u.id, name: u.name, avatar: u.avatar || '', verified: !!u.verified, ...(u.est ? { student: true } : {}), ...(perto ? { perto: true } : {}) }, u.verde);
  const antes = String(url.searchParams.get('antes') || '').slice(0, 40), nq = dobra(String(url.searchParams.get('q') || '').trim().slice(0, 40));
  if (nq) {
    if (nq.length < 2) return { people: [], next: null };
    let nArg = 1; /* ?1 é quem busca; as palavras vêm depois */
    const de = rel ? `u.id IN (SELECT followee_id FROM follows WHERE follower_id = ?1 AND status = 'ok' UNION SELECT follower_id FROM follows WHERE followee_id = ?1 AND status = 'ok'
      UNION SELECT CASE WHEN user_a = ?1 THEN user_b ELSE user_a END FROM convs WHERE (user_a = ?1 OR user_b = ?1) AND pedido = 0) AND ` : '';
    const pega = async (onde, args) => (await env.DB.prepare(`SELECT ${cols}, (${SEGUE('?1', 'u.id')} OR ${CONVERSA}) AS perto FROM users u WHERE ${de}${onde}${base} AND ${priv} ORDER BY u.name, u.id`).bind(eu, ...args).all()).results;
    const pe = (u) => (dobra(u.name).startsWith(nq) ? 0 : 1), ac = (await hasBusca(env)) && achaPessoa(nq, 'u.id', { soNome: true });
    /* pelo começo das palavras lê só quem combina; ninguém assim: procura no meio do nome, lendo todas as contas como antes */
    let l = ac ? await pega(ac.sql.replace(/\?/g, () => `?${++nArg}`) + ' AND ', ac.args) : [];
    if (!l.length && (!ac || nq.length >= 3)) l = (await pega('', [])).filter((u) => dobra(u.name).includes(nq));
    l.sort((a, b) => pe(a) - pe(b));
    const i = antes ? l.findIndex((u) => u.id === antes) + 1 : 0, f = fatia(l.slice(i), (u) => u.id, BUSCA);
    return { people: f.l.map((u) => pessoa(u, u.perto)), next: f.next };
  }
  const ordem = (tab, k) => `CROSS JOIN users u ON u.id = ${tab}.uid WHERE ${base} AND ${k} LIMIT ?3`;
  const FASES = {
    c: `SELECT x.k, ${cols} FROM (SELECT c.last_at || '.' || c.rowid AS k, CASE WHEN c.user_a = ?1 THEN c.user_b ELSE c.user_a END AS uid FROM convs c WHERE (c.user_a = ?1 OR c.user_b = ?1) AND c.pedido = 0 AND (c.last_at, c.rowid) < (?2, ?4) ORDER BY c.last_at DESC, c.rowid DESC LIMIT -1) x ${ordem('x', priv)}`,
    s: `SELECT x.k, ${cols} FROM (SELECT f.rowid AS k, f.followee_id AS uid FROM follows f WHERE f.follower_id = ?1 AND f.status = 'ok' AND f.rowid < ?2 ORDER BY f.rowid DESC LIMIT -1) x ${ordem('x', `NOT ${CONVERSA}`)}`,
    m: `SELECT x.k, ${cols} FROM (SELECT f.rowid AS k, f.follower_id AS uid FROM follows f WHERE f.followee_id = ?1 AND f.status = 'ok' AND f.rowid < ?2 ORDER BY f.rowid DESC LIMIT -1) x ${ordem('x', `${priv} AND NOT ${SEGUE('?1', 'u.id')} AND NOT ${CONVERSA}`)}`,
    o: `SELECT u.rowid AS k, ${cols} FROM users u WHERE u.rowid < ?2 AND ${base} AND u.is_private = 0 AND NOT ${SEGUE('?1', 'u.id')} AND NOT ${SEGUE('u.id', '?1')} AND NOT ${CONVERSA} ORDER BY u.rowid DESC LIMIT ?3`
  };
  const ks = rel ? ['c', 's', 'm'] : ['c', 's', 'm', 'o'], m = /^([csmo])(\d{1,16})(?:\.(\d{1,16}))?$/.exec(antes), people = [];
  let i = m ? Math.max(0, ks.indexOf(m[1])) : 0, ponto = m ? Number(m[2]) : FIM, lin = m && m[3] ? Number(m[3]) : FIM;
  for (; i < ks.length; i++, ponto = lin = FIM) {
    const falta = PAGINA - people.length, k = ks[i];
    if (!falta) return { people, next: `${k}${FIM}` };
    const f = fatia((await env.DB.prepare(FASES[k]).bind(eu, ponto, falta + 1, ...(k === 'c' ? [lin] : [])).all()).results, (u) => `${k}${u.k}`, falta);
    people.push(...f.l.map((u) => pessoa(u, k === 'c' || k === 's')));
    if (f.next) return { people, next: f.next };
  }
  return { people, next: null };
}
