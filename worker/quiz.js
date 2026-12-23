/* Quiz "Que exame é esse?": 3 perguntas por dia (o dia vale pelo horário de Brasília), 4 opções, +10 por acerto,
   sequência de dias, medalhas, ranking da semana (recomeça na segunda) e lembrete às 17h para quem tem sequência.
   A resposta certa e a explicação só saem do servidor depois que a pessoa responde; uma resposta por pergunta por dia
   (chave primária user_id + dia + ordem), pontos uma vez só. As perguntas são cadastradas pelo fundador no Painel,
   com imagem enviada pelo caminho de fotos (uploads), fonte, licença livre e crédito obrigatórios.
   Migração 0058_quiz.sql: sem as tabelas, o quiz fica desligado (o cartão não aparece). */
import { notify } from './notify.js';

export const QUIZ_LICENCAS = ['Domínio público', 'CC0', 'CC-BY'];
const PONTOS = 10, POR_DIA = 3, MEDALHAS = [[7, 'seq7', '7 dias seguidos'], [30, 'seq30', '30 dias seguidos'], [100, 'seq100', '100 dias seguidos']];
const BR = 3 * 3600000; /* Brasília: UTC-3, sem horário de verão */
export const diaBr = (t = Date.now()) => new Date(t - BR).toISOString().slice(0, 10);
const diaNum = (d) => Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);
const diaDe = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
/* segunda-feira da semana do dia (a semana do ranking) */
export const semanaDe = (d) => { const n = diaNum(d), dow = (n + 4) % 7; return diaDe(n - ((dow + 6) % 7)); };

let quizOk = false;
export async function hasQuiz(env) { if (!quizOk) { try { await env.DB.prepare('SELECT 1 FROM quiz_perguntas LIMIT 0').all(); await env.DB.prepare('SELECT 1 FROM quiz_placar LIMIT 0').all(); quizOk = true; } catch { /* migração ainda não aplicada */ } } return quizOk; }

/* as 3 perguntas do dia: escolhidas uma vez por dia e guardadas em config (todas as instâncias veem as mesmas).
   Rodízio pela ordem de cadastro: com 30 perguntas, nenhuma se repete em 10 dias. */
let diaCache = null;
export function quizCacheLimpa() { diaCache = null; }
async function perguntasDoDia(env, dia) {
  if (diaCache && diaCache.dia === dia && Date.now() - diaCache.t < 600000) return diaCache.ids;
  const c = await env.DB.prepare("SELECT v FROM config WHERE k = 'quiz:dia'").first();
  let v = null; try { v = c && JSON.parse(c.v); } catch { v = null; }
  if (!v || v.dia !== dia || !Array.isArray(v.ids)) {
    const r = await env.DB.prepare('SELECT id FROM quiz_perguntas WHERE ativo = 1 ORDER BY criada_em, id LIMIT 1000').all();
    const all = r.results.map((x) => x.id), n = all.length;
    const ids = n < POR_DIA ? [] : [0, 1, 2].map((i) => all[(diaNum(dia) * POR_DIA + i) % n]);
    v = { dia, ids };
    if (ids.length) await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind('quiz:dia', JSON.stringify(v)).run();
  }
  diaCache = v.ids.length ? { dia, ids: v.ids, t: Date.now() } : null; /* sem perguntas: não guarda (liga assim que houver 3) */
  return v.ids;
}
const medalhasDe = (pl) => [...MEDALHAS.map(([n, k, t]) => ({ k, t, ok: (pl.recorde || 0) >= n })), { k: 'ac50', t: '50 acertos', ok: (pl.acertos || 0) >= 50 }];
const placarVazio = { seq: 0, recorde: 0, ultimo_dia: null, semana: null, pts_semana: 0, acertos: 0, pontos: 0, esconder: 0 };
/* a sequência só vale se a pessoa jogou hoje ou ontem */
const seqViva = (pl, dia) => (pl.ultimo_dia === dia || pl.ultimo_dia === diaDe(diaNum(dia) - 1) ? pl.seq : 0);
const placarOut = (pl, dia) => ({ seq: seqViva(pl, dia), recorde: pl.recorde || 0, acertos: pl.acertos || 0, pontosSemana: pl.semana === semanaDe(dia) ? pl.pts_semana : 0, esconder: !!pl.esconder, medalhas: medalhasDe(pl) });
const perguntaOut = (q, ordem, resp) => ({
  ordem, img: q.img, ops: JSON.parse(q.ops), fonte: q.fonte, licenca: q.licenca, credito: q.credito,
  ...(resp ? { resp: { escolha: resp.escolha, certo: !!resp.certo, certa: q.certa, explica: q.explica } } : {})
});

