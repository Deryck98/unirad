/* CENSO › CONSELHO (migração 0080): "Leve ao seu CRTR", quadro de respostas dos conselhos, "Dia de cobrar o conselho" e os dados do dossiê.
   O UniRad não envia nada a nenhum conselho: a pessoa copia o modelo, envia pelo canal do órgão e toca em "Já enviei".
   O quadro não tem texto livre: só órgão, tema, datas, protocolo e situação. Assim não cabe nome de pessoa nem acusação.
   Quem marcou "Já enviei" nunca sai do servidor. Sem as tabelas, nada disto aparece e o app fica igual a antes. */
import { CENSO_TEMAS, censoNumeros, hasOficios } from './censo.js';
import { regHoje } from './regioes.js';
import { dossieLimpa } from '../limites.js';
import { poeFila } from './notify.js';
const DAY = 86400000, MEMO = 5 * 60000, SEMANA = 7 * DAY, DIA_K = 'censo_mutirao', SAIU_K = 'censo_mutirao_aviso', ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const SITUACOES = { env: 'Enviado', resp: 'Respondido', sem: 'Sem resposta há 30 dias', rec: 'Recusado por escrito' };
const TEMA_TX = { fisc: 'Fiscalização', rt: 'Responsabilidade técnica', prot: 'Proteção radiológica', jorn: 'Jornada e escala', sal: 'Salário e contratação', reg: 'Registro e anuidade', form: 'Formação e estágio' };
const REGS = Array.from({ length: 19 }, (_, i) => i + 1).filter((r) => regHoje(r) === r); /* as 17 regiões de hoje */
const hoje = (t = Date.now()) => new Date(t - 3 * 3600000).toISOString().slice(0, 10); /* dia em Brasília */
const ehDia = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v)) && new Date(Date.parse(v)).toISOString().slice(0, 10) === v;
const soma = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);

/* o que é igual para todo mundo fica na memória do servidor por 5 minutos */
let mem = null; const esquece = () => { mem = null; };
async function geral(env) {
  if (mem && Date.now() - mem.t < MEMO) return mem;
  const t = Date.now(), [s, q, c] = await env.DB.batch([env.DB.prepare('SELECT region, tema, n FROM censo_oficio_soma'), env.DB.prepare('SELECT id, orgao, tema, enviado, protocolo, situacao, respondido FROM censo_oficio_quadro ORDER BY enviado DESC, mudou_em DESC LIMIT 200'), env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(DIA_K)]);
  const r = {}; for (const x of s.results) if (x.n > 0) r[x.region] = (r[x.region] || 0) + x.n;
  return (mem = { t, r, quadro: q.results, dia: (c.results[0] && c.results[0].v) || '' });
}
const toques = new Map();
function calma(uid) { const t = Date.now(), x = toques.get(uid); if (!x || t - x.t > 60000) { if (toques.size > 2000) toques.clear(); toques.set(uid, { t, n: 1 }); return true; } return ++x.n <= 20; }

/* GET /api/censo/conselho · POST /api/censo/conselho/enviei { tema, on } */
export async function oficiosApi(req, env, user, p, m, D) {
  const { json, bad, readJson, HttpError } = D, R = '/api/censo/conselho'; if (p !== R && p !== R + '/enviei') return null;
  if (!(await hasOficios(env))) { if (p === R && m === 'GET') return json({ on: false }); throw new HttpError(409, 'Esta parte do Censo chega em breve.'); }
  if (p === R && m === 'GET') {
    const [M, eu] = await Promise.all([geral(env), env.DB.prepare('SELECT tema FROM censo_oficio_enviou WHERE user_id = ?').bind(user.id).all()]), regs = {}; for (const r of REGS) regs[r] = M.r[r] || 0;
    return json({ on: true, regs, est: M.r[0] || 0, meus: eu.results.map((x) => x.tema), quadro: M.quadro, dia: M.dia >= hoje() ? M.dia : '' });
  }
  if (m !== 'POST') return null;
  if (user.rxId === 'unirad') throw new HttpError(403, 'Saia do modo UniRad para marcar o envio.');
  const b = await readJson(req), on = b.on !== false; if (!CENSO_TEMAS.includes(b.tema)) throw bad('Escolha o tema do ofício.');
  if (!calma(user.id)) throw new HttpError(429, 'Muitos toques em pouco tempo. Espere um minuto.');
  const reg = regHoje(Number(user.region)), est = user.role === D.ROLE_EST; if (on && !REGS.includes(reg)) throw bad('Escolha a sua região no perfil antes de marcar.');
  /* a marca da pessoa e a soma entram juntas: a soma só muda quando a marca mudou (changes() da gravação anterior) */
  let onde = est ? 0 : reg, r;
  if (on) r = await env.DB.batch([env.DB.prepare('INSERT INTO censo_oficio_enviou (user_id, tema, region, est) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, tema) DO NOTHING').bind(user.id, b.tema, reg, est ? 1 : 0),
    env.DB.prepare('INSERT INTO censo_oficio_soma (region, tema, n) SELECT ?, ?, 1 WHERE changes() > 0 ON CONFLICT (region, tema) DO UPDATE SET n = n + 1').bind(onde, b.tema)]);
  else {
    const de = await env.DB.prepare('SELECT region, est FROM censo_oficio_enviou WHERE user_id = ? AND tema = ?').bind(user.id, b.tema).first(); if (!de) return json({ ok: true, on }); onde = de.est ? 0 : de.region;
    r = await env.DB.batch([env.DB.prepare('DELETE FROM censo_oficio_enviou WHERE user_id = ? AND tema = ?').bind(user.id, b.tema), env.DB.prepare('UPDATE censo_oficio_soma SET n = n - 1 WHERE region = ? AND tema = ? AND n > 0 AND changes() > 0').bind(onde, b.tema)]);
  }
  const novo = r[0].meta.changes > 0; if (novo && mem) mem.r[onde] = Math.max(0, (mem.r[onde] || 0) + (on ? 1 : -1));
  return json({ ok: true, on, novo });
}

