/* Desafio por link no quiz "Que exame é esse?".
   - Quem cria escolhe "1 contra 1" ou "Grupo" (3 a 5 pessoas contando com quem cria). O link é /desafio/CÓDIGO, com
     20 letras e números sorteados (difícil de adivinhar). Vale 24 horas.
   - As MESMAS 5 perguntas para todos, sorteadas entre as ativas. A resposta certa só sai depois que a pessoa responde.
   - Cada um joga uma única vez (chave primária desafio + pessoa; resposta: desafio + pessoa + ordem).
   - Placar: quando todos os lugares jogaram, ou quando o prazo acaba (a rotina de 10 em 10 minutos fecha e avisa).
   - Nome no placar só de quem tem perfil público e não escondeu o nome no ranking; os outros são "Colega anônimo".
   - Os pontos do desafio NÃO entram no ranking da semana (tabelas separadas).
   - Abrir o link não grava nada no banco.
   Migração 0061_desafio.sql: sem ela, o desafio fica desligado (o app volta ao convite pelo chat). */
import { notify } from './notify.js';
import { hasQuiz, hasQuiz2, COLS2, perguntaOut } from './quiz.js';

export const DESAFIO_N = 5, DESAFIO_TTL = 24 * 3600000, DESAFIO_POR_DIA = 5, PONTOS = 10;
const COD_RE = /^[A-Za-z0-9]{20}$/;
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export function codigo(n = 20) {
  let s = '';
  while (s.length < n) { for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 248 && s.length < n) s += ABC[b % 62]; }
  return s;
}
let dOk = false;
export async function hasDesafio(env) {
  if (!dOk) { try { await env.DB.prepare('SELECT 1 FROM quiz_desafios LIMIT 0').all(); await env.DB.prepare('SELECT sem_desafio FROM quiz_placar LIMIT 0').all(); dOk = true; } catch { /* 0061 ainda não aplicada */ } }
  return dOk;
}
const faltaTxt = (ms) => { const h = Math.max(0, Math.ceil(ms / 3600000)); return h <= 1 ? 'falta menos de 1 h' : `falta ${h} h`; };
const blocoSql = (a, b) => `EXISTS (SELECT 1 FROM blocks WHERE (blocker_id = ${a} AND blocked_id = ${b}) OR (blocker_id = ${b} AND blocked_id = ${a}))`;
/* nome público: perfil público e sem "Esconder meu nome" no ranking */
const nomeOk = (r) => r && !r.is_private && !r.esconder;
const pessoa = (r, eu) => (r.user_id === eu ? { eu: true, nome: 'Você', ini: r.name, avatar: r.avatar || '' } : nomeOk(r) ? { id: r.user_id, nome: r.name, avatar: r.avatar || '' } : { nome: 'Colega anônimo', anon: true });

