/* MURAL DE PROPOSTAS DO CENSO (migração 0078): técnico ou tecnólogo com selo azul propõe; qualquer colega apoia; com a meta, o fundador aprova e vira votação.
   Autoria: quem propõe como anônimo nunca sai do servidor, nem para o Painel do fundador, e não ganha o título "Voz da categoria".
   Apoio: 2 gravações (a marca da pessoa e a soma da região). Quem apoiou nunca sai do servidor; região com menos de 10 apoios só aparece somada com as outras.
   A lista fica na memória do servidor por 5 minutos e é lida pelo índice (estado, criada_em). Sem as tabelas, nada disto aparece. */
import { CENSO_TEMAS, DUAS, CENSO_MIN, abreVotacao, sinoDe, hasPropostas } from './censo.js';
import { propConfere } from '../limites.js';
const DAY = 86400000, MEMO = 5 * 60000, SEMANA = 7 * DAY, DEN_MAX = 3, LISTA = 30, META = 100, META_K = 'censo_meta_apoios', ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MOTIVOS = ['nome', 'lei', 'ofensivo', 'outro'], RECUSAS = ['nome', 'lei', 'igual', 'tema'];
const limpo = (v) => String(v || '').replace(/\s+/g, ' ').trim();
const metaDe = async (env) => { const c = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(META_K).first(); return Number(c && c.v) || META; };
const somaDe = (r) => Object.values(r).reduce((a, n) => a + n, 0);
/* muita troca de apoio em pouco tempo: só na memória, sem gravar nada */
const toques = new Map();
function calma(uid) { const t = Date.now(), x = toques.get(uid); if (!x || t - x.t > 60000) { if (toques.size > 2000) toques.clear(); toques.set(uid, { t, n: 1 }); return true; } return ++x.n <= 40; }

