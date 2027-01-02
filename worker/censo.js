/* CENSO DA RADIOLOGIA (migração 0077): votações da conta oficial com resultado por região do CRTR.
   Votação não é enquete: só existe para levar um pedido ao conselho. Por isso toda votação tem um tema da lista (CENSO_TEMAS) e o pedido escrito.
   Voto secreto: o banco guarda que a pessoa votou (censo_votou) e a soma da região (censo_soma), nunca quem votou em quê nem a hora do voto.
   Por isso não dá para trocar o voto, e o servidor não sabe dizer "o seu voto": essa marca fica só no aparelho da pessoa.
   Nenhuma região com menos de MIN votos tem o resultado enviado ao app. Estudante vota só em pergunta de opinião e entra na região 0:
   fica fora dos números da categoria, numa linha separada, só do Brasil.
   Sem as tabelas, nada disto aparece e o app fica igual a antes. */
export const CENSO_META = 5000, CENSO_MIN = 10;
/* os mesmos do app (CS_TEMAS) */
export const CENSO_TEMAS = ['fisc', 'rt', 'prot', 'jorn', 'sal', 'reg', 'form'];
/* fora as faixas de valor, a resposta é sempre uma destas duas */
export const DUAS = { sim: ['Sim', 'Não'], conc: ['Concordo', 'Não concordo'] };
import { regHoje } from './regioes.js';
const DAY = 86400000, MEMO = 5 * 60000, G = 'censo', REGS = 19, SINO_K = 'censo_sino', SINO_CADA = 7 * DAY;
let ok = false;
export async function hasCenso(env) {
  if (!ok) { try { await env.DB.batch(['SELECT post_id, tipo, tema, pedido, opcoes, crtr, censo, fim, criada_em FROM censo_votacoes LIMIT 0', 'SELECT user_id, post_id FROM censo_votou LIMIT 0', 'SELECT n FROM censo_soma LIMIT 0'].map((q) => env.DB.prepare(q))); ok = true; } catch { /* 0077 ainda não aplicada */ } }
  return ok;
}
/* mural de propostas (0078, em propostas.js) */
let okP = false;
export async function hasPropostas(env) {
  if (!okP && (await hasCenso(env))) { try { await env.DB.batch(['SELECT id, user_id, anon, tema, par, q, pedido, estado, motivo, den, post_id, criada_em FROM censo_propostas LIMIT 0', 'SELECT user_id, prop_id, region FROM censo_apoiou LIMIT 0', 'SELECT prop_id, region, n FROM censo_apoios LIMIT 0', 'SELECT user_id, prop_id, motivo FROM censo_prop_den LIMIT 0'].map((q) => env.DB.prepare(q))); okP = true; } catch { /* 0078 ainda não aplicada */ } }
  return okP;
}
/* "Leve ao seu CRTR" e quadro de respostas (0080, em oficios.js) */
let okO = false;
export async function hasOficios(env) {
  if (!okO && (await hasCenso(env))) { try { await env.DB.batch(['SELECT user_id, tema, region, est FROM censo_oficio_enviou LIMIT 0', 'SELECT region, tema, n FROM censo_oficio_soma LIMIT 0', 'SELECT id, orgao, tema, enviado, protocolo, situacao, respondido, mudou_em FROM censo_oficio_quadro LIMIT 0'].map((q) => env.DB.prepare(q))); okO = true; } catch { /* 0080 ainda não aplicada */ } }
  return okO;
}
/* ---- memória do servidor: a lista de votações (poucas linhas) e as somas, por 5 minutos ---- */
let lista = null; const somas = new Map();
async function votacoes(env, desde = 0) { /* desde: existe um post oficial mais novo do que a lista guardada? lê de novo */
  if (lista && Date.now() - lista.t < MEMO && desde < lista.t) return lista.l;
  const t = Date.now(), r = (await env.DB.prepare('SELECT v.*, p.text AS t FROM censo_votacoes v JOIN posts p ON p.id = v.post_id').all()).results;
  lista = { t, l: new Map(r.sort((a, b) => b.criada_em - a.criada_em).map((v) => [v.post_id, { ...v, o: JSON.parse(v.opcoes) }])) };
  return lista.l;
}
/* as linhas de uma votação: { região: [n de cada resposta] }, pela chave (post_id, region, opt) */
async function soma(env, id) {
  const m = somas.get(id); if (m && Date.now() - m.t < MEMO) return m.r;
  const r = {}; for (const x of (await env.DB.prepare('SELECT region, opt, n FROM censo_soma WHERE post_id = ?').bind(id).all()).results) (r[x.region] = r[x.region] || [])[x.opt] = x.n;
  if (somas.size > 60) somas.clear(); somas.set(id, { t: Date.now(), r }); return r;
}
const mais = (id, reg, opt) => { const m = somas.get(id); if (m) { const l = m.r[reg] = m.r[reg] || []; l[opt] = (l[opt] || 0) + 1; } };
const aberta = (v) => !v.fim || v.fim > Date.now(); /* fim 0 = sem prazo: fica aberta até alguém encerrar */
const total = (l) => (l || []).reduce((a, n) => a + (n || 0), 0);
/* porcentagens inteiras que somam 100. Quando quase todos responderam igual (mais de 90%) num grupo pequeno, ou todos responderam igual, só "mais de 90%" é dito: assim ninguém descobre o voto de um colega */
function pct(l, k) {
  const v = Array.from({ length: k }, (_, i) => (l && l[i]) || 0), t = total(v), q = v.findIndex((n) => n / t > 0.9 && (t < 50 || n === t)); if (q >= 0) return { q };
  const x = v.map((n) => (n / t) * 100), p = x.map(Math.floor); let f = 100 - p.reduce((a, n) => a + n, 0);
  for (const i of x.map((n, i) => i).sort((a, b) => x[b] - p[b] - (x[a] - p[a]) || a - b)) if (f-- > 0) p[i]++;
  return { p };
}
const res = (l, k) => { const n = total(l); return n >= CENSO_MIN ? { n, ...pct(l, k) } : { n }; };
/* Brasil: entra cada região com 10 votos ou mais; as menores só entram juntas, e só quando somam 10 ou mais */
function brasil(s, k) {
  let n = 0; const a = Array(k).fill(0), b = Array(k).fill(0);
  for (let r = 1; r <= REGS; r++) { const l = s[r], t = total(l); if (!t) continue; n += t; for (let i = 0; i < k; i++) (t >= CENSO_MIN ? a : b)[i] += l[i] || 0; }
  const ta = total(a), tb = total(b), l = tb >= CENSO_MIN ? a.map((x, i) => x + b[i]) : a;
  return ta || tb >= CENSO_MIN ? { n, ...pct(l, k) } : { n };
}
const gente = async (env) => { const s = await soma(env, G); let n = 0; for (const r in s) n += total(s[r]); return n; };
const est = (user, D) => user.role === D.ROLE_EST;
async function saida(env, user, v, votei, g, D, todas) {
  const s = await soma(env, v.post_id), k = v.o.length, e = res(s[0], k), rs = {};
  if (todas) for (let r = 1; r <= REGS; r++) if (total(s[r])) rs[r] = res(s[r], k);
  return { id: v.post_id, t: v.t, tema: v.tema, pedido: v.pedido, o: v.o, tipo: v.tipo, crtr: !!v.crtr, censo: !!v.censo, fim: v.fim, aberta: aberta(v), votei, pode: !(v.crtr && est(user, D)), reg: user.region, mine: res(s[user.region], k), br: brasil(s, k), ...('p' in e || 'q' in e ? { est: e } : {}), gente: g, meta: CENSO_META, ...(todas ? { rs } : {}) };
}
const votados = async (env, user, ids) => (ids.length ? new Set((await env.DB.prepare(`SELECT post_id FROM censo_votou WHERE user_id = ? AND post_id IN (${ids.map(() => '?').join(',')})`).bind(user.id, ...ids).all()).results.map((x) => x.post_id)) : new Set());