async function carrega(env, id) {
  if (!COD_RE.test(id || '')) return null;
  return env.DB.prepare(`SELECT d.*, u.name AS dono_nome, u.avatar AS dono_avatar, u.is_private AS dono_priv, u.suspended AS dono_susp, q.esconder AS dono_esc
    FROM quiz_desafios d JOIN users u ON u.id = d.dono_id LEFT JOIN quiz_placar q ON q.user_id = d.dono_id WHERE d.id = ?`).bind(id).first();
}
async function jogadores(env, id) {
  return (await env.DB.prepare(`SELECT j.user_id, j.aceitou_em, j.terminou_em, j.pontos, j.acertos, u.name, u.avatar, u.is_private, q.esconder
    FROM quiz_desafio_jog j JOIN users u ON u.id = j.user_id LEFT JOIN quiz_placar q ON q.user_id = j.user_id WHERE j.desafio_id = ? ORDER BY j.aceitou_em`).bind(id).all()).results;
}
/* o resultado sai quando todos os lugares jogaram ou quando o prazo acaba */
const temResultado = (d, js, agora) => !!d.fechado || d.expira_em <= agora || (js.length >= d.max_pessoas && js.every((j) => j.terminou_em));
function placar(js, eu) {
  const ord = [...js].sort((a, b) => (!!b.terminou_em - !!a.terminou_em) || b.pontos - a.pontos || ((a.terminou_em - a.aceitou_em) - (b.terminou_em - b.aceitou_em)));
  let pos = 0;
  return ord.map((j) => ({ ...pessoa(j, eu), pos: j.terminou_em ? ++pos : null, pontos: j.pontos, acertos: j.acertos, min: j.terminou_em ? Math.max(1, Math.round((j.terminou_em - j.aceitou_em) / 60000)) : null, jogou: !!j.terminou_em }));
}
async function perguntasDe(env, d) {
  const ids = JSON.parse(d.perguntas);
  const r = await env.DB.prepare(`SELECT id, img, ops, certa, explica, fonte, licenca, credito${(await hasQuiz2(env)) ? COLS2 : ''} FROM quiz_perguntas WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  const by = new Map(r.results.map((q) => [q.id, q]));
  return ids.map((id) => by.get(id) || null);
}
/* fecha o desafio uma vez só e avisa quem jogou ("saiu o resultado") */
async function fecha(env, d, js) {
  const r = await env.DB.prepare('UPDATE quiz_desafios SET fechado = 1 WHERE id = ? AND fechado = 0').bind(d.id).run();
  if (!r.meta.changes) return;
  for (const j of js) await notify(env, { to: j.user_id, type: 'qdres', ref: d.id, go: `desafio:${d.id}`, snippet: d.tipo === '1x1' ? '1 contra 1' : 'Grupo' }).catch(() => {});
}

export async function desafioPub(env, id) {
  if (!(await hasDesafio(env))) return null;
  const d = await carrega(env, id); if (!d || d.dono_susp) return null;
  const agora = Date.now(), n = (await env.DB.prepare('SELECT COUNT(*) AS n FROM quiz_desafio_jog WHERE desafio_id = ?').bind(id).first()).n;
  return { id: d.id, tipo: d.tipo, max: d.max_pessoas, n: DESAFIO_N, dono: nomeOk({ is_private: d.dono_priv, esconder: d.dono_esc }) ? d.dono_nome : 'Um colega', expira: d.expira_em, falta: Math.max(0, d.expira_em - agora), vencido: d.expira_em <= agora, cheio: n >= d.max_pessoas };
}

export async function desafioApi(req, env, user, p, m, url, h) {
  const { json, bad, readJson, HttpError, limite, origin } = h;
  if (!p.startsWith('/api/quiz/desafio')) return null;
  if (!(await hasQuiz(env)) || !(await hasDesafio(env))) return json({ on: false });
  const agora = Date.now();

  /* "Não aceitar desafios" */
  if (p === '/api/quiz/desafio/config' && m === 'POST') {
    const v = (await readJson(req)).sem ? 1 : 0;
    await env.DB.prepare('INSERT INTO quiz_placar (user_id, region, sem_desafio) VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET sem_desafio = excluded.sem_desafio').bind(user.id, user.region || 0, v).run();
    return json({ semDesafio: !!v });
  }

  /* lista "Desafiar um colega": primeiro quem eu sigo e com quem já conversei, depois o resto (A–Z).
     Nunca: eu, conta suspensa, bloqueio nos dois sentidos, quem marcou "Não aceitar desafios"; perfil privado só se eu sigo. */
  if (p === '/api/quiz/desafio/colegas' && m === 'GET') {
    const q = String(url.searchParams.get('q') || '').trim().slice(0, 40);
    const dobra = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
    const r = await env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.verified,
        (EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ?1 AND f.followee_id = u.id AND f.status = 'ok')
         OR EXISTS (SELECT 1 FROM convs c WHERE (c.user_a = ?1 AND c.user_b = u.id) OR (c.user_b = ?1 AND c.user_a = u.id))) AS perto
      FROM users u LEFT JOIN quiz_placar qp ON qp.user_id = u.id
      WHERE u.suspended = 0 AND u.id != ?1 AND u.id != 'unirad' AND COALESCE(qp.sem_desafio, 0) = 0 AND NOT ${blocoSql('?1', 'u.id')}
        AND (u.is_private = 0 OR EXISTS (SELECT 1 FROM follows fv WHERE fv.follower_id = ?1 AND fv.followee_id = u.id AND fv.status = 'ok'))
      ORDER BY perto DESC, u.name LIMIT ${q ? 2000 : 200}`).bind(user.id).all();
    let lista = r.results;
    if (q) { const nq = dobra(q); lista = lista.filter((u) => dobra(u.name).includes(nq)).slice(0, 30); }
    return json({ people: lista.map((u) => ({ id: u.id, name: u.name, avatar: u.avatar || '', verified: !!u.verified, perto: !!u.perto })) });
  }

  /* criar */
  if (p === '/api/quiz/desafio' && m === 'POST') {
    const b = await readJson(req);
    const tipo = b.tipo === 'grupo' ? 'grupo' : '1x1';
    const max = tipo === '1x1' ? 2 : Math.max(3, Math.min(5, Number(b.max) | 0 || 5));
    const hoje = await env.DB.prepare('SELECT COUNT(*) AS n FROM quiz_desafios WHERE dono_id = ? AND criado_em > ?').bind(user.id, agora - 24 * 3600000).first(); /* idx_qd_dono */
    if (hoje.n >= DESAFIO_POR_DIA) throw new HttpError(429, `Você já criou ${DESAFIO_POR_DIA} desafios hoje. Tente de novo amanhã.`);
    await limite('qdc');
    const at = (await env.DB.prepare('SELECT id FROM quiz_perguntas WHERE ativo = 1 LIMIT 2000').all()).results.map((x) => x.id);
    if (at.length < DESAFIO_N) throw new HttpError(409, 'Ainda não há perguntas suficientes para um desafio.');
    for (let i = at.length - 1; i > 0; i--) { const k = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [at[i], at[k]] = [at[k], at[i]]; }
    /* revanche: perguntas DIFERENTES das do desafio anterior (quem jogou já sabe as respostas). Só se o banco de
       perguntas tiver menos de 10 ativas completa com as antigas, que ficam por último. */
    if (b.revanche && COD_RE.test(String(b.revanche))) {
      const ant = await env.DB.prepare('SELECT d.perguntas FROM quiz_desafios d JOIN quiz_desafio_jog j ON j.desafio_id = d.id AND j.user_id = ? WHERE d.id = ?').bind(user.id, String(b.revanche)).first();
      if (ant) { const velhas = new Set(JSON.parse(ant.perguntas)); at.sort((x, y) => velhas.has(x) - velhas.has(y)); }
    }
    const id = codigo();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO quiz_desafios (id, dono_id, tipo, perguntas, max_pessoas, criado_em, expira_em, fechado) VALUES (?, ?, ?, ?, ?, ?, ?, 0)').bind(id, user.id, tipo, JSON.stringify(at.slice(0, DESAFIO_N)), max, agora, agora + DESAFIO_TTL),
      env.DB.prepare('INSERT INTO quiz_desafio_jog (desafio_id, user_id, aceitou_em) VALUES (?, ?, ?)').bind(id, user.id, agora)
    ]);
    return json({ id, url: `${origin}/desafio/${id}`, tipo, max, expira: agora + DESAFIO_TTL }, 201);
  }

  const dm = p.match(/^\/api\/quiz\/desafio\/([A-Za-z0-9]{20})(\/aceitar|\/responder|\/convidar)?$/);
  if (!dm) return null;
  const d = await carrega(env, dm[1]);
  if (!d || d.dono_susp) throw new HttpError(404, 'Este desafio não existe ou já foi apagado.');
  const js = await jogadores(env, d.id);
  const eu = js.find((j) => j.user_id === user.id);
  const res = temResultado(d, js, agora);

  if (!dm[2] && m === 'GET') {
    const meu = (await env.DB.prepare('SELECT sem_desafio FROM quiz_placar WHERE user_id = ?').bind(user.id).first()) || {};
    const out = { on: true, id: d.id, tipo: d.tipo, max: d.max_pessoas, n: DESAFIO_N, url: `${origin}/desafio/${d.id}`, expira: d.expira_em, falta: Math.max(0, d.expira_em - agora), vencido: d.expira_em <= agora,
      cheio: js.length >= d.max_pessoas, jogadores: js.length, souDono: d.dono_id === user.id, semDesafio: !!meu.sem_desafio,
      dono: d.dono_id === user.id ? { eu: true, nome: 'Você' } : nomeOk({ is_private: d.dono_priv, esconder: d.dono_esc }) ? { id: d.dono_id, nome: d.dono_nome, avatar: d.dono_avatar || '' } : { nome: 'Colega anônimo', anon: true },
      entrou: !!eu, terminou: !!(eu && eu.terminou_em), resultado: res };
    if (eu || res) {
      const qs = await perguntasDe(env, d);
      const rs = eu ? (await env.DB.prepare('SELECT ordem, escolha, certo FROM quiz_desafio_resp WHERE desafio_id = ? AND user_id = ?').bind(d.id, user.id).all()).results : [];
      /* certa e explicação: só das que eu já respondi (ou de todas, quando o resultado já saiu) */
      out.perguntas = eu ? qs.map((q, i) => (q ? perguntaOut(q, i + 1, rs.find((r) => r.ordem === i + 1) || (res ? { escolha: -1, certo: 0 } : null)) : null)) : undefined;
    }
    if (res) out.placar = placar(js, user.id);
    else if (d.dono_id === user.id) out.parcial = placar(js, user.id); /* "Seu desafio": quem já entrou e quem já jogou */
    else if (eu && eu.terminou_em) out.espera = js.filter((j) => j.terminou_em).length;
    return json(out, 200, { 'cache-control': 'no-store' });
  }

  if (dm[2] === '/aceitar' && m === 'POST') {
    if (eu) return json({ ok: true, ja: true });
    if (d.expira_em <= agora) throw new HttpError(410, 'Este desafio já acabou. Veja o resultado ou crie um novo.');
    if (js.length >= d.max_pessoas) throw new HttpError(409, 'Este desafio já está cheio.');
    const meu = await env.DB.prepare('SELECT sem_desafio FROM quiz_placar WHERE user_id = ?').bind(user.id).first();
    if (meu && meu.sem_desafio) throw new HttpError(403, 'Você marcou “Não aceitar desafios”. Desmarque no ranking do quiz para jogar.');
    if (await env.DB.prepare(`SELECT 1 AS x WHERE ${blocoSql('?1', '?2')}`).bind(user.id, d.dono_id).first()) throw new HttpError(404, 'Este desafio não existe ou já foi apagado.');
    await limite('qda');
    await env.DB.prepare('INSERT OR IGNORE INTO quiz_desafio_jog (desafio_id, user_id, aceitou_em) VALUES (?, ?, ?)').bind(d.id, user.id, agora).run();
    /* dois aceitando ao mesmo tempo no último lugar: quem passou do limite sai */
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM quiz_desafio_jog WHERE desafio_id = ? AND aceitou_em <= ?').bind(d.id, agora).first();
    if (n.n > d.max_pessoas) { await env.DB.prepare('DELETE FROM quiz_desafio_jog WHERE desafio_id = ? AND user_id = ? AND terminou_em IS NULL').bind(d.id, user.id).run(); throw new HttpError(409, 'Este desafio já está cheio.'); }
    return json({ ok: true });
  }

  if (dm[2] === '/responder' && m === 'POST') {
    if (!eu) throw new HttpError(403, 'Aceite o desafio para jogar.');
    if (eu.terminou_em) throw bad('Você já jogou este desafio.');
    if (d.expira_em <= agora) throw new HttpError(410, 'O prazo deste desafio acabou.');
    const b = await readJson(req), ordem = Number(b.ordem), escolha = Number(b.escolha);
    if (!Number.isInteger(ordem) || ordem < 1 || ordem > DESAFIO_N) throw bad('Pergunta inválida.');
    if (!Number.isInteger(escolha) || escolha < 0 || escolha > 3) throw bad('Escolha uma das opções.');
    const q = (await perguntasDe(env, d))[ordem - 1];
    if (!q) throw new HttpError(404, 'Esta pergunta não está mais disponível.');
    const certo = escolha === q.certa ? 1 : 0;
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO quiz_desafio_resp (desafio_id, user_id, ordem, escolha, certo) VALUES (?, ?, ?, ?, ?)').bind(d.id, user.id, ordem, escolha, certo).run();
    let r = { escolha, certo };
    if (!ins.meta.changes) r = await env.DB.prepare('SELECT escolha, certo FROM quiz_desafio_resp WHERE desafio_id = ? AND user_id = ? AND ordem = ?').bind(d.id, user.id, ordem).first();
    const tot = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(certo) AS c FROM quiz_desafio_resp WHERE desafio_id = ? AND user_id = ?').bind(d.id, user.id).first();
    let fim = false;
    if (tot.n >= DESAFIO_N) {
      const up = await env.DB.prepare('UPDATE quiz_desafio_jog SET terminou_em = ?, acertos = ?, pontos = ? WHERE desafio_id = ? AND user_id = ? AND terminou_em IS NULL').bind(agora, tot.c || 0, (tot.c || 0) * PONTOS, d.id, user.id).run();
      fim = true;
      if (up.meta.changes) {
        const js2 = await jogadores(env, d.id);
        const ab = nomeOk({ is_private: user.is_private, esconder: js2.find((j) => j.user_id === user.id)?.esconder });
        /* grupo: quem aceitou e ainda não jogou recebe "sua vez" (nome e foto só de quem não se escondeu) */
        if (d.tipo === 'grupo') for (const j of js2) if (!j.terminou_em && j.user_id !== user.id) await notify(env, { to: j.user_id, type: 'qdvez', actorId: ab ? user.id : null, actorName: ab ? user.name : 'Um colega', by: user.id, ref: d.id, go: `desafio:${d.id}`, snippet: faltaTxt(d.expira_em - agora) }).catch(() => {});
        if (temResultado(d, js2, agora)) await fecha(env, d, js2.filter((j) => j.terminou_em));
      }
    }
    return json({ ...perguntaOut(q, ordem, r), fim });
  }

  /* avisar um colega (pelo chat ou pela lista): o sino e o push "te desafiou", com o tempo que falta */
  if (dm[2] === '/convidar' && m === 'POST') {
    if (!eu) throw new HttpError(403, 'Só quem está no desafio pode convidar.');
    if (d.expira_em <= agora) throw new HttpError(410, 'Este desafio já acabou.');
    if (js.length >= d.max_pessoas) throw new HttpError(409, 'Este desafio já está cheio.');
    const to = String((await readJson(req)).userId || '');
    if (!/^[0-9a-f-]{36}$/.test(to) || to === user.id) throw bad('Escolha um colega.');
    if (js.some((j) => j.user_id === to)) return json({ ok: true, ja: true });
    const alvo = await env.DB.prepare(`SELECT u.id, COALESCE(q.sem_desafio, 0) AS sem FROM users u LEFT JOIN quiz_placar q ON q.user_id = u.id WHERE u.id = ? AND u.suspended = 0`).bind(to).first();
    if (!alvo) throw new HttpError(404, 'Pessoa não encontrada.');
    if (alvo.sem) throw new HttpError(403, 'Esta pessoa não aceita desafios.');
    /* um aviso por desafio e pessoa: mandar de novo só atualiza a hora do aviso que já existe (idx_notif_ref).
       Se foi mandado há menos de 30 minutos, o app avisa "Você já enviou esse desafio" e não repete o cartão no chat. */
    const ja = await env.DB.prepare("SELECT id, created_at FROM notifications WHERE ref = ? AND user_id = ? AND type = 'qdesafio'").bind(d.id, to).first();
    if (ja) {
      if (agora - ja.created_at < 30 * 60000) return json({ ok: true, repetido: true });
      await env.DB.prepare('UPDATE notifications SET created_at = ?, read = 0, snippet = ? WHERE id = ?').bind(agora, faltaTxt(d.expira_em - agora), ja.id).run();
      return json({ ok: true });
    }
    await limite('qdi');
    /* nome e foto de quem desafiou. "Um colega" (com a logo) só se escondeu o nome no ranking, ou se o perfil é
       privado e quem recebe não o segue. Anônimo nunca leva o id de quem desafiou no aviso. */
    const segue = user.is_private ? await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(to, user.id).first() : null;
    const aberto = !eu.esconder && (!user.is_private || !!segue);
    await notify(env, { to, type: 'qdesafio', actorId: aberto ? user.id : null, actorName: aberto ? user.name : 'Um colega', by: user.id, ref: d.id, go: `desafio:${d.id}`, snippet: faltaTxt(d.expira_em - agora) });
    return json({ ok: true });
  }
  return null;
}

