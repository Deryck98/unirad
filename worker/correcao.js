/* "Pedir correção": o fundador pede, a pessoa vê um cartão fixo no Início e tem 7 dias (contados de quando VIU o cartão).
   Lembretes nos dias 3 e 6 (sino, celular e e-mail). No 7º dia a conta fica LIMITADA (não suspensa): entra, lê e corrige,
   mas não publica, não comenta, não relata atraso e perde o selo azul. Ao corrigir, libera na hora e volta para "a conferir".
   Tudo depende da migração 0060 (tabela correcoes + users.corr_ate). Sem ela, nada muda no app. */
export const DIA = 86400000;
export const PRAZO = 7 * DIA;
export const CORR_MOTIVOS = {
  crtr: 'CRTR errado',
  mat: 'Matrícula errada',
  escola: 'Escola ou curso errado',
  outro: 'Outro'
};
/* motivos que cada tipo de conta pode receber */
export const MOTIVOS_DO_TIPO = { crtr: ['crtr', 'outro'], est: ['mat', 'escola', 'outro'] };
export const NOTA_MAX = 140;
export const LIMITADA_MSG = 'Sua conta está limitada até você corrigir os seus dados. Toque em "Corrigir agora" no topo do Início.';
/* a conta pendente de estudante com matrícula de 16 zeros não pode ser mexida */
export const contaProtegida = (u) => /^0{16}$/.test(String((u && u.est_mat) || ''));

let corrOk = false;
export async function corrReady(env) {
  if (!corrOk) { try { await env.DB.prepare('SELECT corr_ate FROM users LIMIT 0').all(); await env.DB.prepare('SELECT id FROM correcoes LIMIT 0').all(); corrOk = true; } catch { /* migração 0060 ainda não aplicada */ } }
  return corrOk;
}
/* conta limitada: prazo passou e a correção continua aberta (vale na hora, sem esperar o agendamento) */
export const limitada = (u, now = Date.now()) => !!(u && u.corr_ate && u.corr_ate > 0 && u.corr_ate <= now);
/* rotas de criar conteúdo que a conta limitada não pode usar */
export function rotaBloqueada(p, m) {
  if (m !== 'POST') return false;
  return p === '/api/posts' || p === '/api/stories' || p === '/api/delays' || /^\/api\/posts\/[^/]+\/comments$/.test(p) || /^\/api\/stories\/[^/]+\/comments$/.test(p);
}

const tipoDe = (role, ROLE_EST) => (role === ROLE_EST ? 'est' : 'crtr');
async function fotoDados(env, id, tipo) {
  const r = tipo === 'est'
    ? await env.DB.prepare('SELECT est_mat, est_school, est_course FROM users WHERE id = ?').bind(id).first()
    : await env.DB.prepare('SELECT crtr, region, role FROM users WHERE id = ?').bind(id).first();
  if (!r) return {};
  return tipo === 'est' ? { mat: r.est_mat || '', escola: r.est_school || '', curso: r.est_course || '' } : { crtr: r.crtr || '', regiao: r.region, funcao: r.role || '' };
}
const textoPedido = (motivo, nota) => `Precisamos que você confira seus dados: ${CORR_MOTIVOS[motivo] || 'Outro'}.${nota ? ' ' + nota : ''} Toque em "Corrigir agora" no topo do Início.`;

function emailHtml(titulo, texto, link, esc) {
  return `<div style="background:#f3f5f9;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#14213a">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td bgcolor="#0b1f3a" style="padding:24px 28px;background:#0b1f3a;font-size:28px;font-weight:bold;color:#ffffff;font-family:Georgia,serif">UniRad</td></tr>
<tr><td style="padding:30px 28px 26px">
<p style="margin:0 0 10px;font-size:12px;letter-spacing:1.4px;font-weight:bold;color:#b27f00">CONFIRA SEUS DADOS</p>
<h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:#14213a">${esc(titulo)}</h1>
<p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#5f6b80">${esc(texto)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f5b301" style="background:#f5b301;border-radius:12px"><a href="${esc(link)}" style="display:inline-block;padding:16px 26px;font-size:16px;font-weight:bold;text-decoration:none;color:#0b1f3a">Corrigir agora</a></td></tr></table>
<p style="margin:18px 0 0;font-size:13px;color:#5f6b80">Sua conta continua funcionando. Se o prazo passar sem correção, ela fica limitada (sem publicar nem comentar) até você corrigir.</p>
</td></tr>
<tr><td bgcolor="#eef2f8" style="padding:16px 28px;background:#eef2f8;font-size:12px;color:#5f6b80">UniRad · a rede dos técnicos e tecnólogos em radiologia<br>E-mail automático. Não responda.</td></tr>
</table></div>`;
}
/* avisa no sino, no celular (push) e por e-mail */
async function avisa(env, d, userId, type, titulo, texto) {
  try { await d.notify(env, { to: userId, type, snippet: texto, by: null, go: 'home' }); } catch { /* segue */ }
  try {
    const u = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(userId).first();
    if (u && u.email && d.sendMail) await d.sendMail(env, u.email, titulo + ' — UniRad', texto + '\n\nAbra o app: ' + (env.origin || 'https://unirad.app.br') + '/', emailHtml(titulo, texto, (env.origin || 'https://unirad.app.br') + '/', d.esc));
  } catch { /* e-mail indisponível: o sino e o celular já avisaram */ }
}