/* feed e post aberto: marca com "censo" as publicações oficiais que são votação */
export async function censoNosPosts(env, user, posts, D) {
  const c = posts.filter((p) => p.official && !p.poll && p.cat === 'geral'); if (!c.length || !(await hasCenso(env))) return;
  const l = await votacoes(env, Math.max(...c.map((p) => p.created_at || 0))), m = c.filter((p) => l.has(p.id)); if (!m.length) return;
  const vt = await votados(env, user, [...new Set(m.map((p) => p.id))]), g = await gente(env);
  for (const p of m) p.censoOut = await saida(env, user, l.get(p.id), vt.has(p.id), g, D);
}
/* contador do Início: a votação aberta mais nova do Censo. Vai junto com o que o Início já pede (/api/termometro) */
export async function censoInicio(env, user, ROLE_EST) {
  if (!(await hasCenso(env))) return null;
  const l = [...(await votacoes(env)).values()].filter(aberta).slice(0, 12), prop = await hasPropostas(env); if (!l.some((x) => x.censo)) return prop ? { gente: await gente(env), meta: CENSO_META, falta: null, prop: true } : null; /* sem votação aberta: a linha fina leva ao mural */
  const pode = l.filter((v) => !(v.crtr && user.role === ROLE_EST)), vt = await votados(env, user, pode.map((v) => v.post_id)), f = pode.find((v) => !vt.has(v.post_id));
  return { gente: await gente(env), meta: CENSO_META, falta: f ? { id: f.post_id, t: f.t, tema: f.tema, pedido: f.pedido, fim: f.fim } : null }; /* falta: a mais nova em que a pessoa ainda pode votar */
}
export const ehVotacao = async (env, id) => (await hasCenso(env)) && !!(await env.DB.prepare('SELECT 1 AS x FROM censo_votacoes WHERE post_id = ?').bind(id).first());
/* a publicação foi apagada: a votação sai junto. As participações no Censo ('censo') ficam */
export async function apagaVotacao(env, id) {
  if (!(await ehVotacao(env, id))) return;
  await env.DB.batch(['votacoes', 'soma', 'votou'].map((t) => env.DB.prepare(`DELETE FROM censo_${t} WHERE post_id = ?`).bind(id))); lista = null; somas.delete(id);
}
/* conta apagada: some a marca de que a pessoa votou; as somas não têm ninguém */
export async function apagaCenso(env, id) { if (await hasCenso(env)) await env.DB.prepare('DELETE FROM censo_votou WHERE user_id = ?').bind(id).run(); }

