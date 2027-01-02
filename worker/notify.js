/* Avisos dentro do app + Web Push (VAPID, aes128gcm) sem dependências. */
const enc = new TextEncoder();
const b64u = (buf) => { let s = ''; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const r = atob(s); const o = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i); return o; };
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

let vapidCache = null;
export async function getVapid(env) {
  if (vapidCache) return vapidCache;
  let row = await env.DB.prepare("SELECT v FROM config WHERE k = 'vapid'").first();
  if (!row) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = b64u(await crypto.subtle.exportKey('raw', kp.publicKey));
    const jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
    await env.DB.prepare("INSERT OR IGNORE INTO config (k, v) VALUES ('vapid', ?)").bind(JSON.stringify({ pub, jwk })).run();
    row = await env.DB.prepare("SELECT v FROM config WHERE k = 'vapid'").first();
  }
  const { pub, jwk } = JSON.parse(row.v);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  vapidCache = { pub, key };
  return vapidCache;
}

/* a assinatura vale 12 h e é a mesma para todos os celulares do mesmo serviço: uma conta só para o grupo inteiro */
const jwtCache = new Map();
async function jwt(vapid, aud, sub) {
  const k = `${aud}|${sub}`, c = jwtCache.get(k); if (c && c.ate > Date.now()) return c.t;
  const t = await jwtNovo(vapid, aud, sub); jwtCache.set(k, { t, ate: Date.now() + 10 * 3600000 }); return t;
}
async function jwtNovo(vapid, aud, sub) {
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, vapid.key, enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64u(sig)}`;
}

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}

async function encrypt(sub, payload) {
  const uaPub = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hkdf(auth, secret, cat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const cek = await hkdf(salt, prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, prk, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const data = cat(enc.encode(payload), new Uint8Array([2]));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, data));
  const rs = new Uint8Array([0, 0, 0x10, 0]);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

/* o resultado de cada envio: e = enviado, v = vencido (a ligação com o celular acabou: sai da lista), x = erro. Um erro nunca para os outros */
async function sendPush(env, sub, payload, origin) {
  try {
    const vapid = await getVapid(env);
    const aud = new URL(sub.endpoint).origin;
    const body = await encrypt(sub, JSON.stringify(payload));
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: { 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: payload.tag === 'ur:quiz' ? '21600' : '86400', urgency: 'normal', authorization: `vapid t=${await jwt(vapid, aud, origin)}, k=${vapid.pub}` },
      body, signal: AbortSignal.timeout(10000)
    });
    if (res.body && res.body.cancel) res.body.cancel().catch(() => {});
    if (res.status === 404 || res.status === 410) { await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(sub.endpoint).run(); return 'v'; }
    return res.status >= 200 && res.status < 300 ? 'e' : 'x';
  } catch { return 'x'; /* aviso é opcional: nunca derruba a ação do usuário */ }
}

/* ---------- o lugar de cada tipo na tela do celular e a conta do Painel ----------
   Cada tipo tem o seu lugar (tag): um aviso novo só troca o anterior do MESMO tipo. */
const CANAIS = { quiz: ['quiz'], desafio: ['desafio'], conselho: ['mutirao'], oficio: ['oficio'], unirad: ['official', 'novidade'], fixo: ['announce'], recado: ['notice', 'welcome', 'cortesia'], vaga: ['vaga'], cadastro: ['newuser', 'newcrtr', 'crtrfix', 'corrfeita'],
  selo: ['selo5', 'selo0', 'selox', 'selolemb', 'selook', 'selorec'], destaque: ['dest5', 'dest0', 'destx', 'destlemb'], correcao: ['corr', 'corrlemb', 'corrlim', 'corrok'], niver: ['niver'], chat: ['dm', 'dmreq', 'dmfig', 'msgreact', 'ofcdm'], duelo: ['qdesafio', 'qdvez', 'qdres'],
  coment: ['comment', 'reply', 'mention', 'colab', 'stcomment', 'stpergunta', 'stmention'], reacao: ['like', 'clike', 'haha', 'chaha', 'hahastory', 'zapstory', 'repost'], seguir: ['follow', 'followback', 'request', 'approved'], contagem: ['stcontagem'], cv: ['cvint', 'cvlib'], local: ['placenew'] };
const CANAL = Object.fromEntries(Object.entries(CANAIS).flatMap(([c, l]) => l.map((t) => [t, c])));
export const canalDe = (type) => CANAL[type] || 'outro';
/* total do dia por tipo: uma linha por dia em config ("avisos:AAAA-MM-DD"), sem tabela nova e sem guardar quem recebeu. 1 gravação por aviso ou grupo */
const AV = 'avisos:', diaAv = (t = Date.now()) => new Date(t - 3 * 3600000).toISOString().slice(0, 10);
async function conta(env, type, rs) {
  const c = canalDe(type), n = { e: 0, v: 0, x: 0 }; for (const r of rs) n[r]++;
  const l = Object.entries(n).filter((x) => x[1]); if (!l.length) return;
  const novo = JSON.stringify(Object.fromEntries(l.map(([k, q]) => [`${c}_${k}`, q])));
  await env.DB.prepare(`INSERT INTO config (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = json_set(config.v${l.map(([k, q]) => `, '$.${c}_${k}', COALESCE(json_extract(config.v, '$.${c}_${k}'), 0) + ${q}`).join('')})`).bind(AV + diaAv(), novo).run().catch(() => {});
}
/* Painel: os últimos 7 dias, do mais novo para o mais velho. Até 7 linhas, pela chave */
export async function avisosSemana(env, agora = Date.now()) {
  const dias = Array.from({ length: 7 }, (_, i) => diaAv(agora - i * 86400000));
  const r = (await env.DB.prepare('SELECT k, v FROM config WHERE k >= ? AND k <= ?').bind(AV + dias[6], AV + dias[0]).all()).results, m = new Map(r.map((x) => [x.k.slice(AV.length), x.v]));
  return dias.map((dia) => { let o = {}; try { o = JSON.parse(m.get(dia) || '{}'); } catch { /* linha estragada: dia vazio */ } const t = {}; for (const [k, q] of Object.entries(o)) { const i = k.lastIndexOf('_'); (t[k.slice(0, i)] = t[k.slice(0, i)] || { e: 0, v: 0, x: 0 })[k.slice(i + 1)] = Number(q) || 0; } return { dia, t }; });
}
export const limpaAvisos = (env, agora = Date.now()) => env.DB.prepare('DELETE FROM config WHERE k >= ? AND k < ?').bind(AV, AV + diaAv(agora - 8 * 86400000)).run();

/* ---------- fila de envio: avisos que vão para muita gente saem em grupos pequenos ----------
   Quem avisa grava a fila junto com os avisos do sino; o agendamento de 10 em 10 minutos manda o que faltou. Cada grupo é reservado antes de sair
   (ninguém recebe duas vezes). No máximo 40 por execução: a Cloudflare limita as chamadas para fora de cada uma (50 no plano grátis). Só vai para o celular o aviso ainda não lido. A fila é uma linha em config e some quando acaba (ou depois de 6 horas). */
const FILA = 'fila:', GRUPO = 20, POR_VEZ = 40, FILA_MAX = 6 * 3600000;
export const poeFila = (env, type, em, url, snippet = '') => env.DB.prepare('INSERT OR IGNORE INTO config (k, v) VALUES (?, ?)').bind(`${FILA}${em}:${type}`, JSON.stringify({ c: '', type, em, url, s: String(snippet).slice(0, 140) }));
export async function enviaFila(env, agora = Date.now()) {
  let resta = POR_VEZ;
  for (const { k, v } of (await env.DB.prepare("SELECT k, v FROM config WHERE k >= 'fila:' AND k < 'fila;' ORDER BY k LIMIT 10").all()).results) {
    let f; try { f = JSON.parse(v); } catch { f = null; }
    const tira = () => env.DB.prepare('DELETE FROM config WHERE k = ?').bind(k).run();
    if (!f || agora - f.em > FILA_MAX) { await tira(); continue; }
    while (resta > 0) {
      const l = (await env.DB.prepare(`SELECT s.endpoint, s.p256dh, s.auth, n.snippet FROM push_subs s CROSS JOIN notifications n ON n.user_id = s.user_id AND n.created_at = ?1
        WHERE s.endpoint > ?2 AND n.type = ?3 AND n.n = 1 AND +n.read = 0 ORDER BY s.endpoint LIMIT ${GRUPO}`).bind(f.em, f.c, f.type).all()).results;
      if (!l.length) { await tira(); break; }
      const c = l[l.length - 1].endpoint, r = await env.DB.prepare("UPDATE config SET v = json_set(v, '$.c', ?1) WHERE k = ?2 AND json_extract(v, '$.c') = ?3").bind(c, k, f.c).run();
      if (!r.meta.changes) break; /* outro servidor já está mandando esta fila */
      f.c = c; resta -= l.length;
      await conta(env, f.type, await Promise.all(l.map((s) => sendPush(env, s, { title: 'UniRad', body: corpoDe(f.type, f.s || s.snippet), url: f.url, tag: 'ur:' + canalDe(f.type) }, env.origin))));
      if (l.length < GRUPO) { await tira(); break; }
    }
    if (resta <= 0) return;
  }
}
/* texto do lembrete do quiz: quem tem sequência (2 dias ou mais, jogou ontem) e quem está sem jogar */
export const quizTx = (seq) => (Number(seq) >= 2 ? textFor('quiz') : 'As 3 perguntas de hoje do “Que exame é esse?” estão esperando por você');
const corpoDe = (type, s) => (type === 'quiz' ? quizTx(s) : type === 'mutirao' || type === 'oficio' ? String(s).slice(0, 140) || textFor(type) : s ? `${textFor(type)}: ${String(s).slice(0, 120)}` : textFor(type));

/* para onde a notificação leva quando a pessoa toca nela */
/* link do aviso no celular. go: destino exato quando quem chama sabe (comentário: post:ID_DO_POST:ID_DO_COMENTÁRIO) */
export const pushUrl = (type, actorId, ref, go) => '/?go=' + encodeURIComponent(go || goFor(type, actorId, ref));
export function goFor(type, actorId, ref) {
  if ((type === 'dm' || type === 'dmreq' || type === 'dmfig' || type === 'msgreact') && ref) return `chat:${ref}`;
  if (type === 'quiz') return 'quiz';
  if (type === 'desafio') return 'semana';
  if (type === 'mutirao' || type === 'oficio') return 'censo';
  if (/^qd(desafio|vez|res)$/.test(type) && ref) return `desafio:${ref}`;
  if (['follow', 'followback', 'request', 'approved'].includes(type) && actorId) return `user:${actorId}`;
  return 'avisos';
}

export function textFor(type, actor, n = 1, an) { /* an: foi num anúncio de curso, produto ou vídeo */
  if (an && type === 'comment') return textFor(type, actor, n).replace('no seu post', 'no seu anúncio');
  const who = actor || 'Um colega anônimo';
  switch (type) {
    case 'like': return n > 1 ? `${n} pessoas deram raio no seu post` : 'Alguém deu raio no seu post';
    case 'haha': return n > 1 ? `${n} pessoas reagiram com 😂 ao seu post` : 'Alguém reagiu com 😂 ao seu post';
    case 'chaha': return n > 1 ? `${n} pessoas reagiram com 😂 ao seu comentário` : 'Alguém reagiu com 😂 ao seu comentário';
    case 'hahastory': return n > 1 ? `${n} pessoas reagiram com 😂 ao seu status` : 'Alguém reagiu com 😂 ao seu status';
    case 'clike': return n > 1 ? `${n} pessoas deram raio no seu comentário` : 'Alguém deu raio no seu comentário';
    case 'comment': return n > 1 ? `${who} e mais ${n - 1} ${n > 2 ? 'pessoas comentaram' : 'pessoa comentou'} no seu post` : `${who} comentou no seu post`;
    case 'reply': return `${who} respondeu seu comentário`;
    case 'mention': return `${who} mencionou você`;
    case 'colab': return `${who} convidou você para colaborar numa publicação`;
    case 'follow': return `${who} começou a seguir você`;
    case 'followback': return `${who} seguiu você de volta`;
    case 'request': return `${who} pediu para seguir você`;
    case 'zapstory': return n > 1 ? `${n} pessoas reagiram ao seu status` : 'Alguém reagiu ao seu status';
    case 'stcomment': return n > 1 ? `${n} comentários novos no seu status` : 'Novo comentário no seu status';
    case 'stpergunta': return n > 1 ? `${n} perguntas novas na caixinha do seu status` : 'Nova pergunta na caixinha do seu status';
    case 'repost': return n > 1 ? `${n} pessoas compartilharam sua publicação` : 'Alguém compartilhou sua publicação';
    case 'vaga': return 'Vaga nova na sua região';
    case 'cvint': return 'Alguém tem interesse no seu currículo';
    case 'cvlib': return 'Liberou o contato para você';
    case 'placenew': return `Novas avaliações em ${actor || 'um local que você acompanha'}`;
    case 'official': return n > 1 ? `O UniRad fez ${n} novas publicações` : 'Nova publicação';
    case 'novidade': return n > 1 ? `O UniRad fez ${n} novas publicações` : 'Novidade';
    case 'announce': return 'Aviso';
    case 'notice': return 'Aviso do UniRad para você';
    case 'welcome': return 'Bem-vindo ao UniRad 👋';
    case 'msgreact': return `${who} reagiu à sua mensagem`;
    case 'dm': return `${who} enviou uma mensagem`;
    case 'dmreq': return 'Novo pedido de mensagem'; /* pedido: o aviso não mostra o texto */
    case 'dmfig': return `${who} enviou uma figurinha`;
    case 'qdesafio': return `${actor || 'Um colega'} te desafiou no “Que exame é esse?”`;
    case 'qdvez': return `${actor || 'Um colega'} jogou o desafio do grupo. Sua vez!`;
    case 'qdres': return 'Saiu o resultado do desafio do quiz';
    case 'desafio': return 'Desafio da semana';
    case 'quiz': return 'Sua sequência no “Que exame é esse?” vai acabar hoje. Jogue as 3 perguntas';
    case 'ofcdm': return `${who} respondeu à mensagem do UniRad`;
    case 'newuser': return `Novo cadastro: ${actor || 'um profissional'}`;
    case 'crtrfix': return `CRTR corrigido para conferir: ${actor || 'um profissional'}`;
    case 'corr': return 'Confira seus dados no UniRad';
    case 'corrlemb': return 'Lembrete: corrija seus dados no UniRad';
    case 'corrlim': return 'Sua conta ficou limitada até você corrigir os dados';
    case 'corrok': return 'Seus dados foram conferidos';
    case 'corrfeita': return `Correção feita, para conferir: ${actor || 'uma pessoa'}`;
    case 'newcrtr': return `CRTR novo para conferir: ${actor || 'um profissional'} (veio de estudante)`;
    case 'dest5': return 'Seu Destaque vence em 5 dias. Sem renovar, os anúncios saem do ar';
    case 'dest0': return 'Seu Destaque vence hoje. Sem renovar, os anúncios saem do ar';
    case 'destx': return 'Seu Destaque venceu e os anúncios saíram do ar';
    case 'destlemb': return 'Lembrete do UniRad sobre o Destaque dos seus cursos';
    case 'selo5': return 'Seu selo verde vence em 5 dias';
    case 'selo0': return 'Seu selo verde vence hoje';
    case 'selox': return 'Seu selo verde venceu';
    case 'selolemb': return 'Lembrete do UniRad sobre o seu selo verde';
    case 'selook': return 'Seu selo verde está ativo';
    case 'selorec': return 'Pedido do selo verde não confirmado';
    case 'mutirao': return 'Dia de cobrar o conselho';
    case 'oficio': return 'Mudou a situação de um ofício ao conselho';
    case 'titulo': return 'Você ganhou um título novo';
    case 'niver': return 'Feliz aniversário! 🎂 Tem um recado do UniRad para você'; /* sem a idade: aparece na tela bloqueada */
    case 'cortesia': return 'Um presente do UniRad para você 💚';
    case 'approved': return `${who} aceitou seu pedido para seguir`;
    case 'stmention': return actor ? `${actor} marcou você num status` : 'Marcaram você num status anônimo';
    case 'stcontagem': return actor ? `A contagem de ${actor} chegou ao fim` : 'Uma contagem que você acompanhava chegou ao fim';
    default: return 'Novo aviso';
  }
}

/* comentário, resposta e menção no celular: só quem e o quê, nunca o texto (o que chega ao celular não dá para recolher se for apagado) */
const semTexto = (type, actor, an) => (type === 'comment' ? textFor(type, actor, 1, an).replace('no seu post', 'na sua publicação') : type === 'reply' ? textFor(type, actor).replace('respondeu seu', 'respondeu ao seu') : textFor(type, actor));
/* Cria o aviso. Raios iguais ainda não lidos viram um só ("4 pessoas deram raio"). */
export async function notify(env, { to, type, actorId = null, actorName = null, ref = null, snippet = '', by = actorId, go = null, push = true, an = 0 }) {
  if (!to || to === actorId || to === by) return;
  /* bloqueio nos dois sentidos: não avisa (by = quem fez de verdade, mesmo quando o aviso é anônimo) */
  if (by && (await env.DB.prepare('SELECT 1 AS x FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)').bind(to, by, by, to).first())) return;
  const now = Date.now();
  let skipInsert = false;
  if (['like', 'clike', 'placenew', 'repost', 'zapstory', 'haha', 'chaha', 'hahastory', 'stcomment', 'stpergunta'].includes(type)) {
    const ex = await env.DB.prepare('SELECT id FROM notifications WHERE user_id = ? AND type = ? AND ref = ? AND read = 0').bind(to, type, ref).first();
    if (ex) { await env.DB.prepare('UPDATE notifications SET n = n + 1, created_at = ? WHERE id = ?').bind(now, ex.id).run(); return; }
  }
  if (type === 'comment') {
    /* vários comentários no mesmo post, ainda não lidos, viram um aviso só: "Maria e mais 2 comentaram" */
    const ex = await env.DB.prepare('SELECT id FROM notifications WHERE user_id = ? AND type = ? AND ref = ? AND read = 0').bind(to, type, ref).first();
    if (ex) { await env.DB.prepare('UPDATE notifications SET n = n + 1, snippet = ?, actor_id = ?, actor_name = ?, created_at = ? WHERE id = ?').bind(String(snippet).slice(0, 100), actorId, actorName, now, ex.id).run(); skipInsert = true; }
  }
  if (type !== 'dm' && type !== 'dmreq' && !skipInsert) {
    await env.DB.prepare('INSERT INTO notifications (id, user_id, type, actor_id, actor_name, ref, snippet, n, created_at, read) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 0)')
      .bind(crypto.randomUUID(), to, type, actorId, actorName, ref, String(snippet).slice(0, type === 'notice' || type === 'welcome' || /^corr/.test(type) ? 300 : 100), now).run();
  }
  if (!push) return; /* aviso só no sino (ex.: vagas além do limite diário) */
  const job = (async () => {
    const subs = await env.DB.prepare('SELECT endpoint, p256dh, auth FROM push_subs WHERE user_id = ?').bind(to).all();
    if (!subs.results.length) return;
    /* vaga: igual à prévia, título "💼 Vaga nova na sua região" e o texto da vaga embaixo */
    const payload = type === 'vaga' ? { title: '💼 ' + textFor(type), body: String(snippet).slice(0, 140), url: pushUrl(type, actorId, ref, go), tag: 'ur:vaga' } : { title: 'UniRad', body: type === 'notice' || type === 'welcome' || /^(selo|cortesia|corr(?!feita))/.test(type) ? String(snippet).slice(0, 140) : /^(comment|reply|mention)$/.test(type) ? semTexto(type, actorName, an) : ['stcontagem', 'qdesafio', 'qdvez'].includes(type) && snippet ? `${textFor(type, actorName, 1, an)}: “${String(snippet).slice(0, 90)}”` : textFor(type, actorName, 1, an), url: pushUrl(type, actorId, ref, go), tag: canalDe(type) === 'chat' && ref ? 'chat:' + ref : 'ur:' + canalDe(type) }; /* chat: um aviso por conversa (o novo substitui o anterior); os outros, um lugar por tipo */
    await conta(env, type, await Promise.all(subs.results.map((s) => sendPush(env, s, payload, env.origin))));
  })();
  if (env.ctx && env.ctx.waitUntil) env.ctx.waitUntil(job); else await job;
}
