/* ANIVERSÁRIO (migração 0073). A data é opcional e só o sistema usa: sai daqui apenas para a própria pessoa, no campo de Editar perfil.
   Nunca entra em perfil, lista, busca nem Painel. O /api/me leva só "já tem data?" e, no dia, a idade.
   29 de fevereiro: em ano sem esse dia, os parabéns vêm em 1º de março. */
import { fusoDe } from './titulos.js';
import { IDADE_MIN } from '../limites.js';
const DAY = 86400000, AVISO_H = 8, IDADE_MAX = 110;
let ok = false;
export async function hasNiver(env) {
  if (!ok) { try { await env.DB.prepare('SELECT dia FROM aniversarios LIMIT 0').all(); ok = true; } catch { /* 0073 ainda não aplicada */ } }
  return ok;
}
const hojeDe = (reg, t = Date.now()) => new Date(t - fusoDe(reg)).toISOString().slice(0, 10);
const bissexto = (a) => new Date(Date.UTC(a, 1, 29)).getUTCMonth() === 1;
/* os dias (MM-DD) que comemoram hoje */
const diasDe = (hoje) => [hoje.slice(5), ...(hoje.slice(5) === '03-01' && !bissexto(+hoje.slice(0, 4)) ? ['02-29'] : [])];
const idadeEm = (nasc, hoje) => +hoje.slice(0, 4) - +nasc.slice(0, 4) - (hoje.slice(5) < nasc.slice(5) ? 1 : 0);
const existe = (s) => { const d = new Date(s + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
const frase = (nome, idade) => `Parabéns pelos ${idade} anos, ${String(nome || '').trim().split(/\s+/)[0]}!`;
/* para o /api/me: { tem } e, no dia, a idade e a hora em que o dia acaba na região. Nunca a data */
const resumo = (nasc, user) => {
  const h = hojeDe(user.region); if (!nasc) return { tem: false };
  return { tem: true, ...(diasDe(h).includes(nasc.slice(5)) ? { idade: idadeEm(nasc, h), ate: Date.parse(h + 'T00:00:00Z') + fusoDe(user.region) + DAY } : {}) };
};
const ler = async (env, id) => ((await env.DB.prepare('SELECT nasc FROM aniversarios WHERE user_id = ?').bind(id).first()) || {}).nasc || null;
export async function niverDe(env, user) { try { return (await hasNiver(env)) ? { niver: resumo(await ler(env, user.id), user) } : {}; } catch { return {}; } }
/* os avisos dizem a idade: saem junto quando a data muda ou é apagada */
const limpaAvisos = (env, id) => env.DB.prepare("DELETE FROM notifications WHERE user_id = ? AND type = 'niver'").bind(id);
export async function apagaNiver(env, id) { if (await hasNiver(env)) await env.DB.prepare('DELETE FROM aniversarios WHERE user_id = ?').bind(id).run(); }
/* GET (a própria data) · PUT { nasc } · DELETE */
export async function niverApi(req, env, user, m, { json, bad, readJson, HttpError, notify, limite }) {
  if (!(await hasNiver(env))) { if (m === 'GET') return json({ on: false }); throw new HttpError(409, 'O aniversário chega em breve.'); }
  if (m === 'GET') return json({ on: true, nasc: await ler(env, user.id) });
  if (m === 'DELETE') { await env.DB.batch([env.DB.prepare('DELETE FROM aniversarios WHERE user_id = ?').bind(user.id), limpaAvisos(env, user.id)]); return json({ ok: true, niver: resumo(null, user) }); }
  if (m !== 'PUT') return null;
  const b = await readJson(req), nasc = String((b && b.nasc) || ''), hoje = hojeDe(user.region);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc) || !existe(nasc)) throw bad('Esse dia não existe. Confira o dia, o mês e o ano.');
  const idade = idadeEm(nasc, hoje);
  if (idade < IDADE_MIN) throw bad(`O UniRad é para quem tem ${IDADE_MIN} anos ou mais. Essa data não foi guardada.`);
  if (idade > IDADE_MAX) throw bad('Confira o ano.');
  if ((await ler(env, user.id)) === nasc) return json({ ok: true, niver: resumo(nasc, user) });
  await limite('nv');
  await env.DB.batch([env.DB.prepare('INSERT INTO aniversarios (user_id, nasc, dia, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET nasc = excluded.nasc, dia = excluded.dia, updated_at = excluded.updated_at').bind(user.id, nasc, nasc.slice(5), Date.now()), limpaAvisos(env, user.id)]);
  const r = resumo(nasc, user);
  /* contou no próprio dia, depois da hora do aviso: ele chega agora (só no sino: a pessoa já está com o app aberto) */
  if (r.idade && (Date.now() - fusoDe(user.region)) % DAY >= (AVISO_H + 1) * 3600000) await notify(env, { to: user.id, type: 'niver', snippet: frase(user.name, r.idade), push: false });
  return json({ ok: true, niver: r });
}
/* a cada 10 minutos, entre 8h e 8h59 de cada fuso: um aviso por pessoa no dia. Índice idx_aniversarios_dia; quem já recebeu fica de fora (idx_notif_user) */
export async function niverCron(env, notify, agora = Date.now()) {
  let n = 0;
  for (const [reg, regs] of [[1, 'NOT IN'], [19, 'IN']]) {
    if (Math.floor(((agora - fusoDe(reg)) % DAY) / 3600000) !== AVISO_H || !(await hasNiver(env))) continue;
    const hoje = hojeDe(reg, agora), dias = diasDe(hoje);
    const l = (await env.DB.prepare(`SELECT a.user_id, a.nasc, u.name FROM aniversarios a JOIN users u ON u.id = a.user_id WHERE a.dia IN (${dias.map(() => '?').join(',')}) AND u.suspended = 0 AND u.region ${regs} (12, 18, 19)
      AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = a.user_id AND n.created_at > ? AND n.type = 'niver')`).bind(...dias, agora - 20 * 3600000).all()).results;
    for (const x of l) { await notify(env, { to: x.user_id, type: 'niver', snippet: frase(x.name, idadeEm(x.nasc, hoje)) }).catch(() => {}); n++; }
  }
  return n;
}