/* GET /api/censo: votações (as 12 mais novas), participação por região e a meta · POST /api/censo/voto { id, opt } */
export async function censoApi(req, env, user, p, m, D) {
  const { json, bad, readJson, HttpError } = D, on = await hasCenso(env);
  if (p === '/api/censo' && m === 'GET') {
    if (!on) return json({ on: false });
    const l = [...(await votacoes(env)).values()].slice(0, 12), ids = l.map((v) => v.post_id), vt = await votados(env, user, ids), g = await gente(env), s = await soma(env, G), regs = {};
    for (let r = 1; r <= REGS; r++) if (regHoje(r) === r) regs[r] = total(s[r]);
    return json({ on, ...((await hasPropostas(env)) ? { prop: true } : {}), ...((await hasOficios(env)) ? { con: true } : {}), gente: g, meta: CENSO_META, regs, vots: await Promise.all(l.map((v) => saida(env, user, v, vt.has(v.post_id), g, D, true))) });
  }
  if (p !== '/api/censo/voto' || m !== 'POST') return null;
  if (!on) throw new HttpError(409, 'As votações chegam em breve.');
  if (user.rxId === 'unirad') throw new HttpError(403, 'Saia do modo UniRad para votar.');
  const b = await readJson(req), id = String(b.id || ''), opt = b.opt, v0 = /^[0-9a-f-]{36}$/.test(id) ? await env.DB.prepare('SELECT v.*, p.text AS t FROM censo_votacoes v JOIN posts p ON p.id = v.post_id WHERE v.post_id = ?').bind(id).first() : null;
  if (!v0) throw new HttpError(404, 'Votação não encontrada.'); const v = { ...v0, o: JSON.parse(v0.opcoes) };
  if (!Number.isInteger(opt) || opt < 0 || opt >= v.o.length) throw bad('Resposta inválida.');
  if (!aberta(v)) throw new HttpError(409, 'Esta votação já terminou.');
  if (v.crtr && est(user, D)) throw new HttpError(403, 'Votar em pergunta de salário e escala: disponível para quem tem CRTR.');
  const reg = est(user, D) ? 0 : Number(user.region); if (!(reg >= 0 && reg <= REGS) || (!reg && !est(user, D))) throw bad('Escolha a sua região no perfil antes de votar.');
  /* tudo entra junto ou nada entra. A soma só sobe quando a marca de quem votou é nova (changes() da gravação anterior) */
  const par = (pid, o) => [env.DB.prepare('INSERT INTO censo_votou (user_id, post_id) VALUES (?, ?) ON CONFLICT (user_id, post_id) DO NOTHING').bind(user.id, pid),
    env.DB.prepare('INSERT INTO censo_soma (post_id, region, opt, n) SELECT ?, ?, ?, 1 WHERE changes() > 0 ON CONFLICT (post_id, region, opt) DO UPDATE SET n = n + 1').bind(pid, reg, o)];
  const r = await env.DB.batch([...par(id, opt), ...(v.censo ? par(G, 0) : [])]), novo = r[0].meta.changes > 0;
  if (novo) mais(id, reg, opt); if (v.censo && r[2].meta.changes > 0) mais(G, reg, 0);
  return json({ ja: !novo, censo: await saida(env, user, v, true, await gente(env), D, true) });
}