/* aviso de retorno: só para quem tocou em "Já enviei" na região daquele CRTR (CONTER: em qualquer região), no máximo 1 por semana para cada pessoa.
   Quem já recebeu um nesta semana e ainda não leu vê o texto mais novo na mesma linha, sem aviso a mais */
async function avisaRetorno(env, o) {
  const agora = Date.now(), de = agora - SEMANA, nome = o.orgao ? `CRTR da ${o.orgao}ª Região` : 'CONTER', tx = `${nome}: o ofício sobre ${TEMA_TX[o.tema]} agora está como "${SITUACOES[o.situacao]}".`;
  const quem = `SELECT DISTINCT e.user_id AS id FROM censo_oficio_enviou e${o.orgao ? ' WHERE e.region = ?4' : ''}`, a = [tx, o.id, de, ...(o.orgao ? [o.orgao] : [])], N = o.orgao ? '?5' : '?4';
  const r = await env.DB.batch([
    env.DB.prepare(`UPDATE notifications SET snippet = ?1, ref = ?2 WHERE type = 'oficio' AND read = 0 AND created_at > ?3 AND user_id IN (${quem})`).bind(...a),
    env.DB.prepare(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) SELECT lower(hex(randomblob(16))), w.id, 'oficio', NULL, 'UniRad', ?2, ?1, 1, ${N}, 0 FROM (${quem}) w CROSS JOIN users u ON u.id = w.id AND u.suspended = 0
      WHERE NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = w.id AND n.created_at > ?3 AND n.type = 'oficio')`).bind(...a, agora), poeFila(env, 'oficio', agora, '/?go=censo')]); /* no celular também; a atualização de um aviso ainda não lido não avisa de novo */
  return r[1].meta.changes;
}
/* "Dia de cobrar o conselho": no dia marcado no Painel, das 8h às 21h, um aviso no sino e no celular de quem entrou no app nos últimos 30 dias.
   Duas datas ficam sempre a 7 dias ou mais uma da outra, então ninguém recebe mais de um por semana */
export async function mutiraoAviso(env, agora = Date.now()) {
  const h = new Date(agora - 3 * 3600000).getUTCHours(); if (h < 8 || h > 20 || !(await hasOficios(env))) return 0;
  const c = Object.fromEntries((await env.DB.prepare('SELECT k, v FROM config WHERE k IN (?, ?)').bind(DIA_K, SAIU_K).all()).results.map((x) => [x.k, x.v])), d = hoje(agora); if (c[DIA_K] !== d || (c[SAIU_K] && soma(c[SAIU_K], 7) > d)) return 0;
  const r = await env.DB.batch([
    env.DB.prepare('INSERT INTO config (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = excluded.v WHERE config.v <> excluded.v').bind(SAIU_K, d),
    env.DB.prepare(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) SELECT lower(hex(randomblob(16))), u.id, 'mutirao', NULL, 'UniRad', ?1, 'Hoje é o Dia de cobrar o conselho. O modelo de ofício para o CRTR da sua região está no Censo.', 1, ?2, 0
      FROM users u WHERE changes() > 0 AND u.suspended = 0 AND u.id <> 'unirad' AND u.last_seen > ?3`).bind(d, agora, agora - 30 * DAY), poeFila(env, 'mutirao', agora, '/?go=censo')]);
  return r[1].meta.changes;
}

