/* Chat privado do UniRad (fase 1): conversas 1 a 1, editar/apagar, bloquear e denunciar. */
import { EMOJI_RE, rxDoNum } from './reacoes.js';
import { notify } from './notify.js';
import { presenceFromRow, PRESENCE_COLS, quando } from './presence.js';
import { VERDE, comVerde, temPlano, P_AUTOR, P_AVATAR, enqDe } from './selo.js';
import { nomeAnon } from './anonimo.js';
import { figErro, figSnippet } from './figs.js';
import { avisosDeSeguir } from './avisos.js';
import { escolher } from './listas.js';
import { estadosDe, estadoDo, colabBloqueio } from './colab.js';

const REPORT_WHY = ['Ofensa ou assédio', 'Perfil falso', 'Dados de paciente', 'Outro'];
const MAX_TEXT = 1000;
const EDIT_MIN = 15;          // minutos para editar
const SEND_PER_MIN = 20;
const LAST = 150;             // no máximo, mensagens numa leitura (e janela do carimbo)
const ABRE = 30;              // abrir a conversa traz só as 30 mais novas; as antigas vêm ao rolar para cima
const NOVAS_MAX = 100;        // "só as novas": no máximo 100 por vez (mais que isso, o app relê as últimas)
const IMG_RE = /^[0-9a-f-]{36}(_\d{2,5}x\d{2,5})?\.(jpg|png|webp)$/;
const ID_RE = /^[0-9a-f-]{36}$/;
const STORY_TTL = 24 * 60 * 60 * 1000;
/* conversas novas (a pessoa manda a primeira mensagem): no máximo 10 por hora e 30 por dia. A conta oficial não tem limite. */
const NOVAS_HORA = 10, NOVAS_DIA = 30;
/* status com post aberto pelo chat: só como o cartão ficou (lugar, tamanho, giro e jeito), para abrir igual ao da fileira de status */
const cartaoDe = (v) => { try { const o = JSON.parse(v || 'null'), i = o && (o.items || []).find((x) => x.k === 'img'); return i ? { stickers: { w: o.w, h: o.h, items: [i] } } : {}; } catch { return {}; } };
/* link em qualquer forma (http, www. ou nome.com): proibido no pedido de mensagem */
const LINK_RE = /https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(?:com|br|net|org|app|io|me|ly|link|site|xyz|info|online|store|shop|top|gg|co)\b/i;
/* pedido de mensagem (coluna convs.pedido): 0 = conversa normal; 1 = pedido esperando user_a aceitar; 2 = esperando user_b */
const ladoDe = (c, uid) => (c.user_a === uid ? 1 : 2);
/* uma das duas pessoas segue a outra (seguir aceito)? Duas buscas pela chave de follows. */
async function seguem(env, a, b) {
  return !!(await env.DB.prepare("SELECT 1 AS x FROM follows WHERE status = 'ok' AND ((follower_id = ?1 AND followee_id = ?2) OR (follower_id = ?2 AND followee_id = ?1)) LIMIT 1").bind(a, b).first());
}
/* carimbo da conversa: muda quando chega, é editada, apagada ou recebe reação uma das 150 mensagens mais novas (as que aparecem).
   Lê no máximo 150 mensagens (idx_msgs_conv) e as reações delas, e não a conversa inteira. */
async function carimbo(env, cid, uid, clr) {
  const st = await env.DB.prepare(`WITH w AS (SELECT id, sender_id, created_at, edited_at, deleted_at FROM messages WHERE conv_id = ?1 AND created_at > ?3 ORDER BY created_at DESC LIMIT ${LAST})
    SELECT COUNT(*) AS n, MAX(created_at) AS mc, MAX(edited_at) AS me, MAX(deleted_at) AS md, MAX(CASE WHEN sender_id != ?2 THEN created_at END) AS mo,
      (SELECT COUNT(*) || '.' || IFNULL(MAX(r.created_at), 0) FROM msg_reactions r WHERE r.message_id IN (SELECT id FROM w)) AS rx FROM w`).bind(cid, uid, clr).first();
  return { st, v: [st.n, st.mc || 0, st.me || 0, st.md || 0, st.rx].join('.') };
}

/* Sugeridos da folha Marcar do status: até 20 pessoas com quem eu mais interajo, numa consulta só.
   Cada sinal lê só um pedaço pequeno, por índice, com limite (nada de varrer a tabela de pessoas):
     conversas no chat, as 15 mais recentes (idx_convs_a e idx_convs_b) ............. peso 6
   (o D1 aceita no máximo 5 partes numa consulta com UNION; por isso as conversas são uma parte só)
     segue e é seguido por mim, até 40 (chave de follows + idx_follows_followee) ...... peso 3
     comentou nos meus 20 últimos posts, até 60 (idx_posts_user + idx_comments_post) .. peso 2 por comentário
     reagiu com ⚡ aos meus 10 últimos status, até 60 (idx_stories_user + chave) ...... peso 2 por reação
     reagiu nos meus 20 últimos posts, até 80 (idx_posts_user + chave de likes) ....... peso 1 por reação
   Nada anônimo conta (post, comentário ou status anônimo não entram). Bloqueio nos dois sentidos e conta suspensa
   ficam fora; conta privada só se eu a sigo. */
/* post com várias fotos: o cartão do chat só precisa saber quantas são (para o "+N") */
const fotosN = (f) => { try { const a = JSON.parse(f); return Array.isArray(a) ? Math.min(a.length, 9) : 0; } catch { return 0; } };
export async function sugeridos(env, me) {
  const r = await env.DB.prepare(`
    WITH s(uid, w) AS (
      SELECT * FROM (SELECT CASE WHEN user_a = ?1 THEN user_b ELSE user_a END, 6 FROM convs WHERE user_a = ?1 OR user_b = ?1 ORDER BY last_at DESC LIMIT 15)
      UNION ALL SELECT * FROM (SELECT f.followee_id, 3 FROM follows f JOIN follows g ON g.follower_id = f.followee_id AND g.followee_id = ?1 AND g.status = 'ok'
        WHERE f.follower_id = ?1 AND f.status = 'ok' LIMIT 40)
      UNION ALL SELECT * FROM (SELECT c.user_id, 2 FROM comments c WHERE c.anon = 0 AND c.post_id IN
        (SELECT id FROM posts WHERE user_id = ?1 AND anon = 0 ORDER BY created_at DESC LIMIT 20) LIMIT 60)
      UNION ALL SELECT * FROM (SELECT v.user_id, 2 FROM story_views v WHERE v.zap > 0 AND v.story_id IN
        (SELECT id FROM stories WHERE user_id = ?1 AND anon = 0 ORDER BY created_at DESC LIMIT 10) LIMIT 60)
      UNION ALL SELECT * FROM (SELECT l.user_id, 1 FROM likes l WHERE l.post_id IN
        (SELECT id FROM posts WHERE user_id = ?1 AND anon = 0 ORDER BY created_at DESC LIMIT 20) LIMIT 80)
    )
    SELECT u.id, u.name, u.avatar, u.verified, (u.role = 'Estudante de Radiologia') AS est, ${VERDE('u')} AS verde, SUM(s.w) AS sc FROM s JOIN users u ON u.id = s.uid
    WHERE u.suspended = 0 AND u.id != ?1
      AND NOT EXISTS (SELECT 1 FROM blocks k WHERE (k.blocker_id = ?1 AND k.blocked_id = u.id) OR (k.blocker_id = u.id AND k.blocked_id = ?1))
      AND (u.is_private = 0 OR EXISTS (SELECT 1 FROM follows fv WHERE fv.follower_id = ?1 AND fv.followee_id = u.id AND fv.status = 'ok'))
    GROUP BY u.id ORDER BY sc DESC, u.name LIMIT 20`).bind(me).all();
  return r.results.map((u) => comVerde({ id: u.id, name: u.name, avatar: u.avatar || '', verified: !!u.verified, ...(u.est ? { student: true } : {}), sug: 1 }, u.verde));
}