/* rotina de 10 em 10 minutos: fecha os vencidos (e avisa "saiu o resultado") e apaga os que venceram há mais de 7 dias.
   Índice idx_qd_fecha (fechado, expira_em): sem desafios vencendo, lê 0 linhas. */
export async function desafioCron(env, agora = Date.now()) {
  if (!(await hasDesafio(env))) return { off: true };
  const v = await env.DB.prepare('SELECT * FROM quiz_desafios WHERE fechado = 0 AND expira_em <= ? LIMIT 50').bind(agora).all();
  for (const d of v.results) { const js = await jogadores(env, d.id); await fecha(env, d, js.filter((j) => j.terminou_em)); }
  const velhos = await env.DB.prepare('SELECT id FROM quiz_desafios WHERE fechado = 1 AND expira_em < ? LIMIT 50').bind(agora - 7 * 24 * 3600000).all();
  for (const { id } of velhos.results) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM quiz_desafio_resp WHERE desafio_id = ?').bind(id),
      env.DB.prepare('DELETE FROM quiz_desafio_jog WHERE desafio_id = ?').bind(id),
      env.DB.prepare('DELETE FROM quiz_desafios WHERE id = ?').bind(id)
    ]);
  }
  return { fechados: v.results.length, apagados: velhos.results.length };
}