const COLS = `p.id, p.user_id, p.anon, p.tema, p.par, p.q, p.pedido, p.estado, p.motivo, p.den, p.post_id, p.criada_em, u.name, EXISTS (SELECT 1 FROM titulos t WHERE t.user_id = p.user_id AND t.id = 'voz' AND t.ganho_em IS NOT NULL) AS voz`;
/* propostas de um estado com a soma por região. Sem a tabela de títulos, só não aparece a etiqueta */
async function leProps(env, onde, args) {
  const q = (c) => env.DB.prepare(`SELECT ${c} FROM censo_propostas p JOIN users u ON u.id = p.user_id AND u.suspended = 0 WHERE ${onde} ORDER BY p.criada_em DESC LIMIT 500`).bind(...args).all();
  let l; try { l = (await q(COLS)).results; } catch { l = (await q(COLS.replace(/EXISTS .* AS voz$/, '0 AS voz'))).results; }
  return l.map((p) => ({ ...p, r: {} }));
}
async function poeSomas(env, l, onde, args) {
  if (!l.length) return l; const m = new Map(l.map((p) => [p.id, p]));
  for (const x of (await env.DB.prepare(`SELECT s.prop_id, s.region, s.n FROM censo_propostas p CROSS JOIN censo_apoios s ON s.prop_id = p.id WHERE ${onde}`).bind(...args).all()).results) { const p = m.get(x.prop_id); if (p && x.n > 0) p.r[x.region] = x.n; }
  return l;
}
let mem = null; const esquece = () => { mem = null; };
async function mural(env) {
  if (mem && Date.now() - mem.t < MEMO) return mem;
  const t = Date.now(), onde = "p.estado = 'ap'", [l, meta] = await Promise.all([leProps(env, onde, []), metaDe(env)]); await poeSomas(env, l, onde, []);
  return (mem = { t, meta, l: new Map(l.map((p) => [p.id, p])) });
}
/* "Mobilização": a região sozinha já juntou metade da meta */
const mobiliza = (r, meta) => { let k = 0; for (const x in r) if (r[x] >= CENSO_MIN && r[x] * 2 >= meta && (!k || r[x] > r[k])) k = Number(x); return k; };
function saida(p, meta, eu) {
  const n = somaDe(p.r), regs = Object.entries(p.r).filter(([, x]) => x >= CENSO_MIN).map(([r, x]) => [Number(r), x]).sort((a, b) => b[1] - a[1] || a[0] - b[0]), mine = !!eu && p.user_id === eu;
  return { id: p.id, q: p.q, pedido: p.pedido, tema: p.tema, par: p.par, n, dias: Math.floor((Date.now() - p.criada_em) / DAY), regs, resto: n - regs.reduce((a, x) => a + x[1], 0), mob: mobiliza(p.r, meta),
    ...(p.anon ? { anon: true } : { autor: { id: p.user_id, name: p.name, ...(p.voz ? { voz: true } : {}) } }), ...(mine ? { mine } : {}), estado: p.estado, ...(mine && p.estado === 'nao' ? { motivo: p.motivo } : {}) };
}
const podePropor = (user, D) => !!user.verified && user.role !== D.ROLE_EST;
const ultima = async (env, user) => (await env.DB.prepare('SELECT MAX(criada_em) AS t FROM censo_propostas WHERE user_id = ?').bind(user.id).first()).t || 0;
/* quem bloqueou ou foi bloqueado não vê a proposta COM NOME. A anônima continua: sumir com ela diria quem é o autor */
async function bloqueados(env, uid, autores) { /* os dois lados pela chave (blocker_id, blocked_id), sem ler a tabela toda */
  const r = await env.DB.prepare('SELECT blocked_id AS x FROM blocks WHERE blocker_id = ?1 UNION ALL SELECT b.blocker_id FROM json_each(?2) j CROSS JOIN blocks b ON b.blocker_id = j.value AND b.blocked_id = ?1').bind(uid, JSON.stringify([...new Set(autores)])).all(); return new Set(r.results.map((x) => x.x));
}
/* só as linhas da própria pessoa (começo da chave): os apoios e as denúncias dela */
const marcas = async (env, tab, uid) => new Set((await env.DB.prepare(`SELECT prop_id FROM ${tab} WHERE user_id = ?`).bind(uid).all()).results.map((x) => x.prop_id));
const tira = (env, id) => ['apoios', 'apoiou', 'prop_den'].map((t) => env.DB.prepare(`DELETE FROM censo_${t} WHERE prop_id = ?`).bind(id));

