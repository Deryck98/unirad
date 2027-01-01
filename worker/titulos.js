/* TÍTULOS E COLEÇÃO (migração 0071): 12 títulos ganhos pelo que a pessoa faz COM O NOME. Nada feito como anônimo entra na conta:
   toda consulta daqui filtra anon = 0 (e melhores.user_id já vem vazio quando a resposta é anônima).
   Cada título ganho é 1 linha em "titulos". A primeira conferência de cada pessoa ("_base") entrega sem festa o que ela já tinha.
   Depois disso, cada ação confere só os títulos dela que ainda faltam. Sem a tabela ou a coluna, tudo aqui fica desligado. */
import { norm } from './quizimport.js';
import { hasPropostas } from './censo.js';
const DAY = 86400000, HORA = 3600000, SETE = 7 * DAY;
export const TITULOS = {
  plantao: ['Sobrevivente de plantão', 10], torax: ['Rei ou Rainha do tórax', 20], olho: ['Olho de raio-X', 50], tremer: ['Sem tremer', 7],
  tira: ['Tira-dúvidas', 3], mestre: ['Mestre do posicionamento', 10], ouro: ['Pergunta de ouro', 10], coruja: ['Coruja do plantão', 3],
  anfitriao: ['Anfitrião da região', 10], curioso: ['Curioso de carteirinha', 5], papo: ['Bom de papo', 50], turma: ['Primeira turma', 1],
  voz: ['Voz da categoria', 1] /* proposta com o nome que virou votação. Só com o mural de propostas (0078) */
};
const TODOS = Object.keys(TITULOS), idsDe = async (env) => ((await hasPropostas(env)) ? TODOS : TODOS.filter((k) => k !== 'voz')), temT = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
let ok = false;
export async function hasTitulos(env) {
  if (!ok) { try { await env.DB.prepare('SELECT ganho_em FROM titulos LIMIT 0').all(); await env.DB.prepare('SELECT titulo FROM users LIMIT 0').all(); ok = true; } catch { /* 0071 ainda não aplicada */ } }
  return ok;
}
/* hora da pessoa pela região do CRTR: 12 (MS e MT), 18 (RO e AC) e 19 (AM e RR) usam UTC-4; as outras, UTC-3 */
export const fusoDe = (reg) => ([12, 18, 19].includes(Number(reg)) ? 4 : 3) * HORA;
/* madrugada: de 0h a 5h59 */
export const deMadrugada = (user, t = Date.now()) => (t - fusoDe(user.region)) % DAY < 6 * HORA;
/* pergunta de tórax: a palavra "tórax" no enunciado ou na resposta certa (o quiz não tem um tema só de tórax) */
export function ehTorax(q) { let r = ''; try { r = JSON.parse(q.ops)[q.certa] || ''; } catch { /* sem opções */ } return /\btorax\b/.test(norm(`${q.enunciado || ''} ${r}`)); }

