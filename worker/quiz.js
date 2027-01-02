/* Quiz "Que exame é esse?": 3 perguntas por dia (o dia vale pelo horário de Brasília), 4 opções, +10 por acerto,
   sequência de dias, medalhas, ranking da semana (recomeça na segunda) e lembrete às 17h para quem não jogou.
   A resposta certa e a explicação só saem do servidor depois que a pessoa responde; uma resposta por pergunta por dia
   (chave primária user_id + dia + ordem), pontos uma vez só. As perguntas são cadastradas pelo fundador no Painel,
   com imagem enviada pelo caminho de fotos (uploads), fonte, licença livre e crédito obrigatórios.
   Migração 0058_quiz.sql: sem as tabelas, o quiz fica desligado (o cartão não aparece). */
import { poeFila } from './notify.js';
import { QUIZ_TEMAS, IMPORT_MAX, IMPORT_TEXTO_MAX, leQuizTexto, chaveDe, baixaImagem, norm } from './quizimport.js';
/* Migração 0059_quiz_texto.sql: perguntas só de texto (tipo), tema, enunciado e chave (para achar repetidas).
   Sem ela, o quiz segue só com radiografia, e "Só texto" e "Importar várias" avisam que falta a migração. */

import { QUIZ_LICENCAS } from './quizimport.js';
export { QUIZ_LICENCAS };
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
let quiz2Ok = false;
export async function hasQuiz2(env) { if (!quiz2Ok) { try { await env.DB.prepare('SELECT tipo, tema, enunciado, chave FROM quiz_perguntas LIMIT 0').all(); quiz2Ok = true; } catch { /* 0059 ainda não aplicada */ } } return quiz2Ok; }
export const COLS2 = ', tipo, tema, enunciado';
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
const placarOut = (pl, dia) => ({ seq: seqViva(pl, dia), recorde: pl.recorde || 0, acertos: pl.acertos || 0, pontosSemana: pl.semana === semanaDe(dia) ? pl.pts_semana : 0, esconder: !!pl.esconder, semDesafio: !!pl.sem_desafio, medalhas: medalhasDe(pl) });
export const perguntaOut = (q, ordem, resp) => ({
  ordem, tipo: q.tipo === 'texto' ? 'texto' : 'img', tema: q.tema || '', enunciado: q.enunciado || '',
  img: q.tipo === 'texto' ? '' : q.img, ops: JSON.parse(q.ops), fonte: q.fonte, licenca: q.licenca, credito: q.credito,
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
    const c2 = (await hasQuiz2(env)) ? COLS2 : '';
    const [qs, rs, pl] = await Promise.all([
      env.DB.prepare(`SELECT id, img, ops, certa, explica, fonte, licenca, credito${c2} FROM quiz_perguntas WHERE id IN (?, ?, ?)`).bind(...ids).all(),
      env.DB.prepare('SELECT ordem, escolha, certo FROM quiz_respostas WHERE user_id = ? AND dia = ?').bind(user.id, dia).all(),
      env.DB.prepare('SELECT * FROM quiz_placar WHERE user_id = ?').bind(user.id).first()
    ]);
    const byId = new Map(qs.results.map((q) => [q.id, q]));
    if (ids.some((id) => !byId.has(id))) { quizCacheLimpa(); return json({ on: false }); }
    const perguntas = ids.map((id, i) => perguntaOut(byId.get(id), i + 1, rs.results.find((r) => r.ordem === i + 1)));
    return json({ on: true, dia, perguntas, placar: placarOut(pl || placarVazio, dia), desafio: !!h.desafio });
  }
  if (p === '/api/quiz/responder' && m === 'POST') {
    const b = await readJson(req), ordem = Number(b.ordem), escolha = Number(b.escolha);
    if (!Number.isInteger(ordem) || ordem < 1 || ordem > POR_DIA) throw bad('Pergunta inválida.');
    if (!Number.isInteger(escolha) || escolha < 0 || escolha > 3) throw bad('Escolha uma das opções.');
    const ids = await perguntasDoDia(env, dia);
    if (!ids.length) throw new HttpError(404, 'O quiz ainda não está disponível.');
    const q = await env.DB.prepare(`SELECT id, img, ops, certa, explica, fonte, licenca, credito${(await hasQuiz2(env)) ? COLS2 : ''} FROM quiz_perguntas WHERE id = ?`).bind(ids[ordem - 1]).first();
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
    if (h.aoResponder) h.aoResponder(q, certo, pl); /* títulos */
    /* terminou depois do lembrete das 17h: ele some da lista e não acende mais a bolinha (índice idx_notif_unread) */
    if (ordem === POR_DIA && new Date(agora - BR).getUTCHours() >= 17) await env.DB.prepare("UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0 AND type = 'quiz'").bind(user.id).run().catch(() => {});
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
    const v2 = await hasQuiz2(env);
    const r = await env.DB.prepare(`SELECT id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em${v2 ? COLS2 : ''} FROM quiz_perguntas ORDER BY criada_em DESC LIMIT 300`).all();
    return json({ itens: r.results.map((q) => ({ ...q, tipo: q.tipo === 'texto' ? 'texto' : 'img', ops: JSON.parse(q.ops), ativo: !!q.ativo })), licencas: QUIZ_LICENCAS, temas: QUIZ_TEMAS, texto: v2 });
  }
  if (p === '/api/admin/quiz' && m === 'POST') {
    const b = await readJson(req), v2 = await hasQuiz2(env);
    const tipo = b.tipo === 'texto' ? 'texto' : 'img';
    if (tipo === 'texto' && !v2) throw new HttpError(503, 'Pergunta só de texto: falta aplicar a migração 0059.');
    const tema = v2 ? (QUIZ_TEMAS.find((t) => norm(t) === norm(b.tema)) || (b.tema ? '' : 'Outro')) : '';
    if (v2 && !tema) throw bad('Escolha um tema da lista.');
    const enunciado = txt(b.enunciado, 300);
    if (tipo === 'texto' && (enunciado.length < 10 || enunciado.length > 300)) throw bad('Escreva a pergunta (10 a 300 letras).');
    if (enunciado.length > 300) throw bad('A pergunta passa de 300 letras.');
    const img = tipo === 'texto' ? '' : typeof b.img === 'string' ? b.img : '';
    if (tipo === 'img') await ownUpload(env, user, img); /* a imagem tem de ter sido enviada pelo caminho seguro de fotos, por quem cadastra */
    const ops = Array.isArray(b.ops) ? b.ops.map((o) => txt(o, 60)) : [];
    if (ops.length !== 4 || ops.some((o) => !o || o.length > 60)) throw bad('Escreva as 4 opções (até 60 letras cada).');
    if (new Set(ops.map((o) => o.toLowerCase())).size !== 4) throw bad('As 4 opções precisam ser diferentes.');
    const certa = Number(b.certa);
    if (!Number.isInteger(certa) || certa < 0 || certa > 3) throw bad('Marque qual opção é a certa.');
    const explica = txt(b.explica, 400);
    if (explica.length < 10 || explica.length > 400) throw bad('Escreva a explicação de como reconhecer (10 a 400 letras).');
    let fonte = '', licenca = '', credito = '';
    if (tipo === 'img') {
      fonte = txt(b.fonte, 300);
      let fu = null; try { fu = new URL(fonte); } catch { fu = null; }
      if (!fu || fu.protocol !== 'https:' || fonte.length > 300) throw bad('Fonte: cole o endereço (https://) de onde veio a imagem.');
      licenca = QUIZ_LICENCAS.includes(b.licenca) ? b.licenca : '';
      if (!licenca) throw bad('Licença: só domínio público, CC0 ou CC-BY.');
      credito = txt(b.credito, 120);
      if (credito.length < 2 || credito.length > 120) throw bad('Escreva o crédito da imagem (autor).');
    }
    const id = crypto.randomUUID();
    if (v2) {
      const chave = chaveDe({ tipo, enunciado, img });
      if (tipo === 'texto' && await env.DB.prepare('SELECT 1 AS x FROM quiz_perguntas WHERE chave = ? LIMIT 1').bind(chave).first()) throw new HttpError(409, 'Já existe uma pergunta com esse enunciado.');
      await env.DB.prepare('INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, criada_por, tipo, tema, enunciado, chave) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)')
        .bind(id, img, JSON.stringify(ops), certa, explica, fonte, licenca, credito, Date.now(), user.id, tipo, tema, enunciado, chave).run();
    } else await env.DB.prepare('INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, criada_por) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
      .bind(id, img, JSON.stringify(ops), certa, explica, fonte, licenca, credito, Date.now(), user.id).run();
    quizCacheLimpa();
    return json({ ok: true, id }, 201);
  }
  if (p === '/api/admin/quiz/importar' && m === 'POST') return quizImporta(req, env, user, h);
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

/* "Lembrete do quiz" nos ajustes (migração 0082): a tabela só tem quem DESLIGOU. Sem a tabela, o botão não aparece e ninguém está desligado */
let semOk = false, semT = 0;
export async function hasSemAviso(env) { if (!semOk && Date.now() > semT) { try { await env.DB.prepare('SELECT 1 FROM quiz_sem_aviso LIMIT 0').all(); semOk = true; } catch { semT = Date.now() + 30000; } } return semOk; }
export const quizAvisoDe = async (env, uid) => ((await hasSemAviso(env)) ? { quizAviso: !(await env.DB.prepare('SELECT 1 AS x FROM quiz_sem_aviso WHERE user_id = ?').bind(uid).first()) } : {});
export async function quizAvisoMuda(env, uid, on) { if (await hasSemAviso(env)) await env.DB.prepare(on ? 'DELETE FROM quiz_sem_aviso WHERE user_id = ?' : 'INSERT OR IGNORE INTO quiz_sem_aviso (user_id) VALUES (?)').bind(uid).run(); }

/* lembrete das 17h (Brasília), pelo agendador de 10 em 10 minutos, uma vez por dia (falhou às 17h: tenta de novo até as 20h59).
   Quem recebe: ligou os avisos no celular, abriu o app nos últimos 30 dias e ainda não jogou hoje. Nunca deixa de avisar quem parou; só espaça:
   até 2 dias sem jogar, todo dia; de 3 a 6, um dia sim e um não (4º e 6º); 7 ou mais (ou nunca jogou), 1 vez por semana. Voltou a jogar, recomeça.
   Quem tem sequência de 2 dias ou mais e não ligou o celular continua recebendo no sino, como sempre.
   Uma gravação só: a marca do dia, os avisos do sino e a fila do celular entram juntos, ou nada entra.
   Custo: umas 5 leituras por celular ligado (chaves de users, quiz_placar e quiz_sem_aviso) + idx_quiz_lembrete; grava só quem recebe. */
export async function quizLembrete(env, agora = Date.now(), forca = false) {
  const br = new Date(agora - BR);
  if (!forca && (br.getUTCHours() < 17 || br.getUTCHours() > 20)) return 0;
  const dia = diaBr(agora), c = await env.DB.prepare("SELECT v FROM config WHERE k = 'quiz:lembrete'").first();
  if (c && c.v === dia) return 0;
  if (!(await hasQuiz(env)) || (await perguntasDoDia(env, dia)).length === 0) return 0;
  const hoje = diaNum(dia), ontem = diaDe(hoje - 1), off = (await hasSemAviso(env)) ? 'WHERE x.id NOT IN (SELECT user_id FROM quiz_sem_aviso)' : '';
  const r = await env.DB.batch([
    /* o lembrete de outro dia que ficou sem ler não se acumula na bolinha (idx_notif_unread) */
    env.DB.prepare("UPDATE notifications SET read = 1 WHERE type = 'quiz' AND read = 0 AND user_id IN (SELECT user_id FROM push_subs)"),
    env.DB.prepare("INSERT INTO config (k, v) VALUES ('quiz:lembrete', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v WHERE config.v <> excluded.v").bind(dia),
    env.DB.prepare(`INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read)
      SELECT lower(hex(randomblob(16))), x.id, 'quiz', NULL, NULL, 'quiz', CAST(x.seq AS TEXT), 1, ?1, 0 FROM (
        SELECT y.id, y.seq FROM (
          SELECT u.id, CASE WHEN q.ultimo_dia = ?2 AND q.seq >= 2 THEN q.seq ELSE 0 END AS seq, ?3 - CAST(strftime('%s', q.ultimo_dia) / 86400 AS INTEGER) AS d, CAST(u.created_at / 86400000 AS INTEGER) AS c
          FROM (SELECT DISTINCT user_id FROM push_subs) p CROSS JOIN users u ON u.id = p.user_id LEFT JOIN quiz_placar q ON q.user_id = u.id
          WHERE u.suspended = 0 AND u.last_seen > ?4) y
        WHERE CASE WHEN y.d IS NULL THEN (y.c + ?3) % 7 = 0 WHEN y.d <= 0 THEN 0 WHEN y.d <= 2 THEN 1 WHEN y.d <= 6 THEN y.d % 2 = 0 ELSE y.d % 7 = 6 END
        UNION SELECT q.user_id, q.seq FROM quiz_placar q JOIN users u ON u.id = q.user_id WHERE q.ultimo_dia = ?2 AND q.seq >= 2 AND u.suspended = 0) x ${off ? off + ' AND' : 'WHERE'} changes() > 0`).bind(agora, ontem, hoje, agora - 30 * 86400000),
    poeFila(env, 'quiz', agora, '/?go=quiz')
  ]);
  return r[2].meta.changes;
}

/* a imagem de uma pergunta do quiz conta como "em uso" (não é apagada do armazenamento) */
export async function quizUsaImagem(env, key) { return (await hasQuiz(env)) && !!(await env.DB.prepare('SELECT 1 AS x FROM quiz_perguntas WHERE img = ? LIMIT 1').bind(key).first()); }

/* "Importar várias" (só o fundador; quem chama é adminApi, depois de conferir is_admin).
   { texto } confere e NÃO grava: devolve cada pergunta lida, o erro de cada uma (com a linha) e as repetidas.
   { texto, gravar: true, de, ate } grava as perguntas certas desse trecho (o app manda de 5 em 5, para cada chamada
   baixar poucas imagens). Repetidas (mesmo enunciado, no texto ou no banco) são avisadas e ignoradas. Entram ativas.
   Custo: conferir = 1 leitura por pergunta (índice idx_quiz_chave); gravar = 1 gravação por pergunta (+1 por imagem). */
async function quizImporta(req, env, user, h) {
  const { json, bad, HttpError, limite } = h;
  if (!(await hasQuiz2(env))) throw new HttpError(503, 'Importar várias: falta aplicar a migração 0059.');
  const len = Number(req.headers.get('content-length') || 0);
  if (len > IMPORT_TEXTO_MAX * 4 + 2000) throw new HttpError(413, 'Texto grande demais. Cole até 100 perguntas por vez.');
  const corpo = await req.text();
  if (corpo.length > IMPORT_TEXTO_MAX * 4 + 2000) throw new HttpError(413, 'Texto grande demais. Cole até 100 perguntas por vez.');
  let b = null; try { b = JSON.parse(corpo); } catch { b = null; }
  const texto = b && typeof b.texto === 'string' ? b.texto : '';
  if (!texto.trim()) throw bad('Cole o texto das perguntas.');
  if (texto.length > IMPORT_TEXTO_MAX) throw new HttpError(413, 'Texto grande demais. Cole até 100 perguntas por vez.');
  const itens = leQuizTexto(texto);
  if (!itens.length) throw bad('Nenhuma pergunta encontrada. Confira o formato.');
  if (itens.length > IMPORT_MAX) throw bad(`São ${itens.length} perguntas. O limite é ${IMPORT_MAX} por vez.`);
  /* repetidas dentro do próprio texto */
  const vistas = new Map();
  for (const q of itens) { if (vistas.has(q.chave)) q.repetida = `igual à pergunta ${vistas.get(q.chave)}`; else vistas.set(q.chave, q.n); }
  const gravar = !!(b && b.gravar);
  const de = gravar ? Math.max(1, Math.floor(Number(b.de) || 1)) : 1, ate = gravar ? Math.min(itens.length, de + 4, Math.floor(Number(b.ate) || itens.length)) : itens.length;
  const alvo = itens.filter((q) => q.n >= de && q.n <= ate);
  /* repetidas no banco (só das perguntas sem erro): consulta pelo índice idx_quiz_chave, de 50 em 50 */
  const buscar = alvo.filter((q) => !q.erros.length && !q.repetida).map((q) => q.chave);
  const noBanco = new Set();
  for (let i = 0; i < buscar.length; i += 50) {
    const pedaco = buscar.slice(i, i + 50);
    const r = await env.DB.prepare(`SELECT chave FROM quiz_perguntas WHERE chave IN (${pedaco.map(() => '?').join(',')})`).bind(...pedaco).all();
    r.results.forEach((x) => noBanco.add(x.chave));
  }
  for (const q of alvo) if (!q.repetida && noBanco.has(q.chave)) q.repetida = 'já existe no quiz';
  const saida = (q) => ({ n: q.n, linha: q.linha, tipo: q.tipo, tema: q.tema, enunciado: q.enunciado, certa: q.certa >= 0 ? 'ABCD'[q.certa] : '', erros: q.erros, repetida: q.repetida || '', importada: !!q.importada });
  if (!gravar) {
    return json({ total: itens.length, certas: itens.filter((q) => !q.erros.length && !q.repetida).length, repetidas: itens.filter((q) => q.repetida).length,
      comErro: itens.filter((q) => q.erros.length).length, itens: itens.map(saida) });
  }
  await limite(env, 'qzi', user.id);
  const agora = Date.now(), ins = [];
  for (const q of alvo) {
    if (q.erros.length || q.repetida) continue;
    let img = '';
    if (q.tipo === 'img') {
      try {
        const f = await baixaImagem(q.imagem, h.fetchImg || fetch);
        img = `${crypto.randomUUID()}.${f.ext}`;
        await env.PHOTOS.put(img, f.buf, { httpMetadata: { contentType: f.tipo } });
        ins.push(env.DB.prepare('INSERT INTO uploads (key, user_id, created_at) VALUES (?, ?, ?)').bind(img, user.id, agora));
      } catch (e) { q.erros.push(`IMAGEM: ${String((e && e.message) || 'não foi possível baixar').slice(0, 120)}`); continue; }
    }
    ins.push(env.DB.prepare('INSERT INTO quiz_perguntas (id, img, ops, certa, explica, fonte, licenca, credito, ativo, criada_em, criada_por, tipo, tema, enunciado, chave) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), img, JSON.stringify(q.ops), q.certa, q.explica, q.fonte, q.licenca, q.credito, agora + q.n, user.id, q.tipo, q.tema, q.enunciado, q.chave));
    q.importada = true;
  }
  if (ins.length) await env.DB.batch(ins);
  quizCacheLimpa();
  return json({ de, ate, total: itens.length, importadas: alvo.filter((q) => q.importada).length, repetidas: alvo.filter((q) => q.repetida).length,
    comErro: alvo.filter((q) => q.erros.length).length, itens: alvo.map(saida) });
}
