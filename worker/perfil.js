/* Perfil como no Instagram: links (até 3), bio com menções e dados da conta oficial. */
export const LINK_MAX = 3;
export const BIO_MAX = 160;
const URL_MAX = 300, TITLE_MAX = 30;

/* Trocar região: a coluna region_changed_at vem da migração 0036. Antes dela, a troca responde "ainda não disponível". */
let regHas = false, regAt = 0;
export async function regionReady(env) {
  if (regHas) return true;
  const now = Date.now();
  if (now - regAt < 60000) return false;
  regAt = now;
  try { await env.DB.prepare('SELECT region_changed_at FROM users LIMIT 1').first(); regHas = true; } catch { regHas = false; }
  return regHas;
}
export const REGION_EVERY = 30 * 86400000; /* 1 troca a cada 30 dias */
const dmy = (ms) => new Date(ms - 3 * 3600000).toISOString().slice(0, 10).split('-').reverse().join('/'); /* data no horário de Brasília */
/* null = pode trocar; senão, a mensagem em português */
export function regionBlock(lastMs, now) {
  if (!lastMs) return null;
  const next = Number(lastMs) + REGION_EVERY;
  if (now >= next) return null;
  return `Você trocou de região em ${dmy(Number(lastMs))}. A próxima troca fica liberada em ${dmy(next)}.`;
}

/* a coluna users.links vem da migração 0034; até ela rodar, o app funciona sem links */
let hasCol = false, checkedAt = 0;
export async function linksReady(env) {
  if (hasCol) return true;
  const now = Date.now();
  if (now - checkedAt < 60000) return false;
  checkedAt = now;
  try { await env.DB.prepare('SELECT links FROM users LIMIT 1').first(); hasCol = true; } catch { hasCol = false; }
  return hasCol;
}

/* só http/https; sem usuário e senha no endereço; com ponto no domínio; sem espaços nem caracteres de controle */
export function normUrl(raw) {
  let s = String(raw ?? '').trim();
  if (!s || s.length > URL_MAX) return null;
  if (/[\s\u0000-\u001f\u007f]/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
  let u; try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  const host = u.hostname.toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(host) || !host.includes('.') || host.startsWith('.') || host.endsWith('.') || /^[\d.]+$/.test(host)) return null;
  u.hash = u.hash.length > 1 ? u.hash : '';
  const out = u.toString();
  return out.length > URL_MAX ? null : out;
}
export const domainOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

export function cleanLinks(list) {
  if (!Array.isArray(list)) return { error: 'Links inválidos.' };
  if (list.length > LINK_MAX) return { error: `No máximo ${LINK_MAX} links.` };
  const out = [];
  for (const x of list) {
    const url = normUrl(x && x.url);
    if (!url) return { error: 'Link inválido. Use um endereço que comece com http:// ou https://.' };
    const title = String((x && x.title) ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX);
    if (out.some((y) => y.url === url)) continue;
    out.push({ url, title });
  }
  return { links: out };
}
export function parseLinks(v) {
  if (!v) return [];
  try { const a = JSON.parse(v); return Array.isArray(a) ? (cleanLinks(a.slice(0, LINK_MAX)).links || []) : []; } catch { return []; }
}

/* bio: até BIO_MAX caracteres, até 5 linhas, sem linhas em branco repetidas */
export function cleanBio(v) {
  return String(v ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim().split('\n').slice(0, 5).join('\n').slice(0, BIO_MAX);
}

/* perfil da conta oficial (fica na tabela config; não é uma linha em users) */
export async function ofcProfile(env, fallbackBio) {
  const r = await env.DB.prepare("SELECT v FROM config WHERE k = 'ofc:perfil'").first().catch(() => null);
  let o = {}; try { o = r ? JSON.parse(r.v) : {}; } catch { o = {}; }
  return { bio: typeof o.bio === 'string' ? o.bio : fallbackBio, links: parseLinks(JSON.stringify(o.links || [])) };
}
export async function saveOfcProfile(env, bio, links) {
  await env.DB.prepare("INSERT INTO config (k, v) VALUES ('ofc:perfil', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify({ bio, links })).run();
}