/* quantos a pessoa já fez, só do que foi pedido. Índices: idx_comments_user, idx_posts_user, idx_melhores_user e as chaves de cada tabela */
async function contar(env, u, ids, linhas) {
  const n = {}, quer = (k) => ids.includes(k), id = u.id, q = (sql, ...a) => env.DB.prepare(sql).bind(...a), jobs = [];
  const vai = (p, f) => jobs.push(p.then(f).catch(() => { /* tabela que ainda não existe: fica em zero */ }));
  if (quer('curioso')) n.curioso = (linhas.get('curioso') || {}).n || 0;
  if (quer('plantao')) vai(q('SELECT COUNT(*) AS n FROM plantao_votou WHERE user_id = ?', id).first(), (r) => { n.plantao = r.n; }); /* dias em que respondeu ao Termômetro (1 linha por dia) */
  if (quer('turma')) { const c = Number(u.created_at) - 3 * HORA; n.turma = c >= Date.UTC(2026, 0, 1) && c < Date.UTC(2027, 0, 1) ? 1 : 0; }
  if (quer('olho') || quer('tremer')) vai(q('SELECT acertos, recorde FROM quiz_placar WHERE user_id = ?', id).first(), (r) => { n.olho = (r && r.acertos) || 0; n.tremer = (r && r.recorde) || 0; });
  if (quer('torax')) vai(q('SELECT p.ops, p.certa, p.enunciado, COUNT(*) AS c FROM quiz_respostas r JOIN quiz_perguntas p ON p.id = r.pergunta_id WHERE r.user_id = ? AND r.certo = 1 GROUP BY p.id', id).all(), (r) => { n.torax = r.results.reduce((s, x) => s + (ehTorax(x) ? x.c : 0), 0); });
  if (quer('tira') || quer('mestre')) vai(q('SELECT COUNT(*) AS n FROM melhores WHERE user_id = ?', id).first(), (r) => { n.tira = n.mestre = r.n; });
  if (quer('voz')) vai(q("SELECT COUNT(*) AS n FROM censo_propostas WHERE user_id = ? AND estado = 'ok' AND anon = 0", id).first(), (r) => { n.voz = r.n; });
  if (quer('ouro')) vai(q("SELECT MAX(x) AS n FROM (SELECT (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id AND c.user_id != p.user_id) AS x FROM posts p INDEXED BY idx_posts_user WHERE p.user_id = ? AND p.cat = 'duvida' AND p.anon = 0 AND p.official = 0)", id).first(), (r) => { n.ouro = r.n || 0; });
  if (quer('papo')) vai(q('SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND anon = 0', id).first(), (r) => { n.papo = r.n; });
  if (quer('coruja')) vai(q(`SELECT COUNT(DISTINCT (t - ${fusoDe(u.region)}) / ${DAY}) AS n FROM (SELECT created_at AS t FROM comments WHERE user_id = ?1 AND anon = 0 UNION ALL SELECT created_at FROM posts WHERE user_id = ?1 AND anon = 0 AND official = 0) WHERE (t - ${fusoDe(u.region)}) % ${DAY} < ${6 * HORA}`, id).first(), (r) => { n.coruja = r.n; });
  /* boas-vindas: comentário com o nome na primeira publicação de um colega, nos 7 dias em que o botão "Dar oi" aparece. Uma por colega */
  if (quer('anfitriao')) vai(q(`SELECT COUNT(DISTINCT p.id) AS n FROM comments c JOIN posts p ON p.id = c.post_id WHERE c.user_id = ?1 AND c.anon = 0 AND p.user_id != ?1 AND p.anon = 0 AND p.official = 0 AND p.community_id IS NULL AND c.created_at < p.created_at + ${SETE}
      AND NOT EXISTS (SELECT 1 FROM posts a WHERE a.user_id = p.user_id AND a.created_at < p.created_at AND a.anon = 0 AND a.official = 0 AND a.community_id IS NULL)`, id).first(), (r) => { n.anfitriao = r.n; });
  await Promise.all(jobs);
  return n;
}
/* confere e entrega. quais: só estes (uma ação acabou de acontecer); sem quais: todos os que faltam (abriu a coleção).
   Festa = aviso no sino (o app solta o confete quando vê o aviso). Na primeira conferência só tem festa o que acabou de ser completado agora. */