/* ---------- pessoa ---------- */
/* para o /api/me: só lê a tabela quando a conta tem correção aberta (users.corr_ate não é NULL) */
export async function corrDoUser(env, user) {
  if (!(await corrReady(env)) || user.corr_ate === null || user.corr_ate === undefined) return null;
  const c = await env.DB.prepare("SELECT id, tipo, motivo, nota, visto_em, prazo_em FROM correcoes WHERE user_id = ? AND estado = 'aberto' ORDER BY pedido_em DESC LIMIT 1").bind(user.id).first();
  if (!c) return null;
  return { id: c.id, tipo: c.tipo, motivo: c.motivo, motivoTxt: CORR_MOTIVOS[c.motivo] || 'Outro', nota: c.nota || '', visto: !!c.visto_em, prazo: c.prazo_em || null, limitada: limitada(user) };
}
/* a pessoa viu o cartão: o prazo de 7 dias começa agora (só na primeira vez) */
export async function corrVisto(env, user) {
  if (!(await corrReady(env))) return { ok: false };
  const now = Date.now(), prazo = now + PRAZO;
  const r = await env.DB.prepare("UPDATE correcoes SET visto_em = ?, prazo_em = ?, passo = 0, proximo_em = ? WHERE user_id = ? AND estado = 'aberto' AND visto_em IS NULL").bind(now, prazo, prazo - 4 * DIA, user.id).run();
  if (r.meta.changes) await env.DB.prepare('UPDATE users SET corr_ate = ? WHERE id = ?').bind(prazo, user.id).run();
  return { ok: true, prazo: r.meta.changes ? prazo : null };
}
/* a pessoa corrigiu: fecha o pedido, libera na hora, volta para "a conferir" e avisa o fundador. Devolve true se havia pedido. */
export async function corrFeita(env, user, d) {
  if (!(await corrReady(env))) return false;
  const c = await env.DB.prepare("SELECT id, tipo FROM correcoes WHERE user_id = ? AND estado = 'aberto' ORDER BY pedido_em DESC LIMIT 1").bind(user.id).first();
  if (!c) return false;
  const now = Date.now(), depois = JSON.stringify(await fotoDados(env, user.id, c.tipo));
  await env.DB.batch([
    env.DB.prepare("UPDATE correcoes SET estado = 'corrigido', depois = ?, corrigido_em = ?, proximo_em = NULL WHERE id = ?").bind(depois, now, c.id),
    env.DB.prepare(c.tipo === 'est' ? 'UPDATE users SET corr_ate = NULL, est_ok_at = NULL WHERE id = ?' : 'UPDATE users SET corr_ate = NULL, verified = 0 WHERE id = ?').bind(user.id)
  ]);
  try { const adms = await env.DB.prepare('SELECT id FROM users WHERE is_admin = 1 AND suspended = 0').all(); for (const a of adms.results) await d.notify(env, { to: a.id, type: 'corrfeita', actorId: user.id, actorName: user.name, ref: user.id }); } catch { /* aviso não trava */ }
  return true;
}

