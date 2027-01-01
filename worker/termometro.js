/* TERMÔMETRO DO PLANTÃO (migração 0072) e REGIÃO DA SEMANA (sem tabela nova).
   Voto secreto: o banco guarda que a pessoa votou no dia (plantao_votou) e a soma da região (plantao_soma), nunca quem votou em quê.
   Por isso o servidor também não sabe dizer "o seu voto": essa marca fica só no aparelho da pessoa. O app mostra a soma logo depois do voto. */
import { fusoDe, tituloEv } from './titulos.js';
const DAY = 86400000, MIN_REG = 20;
let ok = false;
export async function hasTermo(env) {
  if (!ok) { try { await env.DB.prepare('SELECT dia FROM plantao_votou LIMIT 0').all(); await env.DB.prepare('SELECT n FROM plantao_soma LIMIT 0').all(); ok = true; } catch { /* 0072 ainda não aplicada */ } }
  return ok;
}
/* o dia no horário da região da pessoa */
const diaDe = (reg) => new Date(Date.now() - fusoDe(reg)).toISOString().slice(0, 10);
/* [tranquilo, corrido, caótico]. Chave (dia, region, v): até 3 linhas */
async function soma(env, dia, reg) {
  const r = [0, 0, 0]; for (const x of (await env.DB.prepare('SELECT v, n FROM plantao_soma WHERE dia = ? AND region = ?').bind(dia, reg).all()).results) if (x.v in r) r[x.v] = x.n;
  return r;
}
/* região da semana: a maior parte dos cadastrados que abriu o app nos últimos 7 dias, com 20 pessoas ou mais.
   Conta uma vez por dia (percorre users uma vez) e guarda em config; o resto do dia lê 1 linha, ou nenhuma */
let sem = null;
async function semana(env) {
  const d = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); if (sem && sem.d === d) return sem.r;
  let g = null; const c = await env.DB.prepare("SELECT v FROM config WHERE k = 'regsem'").first(); try { g = c && JSON.parse(c.v); } catch { /* conta de novo */ }
  if (!g || g.d !== d) {
    const l = (await env.DB.prepare("SELECT region, COUNT(*) AS n, SUM(last_seen > ?) AS s FROM users WHERE suspended = 0 AND id != 'unirad' GROUP BY region").bind(Date.now() - 7 * DAY).all()).results.filter((x) => x.region && x.s >= MIN_REG).sort((a, b) => b.s / b.n - a.s / a.n || b.s - a.s);
    g = { d, r: l.length ? { reg: l[0].region, pct: Math.round((l[0].s / l[0].n) * 100) } : null };
    await env.DB.prepare("INSERT INTO config (k, v) VALUES ('regsem', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(g)).run();
  }
  sem = g; return g.r;
}
export async function apagaTermo(env, id) { if (await hasTermo(env)) await env.DB.prepare('DELETE FROM plantao_votou WHERE user_id = ?').bind(id).run(); }
/* GET /api/termometro: já votei hoje?, a soma da minha região e a região da semana · POST { v: 0, 1 ou 2 }: um voto por dia */
export async function termoApi(req, env, user, m, { json, bad, readJson, HttpError, notify, censoInicio }) {
  const on = await hasTermo(env), dia = diaDe(user.region);
  if (m === 'GET') {
    const [vt, res, sm, cs] = await Promise.all([on ? env.DB.prepare('SELECT 1 AS x FROM plantao_votou WHERE user_id = ? AND dia = ?').bind(user.id, dia).first() : null, on ? soma(env, dia, user.region) : null, semana(env).catch(() => null), censoInicio ? censoInicio(env, user).catch(() => null) : null]);
    return json({ on, semana: sm, ...(cs ? { censo: cs } : {}), ...(on ? { dia, votei: !!vt, res } : {}) });
  }
  if (m !== 'POST') return null;
  if (!on) throw new HttpError(409, 'O Termômetro chega em breve.');
  const v = (await readJson(req)).v; if (![0, 1, 2].includes(v)) throw bad('Voto inválido.');
  /* as duas gravações entram juntas ou nenhuma entra; a soma só sobe quando a marca do dia é nova (changes() da gravação anterior) */
  const [a] = await env.DB.batch([
    env.DB.prepare('INSERT INTO plantao_votou (user_id, dia) VALUES (?, ?) ON CONFLICT (user_id, dia) DO NOTHING').bind(user.id, dia),
    env.DB.prepare('INSERT INTO plantao_soma (dia, region, v, n) SELECT ?, ?, ?, 1 WHERE changes() > 0 ON CONFLICT (dia, region, v) DO UPDATE SET n = n + 1').bind(dia, user.region, v)
  ]);
  const novo = a.meta.changes > 0; if (novo) await tituloEv(env, notify, user.id, ['plantao']);
  return json({ dia, ja: !novo, res: await soma(env, dia, user.region) });
}