/* números do dossiê, lidos na hora: por região do CRTR só com o mínimo de votos; estudantes numa linha separada, só do Brasil */
export async function censoNumeros(env) {
  lista = null; somas.clear(); const g = await soma(env, G), vots = []; let prof = 0; for (let r = 1; r <= REGS; r++) prof += total(g[r]);
  for (const v of [...(await votacoes(env)).values()].filter((x) => x.censo).slice(0, 12)) {
    const s = await soma(env, v.post_id), k = v.o.length, rs = {}; for (let r = 1; r <= REGS; r++) if (regHoje(r) === r && total(s[r]) >= CENSO_MIN) rs[r] = res(s[r], k);
    vots.push({ id: v.post_id, t: v.t, tema: v.tema, pedido: v.pedido, o: v.o, aberta: aberta(v), br: brasil(s, k), est: total(s[0]) >= CENSO_MIN ? res(s[0], k) : null, rs });
  }
  return { prof, est: total(g[0]), vots };
}
/* ---- Painel do fundador › Censo ---- */
export const sinoDe = async (env) => { const c = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(SINO_K).first(), t = Number(c && c.v) || 0; return t && t + SINO_CADA > Date.now() ? t + SINO_CADA : 0; };
/* abre a votação: pelo Painel ou por uma proposta aprovada, com as mesmas regras */
export async function abreVotacao(env, b, D) {
  const { bad, HttpError, PAY_POLL, gravar, avisar } = D;
  const pedido = String(b.pedido || '').replace(/\s+/g, ' ').trim(), q = String(b.q || '').replace(/\s+/g, ' ').trim(), tipo = b.tipo === 'valor' ? 'valor' : 'opiniao', o = tipo === 'valor' ? (Array.isArray(b.o) ? b.o : []).map((x) => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean) : DUAS[b.par] || [];
  const id = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(String(b.cid || '')) ? b.cid : crypto.randomUUID(); if (await ehVotacao(env, id)) return { id, dup: true };
  if (!CENSO_TEMAS.includes(b.tema)) throw bad('Escolha o tema que será levado ao conselho.');
  if (pedido.length < 15 || pedido.length > 140) throw bad('Escreva o que vamos pedir ao conselho, com 15 a 140 letras.');
  if (q.length < 10 || q.length > 140) throw bad('Escreva a pergunta, com 10 a 140 letras.');
  if (tipo !== 'valor' && !o.length) throw bad('Escolha Sim ou não, ou Concordo ou não concordo.');
  if (o.length < 2 || o.length > 5) throw bad('Escreva de 2 a 5 faixas.'); if (o.some((x) => x.length > 40)) throw bad('Cada faixa pode ter até 40 letras.');
  if (new Set(o.map((x) => x.toLowerCase())).size !== o.length) throw bad('Há duas faixas iguais.');
  if (tipo === 'valor' && !/oferec/i.test(q)) throw bad('Pergunta de valor é sobre o que estão oferecendo. Use a palavra "oferecendo" na pergunta.');
  if (![0, 15, 30, 90].includes(b.dias)) throw bad('Escolha o prazo da votação.'); /* 0 = sem prazo */
  const crtr = tipo === 'valor' || b.tema === 'sal' || b.tema === 'jorn' || PAY_POLL.test(q) || b.crtr === true, agora = Date.now();
  if (b.sino === true && (await sinoDe(env))) throw new HttpError(409, 'Já saiu um aviso de votação nesta semana. Desligue "Avisar no sino" para publicar agora.');
  await env.DB.prepare('INSERT INTO censo_votacoes (post_id, tipo, tema, pedido, opcoes, crtr, censo, fim, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, tipo, b.tema, pedido, JSON.stringify(o), crtr ? 1 : 0, b.censo === false ? 0 : 1, b.dias ? agora + b.dias * DAY : 0, agora).run();
  try { await gravar(id, q); } catch (e) { await env.DB.prepare('DELETE FROM censo_votacoes WHERE post_id = ?').bind(id).run(); throw e; } /* sem a publicação, a votação não fica */
  lista = null;
  if (b.sino === true) { await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(SINO_K, String(agora)).run(); try { await avisar(id, `Votação para levar ao conselho: ${q}`); } catch { /* o aviso é opcional */ } }
  return { id };
}
export async function censoAdmin(req, env, user, p, m, D) {
  const { json, readJson, HttpError } = D;
  if (!(await hasCenso(env))) { if (m === 'GET') return json({ on: false }); throw new HttpError(409, 'As tabelas do Censo ainda não foram criadas.'); }
  if (p === '/api/admin/censo' && m === 'GET') {
    lista = null; somas.clear(); const l = [...(await votacoes(env)).values()].slice(0, 30);
    return json({ on: true, gente: await gente(env), meta: CENSO_META, sino: await sinoDe(env), vots: await Promise.all(l.map(async (v) => { const s = await soma(env, v.post_id); let n = 0, regs = 0; for (let r = 1; r <= REGS; r++) { const t = total(s[r]); n += t; if (t >= CENSO_MIN) regs++; } return { id: v.post_id, t: v.t, fim: v.fim, aberta: aberta(v), n, est: total(s[0]), regs }; })) });
  }
  if (p === '/api/admin/censo' && m === 'POST') {
    const r = await abreVotacao(env, await readJson(req), D); return json(r, r.dup ? 200 : 201);
  }
  const f = p.match(/^\/api\/admin\/censo\/([0-9a-f-]{36})\/encerrar$/);
  if (f && m === 'POST') { const r = await env.DB.prepare('UPDATE censo_votacoes SET fim = ? WHERE post_id = ? AND (fim = 0 OR fim > ?)').bind(Date.now(), f[1], Date.now()).run(); lista = null; if (!r.meta.changes) throw new HttpError(404, 'Esta votação já terminou.'); return json({ ok: true }); }
  return null;
}