const pair = (x, y) => (x < y ? [x, y] : [y, x]);
/* Conta oficial: não é uma linha em users. Quando o fundador atua como UniRad, o chat roda com user.id = 'unirad'
   (as conversas e mensagens ficam com 'unirad' no lugar do id pessoal; a pessoa nunca vê quem enviou de verdade).
   A pessoa pode responder, silenciar e apagar a conversa, mas não bloquear nem denunciar a conta oficial. */
const OFC = 'unirad';
const OFC_OTHER = { id: OFC, name: 'UniRad', avatar: '', verified: false, official: true };

/* Pode conversar? Qualquer pessoa pode chamar qualquer pessoa, desde que ninguém tenha bloqueado. */
async function canChat(env, me, other) {
  if (me === other) return 'Você não pode conversar consigo mesmo.';
  if (other === OFC) return null; /* responder à conta oficial: sempre pode (não dá para bloquear o UniRad) */
  const u = await env.DB.prepare('SELECT 1 AS x FROM users WHERE id = ? AND suspended = 0').bind(other).first();
  if (!u) return 'Esta pessoa não está disponível.';
  const bl = await env.DB.prepare('SELECT blocker_id FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)').bind(me, other, other, me).first();
  if (bl) return bl.blocker_id === me ? 'Você bloqueou esta pessoa. Desbloqueie para conversar.' : 'Não é possível enviar mensagens para esta pessoa.';
  return null;
}

/* há bloqueio entre as duas pessoas, em qualquer sentido? (ninguém se bloqueia) */
async function blockedWith(env, me, other) {
  if (!other || me === other) return false;
  return !!(await env.DB.prepare('SELECT 1 AS x FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)').bind(me, other, other, me).first());
}

async function myConv(env, user, id, h) {
  if (!ID_RE.test(id)) throw new h.HttpError(404, 'Conversa não encontrada.');
  const c = await env.DB.prepare('SELECT * FROM convs WHERE id = ? AND (user_a = ? OR user_b = ?)').bind(id, user.id, user.id).first();
  if (!c) throw new h.HttpError(404, 'Conversa não encontrada.');
  return { c, other: c.user_a === user.id ? c.user_b : c.user_a, meCol: c.user_a === user.id ? 'a_read' : 'b_read', meMute: c.user_a === user.id ? 'a_mute' : 'b_mute', meClr: c.user_a === user.id ? 'a_clear' : 'b_clear', otherMute: c.user_a === user.id ? 'b_mute' : 'a_mute', otherCol: c.user_a === user.id ? 'b_read' : 'a_read' };
}

async function pollOf(env, id, raw, uid) {
  const opts = JSON.parse(raw);
  const cnt = await env.DB.prepare('SELECT opt, COUNT(*) AS n FROM poll_votes WHERE post_id = ? GROUP BY opt').bind(id).all();
  const mine = await env.DB.prepare('SELECT opt FROM poll_votes WHERE post_id = ? AND user_id = ?').bind(id, uid).first();
  const options = opts.map((t, i) => ({ t, n: (cnt.results.find((r) => r.opt === i) || {}).n || 0 }));
  return { options, total: options.reduce((a, c) => a + c.n, 0), voted: mine ? mine.opt : null };
}