/* GET /api/censo/propostas · POST /api/censo/propostas · POST /:id/apoio { on } · POST /:id/denunciar { motivo } · DELETE /:id (a minha) */
export async function propostasApi(req, env, user, p, m, D) {
  const { json, bad, readJson, HttpError } = D, R = '/api/censo/propostas'; if (p !== R && !p.startsWith(R + '/')) return null;
  if (!(await hasPropostas(env))) { if (p === R && m === 'GET') return json({ on: false }); throw new HttpError(409, 'As propostas chegam em breve.'); }
  const ofc = user.rxId === 'unirad';
  if (p === R && m === 'GET') {
    const M = await mural(env), todas = [...M.l.values()], minhas = ofc ? [] : await poeSomas(env, await leProps(env, 'p.user_id = ? AND p.estado <> \'x\'', [user.id]), "p.user_id = ? AND p.estado <> 'x'", [user.id]);
    const [blk, den, ap] = await Promise.all([bloqueados(env, user.id, todas.filter((x) => !x.anon).map((x) => x.user_id)), marcas(env, 'censo_prop_den', user.id), marcas(env, 'censo_apoiou', user.id)]);
    const ve = todas.filter((x) => (x.anon || !blk.has(x.user_id)) && !den.has(x.id)), alta = [...ve].sort((a, b) => somaDe(b.r) - somaDe(a.r) || b.criada_em - a.criada_em).slice(0, LISTA), novas = ve.slice(0, LISTA);
    const l = new Map(); for (const x of [...minhas.slice(0, LISTA), ...alta, ...novas]) if (!l.has(x.id)) l.set(x.id, x);
    const pode = podePropor(user, D) && !ofc, ult = pode ? await ultima(env, user) : 0;
    return json({ on: true, meta: M.meta, pode, est: user.role === D.ROLE_EST, ...(ult + SEMANA > Date.now() ? { espera: ult + SEMANA } : {}), lista: [...l.values()].map((x) => ({ ...saida(x, M.meta, ofc ? '' : user.id), ...(ap.has(x.id) ? { apoio: true } : {}) })), alta: alta.map((x) => x.id), novas: novas.map((x) => x.id), minhas: minhas.slice(0, LISTA).map((x) => x.id) });
  }
  if (ofc) throw new HttpError(403, 'Saia do modo UniRad para usar o mural.');
  if (p === R && m === 'POST') {
    if (user.role === D.ROLE_EST) throw new HttpError(403, 'Estudantes apoiam. Propor é para técnicos e tecnólogos com selo azul.');
    if (!podePropor(user, D)) throw new HttpError(403, 'Para propor, é preciso ter o selo azul.');
    const b = await readJson(req), q = limpo(b.q), pedido = limpo(b.pedido), id = ID.test(String(b.cid || '')) ? b.cid : crypto.randomUUID();
    if (!CENSO_TEMAS.includes(b.tema)) throw bad('Escolha o tema que será levado ao conselho.');
    if (q.length < 10 || q.length > 140) throw bad('Escreva a pergunta, com 10 a 140 letras.');
    if (!Object.prototype.hasOwnProperty.call(DUAS, String(b.par))) throw bad('Escolha Sim ou não, ou Concordo ou não concordo.');
    if (pedido.length < 15 || pedido.length > 140) throw bad('Escreva o que vamos pedir ao conselho, com 15 a 140 letras.');
    const er = propConfere(q) || propConfere(pedido); if (er) throw bad(er);
    const agora = Date.now(), r = await env.DB.prepare(`INSERT INTO censo_propostas (id, user_id, anon, tema, par, q, pedido, criada_em) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE NOT EXISTS (SELECT 1 FROM censo_propostas WHERE user_id = ?2 AND criada_em > ?9) ON CONFLICT (id) DO NOTHING`).bind(id, user.id, b.anon === true ? 1 : 0, b.tema, b.par, q, pedido, agora, agora - SEMANA).run();
    if (!r.meta.changes) { if (await env.DB.prepare('SELECT 1 AS x FROM censo_propostas WHERE id = ? AND user_id = ?').bind(id, user.id).first()) return json({ id, dup: true }); throw new HttpError(409, 'Você já fez uma proposta nesta semana.'); }
    esquece(); return json({ id }, 201);
  }
  const f = p.match(/^\/api\/censo\/propostas\/([0-9a-f-]{36})(?:\/(apoio|denunciar))?$/); if (!f) return null;
  const id = f[1], x = await env.DB.prepare('SELECT user_id, anon, estado FROM censo_propostas WHERE id = ?').bind(id).first(), some = () => new HttpError(404, 'Esta proposta não está mais no mural.'); if (!x || x.estado === 'x') throw some();
  if (!f[2] && m === 'DELETE') {
    if (x.user_id !== user.id) throw some(); if (x.estado === 'ok') throw new HttpError(409, 'Esta proposta já virou votação.');
    /* fica só a data, para valer o limite de uma por semana */
    await env.DB.batch([env.DB.prepare("UPDATE censo_propostas SET estado = 'x', q = '', pedido = '', motivo = NULL WHERE id = ?").bind(id), ...tira(env, id)]); esquece(); return json({ ok: true });
  }
  if (m !== 'POST' || !f[2]) return null;
  if (x.estado !== 'ap') throw some(); if (!x.anon && (await bloqueados(env, user.id, [x.user_id])).has(x.user_id)) throw some();
  const b = await readJson(req);
  if (f[2] === 'denunciar') {
    if (x.user_id === user.id) throw new HttpError(403, 'Esta proposta é sua.'); if (!MOTIVOS.includes(b.motivo)) throw bad('Escolha o motivo.');
    const r = await env.DB.batch([env.DB.prepare('INSERT INTO censo_prop_den (user_id, prop_id, motivo) VALUES (?, ?, ?) ON CONFLICT (user_id, prop_id) DO NOTHING').bind(user.id, id, b.motivo),
      env.DB.prepare(`UPDATE censo_propostas SET den = den + 1, estado = CASE WHEN den + 1 >= ${DEN_MAX} AND estado = 'ap' THEN 'den' ELSE estado END WHERE id = ? AND changes() > 0`).bind(id)]);
    if (r[0].meta.changes) { const g = await env.DB.prepare('SELECT estado FROM censo_propostas WHERE id = ?').bind(id).first(); if (!g || g.estado !== 'ap') esquece(); }
    return json({ ok: true });
  }
  if (!calma(user.id)) throw new HttpError(429, 'Muitos apoios em pouco tempo. Espere um minuto.');
  const reg = Number(user.region), on = b.on !== false; if (on && !(reg >= 1 && reg <= 19)) throw bad('Escolha a sua região no perfil antes de apoiar.');
  const M = mem && mem.l.get(id);
  if (on) {
    const r = await env.DB.batch([env.DB.prepare('INSERT INTO censo_apoiou (user_id, prop_id, region) VALUES (?, ?, ?) ON CONFLICT (user_id, prop_id) DO NOTHING').bind(user.id, id, reg),
      env.DB.prepare('INSERT INTO censo_apoios (prop_id, region, n) SELECT ?, ?, 1 WHERE changes() > 0 ON CONFLICT (prop_id, region) DO UPDATE SET n = n + 1').bind(id, reg)]);
    if (r[0].meta.changes && M) M.r[reg] = (M.r[reg] || 0) + 1;
  } else { /* tira da mesma região em que foi somado */
    const de = await env.DB.prepare('SELECT region FROM censo_apoiou WHERE user_id = ? AND prop_id = ?').bind(user.id, id).first();
    if (de) { const r = await env.DB.batch([env.DB.prepare('DELETE FROM censo_apoiou WHERE user_id = ? AND prop_id = ?').bind(user.id, id), env.DB.prepare('UPDATE censo_apoios SET n = n - 1 WHERE prop_id = ? AND region = ? AND n > 0 AND changes() > 0').bind(id, de.region)]); if (r[0].meta.changes && M && M.r[de.region]) M.r[de.region]--; }
  }
  return json({ ok: true, on });
}