async function conferir(env, uid, avisa, quais) {
  const rs = (await env.DB.prepare('SELECT id, n, ganho_em FROM titulos WHERE user_id = ?').bind(uid).all()).results, linhas = new Map(rs.map((r) => [r.id, r])), base = linhas.has('_base');
  const falta = (await idsDe(env)).filter((k) => !(linhas.get(k) || {}).ganho_em && (!base || !quais || quais.includes(k)));
  const ganhos = new Map(rs.filter((r) => r.ganho_em && temT(TITULOS, r.id)).map((r) => [r.id, r.ganho_em]));
  let n = {};
  if (falta.length) {
    const u = await env.DB.prepare('SELECT id, region, created_at FROM users WHERE id = ?').bind(uid).first(); if (!u) return { n, ganhos };
    n = await contar(env, u, falta, linhas);
    for (const k of falta) {
      const v = n[k] || 0, meta = TITULOS[k][1]; if (v < meta) continue;
      const agora = Date.now(), g = await env.DB.prepare('INSERT INTO titulos (user_id, id, n, ganho_em) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (user_id, id) DO UPDATE SET n = ?3, ganho_em = ?4 WHERE titulos.ganho_em IS NULL').bind(uid, k, v, agora).run();
      ganhos.set(k, agora);
      if (g.meta.changes && (base || (quais && quais.includes(k) && v === meta))) await avisa(uid, k, TITULOS[k][0]);
    }
  }
  if (!base) await env.DB.prepare("INSERT OR IGNORE INTO titulos (user_id, id, n) VALUES (?, '_base', 1)").bind(uid).run();
  return { n, ganhos };
}
/* "Voz da categoria" não avisa no sino: o Censo tem um aviso só por semana, o da votação */
const avisador = (env, notify) => (to, id, nome) => id !== 'voz' && notify(env, { to, type: 'titulo', ref: id, snippet: nome, push: false });
/* depois de uma ação: roda em segundo plano e nunca atrapalha a resposta */
export function tituloEv(env, notify, uid, quais) {
  if (!uid || uid === 'unirad' || !quais.length) return;
  const job = (async () => { if (await hasTitulos(env)) await conferir(env, uid, avisador(env, notify), quais); })().catch(() => {});
  if (env.ctx && env.ctx.waitUntil) env.ctx.waitUntil(job); else return job;
}
/* /api/titulos: a minha coleção (só minha) · /usar: escolher, trocar ou tirar · /sabe: compartilhou a curiosidade do dia */
export async function titulosApi(req, env, user, p, m, { json, bad, readJson, HttpError, notify }) {
  if (!(await hasTitulos(env))) { if (m === 'GET') return json({ on: false }); throw new HttpError(409, 'Os títulos chegam em breve.'); }
  if (p === '/api/titulos' && m === 'GET') {
    const { n, ganhos } = await conferir(env, user.id, avisador(env, notify));
    return json({ on: true, titulo: user.titulo || null, itens: (await idsDe(env)).map((k) => ({ id: k, n: Math.min(ganhos.has(k) ? TITULOS[k][1] : n[k] || 0, TITULOS[k][1]), meta: TITULOS[k][1], ganho: ganhos.has(k) })) });
  }
  if (p === '/api/titulos/usar' && m === 'POST') {
    const v = (await readJson(req)).id;
    if (v === null) { await env.DB.prepare('UPDATE users SET titulo = NULL WHERE id = ?').bind(user.id).run(); return json({ titulo: null }); }
    const [k, f] = String(v || '').split(':');
    if (!temT(TITULOS, k) || (f !== undefined && (k !== 'torax' || f !== 'f'))) throw bad('Título inválido.');
    if (!(await env.DB.prepare('SELECT 1 AS x FROM titulos WHERE user_id = ? AND id = ? AND ganho_em IS NOT NULL').bind(user.id, k).first())) throw new HttpError(403, 'Você ainda não ganhou este título.');
    await env.DB.prepare('UPDATE users SET titulo = ? WHERE id = ?').bind(String(v), user.id).run();
    return json({ titulo: String(v) });
  }
  if (p === '/api/titulos/sabe' && m === 'POST') {
    /* uma curiosidade por dia (dia de Manaus, como no app): compartilhar a mesma de novo não conta duas vezes */
    const dia = Math.floor((Date.now() - 4 * HORA) / DAY);
    const g = await env.DB.prepare("INSERT INTO titulos (user_id, id, n) VALUES (?1, '_sabe', ?2) ON CONFLICT (user_id, id) DO UPDATE SET n = ?2 WHERE titulos.n < ?2").bind(user.id, dia).run();
    if (g.meta.changes) { await env.DB.prepare("INSERT INTO titulos (user_id, id, n) VALUES (?, 'curioso', 1) ON CONFLICT (user_id, id) DO UPDATE SET n = n + 1").bind(user.id).run(); await tituloEv(env, notify, user.id, ['curioso']); }
    return json({ ok: true });
  }
  return null;
}
