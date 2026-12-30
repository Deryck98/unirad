import { erroLimpo } from '../limites.js';
/* REGISTRO DE FALHAS DO APP (Painel › Falhas): tela que quebrou, "Não carregou" e falha ao enviar.
   LGPD: nunca guarda quem foi, nem texto digitado, nome, e-mail, código ou publicação. Só o tipo, a tela, a parte do app, a versão e o
   tipo de aparelho; tudo passa por listas fechadas aqui no servidor, mesmo que o app mande outra coisa.
   A mesma falha no mesmo dia é uma linha só, com contador. Some sozinha 30 dias depois da última vez.
   Custo por envio: até 10 + 300 leituras (pw_log e idx_falhas_ultima) e de 2 a 6 gravações. O Painel lê 31 linhas por página. */
const DAY = 86400000, FALHAS_DIAS = 30, FALHAS_HORA = 10, DIFERENTES_DIA = 300;
let ligada = false;
export async function hasFalhas(env) { if (!ligada) { try { await env.DB.prepare('SELECT chave FROM falhas LIMIT 0').all(); ligada = true; } catch { /* ainda sem a migração */ } } return ligada; }
const aparelho = (ua, app) => {
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'Mac' : 'Outro';
  const nav = /SamsungBrowser/.test(ua) ? 'Samsung' : /Edg/.test(ua) ? 'Edge' : /OPR/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'outro navegador';
  return `${so} · ${nav}${app ? ' · app instalado' : ''}`;
};
const ALVO = /^[a-z]{2,16}(\/[a-z]{2,16})?$/;
function limpa(x) {
  if (!x || typeof x !== 'object') return null;
  const tela = /^[a-z0-9-]{1,20}$/.test(x.tela) ? x.tela : 'outra', versao = /^\d{1,5}$/.test(x.v) ? String(x.v) : '?';
  if (x.tipo === 'quebrou') {
    const onde = /^[a-z]{1,12}\.js:\d{1,6}$/.test(x.onde) ? ` (${x.onde})` : '';
    return { tipo: 'quebrou', tela, versao, msg: erroLimpo(x.msg) + onde };
  }
  if (x.tipo !== 'lista' && x.tipo !== 'envio') return null;
  const st = Number(x.st), porque = st === 0 ? 'sem resposta da internet' : st === 1 ? 'demorou demais' : st >= 500 && st <= 599 ? `erro ${st | 0} do servidor` : null;
  if (!porque) return null;
  return { tipo: x.tipo, tela, versao, msg: `${ALVO.test(x.alvo) ? x.alvo : 'outro'}: ${porque}` };
}
/* recebe até 5 falhas por envio, com ou sem conta aberta. Limite por rede e hora; passou, ignora em silêncio */
export async function recebeFalhas(req, env, { json, pwAllow, sha256 }) {
  const vazio = () => new Response(null, { status: 204 });
  if (!(await hasFalhas(env))) return vazio();
  let b; try { const t = await req.text(); if (t.length > 4000) return vazio(); b = JSON.parse(t); } catch { return vazio(); }
  const l = (Array.isArray(b && b.itens) ? b.itens : []).slice(0, 5).map(limpa).filter(Boolean); if (!l.length) return vazio();
  if (!(await pwAllow(env, 'flh:' + (req.headers.get('cf-connecting-ip') || 'x'), FALHAS_HORA, 3600000))) return vazio();
  const now = Date.now(), dia = Math.floor(now / DAY), ap = aparelho(req.headers.get('user-agent') || '', b.app === true);
  await env.DB.batch(await Promise.all(l.map(async (x) => env.DB.prepare(`INSERT INTO falhas (chave, tipo, tela, msg, versao, aparelho, n, primeira, ultima)
    SELECT ?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?7 WHERE (SELECT COUNT(*) FROM (SELECT 1 FROM falhas WHERE ultima >= ?8 LIMIT ${DIFERENTES_DIA})) < ${DIFERENTES_DIA}
    ON CONFLICT (chave) DO UPDATE SET n = n + 1, ultima = excluded.ultima`)
    .bind(await sha256([x.tipo, x.tela, x.msg, x.versao, ap, dia].join('|')), x.tipo, x.tela, x.msg, x.versao, ap, now, dia * DAY))));
  return vazio();
}
export async function listaFalhas(env, url, { json }) {
  if (!(await hasFalhas(env))) return json({ off: true, itens: [], next: null });
  const m = /^(\d{1,16})\.([0-9a-f]{64})$/.exec(url.searchParams.get('antes') || ''), t = m ? Number(m[1]) : 9e15, k = m ? m[2] : 'g';
  const r = (await env.DB.prepare('SELECT chave, tipo, tela, msg, versao, aparelho, n, primeira, ultima FROM falhas WHERE ultima <= ?1 AND (ultima < ?1 OR chave < ?2) ORDER BY ultima DESC, chave DESC LIMIT 31').bind(t, k).all()).results;
  const l = r.slice(0, 30), u = l[29];
  return json({ itens: l.map(({ chave, ...x }) => ({ id: chave.slice(0, 16), ...x })), next: r.length > 30 ? `${u.ultima}.${u.chave}` : null });
}
export async function limpaFalhas(env) { if (await hasFalhas(env)) await env.DB.prepare('DELETE FROM falhas WHERE ultima < ?').bind(Date.now() - FALHAS_DIAS * DAY).run(); }