export async function unreadDms(env, userId) {
  const r = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM messages m JOIN convs c ON c.id = m.conv_id
     WHERE (c.user_a = ?1 OR c.user_b = ?1) AND m.sender_id != ?1 AND m.deleted_at IS NULL
       AND c.last_at > CASE WHEN c.user_a = ?1 THEN c.a_read ELSE c.b_read END
       AND m.created_at > CASE WHEN c.user_a = ?1 THEN c.a_read ELSE c.b_read END
       AND m.created_at > CASE WHEN c.user_a = ?1 THEN c.a_clear ELSE c.b_clear END
       AND c.pedido != CASE WHEN c.user_a = ?1 THEN 1 ELSE 2 END`
  ).bind(userId).first();
  return r.n;
}

export async function chatApi(req, env, user, p, m, h) {
  const { json, bad, readJson, str } = h;
  if (!p.startsWith('/api/chats')) return null;

  /* "tem novidade na lista?": só a hora da conversa mais recente (2 buscas no índice idx_convs_a / idx_convs_b, 2 linhas lidas).
     O app só pede a lista completa quando este número muda. */
  if (p === '/api/chats' && m === 'GET' && new URL(req.url).searchParams.get('q')) {
    const r = await env.DB.prepare('SELECT MAX(x) AS last FROM (SELECT MAX(last_at) AS x FROM convs WHERE user_a = ?1 UNION ALL SELECT MAX(last_at) FROM convs WHERE user_b = ?1)').bind(user.id).first();
    return json({ q: 1, last: (r && r.last) || 0 });
  }
  /* lista de conversas: uma consulta só (antes eram 4 por conversa) */
  if (p === '/api/chats' && m === 'GET') {
    const pres = user.show_presence ? `, ${PRESENCE_COLS}` : '';
    const rows = await env.DB.prepare(
      `WITH cv AS (SELECT c.id, c.last_at, CASE WHEN c.user_a = ?1 THEN c.user_b ELSE c.user_a END AS oid,
         CASE WHEN c.user_a = ?1 THEN c.a_read ELSE c.b_read END AS myread, CASE WHEN c.user_a = ?1 THEN c.a_mute ELSE c.b_mute END AS muted,
         CASE WHEN c.user_a = ?1 THEN c.a_clear ELSE c.b_clear END AS myclear,
         CASE WHEN c.pedido = 0 THEN 0 WHEN c.pedido = (CASE WHEN c.user_a = ?1 THEN 1 ELSE 2 END) THEN 1 ELSE 2 END AS ped
       FROM convs c WHERE (c.user_a = ?1 OR c.user_b = ?1) AND EXISTS (SELECT 1 FROM messages x WHERE x.conv_id = c.id AND x.created_at > (CASE WHEN c.user_a = ?1 THEN c.a_clear ELSE c.b_clear END))
       ORDER BY c.last_at DESC LIMIT 60)
       SELECT cv.id AS cid, cv.last_at, cv.myread, cv.muted, cv.oid, cv.ped, u.id, u.name, u.avatar, u.verified, (u.role = 'Estudante de Radiologia') AS est, ${VERDE('u')} AS verde${pres},
         lm.sender_id AS l_sender, lm.text AS l_text, lm.image AS l_image, lm.kind AS l_kind, lm.created_at AS l_at, lm.deleted_at AS l_del,
         (SELECT COUNT(*) FROM messages x WHERE x.conv_id = cv.id AND x.sender_id != ?1 AND x.deleted_at IS NULL AND x.created_at > cv.myread AND x.created_at > cv.myclear) AS unr,
         /* reação da outra pessoa à última mensagem, quando a última é minha (chave message_id + user_id: 1 linha) */
         CASE WHEN lm.sender_id = ?1 AND lm.deleted_at IS NULL THEN (SELECT r.created_at || ' ' || r.emoji FROM msg_reactions r WHERE r.message_id = lm.id AND r.user_id = cv.oid) END AS rea,
         EXISTS (SELECT 1 FROM blocks k WHERE k.blocker_id = ?1 AND k.blocked_id = cv.oid) AS blk
       FROM cv LEFT JOIN users u ON u.id = cv.oid
       LEFT JOIN messages lm ON lm.id = (SELECT y.id FROM messages y WHERE y.conv_id = cv.id AND y.created_at > cv.myclear ORDER BY y.created_at DESC LIMIT 1)
       ORDER BY cv.last_at DESC`
    ).bind(user.id).all();
    const out = rows.results.filter((r) => r.id || r.oid === OFC).map((r) => {
      const has = r.l_at != null;
      /* nas Mensagens do UniRad: etiqueta "Plano" para quem tem plano (o selo verde já vem nesta linha: 0 leitura a mais) */
      return { id: r.cid, ...(r.ped === 1 ? { pedido: 'recebido' } : r.ped === 2 ? { pedido: 'enviado' } : {}), ...(user.id === OFC && r.oid !== OFC && r.verde ? { plano: true } : {}), other: r.oid === OFC ? OFC_OTHER : comVerde({ id: r.id, name: r.name, avatar: r.avatar || '', verified: !!r.verified, ...(r.est ? { student: true } : {}), presence: presenceFromRow(user, r) }, r.verde), last: has ? { mine: r.l_sender === user.id, text: r.l_del ? '' : (r.l_text || (r.l_image ? '📷 Foto' : r.l_kind === 'profile' ? '👤 Perfil compartilhado' : r.l_kind === 'post' ? '📰 Publicação' : r.l_kind === 'story' ? '⚡ Status' : r.l_kind === 'fig' ? 'Figurinha' : '')).slice(0, 80), deleted: !!r.l_del, ...(r.l_kind === 'fig' && !r.l_del ? { fig: true } : {}) } : null, t: has ? r.l_at : r.last_at, unread: r.unr, ...(r.rea && !r.blk ? { reagiu: { e: r.rea.slice(r.rea.indexOf(' ') + 1), t: parseInt(r.rea, 10), nova: parseInt(r.rea, 10) > r.myread } } : {}), blocked: !!r.blk, muted: !!r.muted };
    });
    return json({ chats: out, unread: await unreadDms(env, user.id) });
  }

  /* escolher pessoas (mensagem nova, enviar perfil, encaminhar, marcar): regras e páginas em listas.js. Com ?sug=1: Sugeridos da folha Marcar.
     ?rel=1: só com quem converso, quem sigo e quem me segue (compartilhar publicação no celular). ?todos=1: inclui conta privada que me segue ou com quem já converso
     (para mandar mensagem); sem ele vale a regra das menções: conta privada só se eu sigo. */
  if (p === '/api/chats/people' && m === 'GET') {
    const url = new URL(req.url), sp = url.searchParams;
    if (sp.get('sug') === '1') return json({ people: await sugeridos(env, user.id) });
    return json(await escolher(env, user.id, url, { rel: sp.get('rel') === '1', soSigo: sp.get('todos') !== '1' }));
  }

  /* abrir (ou criar) conversa com alguém */
  /* Suporte direto UniRad (benefício de plano: Básico, Plus, Cortesia e o Fundador, pela regra temPlano): abre ou reabre
     a conversa da pessoa com a conta oficial, na mesma tabela de conversas (sem coluna nem tabela nova). Quem responde é o
     fundador atuando como UniRad, em "Mensagens do UniRad". Sem plano: 403 (continua o "Fale com o UniRad" de hoje). */
  if (p === '/api/chats/suporte' && m === 'POST') {
    if (user.id === OFC || user.is_admin) throw bad('A equipe do UniRad responde o suporte pelas Mensagens do UniRad.');
    if (!temPlano(user, 'basico')) throw new h.HttpError(403, 'O suporte direto é um benefício dos planos do UniRad.');
    const [a, b] = pair(user.id, OFC);
    let c = await env.DB.prepare('SELECT id FROM convs WHERE user_a = ? AND user_b = ?').bind(a, b).first();
    if (!c) {
      const id = crypto.randomUUID(); const now = Date.now();
      await env.DB.prepare('INSERT OR IGNORE INTO convs (id, user_a, user_b, created_at, last_at) VALUES (?, ?, ?, ?, ?)').bind(id, a, b, now, now).run();
      c = await env.DB.prepare('SELECT id FROM convs WHERE user_a = ? AND user_b = ?').bind(a, b).first();
    }
    return json({ id: c.id });
  }
  if (p === '/api/chats' && m === 'POST') {
    const other = str((await readJson(req)).userId, 40);
    if (!ID_RE.test(other)) throw bad('Pessoa inválida.');
    const why = await canChat(env, user.id, other);
    if (why) throw bad(why);
    const [a, b] = pair(user.id, other);
    let c = await env.DB.prepare('SELECT id FROM convs WHERE user_a = ? AND user_b = ?').bind(a, b).first();
    if (!c) {
      const id = crypto.randomUUID(); const now = Date.now();
      await env.DB.prepare('INSERT OR IGNORE INTO convs (id, user_a, user_b, created_at, last_at) VALUES (?, ?, ?, ?, ?)').bind(id, a, b, now, now).run();
      c = await env.DB.prepare('SELECT id FROM convs WHERE user_a = ? AND user_b = ?').bind(a, b).first();
    }
    return json({ id: c.id });
  }

  const mm = p.match(/^\/api\/chats\/([0-9a-f-]{36})(?:\/(messages|block|read|mute|clear|aceitar)(?:\/([0-9a-f-]{36})(\/report|\/react)?)?)?$/);
  if (!mm) return null;
  const [, cid, sub, mid, rep] = mm;
  const { c, other, meCol, otherCol, meMute, otherMute, meClr } = await myConv(env, user, cid, h);

  /* abrir a conversa: devolve mensagens e marca como lida.
     ?v=carimbo: se nada mudou desde a última leitura, responde só o carimbo (sem mensagens).
     ?before=id: mensagens mais antigas que essa (rolar para cima). */
  if (!sub && m === 'GET') {
    const q = new URL(req.url).searchParams;
    /* "tem novidade?": responde só com a linha da conversa que já foi lida acima (hora da última mensagem, até onde a outra pessoa leu,
       pedido). Nenhuma mensagem é lida. O app só busca mensagens quando a hora muda. */
    if (q.get('q')) return json({ q: 1, last: c.last_at || 0, rd: c[otherCol] || 0, ped: c.pedido ? (c.pedido === ladoDe(c, user.id) ? 'recebido' : 'enviado') : null });
    /* ?after=hora&aid=id: só as mensagens depois da última que o app já tem (sem carimbo, sem reler a conversa) */
    const after = Math.max(0, Number(q.get('after')) || 0), aid = q.get('aid') || '';
    if (after && aid && !ID_RE.test(aid)) throw bad('Mensagem inválida.');
    const clr = c[meClr] || 0;
    const [o, stc] = await Promise.all([
      env.DB.prepare(`SELECT u.id, u.name, u.avatar, u.verified, (u.role = 'Estudante de Radiologia') AS est, ${VERDE('u')} AS verde, u.suspended${user.show_presence ? `, ${PRESENCE_COLS}` : ''},
          EXISTS (SELECT 1 FROM blocks k WHERE k.blocker_id = ?1 AND k.blocked_id = u.id) AS bme,
          EXISTS (SELECT 1 FROM blocks k WHERE k.blocker_id = u.id AND k.blocked_id = ?1) AS bot
        FROM users u WHERE u.id = ?2`).bind(user.id, other).first(),
      after ? null : carimbo(env, cid, user.id, clr)
    ]);
    const st = stc ? stc.st : { n: 1, mo: 0 };
    const isOfc = other === OFC;
    const live = isOfc || (o && !o.suspended);
    const why = isOfc ? null : user.id === other ? 'Você não pode conversar consigo mesmo.' : !live ? 'Esta pessoa não está disponível.'
      : o.bme ? 'Você bloqueou esta pessoa. Desbloqueie para conversar.' : o.bot ? 'Não é possível enviar mensagens para esta pessoa.' : null;
    const ver = stc ? stc.v : '';
    /* pedido de mensagem: quem recebe vê com Aceitar, Apagar e Bloquear, sem marcar como lida (quem enviou não sabe se foi visto).
       Quem enviou espera: só 1 mensagem até ser aceita. Conversa vazia com quem não segue nenhum dos dois: a 1ª mensagem vai como pedido. */
    const lado = ladoDe(c, user.id), pedTo = c.pedido && c.pedido === lado, pedFrom = c.pedido && c.pedido !== lado;
    const soTexto = !why && !c.pedido && !isOfc && user.id !== OFC && !st.n && c.last_at === c.created_at && !(await seguem(env, user.id, other));
    const pwhy = pedTo ? '' : pedFrom && st.n ? 'Pedido enviado. Você poderá mandar outra mensagem quando a pessoa aceitar.' : '';
    const beforeId = q.get('before') || '';
    /* marca como lida até a última mensagem da outra pessoa (só escreve quando há algo novo) */
    if (!beforeId && !after && !pedTo && url_mark(req) && (st.mo || 0) > (c[meCol] || 0)) await env.DB.prepare(`UPDATE convs SET ${meCol} = ? WHERE id = ? AND ${meCol} < ?`).bind(st.mo, cid, st.mo).run();
    const head = {
      other: isOfc ? OFC_OTHER : live ? comVerde({ id: o.id, name: o.name, avatar: o.avatar || '', verified: !!o.verified, ...(o.est ? { student: true } : {}), presence: presenceFromRow(user, o) }, o.verde) : { id: other, name: 'Conta removida', avatar: '', verified: false },
      canSend: !why && !pedTo && !pwhy, muted: !!c[meMute], why: why || pwhy, myRead: c[meCol] || 0,
      ...(pedTo ? { pedido: 'recebido' } : pedFrom ? { pedido: 'enviado' } : {}), ...(soTexto ? { soTexto: true } : {}), blockedByMe: !!(o && o.bme), ...(isOfc ? { official: true } : {}), ...(user.id === OFC ? { asOfc: true } : {}), otherRead: c[otherCol] || 0, editMin: EDIT_MIN, v: ver, last: c.last_at || 0
    };
    if (!beforeId && !after && q.get('v') === ver) return json({ ...head, same: true });

    let cut = '', cutArgs = [];
    if (beforeId) {
      if (!ID_RE.test(beforeId)) throw bad('Mensagem inválida.');
      const bm = await env.DB.prepare('SELECT created_at FROM messages WHERE id = ? AND conv_id = ?').bind(beforeId, cid).first();
      if (!bm) throw bad('Mensagem inválida.');
      cut = ' AND (created_at < ? OR (created_at = ? AND id < ?))'; cutArgs = [bm.created_at, bm.created_at, beforeId];
    } else if (after) { cut = ' AND (created_at > ? OR (created_at = ? AND id > ?))'; cutArgs = [after, after, aid]; }
    const lim = after ? NOVAS_MAX : Math.min(LAST, Math.max(10, Number(q.get('n')) || ABRE));
    const got = await env.DB.prepare(`SELECT id, sender_id, text, image, reply_to, kind, ref, created_at, edited_at, deleted_at FROM messages WHERE conv_id = ? AND created_at > ?${cut} ORDER BY created_at DESC, id DESC LIMIT ?`).bind(cid, clr, ...cutArgs, lim + 1).all();
    const more = got.results.length > lim;
    const rows = got.results.slice(0, lim);
    /* "lido" das mensagens novas: uma gravação, e só se o app pedir (ele agrupa: no máximo uma a cada 20 s com a conversa aberta) */
    if (after && !pedTo && url_mark(req)) {
      const mo = rows.reduce((a, x) => (x.sender_id !== user.id && x.created_at > a ? x.created_at : a), 0);
      if (mo > (c[meCol] || 0)) await env.DB.prepare(`UPDATE convs SET ${meCol} = ? WHERE id = ? AND ${meCol} < ?`).bind(mo, cid, mo).run();
    }
    const ids = rows.map((x) => x.id);
    const byId = new Map(rows.map((x) => [x.id, x]));
    const miss = [...new Set(rows.filter((x) => x.reply_to && !x.deleted_at && !byId.has(x.reply_to)).map((x) => x.reply_to))];
    const live1 = (x) => !x.deleted_at && x.ref;
    const uniq = (k) => [...new Set(rows.filter((x) => x.kind === k && live1(x)).map((x) => x.ref))].slice(0, 30);
    /* link do UniRad escrito na mensagem (publicação /s/ID ou ?post=ID, perfil /p/ID): prévia com título e foto, reaproveitando as mesmas
       buscas dos cartões (nenhuma consulta a mais quando a conversa já tem cartões). No pedido recebido, links não têm prévia. */
    const host = new URL(req.url).host, lnk = new Map();
    if (!pedTo) for (const x of rows) {
      if (x.kind || x.deleted_at || !x.text || !/https?:\/\//i.test(x.text)) continue;
      for (const u of x.text.match(/https?:\/\/[^\s<]+/gi) || []) {
        let q; try { q = new URL(u); } catch { continue; }
        if (q.host !== host && !/^(www\.)?unirad\.app\.br$/i.test(q.hostname)) continue;
        const pm = q.pathname.match(/^\/s\/([0-9a-f-]{36})\/?$/) || (q.pathname === '/' && /^[0-9a-f-]{36}$/.test(q.searchParams.get('post') || '') ? [0, q.searchParams.get('post')] : null);
        const um = q.pathname.match(/^\/p\/([0-9a-f-]{36})\/?$/);
        if (pm) { lnk.set(x.id, { k: 'post', ref: pm[1], url: u }); break; }
        if (um) { lnk.set(x.id, { k: 'profile', ref: um[1], url: u }); break; }
      }
    }
    const lk = (k) => [...lnk.values()].filter((v) => v.k === k).map((v) => v.ref);
    const pRefs = [...new Set([...uniq('profile'), ...lk('profile')])].slice(0, 40), cbRefs = uniq('colab'), poRefs = [...new Set([...cbRefs, ...uniq('post'), ...lk('post')])].slice(0, 40), sRefs = [...new Set([...uniq('story'), ...uniq('stre')])].slice(0, 40);
    const J = JSON.stringify, IN = 'IN (SELECT value FROM json_each(?))';
    const none = { results: [] };
    const [rx, rep, pu, po, so] = await Promise.all([
      ids.length ? env.DB.prepare(`SELECT message_id, user_id, emoji FROM msg_reactions WHERE message_id ${IN}`).bind(J(ids)).all() : none,
      miss.length ? env.DB.prepare(`SELECT id, sender_id, text, image, kind, deleted_at FROM messages WHERE conv_id = ? AND created_at > ? AND id ${IN}`).bind(cid, clr, J(miss)).all() : none,
      pRefs.length ? env.DB.prepare(`SELECT id, name, avatar, verified, (role = 'Estudante de Radiologia') AS est, ${VERDE('users')} AS verde, role, is_private FROM users WHERE suspended = 0 AND id ${IN}`).bind(J(pRefs)).all() : none,
      poRefs.length ? env.DB.prepare(`SELECT p.id, p.user_id, p.cat, p.scope, p.text, p.anon, p.official, p.image, p.fotos, p.poll, p.created_at, p.community_id, u.name, u.is_private, u.avatar, u.verified, (u.role = 'Estudante de Radiologia') AS est, ${VERDE('u')} AS verde FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id ${IN}`).bind(J(poRefs)).all() : none,
      sRefs.length ? env.DB.prepare(`SELECT s.id, s.user_id, s.text, s.bg, s.image, s.anon, s.created_at, s.post_id, u.name, u.avatar, u.is_private,
        (SELECT p.text FROM posts p WHERE p.id = s.post_id) AS p_text, (SELECT p.image FROM posts p WHERE p.id = s.post_id) AS p_image,
        ${P_AUTOR} AS p_author, (SELECT p.official FROM posts p WHERE p.id = s.post_id) AS p_ofc, ${P_AVATAR} AS p_av, (SELECT p.poll FROM posts p WHERE p.id = s.post_id) AS p_poll, CASE WHEN s.post_id IS NOT NULL THEN s.stickers END AS p_stk, (s.stickers LIKE '%"rev":1%') AS rev,
        (SELECT v.zap FROM story_views v WHERE v.story_id = s.id AND v.user_id = ?) AS zapped
        FROM stories s JOIN users u ON u.id = s.user_id WHERE s.id ${IN}`).bind(user.id, J(sRefs)).all() : none
    ]);
    for (const r of rep.results) byId.set(r.id, r);
    /* convite de colaborador: o estado (chave da tabela) e a prévia da publicação, já lida acima. O autor convidou esta pessoa: ela vê a prévia mesmo com o perfil dele privado */
    const cbSt = await estadosDe(env, [user.id, other], cbRefs).catch(() => new Map()), cbPo = new Map(po.results.map((x) => [x.id, x]));
    const convite = (x) => { /* convite retirado, bloqueio ou publicação apagada: sem a prévia */
      const q = cbPo.get(x.ref), st = !q || q.anon || q.official || q.user_id !== x.sender_id ? 'canc' : estadoDo(cbSt.get(`${x.ref}|${x.sender_id === user.id ? other : user.id}`), x.created_at);
      return { st, post: st === 'canc' ? null : { id: q.id, author: q.name, text: String(q.text || '').slice(0, 200), image: q.image || '' } };
    };
    /* bloqueio (nos dois sentidos) e "sigo?" de todos os autores dos cartões, de uma vez.
       Post anônimo ou oficial não passa pelo bloqueio (não revela quem escreveu), igual ao feed. */
    const people = [...new Set([...pu.results.map((u) => u.id), ...po.results.filter((x) => !x.anon && !x.official).map((x) => x.user_id), ...so.results.filter((x) => !x.anon).map((x) => x.user_id)])].filter((id) => id !== user.id);
    const priv = [...new Set([...po.results.filter((x) => x.is_private && !x.official && x.user_id !== user.id).map((x) => x.user_id), ...so.results.filter((x) => x.is_private && x.user_id !== user.id).map((x) => x.user_id)])];
    const [bk, fo] = await Promise.all([
      people.length ? env.DB.prepare(`SELECT blocker_id, blocked_id FROM blocks WHERE (blocker_id = ?1 AND blocked_id IN (SELECT value FROM json_each(?2))) OR (blocked_id = ?1 AND blocker_id IN (SELECT value FROM json_each(?2)))`).bind(user.id, J(people)).all() : none,
      priv.length ? env.DB.prepare(`SELECT followee_id FROM follows WHERE follower_id = ? AND status = 'ok' AND followee_id ${IN}`).bind(user.id, J(priv)).all() : none
    ]);
    const blk = new Set(bk.results.map((b) => (b.blocker_id === user.id ? b.blocked_id : b.blocker_id)));
    const fol = new Set(fo.results.map((f) => f.followee_id));
    const cards = new Map(), pcards = new Map(), scards = new Map();
    if (pRefs.includes('unirad')) cards.set('unirad', { id: 'unirad', name: 'UniRad', avatar: '', verified: false, official: true, role: 'Conta oficial' }); /* perfil da conta oficial compartilhado */
    for (const u of pu.results) cards.set(u.id, blk.has(u.id) ? { gone: true, why: 'unavailable' } : comVerde({ id: u.id, name: u.name, avatar: u.is_private ? '' : u.avatar || '', verified: !!u.verified, ...(u.est ? { student: true } : {}), role: u.role || '' }, u.verde));
    for (const x of po.results) {
      /* perfil privado: só quem segue vê (mesma regra do post aberto), mesmo que o autor tenha enviado */
      const ok = !(x.is_private && !x.official && x.user_id !== user.id) || fol.has(x.user_id);
      pcards.set(x.id, x.community_id ? { gone: true, why: 'deleted' } : !x.anon && !x.official && blk.has(x.user_id) ? { gone: true, why: 'blocked' } : !ok ? { gone: true, why: x.anon ? 'deleted' : 'private' } /* anônimo: igual a post apagado, sem pista do autor */
        : { id: x.id, cat: x.cat, author: x.official ? 'UniRad' : x.anon ? nomeAnon(x) : x.name, official: !!x.official,
          /* foto e selo de quem escreveu, na mesma linha já lida. Post anônimo nunca manda nada disso. */
          ...(x.anon || x.official ? {} : { autor: comVerde({ avatar: x.avatar || '', verified: !!x.verified, ...(x.est ? { student: true } : {}) }, x.verde) }), text: String(x.text || '').slice(0, 800), image: x.image || '', ...(x.image && x.fotos ? { nfotos: fotosN(x.fotos) } : {}), poll: x.poll ? await pollOf(env, x.id, x.poll, user.id) : null, ...quando(x.anon && !x.official, x.created_at) });
    }
    /* status enviado no chat: cartão enquanto estiver no ar; perfil privado só para quem segue */
    for (const x of so.results) {
      if (x.anon || x.created_at < Date.now() - STORY_TTL) { scards.set(x.id, { gone: true, why: 'expired' }); continue; }
      if (blk.has(x.user_id)) { scards.set(x.id, { gone: true, why: 'blocked' }); continue; }
      const ok = !(x.is_private && x.user_id !== user.id) || fol.has(x.user_id);
      scards.set(x.id, !ok ? { gone: true, why: 'sprivate' } : { id: x.id, userId: x.user_id, name: x.name, avatar: x.avatar || '', text: x.post_id && !x.p_author ? '' : String(x.text || '').slice(0, 300), bg: x.bg, image: x.image || '', ...(x.rev ? { rev: 1 } : {}), t: x.created_at, zapped: x.zapped > 0, ...(x.zapped > 1 ? { zrx: rxDoNum(x.zapped) } : {}), postId: x.post_id || null, post: x.post_id && x.p_author ? { author: x.p_author, text: String(x.p_text || '').slice(0, 400), image: x.p_image || null, poll: enqDe(x.p_poll), ofc: !!x.p_ofc, ...(x.p_av ? { avatar: x.p_av } : {}) } : null, ...cartaoDe(x.p_stk) });
    }
    return json({
      ...head, more,
      messages: rows.reverse().map((x) => {
        const r = x.reply_to && byId.get(x.reply_to);
        const mine = rx.results.find((y) => y.message_id === x.id && y.user_id === user.id);
        const counts = {};
        for (const y of rx.results) if (y.message_id === x.id) counts[y.emoji] = (counts[y.emoji] || 0) + 1;
        const lv = lnk.get(x.id), lc = lv && (lv.k === 'post' ? pcards.get(lv.ref) : cards.get(lv.ref));
        return {
          id: x.id, mine: x.sender_id === user.id, text: x.deleted_at ? '' : x.text, image: x.deleted_at || pedTo ? '' : x.image || '',
          ...(lc && !lc.gone ? { lprev: lv.k === 'post' ? { url: lv.url, title: String(lc.text || '').slice(0, 90), author: lc.author, image: lc.image || '' } : { url: lv.url, title: lc.name, role: lc.role || '', avatar: lc.avatar || '', perfil: true } } : {}),
          ...(pedTo && (x.image || LINK_RE.test(x.text || '')) ? { oculto: true } : {}),
          t: x.created_at, edited: !!x.edited_at, deleted: !!x.deleted_at,
          reply: x.reply_to && !x.deleted_at ? (r && !r.deleted_at ? { id: r.id, mine: r.sender_id === user.id, text: (r.text || (r.image ? '📷 Foto' : r.kind === 'profile' ? '👤 Perfil' : r.kind === 'post' ? '📰 Publicação' : r.kind === 'story' ? '⚡ Status' : r.kind === 'fig' ? 'Figurinha' : '')).slice(0, 90) } : { id: x.reply_to, gone: true }) : null,
          card: !x.deleted_at && x.kind === 'profile' ? (cards.get(x.ref) || { gone: true, why: 'unavailable' }) : null,
          post: !x.deleted_at && x.kind === 'post' ? (pcards.get(x.ref) || { gone: true, why: 'deleted' }) : null,
          story: !x.deleted_at && (x.kind === 'story' || x.kind === 'stre') ? (scards.get(x.ref) || { gone: true, why: 'expired' }) : null,
          ...(x.kind === 'colab' && !x.deleted_at ? { colab: convite(x) } : {}),
          ...(x.kind === 'fig' && !x.deleted_at ? { fig: x.ref } : {}), /* figurinha: grande, sem balão */
          ...(x.kind === 'stre' && !x.deleted_at ? { stre: true } : {}), /* reação ou resposta a um status: miniatura + texto */
          reactions: x.deleted_at ? [] : Object.entries(counts).map(([e, n]) => ({ e, n })), myReaction: mine ? mine.emoji : ''
        };
      })
    });
  }
  if (sub === 'read' && m === 'POST') {
    if (c.pedido && c.pedido === ladoDe(c, user.id)) return json({ ok: true }); /* pedido: ler não marca como lida */
    await env.DB.prepare(`UPDATE convs SET ${meCol} = ? WHERE id = ?`).bind(Date.now(), cid).run();
    return json({ ok: true });
  }

  /* enviar */
  if (sub === 'messages' && !mid && m === 'POST') {
    const body = await readJson(req);
    let text = str(body.text, MAX_TEXT + 1);
    let image = str(body.image, 80), replyTo = str(body.replyTo, 40), kind = str(body.kind, 10), ref = str(body.ref, 40);
    /* id criado no celular: se a resposta se perder e o app mandar de novo, o servidor aceita uma vez só */
    const cmid = ID_RE.test(str(body.id, 40)) ? str(body.id, 40) : '';
    /* encaminhar: copia uma mensagem de uma conversa em que eu estou (texto, foto, figurinha ou cartão), passando pelas mesmas regras */
    let fwdImg = false;
    if (body.fwd) {
      const fid = str(body.fwd, 40);
      if (!ID_RE.test(fid)) throw bad('Mensagem inválida.');
      const src = await env.DB.prepare('SELECT m.text, m.image, m.kind, m.ref, m.deleted_at, c.user_a, c.user_b FROM messages m JOIN convs c ON c.id = m.conv_id WHERE m.id = ?').bind(fid).first();
      if (!src || src.deleted_at || (src.user_a !== user.id && src.user_b !== user.id)) throw bad('Esta mensagem não pode ser encaminhada.');
      text = src.text || ''; image = src.image || ''; replyTo = '';
      kind = src.kind === 'stre' ? '' : src.kind || ''; ref = kind ? src.ref || '' : '';
      if (!text.trim() && !image && !kind) throw bad('Esta mensagem não pode ser encaminhada.');
      fwdImg = !!image;
    }
    if (text.length > MAX_TEXT) throw bad(`A mensagem pode ter até ${MAX_TEXT} letras.`);
    if (kind && kind !== 'profile' && kind !== 'post' && kind !== 'story' && kind !== 'stre' && kind !== 'fig') throw bad('Tipo de mensagem inválido.');
    if (kind === 'fig') { const fe = figErro(user, ref, temPlano); if (fe) throw new h.HttpError(fe === 'Figurinha inválida.' ? 400 : 403, fe); if (text.trim() || image) throw bad('Figurinha vai sozinha.'); }
    if (image && !IMG_RE.test(image)) throw bad('Foto inválida.');
    if (kind === 'profile') {
      if (ref !== 'unirad') {
        if (!ID_RE.test(ref)) throw bad('Perfil inválido.');
        const pu = await env.DB.prepare('SELECT 1 AS x FROM users WHERE id = ? AND suspended = 0').bind(ref).first();
        if (!pu || await blockedWith(env, user.id, ref)) throw bad('Este perfil não está disponível.');
      }
    }
    if (kind === 'post') {
      if (!ID_RE.test(ref)) throw bad('Publicação inválida.');
      const po = await env.DB.prepare('SELECT p.user_id, p.community_id, p.official, p.anon, u.is_private FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?').bind(ref).first();
      if (!po) throw bad('Esta publicação não está mais disponível.');
      if (po.community_id) throw bad('Posts de comunidade não podem ser enviados fora dela.');
      if (po.is_private && !po.official && po.user_id !== user.id && po.anon) throw bad((await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(user.id, po.user_id).first()) ? 'Esta publicação não pode ser enviada.' : 'Esta publicação não está mais disponível.');
      if (po.is_private && !po.official && po.user_id !== user.id) throw bad('Publicações de perfil privado não podem ser enviadas.');
      if (!po.anon && !po.official && await blockedWith(env, user.id, po.user_id)) throw bad('Esta publicação não está disponível.');
    }
    if (kind === 'story') {
      if (!ID_RE.test(ref)) throw bad('Status inválido.');
      const so = await env.DB.prepare('SELECT s.user_id, s.anon, s.created_at, u.is_private FROM stories s JOIN users u ON u.id = s.user_id WHERE s.id = ?').bind(ref).first();
      if (!so || so.created_at < Date.now() - STORY_TTL) throw bad('Este status não está mais no ar.');
      if (so.anon) throw bad('Status anônimo não pode ser enviado.');
      if (so.is_private && so.user_id !== user.id) throw bad('Status de perfil privado não pode ser enviado.');
      if (await blockedWith(env, user.id, so.user_id)) throw bad('Este status não está disponível.');
    }
    if (kind === 'stre') {
      /* reação/resposta ao status de quem está do outro lado da conversa: status no ar, com nome (anônimo nunca), visível para quem reage */
      if (!ID_RE.test(ref)) throw bad('Status inválido.');
      if (!text.trim() || image) throw bad('Escreva a resposta.');
      const so = await env.DB.prepare('SELECT s.user_id, s.anon, s.created_at, u.is_private FROM stories s JOIN users u ON u.id = s.user_id WHERE s.id = ?').bind(ref).first();
      if (!so || so.created_at < Date.now() - STORY_TTL || so.anon || so.user_id !== other) throw bad('Este status não está mais no ar.');
      if (so.is_private && !(await env.DB.prepare("SELECT 1 AS x FROM follows WHERE follower_id = ? AND followee_id = ? AND status = 'ok'").bind(user.id, so.user_id).first())) throw bad('Este status não está disponível.');
    }
    if (image && !fwdImg) {
      const own = await env.DB.prepare('SELECT 1 AS x FROM uploads WHERE key = ? AND user_id = ?').bind(image, h.realId || user.id).first();
      if (!own) throw bad('Foto inválida.');
    }
    if (!text.trim() && !image && !kind) throw bad('Escreva uma mensagem.');
    if (replyTo) {
      if (!ID_RE.test(replyTo)) throw bad('Resposta inválida.');
      const rm = await env.DB.prepare('SELECT 1 AS x FROM messages WHERE id = ? AND conv_id = ?').bind(replyTo, cid).first();
      if (!rm) throw bad('A mensagem respondida não existe mais.');
    }
    const why = await canChat(env, user.id, other);
    if (why) throw bad(why);
    /* pedido de mensagem (conta oficial nunca entra: nem quando manda, nem quando recebe) */
    const lado = ladoDe(c, user.id);
    let pedNovo = 0, pedFim = false;
    if (c.pedido && c.pedido === lado) pedFim = true; /* quem recebeu respondeu: vale como aceitar */
    else if (c.pedido) {
      if (await seguem(env, user.id, other)) pedFim = true; /* passaram a se seguir: vira conversa normal */
      else throw bad('Pedido enviado. Você poderá mandar outra mensagem quando a pessoa aceitar.');
    } else if (c.last_at === c.created_at && other !== OFC && user.id !== OFC) {
      /* primeira mensagem de uma conversa nova: limite de conversas novas por hora e por dia (idx_convs_a / idx_convs_b) */
      const dia = Date.now() - 86400000, hora = Date.now() - 3600000;
      const nv = await env.DB.prepare(`SELECT COUNT(*) AS d, IFNULL(SUM(c.created_at > ?3), 0) AS h FROM convs c
        WHERE ((c.user_a = ?1 AND c.last_at > ?2) OR (c.user_b = ?1 AND c.last_at > ?2)) AND c.created_at > ?2 AND c.last_at > c.created_at
          AND (SELECT f.sender_id FROM messages f WHERE f.conv_id = c.id ORDER BY f.created_at LIMIT 1) = ?1`).bind(user.id, dia, hora).first();
      if (nv.h >= NOVAS_HORA) throw bad(`Você já começou ${NOVAS_HORA} conversas novas na última hora. Espere um pouco para começar outra.`);
      if (nv.d >= NOVAS_DIA) throw bad(`Você já começou ${NOVAS_DIA} conversas novas hoje. Amanhã você pode começar outras.`);
      if (!(await seguem(env, user.id, other))) {
        if (image || kind || LINK_RE.test(text)) throw bad('Esta pessoa não segue você: a primeira mensagem vai como pedido, só com texto, sem foto, figurinha nem link.');
        pedNovo = ladoDe(c, other);
      }
    }
    const rate = await env.DB.prepare('SELECT COUNT(*) AS n FROM messages WHERE sender_id = ? AND created_at > ?').bind(user.id, Date.now() - 60000).first();
    if (rate.n >= SEND_PER_MIN) throw bad('Você está enviando rápido demais. Espere um instante.');
    const now = Date.now(), id = cmid || crypto.randomUUID();
    const pending = await env.DB.prepare(`SELECT COUNT(*) AS n FROM messages WHERE conv_id = ? AND sender_id = ? AND deleted_at IS NULL AND created_at > (SELECT ${otherCol} FROM convs WHERE id = ?)`).bind(cid, user.id, cid).first();
    /* INSERT OR IGNORE: o mesmo id enviado de novo não grava outra mensagem (nem avisa de novo) */
    const ins = await env.DB.prepare('INSERT OR IGNORE INTO messages (id, conv_id, sender_id, text, created_at, image, reply_to, kind, ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, cid, user.id, text.trim(), now, image || null, replyTo || null, kind || null, kind ? ref : null).run();
    if (!ins.meta || !ins.meta.changes) {
      const ja = await env.DB.prepare('SELECT conv_id, sender_id, created_at FROM messages WHERE id = ?').bind(id).first();
      if (!ja || ja.conv_id !== cid || ja.sender_id !== user.id) throw bad('Mensagem inválida.');
      return json({ id, t: ja.created_at, repetida: true });
    }
    await env.DB.prepare(`UPDATE convs SET last_at = ?, ${meCol} = ?${pedNovo ? ', pedido = ' + pedNovo : pedFim ? ', pedido = 0' : ''} WHERE id = ?`).bind(now, now, cid).run();
    if (pedNovo) { if (!c[otherMute]) await notify(env, { to: other, type: 'dmreq', actorId: user.id, actorName: user.name, ref: cid }); return json({ id, t: now, pedido: true }, 201); }
    // aviso no celular só na primeira mensagem sem leitura (não enche de notificações)
    if (other === OFC) { if (pending.n === 0) await notify(env, { to: OFC, type: 'ofcdm', actorId: user.id, actorName: user.name, ref: cid, snippet: text.trim() || (image ? '📷 Foto' : kind === 'fig' ? figSnippet(ref) : '') }); }
    else if (pending.n === 0 && !c[otherMute]) await notify(env, kind === 'fig' ? { to: other, type: 'dmfig', actorId: user.id, actorName: user.name, ref: cid, snippet: ref } : { to: other, type: 'dm', actorId: user.id, actorName: user.name, ref: cid });
    /* o app põe a mensagem na tela sozinho e não relê nada: a próxima consulta leve ("tem novidade?") só lê a linha da conversa */
    return json({ id, t: now }, 201);
  }

  /* aceitar o pedido de mensagem (só quem recebeu). Quem enviou não recebe aviso. */
  if (sub === 'aceitar' && m === 'POST') {
    await env.DB.prepare('UPDATE convs SET pedido = 0 WHERE id = ? AND pedido = ?').bind(cid, ladoDe(c, user.id)).run();
    return json({ ok: true });
  }

  /* editar / apagar / denunciar uma mensagem */
  if (sub === 'messages' && mid) {
    const msg = await env.DB.prepare('SELECT * FROM messages WHERE id = ? AND conv_id = ?').bind(mid, cid).first();
    if (!msg) throw new h.HttpError(404, 'Mensagem não encontrada.');
    if (rep === '/react' && m === 'POST') {
      if (msg.deleted_at) throw bad('Essa mensagem foi apagada.');
      const why = await canChat(env, user.id, other);
      if (why) throw bad(why);
      const emoji = str((await readJson(req)).emoji, 24);
      if (emoji && !EMOJI_RE.test(emoji)) throw bad('Reação inválida.');
      const had = await env.DB.prepare('SELECT emoji, created_at FROM msg_reactions WHERE message_id = ? AND user_id = ?').bind(mid, user.id).first();
      /* tirou ou trocou a reação: o aviso dela sai (idx_notif_ref) */
      if (had && had.emoji !== emoji) await env.DB.prepare("DELETE FROM notifications WHERE ref = ? AND type = 'msgreact' AND actor_id = ? AND created_at BETWEEN ? AND ?").bind(cid, user.id, had.created_at, had.created_at + 30000).run();
      if (!emoji) { await env.DB.prepare('DELETE FROM msg_reactions WHERE message_id = ? AND user_id = ?').bind(mid, user.id).run(); return json({ ok: true }); }
      await env.DB.prepare('INSERT OR REPLACE INTO msg_reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)').bind(mid, user.id, emoji, Date.now()).run();
      /* avisa o autor da mensagem (só quando a reação é nova ou mudou) */
      if (msg.sender_id && msg.sender_id !== user.id && (!had || had.emoji !== emoji) && !c[otherMute]) {
        try { await notify(env, { to: msg.sender_id, type: 'msgreact', actorId: user.id, actorName: user.name, ref: cid, snippet: emoji }); } catch { /* aviso é opcional */ }
      }
      return json({ ok: true });
    }
    if (rep === '/report' && m === 'POST') {
      if (msg.sender_id === user.id) throw bad('Você não pode denunciar a própria mensagem.');
      if (msg.sender_id === OFC) throw bad('Mensagens da conta oficial não podem ser denunciadas. Se algo estiver errado, use "Fale com o UniRad".');
      if (msg.deleted_at) throw bad('Essa mensagem já foi apagada.');
      const rb = await readJson(req).catch(() => ({})); const rs = str(rb && rb.reason, 40); const reason = REPORT_WHY.includes(rs) ? rs : 'Outro';
      const ctx = await env.DB.prepare('SELECT sender_id, text, image, kind, created_at FROM messages WHERE conv_id = ? AND created_at <= ? ORDER BY created_at DESC LIMIT 6').bind(cid, msg.created_at).all();
      const ctxTxt = ctx.results.reverse().map((x) => (x.sender_id === user.id ? 'Denunciante' : 'Denunciado') + ': ' + (x.text || (x.image ? '[foto]' : x.kind === 'profile' ? '[perfil compartilhado]' : x.kind === 'post' ? '[publicação compartilhada]' : x.kind === 'story' ? '[status compartilhado]' : x.kind === 'fig' ? '[figurinha]' : '[apagada]'))).join('\n');
      await env.DB.prepare('INSERT OR IGNORE INTO msg_reports (id, message_id, conv_id, reporter_id, reported_id, text_snapshot, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(crypto.randomUUID(), mid, cid, user.id, msg.sender_id, `[Motivo: ${reason}]\n` + ctxTxt + (msg.image ? `\n[foto:${msg.image}]` : ''), Date.now()).run();
      return json({ ok: true });
    }
    if (msg.sender_id !== user.id) throw new h.HttpError(403, 'Só dá para mexer nas suas mensagens.');
    if (m === 'PATCH') {
      if (msg.deleted_at) throw bad('Essa mensagem foi apagada.');
      if (msg.kind) throw bad('Este tipo de mensagem não pode ser editado.');
      if (Date.now() - msg.created_at > EDIT_MIN * 60000) throw bad(`Só dá para editar até ${EDIT_MIN} minutos depois de enviar.`);
      const text = str((await readJson(req)).text, MAX_TEXT + 1);
      if (!text.trim() && !msg.image) throw bad('Escreva uma mensagem.');
      if (text.length > MAX_TEXT) throw bad(`A mensagem pode ter até ${MAX_TEXT} letras.`);
      const why = await canChat(env, user.id, other);
      if (why) throw bad(why);
      await env.DB.prepare('UPDATE messages SET text = ?, edited_at = ? WHERE id = ?').bind(text.trim(), Date.now(), mid).run();
      return json({ ok: true });
    }
    if (m === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare('UPDATE messages SET text = ?, image = NULL, deleted_at = ? WHERE id = ?').bind('', Date.now(), mid),
        /* o aviso desta mensagem (a caixa do UniRad guarda o texto) e os das reações nela saem junto (idx_notif_ref) */
        env.DB.prepare("DELETE FROM notifications WHERE ref = ?1 AND ((type IN ('ofcdm', 'dmfig') AND actor_id = ?2 AND created_at BETWEEN ?3 AND ?3 + 30000) OR (type = 'msgreact' AND user_id = ?2 AND EXISTS (SELECT 1 FROM msg_reactions r WHERE r.message_id = ?4 AND r.user_id = notifications.actor_id AND notifications.created_at BETWEEN r.created_at AND r.created_at + 30000)))").bind(cid, msg.sender_id, msg.created_at, mid)
      ]);
      /* a foto da mensagem apagada sai do armazenamento, se for de quem apagou e não estiver em uso em outro lugar */
      if (msg.image && h.dropOwnImage) { try { await h.dropOwnImage(msg.image, h.realId || user.id); } catch { /* foto fica; a mensagem já sumiu */ } }
      return json({ ok: true });
    }
  }

  /* excluir conversa só para mim: some da minha lista; a outra pessoa continua vendo */
  if (sub === 'clear' && m === 'POST') {
    const now = Date.now();
    await env.DB.prepare(`UPDATE convs SET ${meClr} = ?, ${meCol} = ? WHERE id = ?`).bind(now, now, cid).run();
    return json({ ok: true });
  }

  if (sub === 'mute') {
    if (m === 'POST' || m === 'DELETE') { await env.DB.prepare(`UPDATE convs SET ${meMute} = ? WHERE id = ?`).bind(m === 'POST' ? 1 : 0, cid).run(); return json({ ok: true, muted: m === 'POST' }); }
  }

  /* bloquear / desbloquear */
  if (sub === 'block') {
    if (other === OFC || user.id === OFC) throw bad('A conta oficial não pode ser bloqueada nem bloquear. Você pode silenciar ou apagar a conversa.');
    if (m === 'POST') {
      /* bloquear desfaz o seguir nos dois sentidos (inclusive pedidos pendentes). Desbloquear NÃO refaz: quem quiser segue de novo. */
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').bind(user.id, other, Date.now()),
        env.DB.prepare('DELETE FROM follows WHERE (follower_id = ? AND followee_id = ?) OR (follower_id = ? AND followee_id = ?)').bind(user.id, other, other, user.id), ...avisosDeSeguir(env, user.id, other), ...avisosDeSeguir(env, other, user.id)
      ]);
      await colabBloqueio(env, user.id, other);
      return json({ ok: true });
    }
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').bind(user.id, other).run(); return json({ ok: true }); }
  }
  return null;
}

const url_mark = (req) => { const q = new URL(req.url).searchParams; return q.get('peek') !== '1' && q.get('nomark') !== '1'; };