/* ---- Painel do fundador › Censo ---- GET /api/admin/censo/conselho · POST /mutirao { dia } · POST /quadro { … } · DELETE /quadro/:id · GET /dossie */
export async function oficiosAdmin(req, env, user, p, m, D) {
  const { json, bad, readJson, HttpError } = D, R = '/api/admin/censo/conselho'; if (p !== R && !p.startsWith(R + '/')) return null;
  if (!(await hasOficios(env))) { if (p === R && m === 'GET') return json({ on: false }); throw new HttpError(409, 'As tabelas desta parte do Censo ainda não foram criadas.'); }
  const saiu = async () => { const c = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(SAIU_K).first(); return (c && c.v) || ''; };
  if (p === R && m === 'GET') { esquece(); const M = await geral(env), s = await saiu(); return json({ on: true, quadro: M.quadro, total: REGS.reduce((a, r) => a + (M.r[r] || 0), 0), est: M.r[0] || 0, dia: M.dia, saiu: s, desde: s && soma(s, 7) > hoje() ? soma(s, 7) : hoje() }); }
  if (p === R + '/dossie' && m === 'GET') {
    const n = await censoNumeros(env), ids = n.vots.map((v) => v.id); let com = [];
    /* comentários das votações: sem nome, sem foto, sem região e sem dizer se era anônimo. Estudantes ficam de fora */
    if (ids.length) com = (await env.DB.prepare(`SELECT c.post_id, c.text FROM comments c JOIN users u ON u.id = c.user_id WHERE c.post_id IN (${ids.map(() => '?').join(',')}) AND c.tirado_por IS NULL AND c.user_id <> 'unirad' AND u.suspended = 0 AND u.role <> ? ORDER BY c.created_at DESC LIMIT 120`).bind(...ids, D.ROLE_EST).all()).results.map((c) => ({ v: c.post_id, t: dossieLimpa(c.text) })).filter((c) => c.t.length >= 12 && c.t.length <= 400);
    const M = await geral(env); return json({ ...n, com, oficios: REGS.reduce((a, r) => a + (M.r[r] || 0), 0), hoje: hoje() });
  }
  if (p === R + '/mutirao' && m === 'POST') {
    const b = await readJson(req), dia = String(b.dia || ''), h = hoje(), s = await saiu();
    if (dia && (!ehDia(dia) || dia < h || dia > soma(h, 365))) throw bad('Escolha uma data de hoje até daqui a um ano.');
    if (dia && s && dia !== s && soma(s, 7) > dia) throw new HttpError(409, `Já saiu um aviso em ${s.slice(8)}/${s.slice(5, 7)}. Escolha uma data pelo menos 7 dias depois.`);
    await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(DIA_K, dia).run(); esquece(); return json({ dia });
  }
  if (p === R + '/quadro' && m === 'POST') {
    const b = await readJson(req), id = ID.test(String(b.id || '')) ? b.id : '', orgao = Number(b.orgao), sit = String(b.situacao || ''), prot = String(b.protocolo || '').trim().toUpperCase(), env1 = String(b.enviado || ''), h = hoje(), resp = sit === 'resp' || sit === 'rec' ? String(b.respondido || '') : '';
    if (!(b.orgao !== '' && b.orgao != null && (orgao === 0 || REGS.includes(orgao)))) throw bad('Escolha o conselho.');
    if (!CENSO_TEMAS.includes(b.tema)) throw bad('Escolha o tema.'); if (!Object.prototype.hasOwnProperty.call(SITUACOES, sit)) throw bad('Escolha a situação.');
    if (!ehDia(env1) || env1 > h) throw bad('Confira a data de envio.');
    if (prot && (prot.length > 30 || !/^(?=.*\d)[A-Z]{0,3}(?:[0-9 ./-]+[A-Z]{0,3})*$/.test(prot))) throw bad('No protocolo, use só o número, como está no comprovante.');
    if (sit === 'sem' && soma(env1, 30) > h) throw bad(`Ainda não faz 30 dias do envio. Use "${SITUACOES.sem}" a partir de ${soma(env1, 30).split('-').reverse().slice(0, 2).join('/')}.`);
    if ((sit === 'resp' || sit === 'rec') && (!ehDia(resp) || resp < env1 || resp > h)) throw bad('Confira a data da resposta: entre o envio e hoje.');
    const antes = id ? await env.DB.prepare('SELECT situacao FROM censo_oficio_quadro WHERE id = ?').bind(id).first() : null; if (id && !antes && !b.novo) throw new HttpError(404, 'Este ofício não está mais no quadro.');
    const o = { id: id || crypto.randomUUID(), orgao, tema: b.tema, situacao: sit };
    await env.DB.prepare('INSERT INTO censo_oficio_quadro (id, orgao, tema, enviado, protocolo, situacao, respondido, mudou_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET orgao = excluded.orgao, tema = excluded.tema, enviado = excluded.enviado, protocolo = excluded.protocolo, situacao = excluded.situacao, respondido = excluded.respondido, mudou_em = excluded.mudou_em')
      .bind(o.id, orgao, b.tema, env1, prot, sit, resp, Date.now()).run(); esquece();
    let avisados = 0; if (antes && antes.situacao !== sit && b.avisar !== false) { try { avisados = await avisaRetorno(env, o); } catch { /* o quadro já está salvo: o aviso é opcional */ } }
    return json({ id: o.id, avisados }, antes ? 200 : 201);
  }
  const q = p.match(/\/quadro\/([0-9a-f-]{36})$/); if (q && m === 'DELETE') { await env.DB.prepare('DELETE FROM censo_oficio_quadro WHERE id = ?').bind(q[1]).run(); esquece(); return json({ ok: true }); }
  return null;
}
/* conta apagada: some a marca de quem enviou; a soma não tem ninguém */
export async function apagaOficios(env, uid) { if (await hasOficios(env)) await env.DB.prepare('DELETE FROM censo_oficio_enviou WHERE user_id = ?').bind(uid).run(); }