/* ---- Painel do fundador › Censo ---- GET /api/admin/censo/propostas · POST /meta { meta } · POST /:id { acao, motivo, sino } */
export async function propostasAdmin(req, env, user, p, m, D) {
  const { json, bad, readJson, HttpError } = D, R = '/api/admin/censo/propostas'; if (p !== R && !p.startsWith(R + '/')) return null;
  if (!(await hasPropostas(env))) { if (m === 'GET') return json({ on: false }); throw new HttpError(409, 'As tabelas do mural ainda não foram criadas.'); }
  if (p === R && m === 'GET') {
    esquece(); const M = await mural(env), onde = "p.estado = 'den'", den = await poeSomas(env, await leProps(env, onde, []), onde, []), sai = (x) => ({ ...saida(x, M.meta, ''), den: x.den });
    const l = [...M.l.values()].map(sai).sort((a, b) => b.n - a.n);
    return json({ on: true, meta: M.meta, sino: await sinoDe(env), prontas: l.filter((x) => x.n >= M.meta), abertas: l.filter((x) => x.n < M.meta), denunciadas: den.map(sai) });
  }
  if (m !== 'POST') return null; const b = await readJson(req);
  if (p === R + '/meta') { const n = Number(b.meta); if (!Number.isInteger(n) || n < 1 || n > 5000) throw bad('A meta vai de 1 a 5.000 apoios.'); await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(META_K, String(n)).run(); esquece(); return json({ meta: n }); }
  const id = p.slice(R.length + 1); if (!ID.test(id)) return null;
  const x = await env.DB.prepare('SELECT * FROM censo_propostas WHERE id = ?').bind(id).first(); if (!x || x.estado === 'x') throw new HttpError(404, 'Proposta não encontrada.');
  const muda = async (de, para, motivo = null) => { const r = await env.DB.prepare('UPDATE censo_propostas SET estado = ?, motivo = ? WHERE id = ? AND estado = ?').bind(para, motivo, id, de).run(); esquece(); if (!r.meta.changes) throw new HttpError(409, 'Esta proposta já foi decidida.'); };
  if (b.acao === 'apagar') { await env.DB.batch([env.DB.prepare('DELETE FROM censo_propostas WHERE id = ?').bind(id), ...tira(env, id)]); esquece(); return json({ ok: true }); }
  if (b.acao === 'recusar') { if (!RECUSAS.includes(b.motivo)) throw bad('Escolha o motivo.'); await muda(x.estado === 'den' ? 'den' : 'ap', 'nao', b.motivo); return json({ ok: true }); }
  if (b.acao === 'voltar') { await env.DB.prepare("UPDATE censo_propostas SET estado = 'ap', den = 0 WHERE id = ? AND estado = 'den'").bind(id).run(); esquece(); return json({ ok: true }); }
  if (b.acao !== 'aprovar') throw bad('Ação inválida.');
  if (x.estado === 'ok') return json({ id: x.post_id, dup: true });
  const n = (await env.DB.prepare('SELECT SUM(n) AS n FROM censo_apoios WHERE prop_id = ?').bind(id).first()).n || 0; if (n < (await metaDe(env))) throw new HttpError(409, 'Esta proposta ainda não chegou à meta de apoios.');
  const er = propConfere(x.q) || propConfere(x.pedido); if (er) throw bad(er);
  const post = crypto.randomUUID(); await muda('ap', 'ok'); /* primeiro a decisão: dois toques abrem uma votação só */
  try { await abreVotacao(env, { cid: post, tipo: 'opiniao', par: x.par, tema: x.tema, pedido: x.pedido, q: x.q, censo: true, dias: 0, sino: b.sino === true }, D); await env.DB.prepare('UPDATE censo_propostas SET post_id = ? WHERE id = ?').bind(post, id).run(); }
  catch (e) { await env.DB.prepare("UPDATE censo_propostas SET estado = 'ap' WHERE id = ? AND post_id IS NULL").bind(id).run(); esquece(); throw e; }
  if (!x.anon) D.titulo(x.user_id); /* "Voz da categoria": só para quem propôs com o nome */
  return json({ id: post }, 201);
}
/* conta apagada: saem as propostas, os apoios e as denúncias dela. Das que já viraram votação some a pessoa; as somas por região não têm ninguém */
export async function apagaPropostas(env, uid) {
  if (!(await hasPropostas(env))) return;
  const l = (await env.DB.prepare('SELECT id, estado FROM censo_propostas WHERE user_id = ?').bind(uid).all()).results, job = [];
  for (const x of l) job.push(env.DB.prepare('DELETE FROM censo_propostas WHERE id = ?').bind(x.id), ...tira(env, x.id));
  job.push(env.DB.prepare('DELETE FROM censo_apoiou WHERE user_id = ?').bind(uid), env.DB.prepare('DELETE FROM censo_prop_den WHERE user_id = ?').bind(uid)); await env.DB.batch(job); esquece();
}