/* ---------- fundador ---------- */
export async function corrPedir(env, admin, b, d) {
  if (!(await corrReady(env))) throw new d.HttpError(503, 'Falta aplicar a migração do "Pedir correção".');
  const id = String(b.userId || '');
  const u = await env.DB.prepare('SELECT id, name, role, is_admin, suspended, est_mat, verified FROM users WHERE id = ?').bind(id).first().catch(() => null)
    || await env.DB.prepare('SELECT id, name, role, is_admin, suspended, verified FROM users WHERE id = ?').bind(id).first();
  if (!u) throw new d.HttpError(404, 'Usuário não encontrado.');
  if (u.is_admin) throw d.bad('Não dá para pedir correção a um administrador.');
  if (u.suspended && !(await d.marcada(env, u.id))) throw d.bad('Esta conta está suspensa.');
  if (contaProtegida(u)) throw new d.HttpError(409, 'Esta conta está protegida e não pode ser mexida por aqui.');
  const tipo = tipoDe(u.role, d.ROLE_EST), motivo = String(b.motivo || '');
  if (!MOTIVOS_DO_TIPO[tipo].includes(motivo)) throw d.bad('Escolha o motivo da correção.');
  const nota = String(b.nota || '').replace(/\s+/g, ' ').trim().slice(0, NOTA_MAX);
  if (motivo === 'outro' && nota.length < 3) throw d.bad('Em "Outro", escreva em uma linha o que precisa corrigir.');
  const now = Date.now(), cid = crypto.randomUUID(), antes = JSON.stringify(await fotoDados(env, id, tipo));
  /* um pedido aberto por pessoa: o anterior (aberto ou já corrigido) é substituído; quem já estava limitada continua sem o selo */
  const ant = await env.DB.prepare("SELECT selo_antes FROM correcoes WHERE user_id = ? AND estado IN ('aberto', 'corrigido') ORDER BY pedido_em DESC LIMIT 1").bind(id).first();
  await env.DB.batch([
    env.DB.prepare("UPDATE correcoes SET estado = 'refeito', fechado_em = ?, proximo_em = NULL WHERE user_id = ? AND estado IN ('aberto', 'corrigido')").bind(now, id),
    env.DB.prepare('INSERT INTO correcoes (id, user_id, tipo, motivo, nota, estado, pedido_por, pedido_em, passo, selo_antes, antes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
      .bind(cid, id, tipo, motivo, nota, 'aberto', admin.id, now, ant ? ant.selo_antes : (u.verified ? 1 : 0), antes),
    env.DB.prepare('UPDATE users SET corr_ate = 0 WHERE id = ?').bind(id)
  ]);
  await avisa(env, d, id, 'corr', 'Confira seus dados no UniRad', textoPedido(motivo, nota));
  return { ok: true, id: cid };
}

export async function corrLista(env) {
  if (!(await corrReady(env))) return { off: true, itens: [] };
  const now = Date.now();
  const r = await env.DB.prepare("SELECT c.id, c.user_id, c.tipo, c.motivo, c.nota, c.estado, c.pedido_em, c.visto_em, c.prazo_em, c.passo, c.antes, c.depois, c.corrigido_em, u.name, u.avatar, u.role FROM correcoes c JOIN users u ON u.id = c.user_id WHERE c.estado IN ('aberto', 'corrigido') ORDER BY c.estado DESC, c.pedido_em DESC LIMIT 100").all();
  const js = (s) => { try { return JSON.parse(s || '{}'); } catch { return {}; } };
  return {
    itens: r.results.map((c) => ({
      id: c.id, userId: c.user_id, name: c.name, avatar: c.avatar || null, role: c.role, tipo: c.tipo, motivo: c.motivo, motivoTxt: CORR_MOTIVOS[c.motivo] || 'Outro', nota: c.nota || '',
      estado: c.estado, pedido: c.pedido_em, visto: c.visto_em || null, prazo: c.prazo_em || null,
      dias: c.prazo_em ? Math.max(0, Math.ceil((c.prazo_em - now) / DIA)) : null, limitada: c.estado === 'aberto' && !!c.prazo_em && c.prazo_em <= now,
      antes: js(c.antes), depois: c.depois ? js(c.depois) : null, corrigido: c.corrigido_em || null
    }))
  };
}

export async function corrAcao(env, admin, cid, acao, d) {
  if (!(await corrReady(env))) throw new d.HttpError(503, 'Falta aplicar a migração do "Pedir correção".');
  const c = await env.DB.prepare("SELECT id, user_id, tipo, motivo, nota, estado, visto_em, selo_antes, passo FROM correcoes WHERE id = ? AND estado IN ('aberto', 'corrigido')").bind(cid).first();
  if (!c) throw new d.HttpError(404, 'Este pedido já foi resolvido.');
  const now = Date.now();
  if (acao === 'ok') {
    /* "Ok, pode ficar": fecha, libera e confere (técnico/tecnólogo ganha o selo azul; estudante sai da lista "a conferir") */
    await env.DB.batch([
      env.DB.prepare("UPDATE correcoes SET estado = 'ok', fechado_em = ?, proximo_em = NULL WHERE id = ?").bind(now, cid),
      c.tipo === 'est' ? env.DB.prepare('UPDATE users SET corr_ate = NULL, est_ok_at = ? WHERE id = ?').bind(now, c.user_id) : env.DB.prepare('UPDATE users SET corr_ate = NULL, verified = 1 WHERE id = ?').bind(c.user_id)
    ]);
    try { await d.notify(env, { to: c.user_id, type: 'corrok', snippet: 'Seus dados foram conferidos. Está tudo certo.', by: null }); } catch { /* segue */ }
    return { ok: true };
  }
  if (acao === 'denovo') return corrPedir(env, admin, { userId: c.user_id, motivo: c.motivo, nota: c.nota }, d);
  if (acao === 'mais7') {
    if (c.estado !== 'aberto') throw d.bad('A pessoa já corrigiu. Confira ou peça de novo.');
    const prazo = now + PRAZO;
    /* se já estava limitada, devolve o selo que ela tinha e recomeça os lembretes */
    await env.DB.batch([
      env.DB.prepare('UPDATE correcoes SET prazo_em = ?, visto_em = COALESCE(visto_em, ?), passo = 0, proximo_em = ? WHERE id = ?').bind(prazo, now, prazo - 4 * DIA, cid),
      env.DB.prepare(c.passo >= 3 && c.selo_antes && c.tipo !== 'est' ? 'UPDATE users SET corr_ate = ?, verified = 1 WHERE id = ?' : 'UPDATE users SET corr_ate = ? WHERE id = ?').bind(prazo, c.user_id)
    ]);
    await avisa(env, d, c.user_id, 'corrlemb', 'Mais 7 dias para corrigir', `Você ganhou mais 7 dias para corrigir: ${CORR_MOTIVOS[c.motivo] || 'Outro'}. Toque em "Corrigir agora" no topo do Início.`);
    return { ok: true, prazo };
  }
  if (acao === 'suspender') {
    await d.setSuspended(env, admin, c.user_id, true);
    await env.DB.batch([
      env.DB.prepare("UPDATE correcoes SET estado = 'suspenso', fechado_em = ?, proximo_em = NULL WHERE id = ?").bind(now, cid),
      env.DB.prepare('UPDATE users SET corr_ate = NULL WHERE id = ?').bind(c.user_id)
    ]);
    return { ok: true };
  }
  throw d.bad('Ação desconhecida.');
}

/* ---------- agendamento (a cada 10 min): lembretes dos dias 3 e 6 e limitação no 7º dia ---------- */
export async function corrCron(env, d) {
  if (!(await corrReady(env))) return 0;
  const now = Date.now();
  const r = await env.DB.prepare("SELECT id, user_id, tipo, motivo, nota, passo, prazo_em, selo_antes FROM correcoes WHERE estado = 'aberto' AND proximo_em IS NOT NULL AND proximo_em <= ? LIMIT 50").bind(now).all();
  for (const c of r.results) {
    const mot = CORR_MOTIVOS[c.motivo] || 'Outro';
    if (c.passo === 0 || c.passo === 1) {
      const falta = c.passo === 0 ? 4 : 1;
      await env.DB.prepare('UPDATE correcoes SET passo = ?, proximo_em = ? WHERE id = ? AND passo = ?').bind(c.passo + 1, c.passo === 0 ? c.prazo_em - DIA : c.prazo_em, c.id, c.passo).run();
      await avisa(env, d, c.user_id, 'corrlemb', falta === 1 ? 'Falta 1 dia para corrigir seus dados' : `Faltam ${falta} dias para corrigir seus dados`,
        `Lembrete: ${mot}.${c.nota ? ' ' + c.nota : ''} ${falta === 1 ? 'Falta 1 dia' : `Faltam ${falta} dias`}. Depois disso a conta fica limitada (sem publicar nem comentar) até você corrigir. Toque em "Corrigir agora" no topo do Início.`);
    } else if (c.passo === 2) {
      const u = await env.DB.prepare('SELECT verified FROM users WHERE id = ?').bind(c.user_id).first();
      await env.DB.batch([
        env.DB.prepare('UPDATE correcoes SET passo = 3, proximo_em = NULL, selo_antes = ? WHERE id = ? AND passo = 2').bind(c.selo_antes || (u && u.verified ? 1 : 0), c.id),
        env.DB.prepare('UPDATE users SET verified = 0 WHERE id = ?').bind(c.user_id)
      ]);
      await avisa(env, d, c.user_id, 'corrlim', 'Sua conta ficou limitada',
        `O prazo para corrigir (${mot}) acabou. Você continua entrando e lendo, mas não publica, não comenta e não relata atraso até corrigir. Ao corrigir, libera na hora.`);
    }
  }
  return r.results.length;
}