export async function quizApi(req, env, user, p, m, url, h) {
  const { json, bad, readJson, HttpError, asOfc } = h;
  if (!(await hasQuiz(env))) return json({ on: false });
  if (asOfc) throw new HttpError(403, 'A conta do UniRad não joga o quiz.');
  const dia = diaBr();
  if (p === '/api/quiz' && m === 'GET') {
    const ids = await perguntasDoDia(env, dia);
    if (!ids.length) return json({ on: false });
    const [qs, rs, pl] = await Promise.all([
      env.DB.prepare(`SELECT id, img, ops, certa, explica, fonte, licenca, credito FROM quiz_perguntas WHERE id IN (?, ?, ?)`).bind(...ids).all(),
      env.DB.prepare('SELECT ordem, escolha, certo FROM quiz_respostas WHERE user_id = ? AND dia = ?').bind(user.id, dia).all(),
      env.DB.prepare('SELECT * FROM quiz_placar WHERE user_id = ?').bind(user.id).first()
    ]);
    const byId = new Map(qs.results.map((q) => [q.id, q]));
    if (ids.some((id) => !byId.has(id))) { quizCacheLimpa(); return json({ on: false }); }
    const perguntas = ids.map((id, i) => perguntaOut(byId.get(id), i + 1, rs.results.find((r) => r.ordem === i + 1)));
    return json({ on: true, dia, perguntas, placar: placarOut(pl || placarVazio, dia) });
  }
  if (p === '/api/quiz/responder' && m === 'POST') {
    const b = await readJson(req), ordem = Number(b.ordem), escolha = Number(b.escolha);
    if (!Number.isInteger(ordem) || ordem < 1 || ordem > POR_DIA) throw bad('Pergunta inválida.');
    if (!Number.isInteger(escolha) || escolha < 0 || escolha > 3) throw bad('Escolha uma das opções.');
    const ids = await perguntasDoDia(env, dia);
    if (!ids.length) throw new HttpError(404, 'O quiz ainda não está disponível.');
    const q = await env.DB.prepare('SELECT id, img, ops, certa, explica, fonte, licenca, credito FROM quiz_perguntas WHERE id = ?').bind(ids[ordem - 1]).first();
    if (!q) { quizCacheLimpa(); throw new HttpError(404, 'Esta pergunta não está mais disponível.'); }
    const certo = escolha === q.certa ? 1 : 0, agora = Date.now();
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO quiz_respostas (user_id, dia, ordem, pergunta_id, escolha, certo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(user.id, dia, ordem, q.id, escolha, certo, agora).run();
    let pl = (await env.DB.prepare('SELECT * FROM quiz_placar WHERE user_id = ?').bind(user.id).first()) || placarVazio;
    if (!ins.meta.changes) { /* já respondida: devolve o que foi gravado, sem ponto novo */
      const r = await env.DB.prepare('SELECT escolha, certo FROM quiz_respostas WHERE user_id = ? AND dia = ? AND ordem = ?').bind(user.id, dia, ordem).first();
      return json({ ...perguntaOut(q, ordem, r), placar: placarOut(pl, dia), repetida: true });
    }
    const sem = semanaDe(dia), seq = pl.ultimo_dia === dia ? pl.seq : pl.ultimo_dia === diaDe(diaNum(dia) - 1) ? pl.seq + 1 : 1;
    pl = { ...pl, seq, recorde: Math.max(pl.recorde || 0, seq), ultimo_dia: dia, pts_semana: (pl.semana === sem ? pl.pts_semana : 0) + certo * PONTOS, semana: sem, acertos: (pl.acertos || 0) + certo, pontos: (pl.pontos || 0) + certo * PONTOS };
    await env.DB.prepare(`INSERT INTO quiz_placar (user_id, seq, recorde, ultimo_dia, semana, pts_semana, acertos, pontos, region, esconder) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      ON CONFLICT (user_id) DO UPDATE SET seq = excluded.seq, recorde = excluded.recorde, ultimo_dia = excluded.ultimo_dia, semana = excluded.semana, pts_semana = excluded.pts_semana, acertos = excluded.acertos, pontos = excluded.pontos, region = excluded.region`)
      .bind(user.id, pl.seq, pl.recorde, dia, sem, pl.pts_semana, pl.acertos, pl.pontos, user.region || 0).run();
    return json({ ...perguntaOut(q, ordem, { escolha, certo }), placar: placarOut(pl, dia), ganhou: certo * PONTOS });
  }
  if (p === '/api/quiz/ranking' && m === 'GET') {
    /* índice idx_quiz_rank (semana, pts_semana) ou idx_quiz_rank_reg (semana, region, pts_semana); no máximo 50 linhas */
    const sem = semanaDe(dia), reg = url.searchParams.get('r') === 'reg';
    const r = await env.DB.prepare(`SELECT q.user_id, q.pts_semana, q.esconder, u.name, u.avatar FROM quiz_placar q JOIN users u ON u.id = q.user_id
      WHERE q.semana = ?${reg ? ' AND q.region = ?' : ''} AND q.pts_semana > 0 AND u.suspended = 0 ORDER BY q.pts_semana DESC, q.user_id LIMIT 50`).bind(...(reg ? [sem, user.region || 0] : [sem])).all();
    const lista = r.results.map((x, i) => ({ pos: i + 1, pts: x.pts_semana, eu: x.user_id === user.id, ...(x.esconder && x.user_id !== user.id ? { nome: 'Colega anônimo', anon: true } : { id: x.user_id, nome: x.name, avatar: x.avatar || '' }) }));
    let eu = lista.find((x) => x.eu) || null;
    if (!eu) {
      const pl = await env.DB.prepare('SELECT pts_semana, semana FROM quiz_placar WHERE user_id = ?').bind(user.id).first();
      if (pl && pl.semana === sem && pl.pts_semana > 0) {
        const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM quiz_placar WHERE semana = ?${reg ? ' AND region = ?' : ''} AND pts_semana > ?`).bind(...(reg ? [sem, user.region || 0, pl.pts_semana] : [sem, pl.pts_semana])).first();
        eu = { pos: n.n + 1, pts: pl.pts_semana, eu: true };
      }
    }
    return json({ semana: sem, lista, eu });
  }
  if (p === '/api/quiz/esconder' && m === 'POST') {
    const v = (await readJson(req)).v ? 1 : 0;
    await env.DB.prepare('INSERT INTO quiz_placar (user_id, region, esconder) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET esconder = excluded.esconder').bind(user.id, user.region || 0, v).run();
    return json({ esconder: !!v });
  }
  return null;
}

/* Painel do fundador: "Perguntas do quiz" (cadastrar, ver e desligar). Só para is_admin (conferido em quem chama). */
const txt = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '').slice(0, max + 1);
export async function quizAdmin(req, env, user, p, m, h) {
  const { json, bad, readJson, HttpError, ownUpload } = h;
  if (!(await hasQuiz(env))) throw new HttpError(503, 'Falta aplicar a migração do quiz.');
  if (p === '/api/admin/quiz' && m === 'GET') {
    const r = await env.DB.prepare('SELECT id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em FROM quiz_perguntas ORDER BY criada_em DESC LIMIT 300').all();
    return json({ itens: r.results.map((q) => ({ ...q, ops: JSON.parse(q.ops), ativo: !!q.ativo })), licencas: QUIZ_LICENCAS });
  }
  if (p === '/api/admin/quiz' && m === 'POST') {
    const b = await readJson(req);
    const img = typeof b.img === 'string' ? b.img : '';
    await ownUpload(env, user, img); /* a imagem tem de ter sido enviada pelo caminho seguro de fotos, por quem cadastra */
    const ops = Array.isArray(b.ops) ? b.ops.map((o) => txt(o, 60)) : [];
    if (ops.length !== 4 || ops.some((o) => !o || o.length > 60)) throw bad('Escreva as 4 opções (até 60 letras cada).');
    if (new Set(ops.map((o) => o.toLowerCase())).size !== 4) throw bad('As 4 opções precisam ser diferentes.');
    const certa = Number(b.certa);
    if (!Number.isInteger(certa) || certa < 0 || certa > 3) throw bad('Marque qual opção é a certa.');
    const explica = txt(b.explica, 400);
    if (explica.length < 10 || explica.length > 400) throw bad('Escreva a explicação de como reconhecer (10 a 400 letras).');
    const fonte = txt(b.fonte, 300);
    let fu = null; try { fu = new URL(fonte); } catch { fu = null; }
    if (!fu || fu.protocol !== 'https:' || fonte.length > 300) throw bad('Fonte: cole o endereço (https://) de onde veio a imagem.');
    const licenca = QUIZ_LICENCAS.includes(b.licenca) ? b.licenca : '';
    if (!licenca) throw bad('Licença: só domínio público, CC0 ou CC-BY.');
    const credito = txt(b.credito, 120);
    if (credito.length < 2 || credito.length > 120) throw bad('Escreva o crédito da imagem (autor).');
    const id = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, criada_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
      .bind(id, img, JSON.stringify(ops), certa, explica, fonte, licenca, credito, Date.now(), user.id).run();
    quizCacheLimpa();
    return json({ ok: true, id }, 201);
  }
  const mm = /^\/api\/admin\/quiz\/([0-9a-f-]{36})$/.exec(p);
  if (mm && m === 'PATCH') {
    /* desligar ou religar: as perguntas de hoje continuam as mesmas até virar o dia */
    const v = (await readJson(req)).ativo ? 1 : 0;
    const r = await env.DB.prepare('UPDATE quiz_perguntas SET ativo = ? WHERE id = ?').bind(v, mm[1]).run();
    if (!r.meta.changes) throw new HttpError(404, 'Pergunta não encontrada.');
    return json({ ok: true, ativo: !!v });
  }
  return null;
}

/* lembrete das 17h (Brasília), pelo agendador de 10 em 10 minutos: só para quem tem sequência de 2 dias ou mais e
   ainda não jogou hoje (jogou ontem). Uma vez por dia (marca em config antes de avisar). Índice idx_quiz_lembrete. */
export async function quizLembrete(env, agora = Date.now(), forca = false) {
  if (!(await hasQuiz(env))) return 0;
  const br = new Date(agora - BR);
  if (!forca && (br.getUTCHours() !== 17 || br.getUTCMinutes() >= 10)) return 0;
  const dia = diaBr(agora);
  if ((await perguntasDoDia(env, dia)).length === 0) return 0;
  const c = await env.DB.prepare("SELECT v FROM config WHERE k = 'quiz:lembrete'").first();
  if (c && c.v === dia) return 0;
  await env.DB.prepare("INSERT INTO config (k, v) VALUES ('quiz:lembrete', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(dia).run();
  const r = await env.DB.prepare('SELECT q.user_id, q.seq FROM quiz_placar q JOIN users u ON u.id = q.user_id WHERE q.ultimo_dia = ? AND q.seq >= 2 AND u.suspended = 0 LIMIT 5000').bind(diaDe(diaNum(dia) - 1)).all();
  for (const x of r.results) await notify(env, { to: x.user_id, type: 'quiz', ref: 'quiz', snippet: String(x.seq) }).catch(() => {});
  return r.results.length;
}

/* a imagem de uma pergunta do quiz conta como "em uso" (não é apagada do armazenamento) */
export async function quizUsaImagem(env, key) { return (await hasQuiz(env)) && !!(await env.DB.prepare('SELECT 1 AS x FROM quiz_perguntas WHERE img = ? LIMIT 1').bind(key).first()); }
