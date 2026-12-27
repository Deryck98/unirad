/* CONFIRMAÇÃO DE E-MAIL POR LINK. Ninguém é bloqueado por não confirmar: só aparece um aviso com "Reenviar".
   O link leva um código aleatório de 64 letras; no banco fica só o hash dele. Uso único, vale 24 horas, e um link novo cancela os anteriores.
   Só abrir o link no navegador confirma (o app manda o código depois de abrir): programas que "visitam" links de e-mail não gastam o link.
   Limites: 1 por minuto e 5 por dia por conta; 80 por dia no app todo, para a confirmação nunca gastar os envios da recuperação de senha.
   Custo: enviar = até 90 leituras (pw_log) e uns 8 gravações; confirmar = uns 5 leituras e 3 gravações. Chave: email_links(token_hash). */
const DAY = 86400000, VALE = DAY, POR_DIA = 5, TOTAL_DIA = 80;
let ligada = false;
export async function hasEmailOk(env) { if (!ligada) { try { await env.DB.batch([env.DB.prepare('SELECT email_ok_at FROM users LIMIT 0'), env.DB.prepare('SELECT token_hash FROM email_links LIMIT 0')]); ligada = true; } catch { /* ainda sem a migração */ } } return ligada; }
const temChave = (env) => !!(env.RESEND_API_KEY && String(env.RESEND_API_KEY).trim());
const disfarca = (e) => String(e).replace(/^(.)[^@]*(@.*)$/, '$1•••$2');

/* cria o link e manda. Devolve true se o e-mail saiu */
async function manda(env, u, d) {
  const token = d.toHex(crypto.getRandomValues(new Uint8Array(32))), now = Date.now();
  await env.DB.batch([
    env.DB.prepare('UPDATE email_links SET used_at = ? WHERE user_id = ? AND used_at IS NULL').bind(now, u.id),
    env.DB.prepare('INSERT INTO email_links (token_hash, user_id, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').bind(await d.sha256(token), u.id, u.email, now, now + VALE)
  ]);
  const link = `${env.origin}/?confirma=${token}`;
  return d.sendMail(env, u.email, 'Confirme seu e-mail — UniRad',
    `Confirme que este e-mail é seu para deixar sua conta no UniRad mais segura.\n\nAbra este link: ${link}\n\nO link vale por 24 horas e só pode ser usado uma vez. Se você não criou conta no UniRad, ignore este e-mail.`,
    d.cartaEmail({ olho: 'CONFIRMAÇÃO DE E-MAIL', titulo: 'Este e-mail é seu?', texto: 'Toque no botão para confirmar. Assim você consegue recuperar sua conta se esquecer a senha.', botao: 'Confirmar meu e-mail', link, vale: '24 horas', fim: 'Não criou conta no UniRad? Ignore este e-mail.' }));
}
/* no cadastro: depois da resposta, sem atrasar nem derrubar nada */
export async function emailDoCadastro(env, id, email, d) {
  if (!(await hasEmailOk(env)) || !temChave(env)) return;
  if (!(await d.pwAllow(env, 'cemt', TOTAL_DIA, DAY))) return;
  await d.pwAllow(env, 'cem1:' + id, 1, 60000); await d.pwAllow(env, 'cem:' + id, POR_DIA, DAY);
  await manda(env, { id, email }, d);
}
/* "Reenviar": pela conta aberta ou pelo código de um link vencido (em outro aparelho, sem entrar). Vai sempre para o e-mail da conta */
export async function reenviaEmail(req, env, user, d) {
  if (!(await hasEmailOk(env))) throw new d.HttpError(503, 'A confirmação de e-mail ainda não está ligada.');
  const b = await d.readJson(req), token = String(b.token || ''), ip = req.headers.get('cf-connecting-ip') || 'x';
  let id = user ? user.id : null;
  if (token) {
    if (!(await d.pwAllow(env, 'cemi:' + ip, 20, 3600000))) throw new d.HttpError(429, 'Muitas tentativas. Tente de novo mais tarde.');
    const l = /^[0-9a-f]{64}$/.test(token) ? await env.DB.prepare('SELECT user_id FROM email_links WHERE token_hash = ?').bind(await d.sha256(token)).first() : null;
    if (!l) throw d.bad('Este link não serve mais. Entre no app e toque em Reenviar no aviso "Confirme seu e-mail".');
    id = l.user_id;
  }
  if (!id) throw new d.HttpError(401, 'Entre para continuar.');
  const u = await env.DB.prepare('SELECT id, email, email_ok_at, suspended FROM users WHERE id = ?').bind(id).first();
  if (!u || u.suspended) throw d.bad('Este link não serve mais.');
  if (u.email_ok_at) return d.json({ ok: true, ja: true });
  if (!temChave(env)) throw new d.HttpError(503, 'Não foi possível enviar o e-mail agora. Tente de novo mais tarde.');
  if (!(await d.pwAllow(env, 'cem1:' + id, 1, 60000))) throw new d.HttpError(429, 'Acabamos de mandar um link. Espere 1 minuto para pedir outro.');
  if (!(await d.pwAllow(env, 'cem:' + id, POR_DIA, DAY))) throw new d.HttpError(429, 'Você já pediu 5 links hoje. Tente de novo amanhã.');
  if (!(await d.pwAllow(env, 'cemt', TOTAL_DIA, DAY))) throw new d.HttpError(429, 'Muita gente pediu link hoje. Tente de novo amanhã.');
  if (!(await manda(env, u, d))) throw new d.HttpError(502, 'Não foi possível enviar o e-mail agora. Tente de novo em 1 minuto.');
  return d.json({ ok: true, email: disfarca(u.email) });
}
/* abrir o link: ok = confirmou agora; ja = já estava confirmado; usado / vencido / invalido = pedir outro */
export async function confirmaEmail(req, env, d) {
  if (!(await hasEmailOk(env))) throw new d.HttpError(503, 'A confirmação de e-mail ainda não está ligada.');
  const b = await d.readJson(req), token = String(b.token || '');
  if (!(await d.pwAllow(env, 'cemc:' + (req.headers.get('cf-connecting-ip') || 'x'), 30, 900000))) throw new d.HttpError(429, 'Muitas tentativas. Aguarde 15 minutos.');
  const th = /^[0-9a-f]{64}$/.test(token) ? await d.sha256(token) : '';
  const l = th && await env.DB.prepare('SELECT l.user_id, l.email, l.expires_at, l.used_at, u.email AS atual, u.email_ok_at, u.suspended FROM email_links l JOIN users u ON u.id = l.user_id WHERE l.token_hash = ?').bind(th).first();
  if (!l || l.suspended || l.email !== l.atual) return d.json({ st: 'invalido' });
  if (l.email_ok_at) return d.json({ st: 'ja' });
  if (l.used_at) return d.json({ st: 'usado' });
  const now = Date.now(); if (l.expires_at <= now) return d.json({ st: 'vencido' });
  const r = await env.DB.prepare('UPDATE email_links SET used_at = ? WHERE token_hash = ? AND used_at IS NULL').bind(now, th).run();
  if (!r.meta.changes) return d.json({ st: 'usado' });
  await env.DB.prepare('UPDATE users SET email_ok_at = ? WHERE id = ? AND email = ?').bind(now, l.user_id, l.email).run();
  return d.json({ st: 'ok' });
}
export async function limpaEmailLinks(env) { if (await hasEmailOk(env)) await env.DB.prepare('DELETE FROM email_links WHERE expires_at < ?').bind(Date.now() - 7 * DAY).run(); }
