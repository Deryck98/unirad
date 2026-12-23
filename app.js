import { CONFIG, REGIONS, DELAY_TYPES, regionLabel } from './data.js';
import { connect, setAtuar } from './store.js';
import { emblem, startSmil } from './emblem.js';
import { COMENTARIO_MAX, IDADE_MIN } from './limites.js';

const $app = document.getElementById('app');
let Store = null;
const ui = { tab: 'inicio', view: 'mine', cat: 'tudo', modal: null, open: {}, regionQuery: '', regionPick: null, anonDefault: false, viewUser: null, dsel: {}, dy: new Date().getFullYear(), editPost: null, menu: null, cpost: null, cAnon: false, replyTo: null, rep: {}, photoBlob: null, zoomSrc: '', signupStep: 1, sd: {}, more: false, postCat: 'geral', user: null, screen: 'welcome', stats: null, posts: null, loading: false, seq: 0 };
/* janelas novas: cada uma se registra aqui (MODAIS_EXTRA.nome = função; VOLTA_UM.add(nome) = voltar volta um passo) */
const MODAIS_EXTRA = {};
const VOLTA_UM = new Set();
/* versão do app (faixa "Nova versão do UniRad pronta"): ver o bloco "versão do app" mais abaixo */
const VER = { nova: false, fechou: false, recarregar: false };

/* ---------- utilidades ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const ago = (t) => {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.floor(h / 24)} d`;
};
/* post e comentário anônimos: o servidor manda só a hora cheia (ta), nunca o minuto; aqui nunca aparece "min" */
const agoAnon = (t) => { const h = Math.floor((Date.now() - t) / 3600000); return h < 1 ? 'há menos de 1 h' : h < 24 ? `há ${h} h` : `há ${Math.floor(h / 24)} d`; };
const agoA = (x) => (x && x.ta ? agoAnon(x.t) : ago(x.t));
/* hora embaixo do post (celular, como no Instagram): "há 46 min", "há 7 horas", "ontem", "há 3 dias", depois a data ("21 de dez.", com o ano se for de outro ano).
   Anônimo continua só com a hora cheia (agoAnon): sem minuto, sem data e sem relógio. */
const MES_C = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
const quandoPost = (p) => {
  if (!p || p.ta || isAnon(p.author)) return agoAnon(p.t);
  const m = Math.floor((Date.now() - p.t) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? 'há 1 hora' : `há ${h} horas`;
  const d = new Date(p.t), hj = new Date(), dia = (x) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const dd = Math.round((dia(hj) - dia(d)) / 864e5);
  if (dd <= 1) return 'ontem';
  if (dd <= 7) return `há ${dd} dias`;
  return `${d.getDate()} de ${MES_C[d.getMonth()]}${d.getFullYear() !== hj.getFullYear() ? ` de ${d.getFullYear()}` : ''}`;
};
/* o símbolo leva ids internos; guardar um por lugar (k) deixa o desenho igual a cada redesenho, sem repetir ids na tela */
const logoMemo = new Map();
const logo = (s = 36, k = '') => { const key = s + '|' + k; let v = logoMemo.get(key); if (!v) { if (logoMemo.size > 500) logoMemo.clear(); v = emblem({ size: s, text: false }); logoMemo.set(key, v); } return v; };
const ICONS = {
  grade: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14.5a5 5 0 0 0 8 0"/><path d="M9 9.5h.01M15 9.5h.01"/>',
  foto: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  slider: '<path d="M3 12h18"/><circle cx="15" cy="12" r="3.5"/>',
  hash: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>',
  fig: '<path d="M15 3H7a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h8l6-6V7a4 4 0 0 0-4-4z"/><path d="M15 21v-2a4 4 0 0 1 4-4h2"/><path d="M8.5 13a4.5 4.5 0 0 0 6 0"/><path d="M9 9h.01M14.5 9h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  cap: '<path d="M22 9 12 4 2 9l10 5 10-5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  repeat: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  msg: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8.01" y2="11"/><line x1="12" y1="11" x2="12.01" y2="11"/><line x1="16" y1="11" x2="16.01" y2="11"/><line x1="8" y1="15" x2="8.01" y2="15"/><line x1="12" y1="15" x2="12.01" y2="15"/><line x1="16" y1="15" x2="16.01" y2="15"/><line x1="8" y1="19" x2="12" y2="19"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
  thumb: '<path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  out: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  poll: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  up: '<polyline points="18 15 12 9 6 15"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  chev: '<polyline points="9 18 15 12 9 6"/>',
  chevd: '<polyline points="6 9 12 15 18 9"/>',
  tick: '<polyline points="20 6 9 17 4 12"/>',
  bolt: '<path d="M13 3v7h6l-8 11v-7H5z"/>',
  dots: '<circle cx="12" cy="5" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="19" r="1.7" fill="currentColor"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M8.5 10.5 6 3h4l2 5 2-5h4l-2.5 7.5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
  back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  ban: '<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>',
  play: '<polygon points="8 5 19 12 8 19 8 5" fill="currentColor"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>'
};
const emptyState = (icon, title, text, act = '', label = '') => `<div class="empty"><span class="emic">${ic(icon, 28)}</span><b>${title}</b><p>${text}</p>${act ? `<button class="btn out sm" data-action="${act}">${label}</button>` : ''}</div>`;
const ic = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const CATS = { geral: 'Geral', vagas: 'Vagas', concursos: 'Concurso', cursos: 'Cursos', enquete: 'Enquete', aviso: 'Aviso', novidade: 'Novidade' };

const CAT_NAME = { geral: 'Geral', vagas: 'Vaga', concursos: 'Concurso', cursos: 'Curso', enquete: 'Enquete', aviso: 'Aviso', novidade: 'Novidade', direitos: 'Direitos' };
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const scopeOf = (v) => (v === 'mine' ? ui.user.region : v === 'brasil' ? 'brasil' : v === 'seguindo' ? 'seguindo' : Number(v));
const viewName = (v) => (v === 'seguindo' ? 'Seguindo' : v === 'mine' ? regionLabel(ui.user.region).split(' · ')[0] : v === 'brasil' ? 'Brasil todo' : regionLabel(v).split(' · ')[0]);

/* ---------- componentes ---------- */
function viewSwitch(follow = false) {
  const other = REGIONS.filter((r) => r.id !== ui.user.region)
    .map((r) => `<option value="${r.id}" ${String(ui.view) === String(r.id) ? 'selected' : ''}>${esc(r.name)}${r.states ? ' · ' + esc(r.states) : ''}</option>`).join('');
  const isOther = /^\d+$/.test(String(ui.view));
  if (follow) {
    return `<div class="vtabs v4">
    <button class="${ui.view === 'mine' ? 'on' : ''}" data-action="view" data-v="mine"><span>Minha região</span></button>
    <button class="${ui.view === 'brasil' ? 'on' : ''}" data-action="view" data-v="brasil"><span>Brasil todo</span></button>
    <button class="${ui.view === 'seguindo' ? 'on' : ''}" data-action="view" data-v="seguindo"><span>Seguindo</span></button>
    <label class="vmore ${isOther ? 'on' : ''}"><span>${isOther ? esc(viewName(ui.view)) : 'Região'} ▾</span><select data-action="view-select" aria-label="Ver outra região"><option value="">Outra região</option>${other}</select></label>
  </div>`;
  }
  return `<div class="vtabs">
    <button class="${ui.view === 'mine' ? 'on' : ''}" data-action="view" data-v="mine"><span>Minha região</span></button>
    <button class="${ui.view === 'brasil' ? 'on' : ''}" data-action="view" data-v="brasil"><span>Brasil todo</span></button>
    <label class="${isOther ? 'on' : ''}"><span>${isOther ? esc(viewName(ui.view)) : 'Região'} ▾</span><select data-action="view-select" aria-label="Ver outra região"><option value="">Outra região</option>${other}</select></label>
  </div>`;
}

const initials = (n) => String(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const isAnon = (n) => n === 'Profissional anônimo' || n === 'Estudante anônimo';
const imgUrl = (k) => `/api/img/${encodeURIComponent(k)}`;
/* links compartilhados sempre com o endereço oficial (também para quem ainda abre pelo endereço antigo); no computador de testes, o local */
const SITE = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(location.hostname) ? location.origin : 'https://unirad.app.br';
const INVITE = () => `Estou no UniRad, a rede dos técnicos e tecnólogos em radiologia, por piso, jornada e salário em dia. Entre com seu CRTR: ${SITE}`;
const hue = (n) => { let h = 0; for (const ch of String(n)) h = (h * 31 + ch.charCodeAt(0)) % 997; return h % 6; };
/* status de presença: o servidor só manda quando as duas pessoas ligaram e a regra de privacidade permite */
const presTxt = (p) => (!p ? '' : p.on ? 'Online agora' : p.min !== undefined ? `Ativo há ${Math.max(5, p.min)} min` : `Ativo há ${p.h} h`);
const presAv = (html, p) => (p ? `<span class="prw">${html}<i class="prdot ${p.on ? 'on' : ''}" aria-hidden="true"></i></span>` : html);
/* Listas (busca, seguidores e seguindo, Pessoas em comum): a presença vem à parte, só de quem aparece na tela
   (até 30 por vez), e fica guardada 1 minuto. Com a chave desligada, nada muda nessas telas. Nunca no próprio avatar. */
const presOn = () => Store.mode === 'api' && !!(ui.user && ui.user.presence && ui.user.presenceReady);
const presCache = new Map(); /* id -> { p, at } */
const presDe = (id) => { const c = presCache.get(id); return c ? c.p : null; };
const presDot = (p) => (p ? `<i class="prdot ${p.on ? 'on' : ''}" aria-hidden="true"></i>` : '');
const presAvId = (html, id) => (!presOn() || !id || id === 'unirad' || (ui.user && id === ui.user.id) ? html : `<span class="prw" data-pres="${esc(id)}">${html}${presDot(presDe(id))}</span>`);
const presLn = (id) => { if (!presOn() || !id || id === 'unirad' || (ui.user && id === ui.user.id)) return ''; const p = presDe(id); return `<span class="pv-ln ${p && p.on ? 'pron' : ''}" data-presl="${esc(id)}">${presTxt(p)}</span>`; };
function presPinta() {
  for (const w of document.querySelectorAll('[data-pres]')) { const p = presDe(w.dataset.pres), d = w.querySelector(':scope > .prdot'); if (!p) { if (d) d.remove(); continue; } if (d) d.className = 'prdot ' + (p.on ? 'on' : ''); else w.insertAdjacentHTML('beforeend', presDot(p)); }
  for (const l of document.querySelectorAll('[data-presl]')) { const p = presDe(l.dataset.presl); l.textContent = presTxt(p); l.classList.toggle('pron', !!(p && p.on)); }
}
let presBusy = false, presT = 0;
async function presBusca() {
  if (!presOn() || presBusy || document.hidden) return;
  const now = Date.now(), H = window.innerHeight || 800, ids = [];
  for (const w of document.querySelectorAll('[data-pres]')) {
    const id = w.dataset.pres, c = presCache.get(id); if (ids.includes(id) || (c && now - c.at < 60000)) continue;
    const r = w.getBoundingClientRect(); if (r.bottom < -40 || r.top > H + 40 || (!r.width && !r.height)) continue;
    ids.push(id); if (ids.length >= 30) break;
  }
  if (!ids.length) { presPinta(); return; }
  presBusy = true;
  try { const r = await Store.presenca(ids); const p = (r && r.p) || {}; for (const id of ids) presCache.set(id, { p: p[id] || null, at: Date.now() }); } catch { /* sem presença: as listas continuam iguais */ }
  presBusy = false; presPinta();
}
const presAgenda = (ms = 250) => { clearTimeout(presT); presT = setTimeout(presBusca, ms); };
document.addEventListener('scroll', () => { if (presOn()) presAgenda(400); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && presOn()) presAgenda(300); });
const avatar = (n, key, cls = '') => (isAnon(n) ? `<div class="avatar ${cls}">${ic('user', 18)}</div>` : key ? `<img class="avatar ${cls}" src="${avTrim.get(key) || imgUrl(key)}" data-k="${esc(key)}" alt="" loading="lazy" decoding="async">` : `<div class="avatar ini av${hue(n)} ${cls}">${esc(initials(n))}</div>`);
/* ---- foto de perfil com faixas lisas nos lados (ex.: foto em pé "encaixada" num quadrado branco por outro app) ----
   No círculo, as faixas somem no fundo e sobra uma tira estreita. Aqui, ao carregar a foto (uma vez por foto), o app
   olha as bordas: se os dois lados (ou em cima e embaixo) têm faixas lisas iguais, mostra só a foto do meio, cortada
   em quadrado no centro. Foto sem faixas: nada muda. Só no aparelho; o arquivo guardado não é alterado. */
const avTrim = new Map(); /* chave da foto → endereço da versão sem faixas, ou '' quando não tem faixas */
function barsBox(px, w, h) {
  const at = (x, y) => (y * w + x) * 4;
  const near = (i, r) => Math.abs(px[i] - r[0]) <= 18 && Math.abs(px[i + 1] - r[1]) <= 18 && Math.abs(px[i + 2] - r[2]) <= 18 && px[i + 3] > 200 && r[3] > 200;
  const ref = (x, y) => { const i = at(x, y); return [px[i], px[i + 1], px[i + 2], px[i + 3]]; };
  const colOk = (x, r) => { let k = 0; for (let y = 0; y < h; y++) if (near(at(x, y), r)) k++; return k >= h * 0.97; };
  const rowOk = (y, r) => { let k = 0; for (let x = 0; x < w; x++) if (near(at(x, y), r)) k++; return k >= w * 0.97; };
  const run = (n, ok) => { let i = 0; while (i < n && ok(i)) i++; return i; };
  const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 30;
  const pair = (a, b, n) => a >= n * 0.04 && b >= n * 0.04 && a + b <= n * 0.85 && Math.abs(a - b) <= Math.max(3, 0.25 * Math.max(a, b));
  const rl = ref(0, h >> 1), rr = ref(w - 1, h >> 1), rt = ref(w >> 1, 0), rb = ref(w >> 1, h - 1);
  const L = run(w, (x) => colOk(x, rl)), R = run(w, (x) => colOk(w - 1 - x, rr));
  const T = run(h, (y) => rowOk(y, rt)), B = run(h, (y) => rowOk(h - 1 - y, rb));
  const lr = same(rl, rr) && pair(L, R, w), tb = same(rt, rb) && pair(T, B, h);
  if (!lr && !tb) return null;
  const x = lr ? L : 0, y = tb ? T : 0;
  return { x, y, w: (lr ? w - R : w) - x, h: (tb ? h - B : h) - y };
}
/* mede numa cópia pequena (até 160 px) e devolve a área da foto em pixels da imagem original, ou null */
function barsOf(src, sw, sh) {
  const k = Math.min(1, 160 / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, w, h);
  const b = barsBox(x.getImageData(0, 0, w, h).data, w, h); if (!b) return null;
  /* margem de 1 px da cópia pequena, para não sobrar fio da faixa */
  const m = 1 / k;
  return { x: Math.min(sw - 1, Math.round(b.x / k + m)), y: Math.min(sh - 1, Math.round(b.y / k + (b.y ? m : 0))), w: Math.max(1, Math.round(b.w / k - 2 * m)), h: Math.max(1, Math.round(b.h / k - (b.y ? 2 * m : 0))) };
}
async function avFix(img) {
  const key = img.dataset.k; if (!key || avTrim.has(key) || !img.naturalWidth) return;
  avTrim.set(key, '');
  let b; try { b = barsOf(img, img.naturalWidth, img.naturalHeight); } catch { return; } /* foto de outro site: não dá para ler, fica como está */
  if (!b) return;
  /* quadrado no centro da foto do meio */
  const s = Math.min(b.w, b.h), sx = b.x + ((b.w - s) >> 1), sy = b.y + ((b.h - s) >> 1), out = Math.min(s, 320);
  const c = document.createElement('canvas'); c.width = out; c.height = out; c.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, out, out);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); if (!blob) return;
  const url = URL.createObjectURL(blob); avTrim.set(key, url);
  for (const el of document.querySelectorAll('img.avatar[data-k]')) if (el.dataset.k === key) el.src = url;
}
document.addEventListener('load', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.dataset && t.dataset.k && t.classList.contains('avatar') && !t.src.startsWith('blob:')) avFix(t); }, true);
/* foto nova de perfil: as faixas lisas saem antes de enviar (fica só a foto do meio) */
async function avTrimBlob(blob) {
  try {
    const bmp = await createImageBitmap(blob), b = barsOf(bmp, bmp.width, bmp.height); if (!b) return blob;
    const c = document.createElement('canvas'); c.width = b.w; c.height = b.h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, b.w, b.h); x.drawImage(bmp, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
    return (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9))) || blob;
  } catch { return blob; }
}

/* tocar no nome ou na foto abre o perfil: só acrescenta o toque ao elemento que já existe (o desenho não muda). Anônimo nunca abre. */
const tapU = (uid, n) => (uid && !(n && isAnon(n)) && Store.mode === 'api' ? ` data-action="view-user" data-id="${esc(uid)}" role="link"` : '');
const avTap = (html, uid, n) => { const t = tapU(uid, n); return t ? html.replace(/^<(img|div|span) /, `<$1${t} `) : html; };
const avBtn = (n, key, uid, cls = '') => (uid && !isAnon(n) && Store.mode === 'api' ? `<button class="avbtn" data-action="avatar-tap" data-id="${uid}" data-src="${key ? esc(imgUrl(key)) : ''}" aria-label="Abrir perfil de ${esc(n)}">${avatar(n, key, cls)}</button>` : avatar(n, key, cls));

function pollHtml(p) {
  const pl = p.poll;
  if (!pl) return '';
  if (pl.crtr) return `<div class="poll">${pl.options.map((o) => `<div class="opt res off"><span>${esc(o.t)}</span><b>${pl.total ? Math.round((o.n / pl.total) * 100) : 0}%</b></div>`).join('')}<div class="muted small">${pl.total} ${pl.total === 1 ? 'voto' : 'votos'} · ${ic('cap', 13)} votar em enquete de salário e escala: ${CRTR_ONLY}</div></div>`;
  const voted = pl.voted !== null && pl.voted !== undefined;
  return `<div class="poll">${pl.options.map((o, i) => {
    const pct = pl.total ? Math.round((o.n / pl.total) * 100) : 0;
    return voted
      ? `<button class="opt res ${pl.voted === i ? 'mine' : ''}" data-action="vote" data-id="${p.id}" data-i="${i}" aria-pressed="${pl.voted === i}" aria-label="${esc(o.t)}, ${pct}%${pl.voted === i ? ', seu voto. Toque para tirar o voto' : '. Toque para mudar seu voto para esta opção'}"><span>${esc(o.t)}</span><b>${pct}%</b></button>`
      : `<button class="opt" data-action="vote" data-id="${p.id}" data-i="${i}">${esc(o.t)}</button>`;
  }).join('')}<div class="muted small">${pl.total} ${pl.total === 1 ? 'voto' : 'votos'}${voted ? ' · toque na sua escolha para tirar o voto' : ' · escolha uma opção'}</div></div>`;
}

/* o feed fica guardado ao trocar de aba: fora do Início, procura primeiro nas listas da tela atual */
const findPost = (fn) => { const ls = [ui.pview && ui.pview.post ? [ui.pview.post] : null, ui.myPosts, ui.mySaved, ui.commPosts]; if (ui.tab === 'inicio') ls.unshift(ui.posts); else ls.push(ui.posts); for (const l of ls) { const p = (l || []).find(fn); if (p) return p; } return undefined; };
const obadge = () => `<button type="button" class="ochk" data-action="ofc-info" aria-label="Conta oficial do UniRad"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M12 1.5l2.4 1.7 2.9-.3 1.2 2.7 2.7 1.2-.3 2.9L22.6 12l-1.7 2.4.3 2.9-2.7 1.2-1.2 2.7-2.9-.3L12 22.5l-2.4-1.7-2.9.3-1.2-2.7-2.7-1.2.3-2.9L1.4 12l1.7-2.4-.3-2.9 2.7-1.2 1.2-2.7 2.9.3z" fill="#1fa85a"/><path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
/* selo oficial sem botão (para dentro de cartões que já são botões) */
const obadgeS = () => `<span class="ochk" role="img" aria-label="Conta oficial do UniRad"><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 1.5l2.4 1.7 2.9-.3 1.2 2.7 2.7 1.2-.3 2.9L22.6 12l-1.7 2.4.3 2.9-2.7 1.2-1.2 2.7-2.9-.3L12 22.5l-2.4-1.7-2.9.3-1.2-2.7-2.7-1.2.3-2.9L1.4 12l1.7-2.4-.3-2.9 2.7-1.2 1.2-2.7 2.9.3z" fill="#1fa85a"/><path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
/* ---- atuar como UniRad (só o fundador): o modo fica só neste aparelho e desliga ao fechar o app ---- */
const ATU_KEY = 'unirad-atuar';
const atuOn = () => !!(ui.asOfc && ui.user && ui.user.admin && Store && Store.mode === 'api');
function atuSet(on) {
  /* trocou de conta (pessoal ↔ UniRad): os raios "já dados" mudam; o feed é lido de novo, sem esqueleto */
  if (!!ui.asOfc !== !!on && ui.user && Store.mode === 'api' && ui.posts) setTimeout(() => refresh({ quiet: true }), 0);
  /* status: na conta pessoal o fundador vota e reage nos status do UniRad; atuando como UniRad ele é o dono. Lê de novo. */
  if (!!ui.asOfc !== !!on && ui.user && Store.mode === 'api' && ui.stories) { ui.stories = null; setTimeout(() => loadStories(), 0); }
  ui.asOfc = !!on; ui.ofcProf = null; ui.side = null; ui.ofcMsg = null; ui.chat = null; setAtuar(atuOn());
  try { if (on) sessionStorage.setItem(ATU_KEY, '1'); else sessionStorage.removeItem(ATU_KEY); } catch { /* ignorado */ }
}
/* sininho: com o modo ligado, só o número do UniRad; fora do modo, só o pessoal */
const bellN = () => (atuOn() ? (ui.user && ui.user.ofcUnread) || 0 : (ui.user && ui.user.unread) || 0);
/* conta UniRad independente: seguir no modo é a UniRad seguindo; só seguir a própria UniRad e mexer na lista pessoal ficam de fora */
const ATU_FOLLOW = new Set(['ofc-follow', 'fol-unfollow']);
/* estudante: o que fica só para quem tem CRTR (o botão aparece apagado; o toque explica) */
const EST_NAO = { 'new-delay': 'Relatar atraso', 'pick-place': 'Avaliar local', 'rate-place': 'Avaliar', 'rate-council': 'Avaliar o conselho', 'new-demand': 'Criar cobrança', 'send-demand': 'Criar cobrança', 'support-demand': 'Apoiar cobrança', 'crel-new': 'Relatar problema com o conselho', 'cu-novo': 'Divulgar curso' };
const ATU_PESSOAL = new Set(['cu-novo', 'cu-meus', 'cu-pdest', 'cu-editar', 'cu-apagar', 'cv-rate', 'so-feed', 'new-delay', 'pick-place', 'rate-place', 'watch', 'rate-council', 'new-demand', 'send-demand', 'support-demand', 'del-demand', 'union', 'comm-new', 'comm-join', 'comm-leave', 'comm-post', 'comm-manage', 'comm-promote', 'comm-ban', 'comm-unban', 'comm-kick', 'comm-delete', 'ev-new', 'ev-going', 'ev-del']);
const atuBar = (k = '') => (atuOn() ? `<div class="atubar${k ? ' ' + k : ''}" role="status"><span class="avofc">${logo(18, 'atu')}</span><b>Atuando como UniRad</b><button type="button" data-action="atu-off">Sair</button></div>` : '');
function modalAtu() {
  const u = ui.user, on = atuOn();
  const ck = (y) => `<span class="atuck ${y ? 'on' : ''}" aria-hidden="true">${y ? ic('tick', 16) : ''}</span>`;
  return sheet('Atuar como', `<div class="atulist" role="radiogroup" aria-label="Atuar como">
    <button type="button" class="atuopt" role="radio" aria-checked="${!on}" data-action="atu-pick" data-v="eu">${avatar(u.name, u.avatar)}<span><b>${esc(u.name)}</b><small class="muted">Sua conta pessoal</small></span>${ck(!on)}</button>
    <button type="button" class="atuopt" role="radio" aria-checked="${on}" data-action="atu-pick" data-v="ofc"><span class="avofc">${logo(40, 'atuo')}</span><span><b>UniRad${obadgeS()}</b><small class="muted">Comentar, responder e reagir como a conta oficial</small></span>${ck(on)}</button></div>
    <p class="muted small atunote">O modo desliga quando você fecha o app. Para ligar, a sua senha é pedida uma vez a cada 24 horas.</p>`);
}
function modalAtuPw() {
  return sheet('Confirme a sua senha', `<form data-form="atupw" novalidate><p class="muted small" style="margin-top:0">Para atuar como UniRad, confirme a senha da sua conta. A confirmação vale por 24 horas.</p>
    <label>Senha<input type="password" name="password" autocomplete="current-password" required></label>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Confirmar</button></div></form>`);
}
/* bio: emojis e quebras de linha; @menções viram botão só para nomes que o servidor confirmou (e que eu posso ver) */
/* foto da conta oficial: o mesmo desenho do círculo do perfil (fundo azul + emblema a 80%, centralizado) */
let ofcPicMemo = '';
const ofcPic = () => ofcPicMemo || (ofcPicMemo = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><circle cx="256" cy="256" r="256" fill="#0b1f3a"/>${emblem({ size: 410, text: false }).replace('<svg ', '<svg x="51" y="51" ')}</svg>`));
function bioHtml(t, ments) {
  let h = esc(t || '');
  const ms = (ments || []).filter((m) => m && m.id && m.name).sort((a, b) => b.name.length - a.name.length);
  if (ms.length) {
    const rx = new RegExp('@(' + ms.map((m) => rxEsc(esc(m.name))).join('|') + ')(?![\\p{L}\\d_])', 'giu');
    h = h.replace(rx, (m0, n) => { const m = ms.find((x) => esc(x.name).toLowerCase() === n.toLowerCase()); return m ? `<button class="mention" data-action="view-user" data-id="${m.id}">@${n}</button>` : m0; });
  }
  return h.replace(/\n/g, '<br>');
}
/* links do perfil: ícone + título (ou domínio); com mais de um, "título e outros N" */
const linkHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return String(u || ''); } };
const linkLabel = (l) => l.title || linkHost(l.url);
/* com plano: banner (Instagram, YouTube ou site) logo abaixo da bio + etiqueta "Apoiador UniRad". Básico: 1 banner; Plus: até 3 */
/* a conta oficial UniRad tem o nível completo (como o fundador): até 3 pílulas */
const planoDe = (u) => (u ? (u.official && 'fundador') || u.verde || (u.selo && u.selo.verde && (u.selo.plano || (u.selo.fundador ? 'fundador' : 'basico'))) || '' : '');
/* logos desenhados (Instagram, YouTube, site), sem imagem externa */
const LOGO_REDE = {
  ig: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><defs><radialGradient id="lgig" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".05" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285AEB"/></radialGradient></defs><rect width="24" height="24" rx="6.5" fill="url(#lgig)"/><rect x="5" y="5" width="14" height="14" rx="4.2" fill="none" stroke="#fff" stroke-width="1.9"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="#fff" stroke-width="1.9"/><circle cx="16.4" cy="7.6" r="1.1" fill="#fff"/></svg>',
  yt: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect y="4" width="24" height="16" rx="5" fill="#ff0000"/><path d="M10 8.6v6.8l5.8-3.4z" fill="#fff"/></svg>',
  fb: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877f2"/><path d="M13.4 24v-8.6h2.9l.4-3.4h-3.3V9.9c0-1 .3-1.6 1.7-1.6h1.8V5.2c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5V12H7v3.4h2.9V24z" fill="#fff"/></svg>',
  web: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1f6fd1"/><g fill="none" stroke="#fff" stroke-width="1.5"><circle cx="12" cy="12" r="7.5"/><path d="M4.5 12h15M12 4.5c-2.6 2.4-2.6 12.6 0 15M12 4.5c2.6 2.4 2.6 12.6 0 15"/></g></svg>'
};
function bannerDe(l) {
  let h = '', path = ''; try { const x = new URL(l.url); h = x.hostname.replace(/^www\./, ''); path = x.pathname.replace(/\/+$/, ''); } catch { return null; }
  if (h === 'instagram.com') return { cls: 'ig', ico: 'camera', rede: 'Instagram', nome: l.title || path.split('/')[1] || 'Instagram' };
  if (h === 'youtube.com' || h === 'youtu.be' || h === 'm.youtube.com') return { cls: 'yt', ico: 'play', rede: 'YouTube', nome: l.title || (path.split('/')[1] || 'Canal') };
  if (h === 'facebook.com' || h === 'm.facebook.com' || h === 'fb.com') return { cls: 'fb', ico: 'link', rede: 'Facebook', nome: l.title || path.split('/')[1] || 'Facebook' };
  return { cls: 'web', ico: 'link', rede: 'Site', nome: l.title || h };
}
function linksLine(links, k, u) {
  const pl = planoDe(u);
  if (pl) {
    const max = /plus|fundador/.test(pl) ? 3 : 1, bs = (links || []).map((l) => [l, bannerDe(l)]).filter((x) => x[1] && (max > 1 || x[1].cls === 'ig')).slice(0, max);
    const resto = (links || []).filter((l) => !bs.some((x) => x[0] === l));
    return `<div class="plinks pbwrap">${u && u.official ? '' : `<span class="papoio">${ic('check', 12)} Apoiador UniRad</span>`}<div class="pbans">${bs.map(([l, b]) => `<button type="button" class="pbanner ${b.cls}" data-action="open-link" data-url="${esc(l.url)}" aria-label="${b.rede}: ${esc(b.nome)}"><span class="pbi">${LOGO_REDE[b.cls]}</span><span class="pbn">${esc(b.nome)}</span></button>`).join('')}</div></div>${resto.length ? linksLine(resto, k) : ''}`;
  }
  if (!links || !links.length) return '';
  const f = links[0];
  return `<div class="plinks">${ic('link', 15)}<button type="button" class="plink" data-action="open-link" data-url="${esc(f.url)}">${esc(linkLabel(f))}</button>${links.length > 1 ? `<span class="plinke">e</span><button type="button" class="plink" data-action="links-list" data-k="${k}">outros ${links.length - 1}</button>` : ''}</div>`;
}
/* normaliza como o servidor: só http/https, sem usuário/senha, com ponto no domínio */
function normUrlC(raw) {
  let v = String(raw || '').trim(); if (!v || v.length > 300 || /\s/.test(v)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
  try { const u = new URL(v); if (!/^https?:$/.test(u.protocol) || u.username || u.password || !u.hostname.includes('.')) return null; return u.toString(); } catch { return null; }
}
/* meu anel: colorido se há status meu que eu ainda não vi; cinza se já vi todos; sem status, nenhum */
const myRing = () => { const m = Store.mode === 'api' && ui.stories && ui.stories.mine; return m && m.stories.length ? (m.stories.every((x) => x.seen) ? 'seen' : 'new') : null; };
/* anel de status em volta da foto: 'new' (colorido) ou 'seen' (cinza); sem status, sem anel */
const ringSm = (html, ring) => (ring ? `<span class="avring rgs sm ${ring === 'seen' ? 'seen' : ''}" aria-hidden="true">${html}</span>` : html);
/* foto grande do perfil: com anel, tocar abre o status e o toque longo amplia; sem anel, tocar amplia (como antes) */
function bigAv(u, size) {
  const img = avatar(u.name, u.avatar, size);
  if (u.ring) return `<button class="pav avring ${u.ring === 'seen' ? 'seen' : ''}" data-action="ring-open" data-id="${u.id}"${u.avatar ? ` data-src="${esc(imgUrl(u.avatar))}"` : ''} aria-label="Ver status de ${esc(u.name)}${u.avatar ? ' (toque longo amplia a foto)' : ''}">${img}</button>`;
  return u.avatar ? `<button class="pav" data-action="zoom" data-src="${esc(imgUrl(u.avatar))}" aria-label="Ampliar foto">${img}</button>` : img;
}
const CRTR_ONLY = 'disponível para quem tem CRTR';
const isEst = () => !!(ui.user && ui.user.student);
/* estudante: o que fica com quem tem CRTR, dito de um jeito curto e simpático (boas-vindas e guia) */
const EST_RESERVA = `<div class="estinfo"><span class="schk big">${ic('cap', 16)}</span><div><b>Fica com quem tem CRTR</b><p class="small">Publicar vaga ou salário, relatar atraso, avaliar local ou empresa, fazer cobranças e votar nas enquetes de salário e escala. Assim os números da categoria ficam confiáveis.</p></div></div>`;
/* Painel: alertas do estudante na própria linha (matrícula repetida em outra conta; e-mail .edu.br) */
/* mesmas travas da matrícula do servidor (worker/index.js matErro) */
const MAT_FALSAS = ['TESTE', 'TEST', 'FAKE', 'FALSO', 'FALSA', 'BORING', 'QWERTY', 'ASDF', 'XXXX', 'EXEMPLO', 'NAOTENHO', 'NAOTEM', 'NENHUM', 'SEMMATRICULA', 'MATRICULA'];
const MAT_SEQ = ['0123456789', '9876543210', 'ABC123', 'ABCD1234', 'A1B2C3'];
const matNorm = (v) => String(v == null ? '' : v).toUpperCase().replace(/[\s.\-\/]/g, '').slice(0, 30);
function matErro(raw) {
  const mat = matNorm(raw);
  if (!/^[A-Z0-9]{4,20}$/.test(mat)) return 'Digite o número da matrícula (de 4 a 20 letras ou números).';
  if (!/\d/.test(mat)) return 'A matrícula precisa ter pelo menos um número.';
  if (/^(.)\1+$/.test(mat) || /^(..)\1+$/.test(mat) || (mat.length >= 6 && Math.max(...[...mat].map((c) => mat.split(c).length - 1)) >= mat.length - 1)) return 'Essa matrícula parece inventada. Digite a da sua escola.';
  if (/^SEM\d*$/.test(mat) || MAT_FALSAS.some((w) => mat.includes(w)) || MAT_SEQ.some((q) => q.includes(mat))) return 'Essa matrícula parece de teste. Digite a da sua escola.';
  return '';
}
const EST_CURSOS = ['Técnico em Radiologia', 'Tecnólogo em Radiologia'];
const CRTR_FIX_TXT = 'Confira o seu CRTR: o número, a função ou a região parecem não bater. Toque em Perfil e depois em "Corrigir meu CRTR" para arrumar.';
const EST_FIX_TXT = 'Confira seus dados de estudante: a matrícula, a escola ou o curso parecem incompletos. Toque em Perfil e depois em "Corrigir dados de estudante" para arrumar.';
const estFlags = (u) => { const e = u.est || u.exEst; return e && (e.dup || e.edu || e.sus || u.exEst) ? `<span class="estflags">${u.exEst ? '<span class="atag estok">Veio de estudante</span>' : ''}${e.sus ? '<span class="atag bad">Matrícula suspeita</span>' : ''}${e.dup ? '<span class="atag bad">Matrícula repetida</span>' : ''}${e.edu ? '<span class="atag estedu">E-mail .edu.br</span>' : ''}</span>` : ''; };
const bluebadge = () => `<span class="vchk" role="img" title="CRTR verificado" aria-label="CRTR verificado">${ic('check', 13)}</span>`;
/* Selo verde (plano Básico, Plus ou Cortesia UniRad): o MESMO desenho do selo da conta oficial (borda ondulada, verde cheio,
   certo branco), nos mesmos tamanhos. Aparece NO LUGAR do azul, nunca junto. Só existe para quem já tem o azul;
   se o plano vence, a pessoa volta a mostrar o azul. Anônimo nunca mostra selo.
   g = "plano:letra" vindo do servidor (ex.: "basico:T"; T técnico, N tecnólogo). */
const OFC_SVG = (sz) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" aria-hidden="true"><path d="M12 1.5l2.4 1.7 2.9-.3 1.2 2.7 2.7 1.2-.3 2.9L22.6 12l-1.7 2.4.3 2.9-2.7 1.2-1.2 2.7-2.9-.3L12 22.5l-2.4-1.7-2.9.3-1.2-2.7-2.7-1.2.3-2.9L1.4 12l1.7-2.4-.3-2.9 2.7-1.2 1.2-2.7 2.9.3z" fill="#1fa85a"/><path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const seloTxt = (g) => { const [pl, t] = String(g || '').split(':'); return `${pl === 'fundador' ? 'Fundador UniRad' : pl === 'cortesia' ? 'Cortesia UniRad' : pl === 'plus' ? 'Plano Plus UniRad' : 'Plano Básico UniRad'} · ${t === 'N' ? 'Tecnólogo' : 'Técnico'} verificado`; };
/* tap: vira botão (toque mostra a explicação); fora disso é só a imagem (dentro de linhas que já são botões) */
const gseal = (g, tap, sz = 15) => { const l = esc(seloTxt(g)); return tap ? `<button type="button" class="ochk" data-action="selo-info" data-v="${esc(g)}" aria-label="${l}">${OFC_SVG(sz)}</button>` : `<span class="ochk" role="img" aria-label="${l}" title="${l}">${OFC_SVG(sz)}</span>`; };
const greenbadge = () => `<span class="ochk" role="img" aria-label="Selo verde UniRad">${OFC_SVG(15)}</span>`;
const vbadge = (v, g, tap, sz) => (!v ? '' : g ? gseal(g, tap, sz) : bluebadge());
/* PRÉVIA estudante: selo amarelo (sem CRTR). Nunca junto com o azul. */
const sbadge = (s) => (s ? `<span class="schk" role="img" title="Estudante de radiologia" aria-label="Estudante de radiologia">${ic('cap', 12)}</span>` : '');
/* SELO ÚNICO (22/12/2026): o MESMO componente ao lado do nome em todo lugar onde aparece o nome de uma pessoa.
   Conta oficial: selo da conta oficial. Verde (plano ou Cortesia) no lugar do azul. Azul: técnico/tecnólogo verificado.
   Amarelo: estudante. Anônimo: nunca. O desenho e a regra de quem tem qual são os de antes (vbadge, sbadge, obadgeS).
   tap: o selo verde vira botão com a explicação que já existia; os outros não ganham explicação nova. */
const selo = (o, tap, sz) => (!o || o.anon ? '' : o.official || o.id === 'unirad' ? obadgeS().replace('<span class="ochk"', '<span class="ochk" data-action="ofc-info"')
  : o.verified || o.verde ? (o.verde && !tap ? gseal(o.verde, false, sz).replace('<span class="ochk"', `<span class="ochk" data-action="selo-info" data-v="${esc(o.verde)}"`) : vbadge(1, o.verde, tap, sz))
  : sbadge(o.student || o.role === 'Estudante de Radiologia'));
const seloPost = (p) => (p.authorId || p.official ? selo({ official: p.official, verified: p.authorVerified, verde: p.authorVerde, student: p.authorStudent }) : '');
/* nome que corta com "…" e selo sempre inteiro logo depois (lugares novos) */
const nomeSelo = (nome, o) => { const sl = selo(o); return sl ? `<span class="nsel"><span class="nst">${esc(nome)}</span>${sl}</span>` : esc(nome); };
const xbadge = (u, tap) => (u && u.verified ? vbadge(1, u.verde, tap) : sbadge(u && u.student));
/* guarda o tamanho das fotos já vistas: ao voltar ao Início a tela não pula */
const imgDims = new Map();
document.addEventListener('load', (e) => { const t = e.target; if (t && t.classList && t.classList.contains('pimg') && t.naturalWidth) imgDims.set(t.getAttribute('src'), [t.naturalWidth, t.naturalHeight]); }, true);
const imgWH = (src) => { const d = imgDims.get(src); return d ? ` width="${d[0]}" height="${d[1]}"` : ''; };
/* fotos novas trazem as medidas no nome (ex. …_1080x1350.jpg) e têm miniatura (?t=1); as antigas seguem como antes */
const keyWH = (k) => { const m = /_(\d{2,5})x(\d{2,5})\.[a-z]+$/.exec(k || ''); return m ? [Number(m[1]), Number(m[2])] : null; };
const thumbUrl = (k) => (keyWH(k) ? imgUrl(k) + '?t=1' : imgUrl(k));
function postImg(p) {
  const src = imgUrl(p.image), d = keyWH(p.image);
  if (!d) return `<button class="pimgwrap" data-action="zoom" data-pid="${p.id}" data-src="${esc(src)}" aria-label="Ampliar foto"><img class="pimg" src="${src}"${imgWH(src)} alt="Foto da publicação" loading="lazy" decoding="async"></button>`;
  const r = Math.min(1.91, Math.max(0.8, d[0] / d[1])); /* como no Instagram: entre 4:5 e 1,91:1; a foto aberta fica inteira */
  const alta = d[0] / d[1] < 0.999; /* mais alta que quadrada: no celular aparece inteira, com o fundo da própria foto desfocado */
  return `<button class="pimgwrap fix${alta ? ' alta' : ''}" style="aspect-ratio:${r.toFixed(3)};--ar:${r.toFixed(3)};--arn:${(d[0] / d[1]).toFixed(4)}${alta ? `;--bgimg:url('${esc(thumbUrl(p.image))}')` : ''}" data-action="zoom" data-pid="${p.id}" data-src="${esc(src)}" aria-label="Ampliar foto"><img class="pimg" src="${thumbUrl(p.image)}" alt="Foto da publicação" loading="lazy" decoding="async"></button>`;
}
/* sobe a foto do post com as medidas no nome e, em seguida, a miniatura do feed (se a miniatura falhar, o post sai igual) */
const THUMB_W = 1080;
async function uploadPostPhoto(blob) {
  const w = blob._w, h = blob._h;
  const key = await Store.upload(blob, w && h ? { w, h } : {});
  if (w && h && (w > THUMB_W || blob.size > 260000)) {
    try {
      const t = await processImage(blob, Math.round(Math.min(w, THUMB_W) * Math.max(w, h) / w), 0.74);
      if (t.size < blob.size) await Store.upload(t, { thumb: key });
    } catch { /* sem miniatura: o feed usa a foto normal */ }
  }
  return key;
}
const cardHtmlLast = new Map(); /* último desenho de cada cartão (para trocar só ele) */
function postCard(p) {
  const html = `<article class="post${ccEnc(p) ? ' ccenc' : ''}${p.image ? ' pmid' : ''}" data-pid="${esc(p.id)}">
    <div class="pcol">${p.official ? `<button class="avofc" data-action="view-user" data-id="unirad" aria-label="Ver perfil do UniRad">${logo(40, p.id)}</button>` : avBtn(p.author, p.authorAvatar, p.authorId)}</div>
    <div class="pmain">
      ${p.turbo ? `<div class="rehead pturbo">${ic('bolt', 15)} Em destaque</div>` : ''}${p.sharedBy ? `<div class="rehead">${ic('repeat', 15)}<button class="linkname" data-action="view-user" data-id="${p.sharedBy.id}">${esc(p.sharedBy.name)}${selo(p.sharedBy)}</button> compartilhou</div>` : ''}
      <div class="phead">
        <div class="pwho"><span class="name">${p.authorId ? `<button class="linkname" data-action="view-user" data-id="${p.authorId}">${esc(p.author)}</button>` : p.official ? '<button class="linkname" data-action="view-user" data-id="unirad">UniRad</button>' : esc(p.author)}${p.official ? obadge() : p.authorVerified ? vbadge(1, p.authorVerde, true, 19) : sbadge(p.authorStudent)}</span>
          <div class="pmeta muted small">${p.official ? `<span class="ptq">${agoA(p)}${p.edited ? ' · ' : ''}</span>${p.edited ? 'editado' : ''}` : `${esc(regionLabel(p.region).split(' · ')[0])}<span class="ptq"> · ${agoA(p)}</span>${p.edited ? ' · editado' : ''}`}${p.cat !== 'geral' && p.cat !== 'concursos' && CATS[p.cat] ? `<span class="pcat c-${p.cat}">${CATS[p.cat]}</span>` : ''}</div>
          ${p.sample ? '<span class="tag">exemplo</span>' : ''}${p.mine && isAnon(p.author) ? '<span class="tag you">só você sabe</span>' : ''}</div>
        <button class="more" data-action="menu-post" data-id="${p.id}" aria-label="Mais opções">${ic('dots', 20)}</button>
      </div>
      ${p.pinned ? `<div class="pintag">${ic('pin', 13)} Fixado no perfil</div>` : ''}
      ${p.cat === 'concursos' ? ccCartao(p) : p.cat !== 'geral' ? `<span class="chip c-${p.cat}${p.official && p.cat === 'aviso' ? ' ofc' : ''}">${CATS[p.cat]}</span>` : ''}
      ${p.cat === 'aviso' ? '<div class="avbox">' : ''}${p.image ? postImg(p) : ''}
      <p class="body${p.image || p.cat === 'aviso' ? ' leg' : ' leg l5'}" data-action="leg-mais">${p.image && p.cat !== 'aviso' ? `<span class="legnome">${p.authorId ? `<button class="linkname" data-action="view-user" data-id="${p.authorId}">${esc(p.author)}${seloPost(p)}</button>` : p.official ? 'UniRad' : esc(p.author)}</span>` : ''}${richText(semNotaLink(p.text), (p.mentions || []).map((x) => x.name), p.mentions)}<button class="legmais" data-action="leg-mais" aria-expanded="false" aria-label="Ver mais">mais</button></p>
      ${pollHtml(p)}${cvPost(p)}
      ${p.place || p.salary ? `<div class="meta">${p.place ? `<span>${ic('briefcase', 14)} ${esc(p.place)}</span>` : ''}${p.salary ? `<span>Salário: ${esc(p.salary)}</span>` : ''}</div>` : ''}${p.cat === 'aviso' ? '</div>' : ''}
      <div class="actions">
        <button class="act ${p.liked ? 'liked' : ''}" data-action="like" data-id="${p.id}" aria-pressed="${!!p.liked}" aria-label="${likeLabel(p)}">${rxIcon(p)}${likeNum(p)}${rxSummary(p)}</button>
        <button class="act" data-action="open-comments" data-id="${p.id}" aria-label="${cmLabel(p)}">${ic('msg', 20)}<span>${cTotal(p) || ''}</span></button>
        ${p.community ? '' : `<button class="act ${p.reposted ? 'reposted' : ''}" data-action="share-post" data-id="${p.id}" aria-pressed="${!!p.reposted}" aria-label="${shLabel(p)}">${ic('repeat', 20)}<span>${p.reposts || ''}</span></button>`}${Store.mode === 'api' ? `${p.community ? '' : `<button class="act" data-action="post-send" data-id="${p.id}" aria-label="Enviar no chat">${ic('send', 20)}</button>`}${p.pub ? `<button class="act" data-action="share-out" data-id="${p.id}" aria-label="Compartilhar nos Stories e em outras redes">${ic('out', 20)}</button>` : ''}<button class="act sv ${p.saved ? 'saved' : ''}" data-action="save-post" data-id="${p.id}" aria-label="${p.saved ? 'Remover dos salvos' : 'Salvar'}" aria-pressed="${p.saved ? 'true' : 'false'}">${ic('bookmark', 20)}</button>` : ''}
      </div>
      <div class="ptempo">${quandoPost(p)}</div>
    </div>
  </article>`;
  cardHtmlLast.set(p.id, html);
  return html;
}

function menuSheet() {
  const m = ui.menu;
  const it = (act, icon, label, cls = '') => `<button class="mi ${cls}" data-action="${act}">${ic(icon, 22)}<span>${label}</span></button>`;
  const mv = m.mover ? `<button class="mi ccmi" data-action="cc-mover"><span class="ccmic" aria-hidden="true">🏛️</span><span><b>Mover para Concursos</b><small class="muted">Muda o tipo, sem apagar nada</small></span></button>` : '';
  const items = mv + (m.mine
    ? (m.pinnable ? it('menu-pin', 'pin', m.pinned ? 'Desafixar do perfil' : 'Fixar no perfil') : '') + (Store.mode === 'api' && !(m.kind === 'comment' && figKey(m.text)) ? it('menu-edit', 'edit', 'Editar') : '') + (m.turbo ? it('menu-turbo', 'bolt', m.turbo === 'on' ? 'Em destaque agora' : 'Turbinar post (Plus)') : '') + it('menu-delete', 'trash', 'Apagar', 'danger')
    : it('menu-report', 'flag', 'Denunciar', 'danger') + (m.admin ? it('menu-delete', 'trash', 'Apagar (administrador)', 'danger') : ''));
  return `<div class="overlay" data-action="close-modal"><div class="sheet msheet" role="dialog" aria-label="Opções" data-stop="1" id="msheet"><div class="grab" id="grab"><i></i></div>${items}<button class="mi cancel" data-action="close-modal"><span>Cancelar</span></button></div></div>`;
}

const rxEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function threadNames(p) {
  const s = new Set();
  p.comments.forEach((c) => { if (!isAnon(c.author)) s.add(c.author); });
  if (!isAnon(p.author)) s.add(p.author);
  s.delete(ui.user.name);
  return [...s];
}
const URL_RX = /https?:\/\/[^\s<]+/gi;
function linkCard(raw) {
  let tail = ''; let u = raw;
  const m = u.match(/(?:[.,;:!?)\]]|&quot;|&#39;)+$/); if (m) { tail = m[0]; u = u.slice(0, -tail.length); }
  let url; try { url = new URL(u.replace(/&amp;/g, '&')); } catch { return raw; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return raw;
  const full = esc(url.href), host = esc(url.hostname.replace(/^www\./, ''));
  return `<span class="lk"><button type="button" class="lkmain" data-action="open-link" data-url="${full}">${ic('link', 18)}<span class="lkt"><b>${host}</b><span>${esc(url.href.replace(/^https?:\/\/(www\.)?/, ''))}</span></span></button><button type="button" class="lkcopy" data-action="copy-link" data-url="${full}" aria-label="Copiar link">${ic('copy', 18)}</button></span>${tail}`;
}
/* texto seguro: escapa, transforma links em cartões e (opcional) destaca @menções */
function richText(text, names, ments) {
  const h = esc(text);
  const all = [...new Set([...(names || []), ...(ments || []).map((x) => x.name)])];
  const alt = names || ments ? all.sort((x, y) => y.length - x.length).map((n) => rxEsc(esc(n))).join('|') : null;
  const men = names || ments ? new RegExp('@(' + (alt ? alt + '|' : '') + '[\\p{L}\\d_]+)', 'giu') : null;
  let out = '', last = 0, mt;
  const mid = (n) => { const m = ments && ments.find((x) => esc(x.name).toLowerCase() === n.toLowerCase()); return m ? m.id : ''; };
  const plain = (t) => {
    if (men) t = t.replace(men, (_, n) => { const id = mid(n); return id ? `<button class="mention" data-action="view-user" data-id="${id}">@${n}</button>` : `<span class="mention">@${n}</span>`; });
    return t.replace(/(^|[^\p{L}\d_&;>])#([\p{L}\d_]{2,30})/gu, (m0, pre, tg) => /^\d+$/.test(tg) ? m0 : `${pre}<button class="htag" data-action="open-tag" data-tag="${tg}">#${tg}</button>`);
  };
  URL_RX.lastIndex = 0;
  while ((mt = URL_RX.exec(h))) { out += plain(h.slice(last, mt.index)) + linkCard(mt[0]); last = mt.index + mt[0].length; }
  return (out + plain(h.slice(last))).replace(/\n/g, '<br>');
}
function mentionHtml(text, names, ments) { return richText(text, names, ments); }
const SR_TABS = [['tudo', 'Tudo'], ['pessoas', 'Pessoas'], ['geral', 'Posts'], ['vagas', 'Vagas'], ['cursos', 'Cursos']];
/* ---- buscas recentes (como no Instagram): só neste aparelho, separadas por conta, no máximo 30, sem repetir; nada vai para o servidor.
   Na busca vazia, as 5 mais novas; "Ver tudo" abre a lista completa. Anônimo nunca entra como pessoa. "Seguindo" vem do próprio perfil aberto. ---- */
const SRH_MAX = 30, SRH_TOP = 5;
const srhKey = () => 'unirad_srh:' + ((ui.user && ui.user.id) || '');
function srhList() { try { const l = JSON.parse(localStorage.getItem(srhKey()) || '[]'); return Array.isArray(l) ? l.filter((x) => x && (x.k === 't' ? typeof x.q === 'string' : typeof x.id === 'string')).slice(0, SRH_MAX) : []; } catch { return []; } }
function srhSave(l) { try { if (l.length) localStorage.setItem(srhKey(), JSON.stringify(l.slice(0, SRH_MAX))); else localStorage.removeItem(srhKey()); } catch { /* aparelho sem espaço: a busca segue sem histórico */ } }
function srhAdd(it) {
  if (!it || !ui.user || Store.mode !== 'api') return;
  if (it.k === 't') { it = { k: 't', q: String(it.q || '').replace(/\s+/g, ' ').trim().slice(0, 60) }; if (it.q.length < 2) return; }
  else if (!it.id || isAnon(it.name)) return;
  const same = (x) => (it.k === 't' ? x.k === 't' && x.q.toLowerCase() === it.q.toLowerCase() : x.k !== 't' && x.id === it.id);
  srhSave([it].concat(srhList().filter((x) => !same(x))));
}
/* atualiza a pessoa do histórico (nome, foto, "Seguindo") quando o perfil dela é aberto ou seguido, sem mudar a ordem */
function srhSync(u) {
  if (!u || !u.id) return; const l = srhList(), x = l.find((y) => y.k !== 't' && y.id === u.id); if (!x) return;
  if (u.name) x.name = u.name; if ('avatar' in u) x.avatar = u.avatar || ''; if (u.state) x.seg = u.state === 'ok'; if (u.region) x.region = u.region; if (u.role) x.role = u.role;
  srhSave(l);
}
function srhRows(l) {
  const sub = (x) => [x.role, x.region ? regionLabel(x.region).split(' · ')[0] : ''].filter(Boolean).map(esc).join(' · ');
  return l.map((x, i) => `<div class="srhi">${x.k === 't'
    ? `<button class="srp srt" data-action="srh-q" data-i="${i}"><span class="srtic">${ic('clock', 17)}</span><span><b>${esc(x.q)}</b></span></button>`
    : `<button class="srp" data-action="view-user" data-id="${esc(x.id)}">${x.official ? `<span class="avofc avsm">${logo(28, 'srh' + i)}</span>` : avatar(x.name, x.avatar, 'sm')}<span><b>${esc(x.name)}${selo(x)}</b>${sub(x) || x.seg ? `<small class="muted">${sub(x)}${x.seg ? `${sub(x) ? ' · ' : ''}<em class="srseg">Seguindo</em>` : ''}</small>` : ''}</span></button>`}<button class="srhx" data-action="srh-del" data-i="${i}" aria-label="Apagar ${esc(x.k === 't' ? x.q : x.name)} das pesquisas recentes">${ic('x', 16)}</button></div>`).join('');
}
function srhHtml() {
  const l = srhList(); if (!l.length) return '';
  if (ui.srhAsk && ui.modal === 'search') return `<div class="srhh srhask" role="alert"><span>Apagar todas as pesquisas recentes?</span><span class="srhbt"><button class="btn out small" data-action="srh-no">Cancelar</button><button class="btn small" data-action="srh-clear">Limpar</button></span></div>`;
  return `<div class="srhh"><span class="srh">Recentes</span><span class="srhbt">${l.length > SRH_TOP ? '<button class="lnk" data-action="srh-all">Ver tudo</button>' : ''}<button class="lnk" data-action="srh-ask">Limpar tudo</button></span></div>${srhRows(l.slice(0, SRH_TOP))}`;
}
/* Lote 4: busca vazia que sugere: recentes, "Em alta" (o mesmo do Início) e atalhos. Custo zero no banco. */
const SR_ATALHOS = [['open-people', '👥', 'Pessoas'], ['cu-vitrine', '🎓', 'Cursos'], ['vagas', '💼', 'Vagas'], ['open-comms', '💬', 'Comunidades'], ['open-agenda', '📅', 'Agenda']];
function srVazia() {
  const tr = (ui.trend || []).slice(0, 8);
  const alta = tr.length ? `<div class="srhh"><span class="srh">Em alta</span></div><div class="srtags">${tr.map((t) => `<button class="htag" data-action="sr-tag" data-tag="${esc(t.tag)}">#${esc(t.tag)}</button>`).join('')}</div>` : '';
  const at = Store.mode === 'api' ? `<div class="srhh"><span class="srh">Atalhos</span></div><div class="sratal">${SR_ATALHOS.map(([a, e, l]) => `<button type="button" class="sratb" data-action="sr-atalho" data-to="${a}"><span class="atic" aria-hidden="true">${e}</span><span class="atl">${l}</span></button>`).join('')}</div>` : '';
  const rec = srhHtml();
  return rec || alta || at ? rec + alta + at : emptyState('search', 'Busque no UniRad', 'Pessoas, posts, vagas e cursos. Digite pelo menos 2 letras.');
}
/* tela cheia "Pesquisas recentes" (Ver tudo) */
function modalSrhAll() {
  const l = srhList();
  const head = ui.srhAsk
    ? `<div class="srhh srhask" role="alert"><span>Apagar todas as pesquisas recentes?</span><span class="srhbt"><button class="btn out small" data-action="srh-no">Cancelar</button><button class="btn small" data-action="srh-clear">Limpar</button></span></div>`
    : `<div class="srhh"><span class="srh">Pesquisas recentes</span>${l.length ? '<button class="lnk" data-action="srh-ask">Limpar tudo</button>' : ''}</div>`;
  return `<div class="chatfs srhfs" role="dialog" aria-label="Histórico de busca"><header class="chh"><button class="ghost" data-action="close-modal" aria-label="Voltar">${ic('back', 24)}</button><b>Histórico de busca</b><span style="width:44px"></span></header>
    <div class="chbody" id="srhall">${head}${l.length ? srhRows(l) : '<p class="muted small center pad8">Nenhuma pesquisa recente.</p>'}</div></div>`;
}
function srResults() {
  const s = ui.sr; if (!s) return '';
  if (s.q.trim().length < 2) return srVazia();
  if (s.busy && !s.res) return '<p class="muted small center pad8">Buscando…</p>';
  const r = s.res || { people: [], posts: [] };
  if (!r.people.length && !r.posts.length) return emptyState('search', 'Nada encontrado', 'Tente outra palavra ou outro nome.');
  const ppl = r.people.length ? `<div class="srh">Pessoas</div>${r.people.map((u) => `<button class="srp" data-action="view-user" data-id="${u.id}">${ringSm(u.official ? `<span class="avofc avsm">${logo(28, 'sr')}</span>` : presAvId(avatar(u.name, u.avatar, 'sm'), u.id), u.ring)}<span><b>${esc(u.name)}${selo(u)}</b><small class="muted">${esc(u.role)} · ${esc(regionLabel(u.region).split(' · ')[0])}${u.workplace ? ' · ' + esc(u.workplace) : ''}</small>${u.official ? '' : presLn(u.id)}</span></button>`).join('')}` : '';
  const pst = r.posts.length ? `<div class="srh">Posts</div>${r.posts.map((p) => `<button class="srpost" data-action="sr-post" data-id="${p.id}"><div class="muted small">${esc(CAT_NAME[p.cat] || 'Post')} · ${esc(p.author)}${seloPost(p)} · ${agoA(p)}</div><div>${esc(p.text.length > 140 ? p.text.slice(0, 140) + '…' : p.text)}</div></button>`).join('')}` : '';
  return ppl + pst;
}
function modalSearch() {
  const s = ui.sr || { q: '', type: 'tudo' };
  return sheet('Buscar', `<div class="searchbar">${ic('search', 18)}<input id="srq" type="search" placeholder="Buscar pessoas, posts, vagas…" value="${esc(s.q)}" autocomplete="off" enterkeyhint="search"></div>
    <div class="srtabs utabs">${SR_TABS.map(([v, l]) => `<button class="${s.type === v ? 'on' : ''}" data-action="sr-type" data-v="${v}">${l}</button>`).join('')}</div>
    <div id="srres">${srResults()}</div>`);
}
let srT = null;
function runSearch(delay = 280) {
  const s = ui.sr; if (!s) return; clearTimeout(srT);
  const paint = () => { const o = document.getElementById('srres'); if (o && ui.modal === 'search') { o.innerHTML = srResults(); presAgenda(); } };
  if (s.q.trim().length < 2) { s.res = null; return paint(); }
  srT = setTimeout(async () => {
    s.busy = true; const mine = s.q + '|' + s.type;
    try { const r = await Store.search(s.q.trim(), s.type); if (s.q + '|' + s.type === mine) s.res = r; } catch { s.res = { people: [], posts: [] }; }
    s.busy = false; paint();
  }, delay);
}
function modalSrPost() {
  const p = ui.srPost; if (!p) return '';
  return sheet(CAT_NAME[p.cat] || 'Publicação', `<div class="muted small">${esc(p.author)} · ${agoA(p)}</div><p class="srfull">${esc(p.text).replace(/\n/g, '<br>')}</p>${p.image ? `<img class="bimg" style="width:100%;max-height:none" src="${imgUrl(p.image)}" alt="Foto da publicação">` : ''}${p.poll && p.poll.options ? pollHtml(p) : p.poll ? '<p class="muted small">Esta publicação tem uma enquete. Abra o início para votar.</p>' : ''}`);
}
function modalInvite() {
  return sheet('Convidar colegas', `<div class="invcard"><img src="icons/og-square2.png" alt="UniRad" width="84" height="84"><div><b>Quanto mais colegas, mais força.</b><p>Chame colegas e estudantes. Entra com CRTR ou matrícula.</p></div></div>
    <a class="btn wa big" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(INVITE())}">${ic('share', 20)} Enviar no WhatsApp</a>
    <button class="btn out" data-action="invite-share">Outras opções</button>
    <button class="btn out" data-action="copy-link" data-url="${esc(SITE)}">${ic('copy', 18)} Copiar link</button>`);
}

/* ---------- Editor de status (compartilhar um post no status) ----------
   Sem código dentro do HTML (onclick, oninput...): a regra de segurança do app (script-src 'self') bloqueia esse código.
   Os botões usam data-action (o clique geral do app) e os campos são ligados em bindStEdit(), depois de desenhar. */
function stSave() {
  const g = (id) => document.getElementById(id);
  const c = g('stcapin'); if (c) ui.stCap = c.value;
  const t = g('sttextin'); if (t) ui.stText = t.value;
  /* enquete: guarda o rascunho; se estiver válida (pergunta e 2 opções ou mais), vira (ou atualiza) o adesivo */
  const q = g('stpq'); if (q) { ui.stPollRasc = stEnqLe(); if (stEnqValida(ui.stPollRasc)) ui.stPoll = stEnqLimpa(ui.stPollRasc); }
}
/* enquete (só criar e mostrar na tela; salvar e votar ficam para o PR 7): pergunta até 80 letras, até 4 opções de até 25 */
const ST_ENQ_Q = 80, ST_ENQ_OP = 25, ST_ENQ_MAX = 4, ST_LEG_MAX = 200;
/* enquete como no Instagram: 70% da largura do status; a pinça vai de 60% a 100% da largura */
const ST_ENQ_W = 0.7, ST_ENQ_SMIN = 0.6 / ST_ENQ_W, ST_ENQ_SMAX = 1 / ST_ENQ_W;
const stEnqW = (sk) => `width:${Math.round((+sk.w || 390) * ST_ENQ_W)}px`;
const stEnqLe = () => ({ q: ((document.getElementById('stpq') || {}).value || ''), ops: [...document.querySelectorAll('#sed .sed-opin')].map((i) => i.value) });
const stEnqLimpa = (r) => { const ops = r.ops.map((o) => o.trim()).filter(Boolean).slice(0, ST_ENQ_MAX); return { q: r.q.trim(), ops, a: ops[0], b: ops[1] }; };
/* a pergunta é opcional: bastam 2 alternativas preenchidas */
const stEnqValida = (r) => !!(r && r.ops.filter((o) => o.trim()).length >= 2);
const enqQ = (q) => (String(q || '').trim() ? `<b>${esc(q)}</b>` : '');
const enqAria = (pre, q) => (String(q || '').trim() ? `${pre}: ${esc(q)}` : pre);
/* contador que só aparece perto do limite (faltando 20 % ou menos) */
function stConta(inp) { const c = inp.parentNode && inp.parentNode.querySelector('.sed-cnt'); if (!c) return; const max = +inp.maxLength, n = inp.value.length; const perto = n >= Math.floor(max * 0.8); c.hidden = !perto; c.textContent = perto ? `${n}/${max}` : ''; }
function stPanelSet(name) { stSave(); const was = ui.stPanel || ''; ui.stPanel = name; if (name && !was) pushH(); if (!name && was) popSilently(); render(); }
const ST_FONTS = [['padrao', 'Moderna', 'inherit'], ['serif', 'Clássica', 'Georgia,serif'], ['script', 'Manuscrita', '"Segoe Script",cursive'], ['forte', 'Forte', '"Arial Black",Arial,sans-serif']];
const ST_CORES = ['#ffffff', '#000000', '#f5b301', '#ff4d6d', '#22c55e', '#0095f6'];
/* ícones próprios das ferramentas */
const SED_IC = {
  voltar: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  enquete: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
  subir: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  seguir: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>',
  enviar: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  lixo: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  ok: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>'
};
function stPanelHtml(panel) {
  if (panel === 'leg') {
    /* folha da legenda como no Instagram: escura, cantos arredondados, alça, foto da conta, campo e, com texto, a bolinha azul
       com seta para cima (confirma e fecha o teclado). Fica colada em cima do teclado (--sed-tec) */
    const v = ui.stCap || '';
    return `<div class="sed-legf" role="dialog" aria-label="Legenda"><span class="sed-alca" aria-hidden="true"></span><div class="sed-legrow">${ui.user ? avatar(ui.user.name, ui.user.avatar, 'sm') : ''}<div class="sed-legw"><input id="stcapin" class="sed-leg" maxlength="${ST_LEG_MAX}" placeholder="Adicione uma legenda…" autocomplete="off" enterkeyhint="done" value="${esc(v)}" aria-label="Legenda"><span class="sed-cnt" hidden></span></div><button type="button" class="sed-legok" id="stlegok" data-action="stedit-leg-ok" aria-label="Confirmar legenda"${v.trim() ? '' : ' hidden'}>${SED_IC.subir}</button></div></div>`;
  }
  const fonte = ui.stFont || 'padrao', cor = ui.stColor || '#ffffff';
  if (panel === 'text') {
    /* tela de texto como no Instagram: fundo escuro desfocado, o texto aparece enquanto digita, ✓ em cima à direita,
       barra vertical de tamanho à esquerda, fontes e cores acima do teclado (a altura do teclado vem do bindStEdit) */
    const ff = (ST_FONTS.find((f) => f[0] === fonte) || ST_FONTS[0])[2];
    return `<div class="sed-ted" role="dialog" aria-label="Texto sobre a imagem">
      <button type="button" class="sed-tedok" data-action="stedit-text-ok" aria-label="Concluir">${SED_IC.ok}</button>
      <div class="sed-tam"><input type="range" id="stsize" min="16" max="56" step="1" value="${ui.stSize || 28}" aria-label="Tamanho do texto"></div>
      <textarea id="sttextin" class="sed-tedin" maxlength="80" rows="1" placeholder="Escreva…" autocomplete="off" aria-label="Texto" style="color:${cor};font-family:${ff};font-size:${ui.stSize || 28}px">${esc(ui.stText || '')}</textarea>
      <div class="sed-tedbar"><div class="sed-fontes">${ST_FONTS.map((f) => `<button type="button" data-action="stedit-font" data-f="${f[0]}" class="${fonte === f[0] ? 'on' : ''}" style="font-family:${f[2]}">${f[1]}</button>`).join('')}</div>
      <div class="sed-cores">${ST_CORES.map((c) => `<button type="button" data-action="stedit-color" data-c="${c}" class="${cor === c ? 'on' : ''}" style="background:${c}" aria-label="Cor do texto"></button>`).join('')}</div></div>
    </div>`;
  }
  if (panel === 'mention') {
    const sel = ui.stSel || [];
    const lista = ui.stPeople == null ? '<p class="sed-vazio">Carregando…</p>' : stPesHtml(ui.stPeople || [], sel) || '<p class="sed-vazio">Digite um nome para buscar.</p>';
    return `<div class="sed-folha" role="dialog" aria-label="Marcar pessoas"><div class="sed-alca"></div>
      <label class="sed-busca">${ic('search', 18)}<input id="stmin" placeholder="Pesquisar" autocomplete="off" value="${esc(ui.stMq || '')}"></label>
      <p class="sed-nota">As pessoas adicionadas aqui serão mencionadas no seu status.</p>
      <div class="sed-lista" id="stplist">${lista}</div><p class="sed-vazio" id="stnone" hidden>Ninguém encontrado.</p>
      <button type="button" class="sed-azul" data-action="stedit-mention-add" ${sel.length ? '' : 'disabled'}>Adicionar${sel.length ? ` (${sel.length})` : ''}</button></div>`;
  }
  if (panel === 'poll') {
    /* cartão como no Instagram: topo escuro "Pergunte…", opções "Sim" e "Não" já preenchidas e "Adicionar outra opção…" */
    const r = ui.stPollRasc || { q: '', ops: ['Sim', 'Não'] };
    const op = (v, i, add) => `<div class="sed-op${add ? ' sed-opadd' : ''}"><input class="sed-opin" maxlength="${ST_ENQ_OP}" autocomplete="off" aria-label="${add ? 'Adicionar outra opção' : 'Opção ' + (i + 1)}" placeholder="${add ? 'Adicionar outra opção…' : 'Opção ' + (i + 1)}" value="${esc(v)}"><span class="sed-cnt" hidden></span></div>`;
    return `<div class="sed-enq" role="dialog" aria-label="Enquete">
      <button type="button" class="sed-tedok" id="stpok" data-action="stedit-poll-ok" aria-label="Concluir" ${stEnqValida(r) ? '' : 'disabled'}>${SED_IC.ok}</button>
      <div class="sed-enqc"><div class="sed-enqtop"><textarea id="stpq" rows="1" maxlength="${ST_ENQ_Q}" placeholder="Pergunte… (opcional)" autocomplete="off" aria-label="Pergunta (opcional)">${esc(r.q)}</textarea><span class="sed-cnt" hidden></span></div>
      <div class="sed-enqops" id="stpops">${r.ops.map((v, i) => op(v, i)).join('')}${r.ops.length < ST_ENQ_MAX ? op('', r.ops.length, true) : ''}</div></div>
    </div>`;
  }
  return '';
}
/* posição, tamanho e giro de cada objeto do editor, em px a partir do centro do palco (o envio converte em fração: stAdesPedido) */
const ST_POS0 = () => ({ img: { x: 0, y: 0, s: 1, r: 0 }, text: { x: 0, y: -120, s: 1, r: 0 }, poll: { x: 0, y: 90, s: 1, r: 0 }, vez: { x: 0, y: 190, s: 1, r: 0 }, emo: { x: -90, y: -40, s: 1, r: 0 }, foto2: { x: 70, y: -20, s: 1, r: 0 }, tag: { x: 0, y: 150, s: 1, r: 0 }, sld: { x: 0, y: 40, s: 1, r: 0 }, cnt: { x: 0, y: -60, s: 1, r: 0 }, ask: { x: 0, y: -20, s: 1, r: 0 }, link: { x: 0, y: 200, s: 1, r: 0 } });
const stTf = (k) => { const p = (ui.stPos || {})[k] || { x: 0, y: 0, s: 1, r: 0 }; return `translate(-50%,-50%) translate(${p.x}px,${p.y}px) rotate(${p.r}deg) scale(${p.s})`; };
/* houve edição? (texto, legenda, marcação, enquete ou objeto movido). Sem edição, o voltar sai direto, sem perguntar */
/* PR 7a: adesivos para salvar no status: posição em fração do palco, tamanho, giro e ordem; e os ids de quem foi marcado
   (só para o aviso, sem nome sobre a imagem). Na foto minha vai também a posição da foto. */
function stAdesPedido(foto, post = false) {
  const pal = document.getElementById('sedPalco'), R = pal && pal.getBoundingClientRect(); if (!R || !R.width || !R.height) return null;
  const P = ui.stPos || ST_POS0();
  const fr = (k) => { const q = P[k] || { x: 0, y: 0, s: 1, r: 0 }; return { x: q.x / R.width, y: q.y / R.height, s: q.s, r: q.r }; };
  const items = [];
  if (foto) items.push({ k: 'img', ...fr('img') });
  else if (post) { const im = pal.querySelector('#sedCartao .sed-img'); items.push({ k: 'img', ...fr('img'), ...(im && im.offsetWidth ? { cw: im.offsetWidth, ch: im.offsetHeight } : {}) }); } /* post com foto: o cartão fica onde a pessoa deixou */
  if ((ui.stText || '').trim()) items.push({ k: 'text', ...fr('text'), t: ui.stText, c: ui.stColor || '#ffffff', f: ui.stFont || 'padrao', fs: ui.stSize || 28 });
  if (ui.stPoll) items.push({ k: 'poll', ...fr('poll'), q: ui.stPoll.q, ops: ui.stPoll.ops || [ui.stPoll.a, ui.stPoll.b] });
  if (ui.stRes) items.push({ k: 'res', ...fr('poll'), q: ui.stRes.q, ops: ui.stRes.ops, pct: ui.stRes.pct });
  if (ui.stNota) items.push({ k: 'nota', ...fr('poll'), id: ui.stNota.id });
  if (ui.sn && ui.sn.vez && ui.sharePost && ui.sharePost.foto) items.push({ k: 'vez', ...fr('vez') });
  items.push(...stFaseItens().map((x) => ({ ...x, ...fr(x.k) }))); /* caixinha e link: na posição em que a pessoa deixou */
  /* Fase 5: emoji solto, foto por cima (a chave chega no envio) e hashtag, todos arrastáveis */
  if (ui.stEmo) items.push({ k: 'emo', ...fr('emo'), e: ui.stEmo.e });
  if (ui.stFoto2 && foto) items.push({ k: 'foto', ...fr('foto2'), key: ui.stFoto2.key || '' });
  if (ui.stTag) items.push({ k: 'tag', ...fr('tag'), t: ui.stTag.t });
  /* Fase 6: deslizante de emoji e contagem regressiva */
  if (ui.stSld) items.push({ k: 'sld', ...fr('sld'), q: ui.stSld.q, e: ui.stSld.e });
  if (ui.stCnt) items.push({ k: 'cnt', ...fr('cnt'), t: ui.stCnt.t, at: ui.stCnt.at });
  { const o = ui.stOrd || {}, gk = { emo: 'emo', foto: 'foto2', tag: 'tag', sld: 'sld', cnt: 'cnt', ask: 'ask', link: 'link', vez: 'vez', text: 'text', poll: 'poll', res: 'poll', nota: 'poll' }; const z = (x) => (x.k === 'img' ? -1 : o[gk[x.k]] || 0); items.sort((a, b) => z(a) - z(b)); } /* a ordem de cima vai junto */
  const men = (ui.stMentions || []).map((n) => (ui.stMenId || {})[n]).filter(Boolean);
  const fotoMexeu = foto && ['x', 'y', 'r'].some((c) => Math.abs((P.img || {})[c] || 0) > 0.5) || foto && Math.abs(((P.img || {}).s || 1) - 1) > 0.01;
  if (!post && items.length === (foto ? 1 : 0) && !men.length && !fotoMexeu) return null;
  return { w: Math.round(R.width), h: Math.round(R.height), items, men };
}
function stEditado() {
  stSave(); const p0 = ST_POS0(), p = ui.stPos || p0;
  const mexeu = Object.keys(p0).some((k) => p[k] && ['x', 'y', 's', 'r'].some((c) => Math.abs((p[k][c] || 0) - p0[k][c]) > 0.5));
  return !!((ui.sn && ui.sn.fila && ui.sn.fila.itens.length > 1) || (ui.stText || '').trim() || (ui.stCap || '').trim() || (ui.stMentions || []).length || ui.stPoll || ui.stEmo || ui.stFoto2 || ui.stTag || ui.stSld || ui.stCnt || mexeu);
}
function modalStEdit() {
  const p = ui.sharePost; if (!p) return '';
  const sn = p.foto ? ui.sn : null; if (p.foto && (!sn || !sn.url)) return '';
  const img = sn ? sn.url : p.image ? thumbUrl(p.image) : '';
  const panel = ui.stPanel || '';
  const quem = p.author || 'UniRad';
  /* cartão: imagem inteira com o @autor embaixo; tocar mostra o cartão branco com cabeçalho e a mini descrição. Post sem foto: cartão branco com o texto */
  const desc = !img || !!ui.stDesc;
  const cab = `<div class="sed-cab">${p.official ? `<span class="avofc">${logo(28, 'sed' + p.id)}</span>` : avatar(quem, p.authorAvatar, 'sm')}<b>${esc(quem)}</b></div>`;
  const texto = String(p.text || '').replace(/\s+/g, ' ').trim();
  const mini = img && texto ? `<p class="sed-mini"><b>${esc(quem)}</b> ${esc(texto.slice(0, 90))}${texto.length > 90 ? '… <span>mais</span>' : ''}</p>` : '';
  const cartao = sn ? `<div class="sed-cartao sed-minha${sn.ar ? '' : ' sem-ar'}" id="sedCartao" data-g="img" style="transform:${stTf('img')};--ar:${sn.ar || 1}"><img class="sed-img" src="${img}" alt="Sua foto" draggable="false"></div>` : `<div class="sed-cartao${desc ? ' desc' : ''}${img ? '' : ' sotexto'}" id="sedCartao" data-g="img" style="transform:${stTf('img')}" data-action="stedit-desc" role="button" tabindex="0" aria-expanded="${desc}" aria-label="${img ? 'Imagem do post. Toque para ver a descrição' : 'Post'}">
    ${img && !ui.stDesc && !ui.stDicaVista ? '<span class="sed-dica" aria-hidden="true">Toque para ver mais</span>' : ''}${cab}${img ? `<img class="sed-img" src="${img}" alt="Imagem do post" draggable="false">` : `<div class="sed-txt">${esc(texto.slice(0, 220))}</div>`}${mini}<p class="sed-autor">@${esc(quem)}</p></div>`;
  const ff = (ST_FONTS.find((f) => f[0] === (ui.stFont || 'padrao')) || ST_FONTS[0])[2];
  /* adesivos. Marcar não vira adesivo: como no Instagram, a pessoa fica marcada só por dentro, sem nome sobre a imagem */
  /* adesivos: arrastar com um dedo, pinça e giro com dois (bindStGestos) */
  const ades = (ui.stText && panel !== 'text' ? `<p class="sed-ades sed-atxt" data-g="text" data-action="stedit-text" role="button" aria-label="Editar texto" style="font-size:${ui.stSize || 28}px;transform:${stTf('text')};color:${ui.stColor || '#fff'};font-family:${ff}">${esc(ui.stText)}</p>` : '')
    + (ui.stRes ? `<div class="sed-ades sed-aenq stenq stresul" data-g="poll" role="group" aria-label="${enqAria('Resultado da enquete', ui.stRes.q)}" style="transform:${stTf('poll')}">${enqQ(ui.stRes.q)}<div>${stResOps(ui.stRes)}</div></div>` : '')
    + (ui.stNota ? `<div class="sed-ades sed-anota" data-g="poll" role="group" aria-label="Avalie o ${esc(cvNome(ui.stNota.id))}" style="transform:${stTf('poll')}">${cvoteHtml(ui.stNota.id, ' st')}</div>` : '')
    + (ui.stPoll && panel !== 'poll' ? `<div class="sed-ades sed-aenq" data-g="poll" data-action="stedit-poll" role="button" aria-label="Editar enquete" style="transform:${stTf('poll')}">${enqQ(ui.stPoll.q)}<div>${(ui.stPoll.ops || [ui.stPoll.a, ui.stPoll.b]).map((o) => `<span>${esc(o)}</span>`).join('')}</div></div>` : '')
    + (ui.stFoto2 && sn ? `<div class="sed-ades sed-afoto" data-g="foto2" role="img" aria-label="Foto por cima" style="transform:${stTf('foto2')}"><img src="${ui.stFoto2.url}" alt="" draggable="false"></div>` : '')
    + (ui.stEmo ? `<div class="sed-ades sed-aemo" data-g="emo" role="img" aria-label="Emoji ${esc(ui.stEmo.e)}" style="transform:${stTf('emo')}">${emo(ui.stEmo.e)}</div>` : '')
    + (ui.stTag ? `<div class="sed-ades sed-atag" data-g="tag" role="img" aria-label="Hashtag ${esc(ui.stTag.t)}" style="transform:${stTf('tag')}">#${esc(ui.stTag.t)}</div>` : '')
    + (ui.stSld ? `<div class="sed-ades stsld prev" data-g="sld" role="img" aria-label="${enqAria('Deslizante', ui.stSld.q)}" style="transform:${stTf('sld')}">${stSldCorpo(ui.stSld, null)}</div>` : '')
    + (ui.stCnt ? `<div class="sed-ades stcnt prev" data-g="cnt" role="img" aria-label="Contagem: ${esc(ui.stCnt.t)}" style="transform:${stTf('cnt')}">${stCntCorpo(ui.stCnt)}</div>` : '');
  /* coluna da direita: só Texto, Figurinhas e Desenho; o resto fica na folha de Figurinhas (stFigOpcoes) */
  const ferr = `<div class="sed-ferr" role="group" aria-label="Ferramentas"><button type="button" data-action="stedit-text" aria-label="Texto">Aa</button><button type="button" data-action="sx-fig" aria-label="Figurinhas">${ic('fig', 22)}</button>${sn && !sn.fila && Store.mode === 'api' ? `<button type="button" class="sed-fx" data-action="sx-draw" aria-label="Desenhar">${ic('edit', 18)}</button>` : ''}</div>`;
  /* legenda confirmada: bolhinha clara lá embaixo à esquerda, no lugar do campo, logo acima da pílula (como no Instagram); tocar reabre a folha */
  const leg = (ui.stCap || '').trim();
  const bolha = leg && panel !== 'leg' ? `<button type="button" class="sed-legbol" data-action="stedit-leg" aria-label="Editar legenda">${ui.user ? avatar(ui.user.name, ui.user.avatar, 'sm') : ''}<span>${esc(leg)}</span></button>` : '';
  const legw = leg ? `<div class="sed-legw">${bolha}</div>` : '<div class="sed-legw"><button type="button" class="sed-leg sed-legbtn" data-action="stedit-leg">Adicione uma legenda…</button></div>';
  const enviar = `${ui.stEnviando ? '<span class="sed-envst" role="status">Enviando…</span>' : ''}<button type="button" class="sed-enviar${ui.stEnviando ? ' enviando' : ''}" data-action="stedit-send" aria-label="Compartilhar no seu status" ${ui.stEnviando ? 'disabled aria-busy="true"' : ''}>${sn ? SED_IC.seguir : SED_IC.enviar}</button>`;
  /* foto minha (como no Instagram): a legenda fica por cima da foto, no canto de baixo à esquerda; embaixo, uma linha só */
  const fila = sn && sn.fila, fit = fila && fila.itens[fila.i], falhas = fila ? fila.itens.filter((x) => x.err).length : 0;
  const filaH = fila ? `<span class="sed-fila" role="status">${fila.i + 1} de ${fila.itens.length}${fit.ok ? ' · publicada' : fit.err ? ' · não foi enviada' : ''}</span>` : '';
  const filaB = fila ? `<div class="sed-filab">${ui.stEnviando ? '<span class="sed-envst" role="status">Enviando…</span>' : ''}${fila.i < fila.itens.length - 1 ? `<button type="button" class="btn out sed-prox" data-action="sn-fila-prox" ${ui.stEnviando ? 'disabled' : ''}>Próxima</button>` : ''}<button type="button" class="btn sed-todas" data-action="sn-fila-pub" ${ui.stEnviando ? 'disabled aria-busy="true"' : ''}>${falhas ? 'Reenviar a que falhou' + (falhas > 1 ? ` (${falhas})` : '') : 'Publicar todas'}</button></div>` : '';
  const base = panel ? '' : fila ? `<div class="sed-legsobre">${legw}</div><div class="sed-baixo">${filaB}<div class="sed-base">${stFotoQuem(sn)}</div></div>` : sn ? `<div class="sed-legsobre">${legw}</div><div class="sed-baixo">${snTira(sn)}<div class="sed-base">${stFotoQuem(sn)}${enviar}</div></div>`
    : `<div class="sed-baixo">${legw}
    <div class="sed-base"><span class="sed-pilula">${ui.user ? avatar(ui.user.name, ui.user.avatar, 'sm') : ''}Seu status</span>${enviar}</div></div>`;
  return `<div class="overlay sed${panel ? ' com-painel' : ''}${panel === 'leg' ? ' legenda' : ''}${sn ? ' foto' + (sn.parts && sn.parts.length > 1 ? ' tira' : '') : ''}" id="sed" role="dialog" aria-label="Compartilhar no status">
    <div class="sed-fundo">${img ? `<img src="${img}" alt="">` : ''}</div>
    <div class="sed-palco" id="sedPalco">${cartao}${ades}${sn && sn.vez ? `<div class="sed-ades sed-avez" data-g="vez" role="group" aria-label="Sua vez: ${esc(sn.vez.q)}" style="transform:${stTf('vez')}">${vezPilula({ q: sn.vez.q, prev: true })}</div>` : ''}${sn ? sedExtras() : ''}<div class="sed-guias" aria-hidden="true"><i class="sed-gv"></i><i class="sed-gh"></i><i class="sed-gl"></i><i class="sed-gr"></i><i class="sed-gt"></i><i class="sed-gb"></i><i class="sed-ga"></i></div></div>
    <div class="sed-lixo" aria-hidden="true"><span>Arraste para excluir</span><b>${SED_IC.lixo}</b></div>
    <button type="button" class="sed-voltar" data-action="stedit-back" aria-label="Voltar">${SED_IC.voltar}</button>${ui.stVezBase && sn && !panel ? `<button type="button" class="sed-troca" data-action="sed-troca">${ic('foto', 14)}<span>Trocar foto</span></button><input type="file" id="sedTrocaIn" accept="image/*" hidden>` : ''}${panel ? '' : filaH}${ferr}${base}${sn ? '<input type="file" id="snFile" accept="image/*" multiple hidden><input type="file" id="sxFotoIn" accept="image/*" hidden>' : ''}${stPanelHtml(panel)}${vezAsk()}${stFaseDlg()}${ui.stSair ? `<div class="sed-aviso" data-action="stedit-sair-nao"><div class="sed-avbox" role="alertdialog" aria-modal="true" aria-labelledby="sedAvT" data-action="stedit-nada"><b id="sedAvT">Descartar edição?</b><p>Se voltar agora, você perderá sua edição.</p><button type="button" class="sed-avdesc" data-action="stedit-sair-sim">Descartar</button><button type="button" data-action="stedit-sair-nao">Continuar editando</button></div></div>` : ''}</div>`;
}
/* foto minha: uma linha só embaixo. Quem publica segue o modo "Atuando como UniRad" do app (liga com senha, só neste aparelho):
   ligado, a pílula mostra o logo e "Como UniRad" e a chave Anônimo some (a conta oficial nunca é anônima); desligado, a minha
   foto e "Seu status", com a chave Anônimo. Nenhuma das pílulas tem toque. */
function stFotoQuem(n) {
  if (atuOn()) return `<span class="sed-pilula sed-ofc" role="status"><span class="avofc">${logo(32, 'sedq')}</span><span class="sed-pnome">Como UniRad</span></span>`;
  return `<span class="sed-pilula">${ui.user ? avatar(ui.user.name, ui.user.avatar, 'sm') : ''}<span class="sed-pnome">Seu status</span></span>${n.semAnon ? '' : `<button type="button" class="sed-pilula sed-anon" data-action="stedit-anon" role="switch" aria-checked="${!!n.anon}"><span class="sed-pnome">Anônimo</span><i class="sed-sw${n.anon ? ' on' : ''}" aria-hidden="true"></i></button>`}`;
}
/* liga os campos do editor (só eventos do próprio app, nada dentro do HTML) */
/* linhas da folha Marcar (a lista inicial e o resultado da busca usam a mesma) */
const stPesHtml = (gente, sel) => gente.map((u) => `<button type="button" class="sed-pes${sel.includes(u.name) ? ' on' : ''}" data-action="stedit-mention-pick" data-id="${esc(u.id || '')}" data-name="${esc(u.name)}" aria-pressed="${sel.includes(u.name)}">${avatar(u.name, u.avatar, 'sm')}<span class="sed-pnome">${esc(u.name)}</span><span class="sed-ck" aria-hidden="true">${SED_IC.ok}</span></button>`).join('');
/* marcar ou desmarcar muda a caixinha e o botão na hora, sem redesenhar (a lista não volta para o topo) */
function stMarcaUi() {
  const sel = ui.stSel || [];
  document.querySelectorAll('#stplist .sed-pes').forEach((b) => { const on = sel.includes(b.dataset.name); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  const ad = document.querySelector('#sed .sed-azul[data-action="stedit-mention-add"]');
  if (ad) { ad.disabled = !sel.length; ad.textContent = 'Adicionar' + (sel.length ? ` (${sel.length})` : ''); }
}
const stDobra = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
let stBuscaT = 0, stBuscaN = 0;
/* Gestos do editor (tudo por eventos ligados aqui; nada dentro do HTML, por causa da regra de segurança):
   um dedo arrasta; dois dedos aumentam, diminuem e giram ao mesmo tempo. Enquanto mexe, somem as bolinhas e a parte de baixo
   e aparecem a lixeira e as linhas guia azul-claras (centro e bordas), com um "grude" leve perto delas. Soltar na lixeira
   exclui o adesivo; a imagem do post na lixeira fecha o editor e volta para a folha "Compartilhar". Tocar sem arrastar
   continua mostrando ou escondendo a descrição do cartão. */
/* imã suave: perto do centro ou da borda (8 px) o objeto para na linha azul e só solta quando o dedo passa de 12 px;
   no giro, perto de 0°, 90°, 180° e 270° (4°) ele para no ângulo reto e mostra a linha; passou de 4°, solta.
   Nada trava: dá sempre para deixar torto ou fora do centro. Ao encaixar, uma vibração curta onde o aparelho permite. */
const ST_GRUDE = 8, ST_SOLTA = 12, ST_GIRO = 4, ST_BORDA = 8, ST_LIXO_R = 52, ST_MOVE = 8;
/* ordem das figurinhas: a mais nova (ou a última tocada) fica por cima, no editor e no status publicado; a foto fica sempre embaixo */
function stOrdem(palco) {
  const o = ui.stOrd || (ui.stOrd = {}), ks = new Set();
  palco.querySelectorAll('[data-g]').forEach((e) => { const k = e.dataset.g; ks.add(k); if (k === 'img') return; if (!o[k]) o[k] = (ui.stZc = (ui.stZc || 0) + 1); e.style.zIndex = 10 + o[k]; });
  return ks;
}
function bindStGestos(ov) {
  const palco = document.getElementById('sedPalco'); if (!palco) return;
  stOrdem(palco);
  const dedos = new Map(); let g = null;
  const lixo = ov.querySelector('.sed-lixo');
  const pos = (k) => { ui.stPos = ui.stPos || ST_POS0(); return (ui.stPos[k] = ui.stPos[k] || { x: 0, y: 0, s: 1, r: 0 }); };
  const aplica = () => { g.el.style.transform = stTf(g.k); };
  const guia = (c, on) => { const e = palco.querySelector('.sed-' + c); if (e) e.classList.toggle('on', !!on); };
  const semGuias = () => ['gv', 'gh', 'gl', 'gr', 'gt', 'gb', 'ga'].forEach((c) => guia(c, false));
  const vibra = () => { try { if (navigator.vibrate) navigator.vibrate(10); } catch { /* aparelho sem vibração: ignora */ } };
  const noLixo = (x, y) => { const r = lixo.querySelector('b').getBoundingClientRect(); return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < ST_LIXO_R; };
  const dois = () => { const [a, b] = [...dedos.values()]; return { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; };
  /* o dedo só fica preso ao palco quando o gesto começa de verdade: num toque simples o clique ainda chega ao cartão */
  const prende = () => { for (const id of dedos.keys()) { try { palco.setPointerCapture(id); } catch { /* ok */ } } };
  const comeca = () => { const p = pos(g.k); g.p0 = { ...p }; g.tx = g.ty = null; g.tr = false; guia('ga', false); if (dedos.size >= 2) { g.duplo = dois(); } else { const d = dedos.get(g.id); g.x0 = d.x; g.y0 = d.y; } };
  /* um eixo do imã: linhas candidatas {nome: distância}; segura a linha atual até ST_SOLTA, pega uma nova abaixo de ST_GRUDE */
  const eixo = (atual, dist) => {
    if (atual && Math.abs(dist[atual]) <= ST_SOLTA) return atual;
    let melhor = null; for (const k in dist) if (Math.abs(dist[k]) < ST_GRUDE && (!melhor || Math.abs(dist[k]) < Math.abs(dist[melhor]))) melhor = k;
    if (melhor && melhor !== atual) vibra();
    return melhor;
  };
  const encaixa = () => {
    const p = pos(g.k); const r = g.el.getBoundingClientRect(), P = palco.getBoundingClientRect();
    const dx = { gv: r.left + r.width / 2 - (P.left + P.width / 2), gl: r.left - (P.left + ST_BORDA), gr: r.right - (P.right - ST_BORDA) };
    const dy = { gh: r.top + r.height / 2 - (P.top + P.height / 2), gt: r.top - (P.top + ST_BORDA), gb: r.bottom - (P.bottom - ST_BORDA) };
    g.tx = eixo(g.tx, dx); g.ty = eixo(g.ty, dy);
    if (g.tx) p.x -= dx[g.tx]; if (g.ty) p.y -= dy[g.ty];
    aplica(); ['gv', 'gl', 'gr'].forEach((c) => guia(c, g.tx === c)); ['gh', 'gt', 'gb'].forEach((c) => guia(c, g.ty === c));
  };
  /* giro: perto de um ângulo reto, para nele e mostra a linha azul passando pelo objeto, no mesmo ângulo */
  const encaixaGiro = () => {
    const p = pos(g.k); const n = ((p.r % 360) + 360) % 360, alvo = Math.round(n / 90) * 90, dif = n - alvo;
    const preso = Math.abs(dif) < ST_GIRO;
    if (preso) p.r -= dif;
    if (preso && !g.tr) vibra();
    g.tr = preso; g.alvo = alvo;
  };
  const linhaGiro = () => {
    const a = palco.querySelector('.sed-ga'); if (!a) return;
    a.classList.toggle('on', !!g.tr);
    if (g.tr) { const r = g.el.getBoundingClientRect(), P = palco.getBoundingClientRect(); a.style.left = (r.left + r.width / 2 - P.left) + 'px'; a.style.top = (r.top + r.height / 2 - P.top) + 'px'; a.style.transform = `translate(-50%,-50%) rotate(${g.alvo % 180}deg)`; }
  };
  /* tocar numa área vazia (fora da imagem, dos adesivos e dos botões) abre a tela de texto, como no Instagram */
  palco.addEventListener('click', (e) => {
    /* foto minha ocupa quase a tela toda: tocar nela (sem arrastar) também abre o texto */
    const naFoto = ui.stFoto && e.target.closest && e.target.closest('.sed-minha');
    if ((e.target !== palco && !naFoto) || ui.stPanel || ui.stSair || Date.now() - (ui.stArrastouEm || 0) < 250) return;
    stPanelSet('text'); setTimeout(() => { const i = document.getElementById('sttextin'); if (i) i.focus(); }, 50);
  });
  palco.addEventListener('pointerdown', (e) => {
    if (ui.stPanel) return;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!g) { const el = e.target.closest && e.target.closest('[data-g]'); if (!el || !palco.contains(el)) { dedos.delete(e.pointerId); return; } g = { el, k: el.dataset.g, id: e.pointerId, mexeu: false }; if (g.k !== 'img') { (ui.stOrd = ui.stOrd || {})[g.k] = (ui.stZc = (ui.stZc || 0) + 1); el.style.zIndex = 10 + ui.stOrd[g.k]; } }
    comeca();
  });
  palco.addEventListener('pointermove', (e) => {
    const d = dedos.get(e.pointerId); if (!d || !g) return;
    d.x = e.clientX; d.y = e.clientY; const p = pos(g.k);
    if (dedos.size >= 2 && g.duplo) {
      const n = dois(), o = g.duplo;
      p.s = g.k === 'poll' ? Math.min(ST_ENQ_SMAX, Math.max(ST_ENQ_SMIN, g.p0.s * n.d / o.d)) : Math.min(4, Math.max(0.3, g.p0.s * n.d / o.d)); p.r = g.p0.r + (n.a - o.a) * 180 / Math.PI;
      p.x = g.p0.x + n.mx - o.mx; p.y = g.p0.y + n.my - o.my;
      if (!g.mexeu) { g.mexeu = true; ov.classList.add('arrastando'); }
      prende(); encaixaGiro(); aplica(); encaixa(); linhaGiro(); return;
    }
    if (e.pointerId !== g.id) return;
    const dx = d.x - g.x0, dy = d.y - g.y0;
    if (!g.mexeu && Math.hypot(dx, dy) < ST_MOVE) return;
    if (!g.mexeu) { g.mexeu = true; ov.classList.add('arrastando'); prende(); }
    p.x = g.p0.x + dx; p.y = g.p0.y + dy; aplica(); encaixa();
    const sobre = noLixo(d.x, d.y); lixo.classList.toggle('on', sobre); g.el.classList.toggle('no-lixo', sobre);
  });
  const solta = (e) => {
    const d = dedos.get(e.pointerId); if (!d) return; dedos.delete(e.pointerId);
    if (!g) return;
    if (dedos.size === 1) { /* saiu um dos dois dedos: continua arrastando com o que ficou */ g.id = [...dedos.keys()][0]; g.duplo = null; comeca(); return; }
    if (dedos.size) return;
    const fim = g; g = null; semGuias();
    if (!fim.mexeu) return; /* foi um toque: o clique segue para "stedit-desc" */
    ui.stArrastouEm = Date.now();
    const apagar = e.type === 'pointerup' && lixo.classList.contains('on');
    ov.classList.remove('arrastando'); lixo.classList.remove('on'); fim.el.classList.remove('no-lixo');
    if (!apagar) return;
    if (ui.stVezBase && (fim.k === 'img' || fim.k === 'vez')) { toast(fim.k === 'img' ? 'Para usar outra imagem, toque em "Trocar foto".' : 'O "Sua vez" fica neste status.'); return render(); }
    if (fim.k === 'img') { if (ui.stRes) return closeModal(); { const f = ui.sn && ui.sn.fila; if (f && f.itens.length > 1) { URL.revokeObjectURL(f.itens[f.i].url); f.itens.splice(f.i, 1); return filaAbre(Math.min(f.i, f.itens.length - 1)); } } if (ui.stFoto) { snLimpa(); ui.modal = 'snew'; } else ui.modal = 'sharepost'; popSilently(); return render(); }
    if (fim.k === 'text') { ui.stText = ''; ui.stPos.text = ST_POS0().text; }
    if (fim.k === 'poll') { ui.stPoll = null; ui.stRes = null; ui.stNota = null; ui.stPos.poll = ST_POS0().poll; }
    if (fim.k === 'emo') { ui.stEmo = null; ui.stPos.emo = ST_POS0().emo; }
    if (fim.k === 'foto2') { stFoto2Tira(); ui.stPos.foto2 = ST_POS0().foto2; }
    if (fim.k === 'tag') { ui.stTag = null; ui.stPos.tag = ST_POS0().tag; }
    if (fim.k === 'sld') { ui.stSld = null; ui.stPos.sld = ST_POS0().sld; }
    if (ui.stOrd) delete ui.stOrd[fim.k];
    if (fim.k === 'link') { ui.stLink = null; ui.stPos.link = ST_POS0().link; }
    if (fim.k === 'ask') { ui.stAsk = null; ui.stPos.ask = ST_POS0().ask; }
    if (fim.k === 'vez' && ui.sn && ui.sn.vez) { ui.sn.vez = null; ui.stPos.vez = ST_POS0().vez; }
    if (fim.k === 'cnt') { ui.stCnt = null; ui.stPos.cnt = ST_POS0().cnt; }
    render();
  };
  palco.addEventListener('pointerup', solta); palco.addEventListener('pointercancel', solta);
}
/* teclado aberto: mede quanto da tela ele ocupa e guarda em --sed-tec. Com a legenda em foco, a área da imagem fica entre
   o alto da tela e a barra da legenda (acima do teclado) e diminui a imagem se for preciso, para nada ficar por baixo.
   Se o teclado for fechado pelo próprio aparelho, a legenda sai do modo de edição. */
function stTeclado() {
  const o = document.getElementById('sed'); if (!o) return;
  const v = window.visualViewport, tec = v ? Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)) : 0;
  o.style.setProperty('--sed-tec', tec + 'px');
  const palco = document.getElementById('sedPalco'), cartao = document.getElementById('sedCartao'); if (!palco) return;
  palco.style.scale = '';
  if (!o.classList.contains('legenda')) return;
  if (tec > 80) ui.stTecVisto = true; else if (ui.stTecVisto) { ui.stTecVisto = false; if (ui.stPanel === 'leg') stPanelSet(''); return; }
  if (cartao) { const P = palco.getBoundingClientRect(), C = cartao.getBoundingClientRect(); const k = Math.min(1, (P.height - 24) / C.height, (P.width - 24) / C.width); if (k < 1) palco.style.scale = String(Math.max(0.3, k)); }
}
/* deslizar para baixo numa janela do editor: ela acompanha o dedo; passou de 80 px, fecha (como o voltar) */
function stDeslizar(el) {
  let y0 = 0, x0 = 0, on = false, mov = false, id = null;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('input,textarea,button,.sed-lista')) return; y0 = e.clientY; x0 = e.clientX; on = true; mov = false; id = e.pointerId; });
  el.addEventListener('pointermove', (e) => {
    if (!on || e.pointerId !== id) return; const dy = e.clientY - y0, dx = e.clientX - x0;
    if (!mov && (dy < 12 || Math.abs(dx) > dy)) return;
    if (!mov) { mov = true; try { el.setPointerCapture(id); } catch { /* ok */ } }
    el.style.transition = 'none'; el.style.transform = `translateY(${Math.max(0, dy)}px)`;
  });
  const fim = (e) => {
    if (!on || e.pointerId !== id) return; on = false; if (!mov) return;
    const dy = e.clientY - y0;
    if (dy > 80 && ui.stPanel) return stPanelSet('');
    el.style.transition = 'transform .2s'; el.style.transform = '';
  };
  el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim);
}
/* o campo de texto cresce com o que foi escrito (várias linhas), sem barra de rolagem */
function stTextoAltura(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
function bindStEdit() {
  const ov = document.getElementById('sed'); if (!ov || ov.dataset.bound) return; ov.dataset.bound = '1';
  bindStGestos(ov);
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('input', fn); };
  on('stcapin', (e) => { ui.stCap = e.target.value; });
  on('sttextin', (e) => { ui.stText = e.target.value; stTextoAltura(e.target); });
  on('stsize', (e) => { ui.stSize = +e.target.value; const t = document.getElementById('sttextin'); if (t) { t.style.fontSize = ui.stSize + 'px'; stTextoAltura(t); } });
  const sz = document.getElementById('stsize'); if (sz) sz.addEventListener('change', () => { const t = document.getElementById('sttextin'); if (t) t.focus({ preventScroll: true }); });
  /* tocar nas fontes e cores não tira o foco do texto (o teclado não fecha) */
  ov.querySelectorAll('.sed-tedbar button').forEach((b) => { b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('pointerdown', (e) => e.preventDefault()); });
  const ti = document.getElementById('sttextin'); if (ti) stTextoAltura(ti);
  /* teclado: a altura dele vem da área visível da tela (stTeclado); fontes, cores, legenda e enquete ficam logo acima */
  if (window.visualViewport && !window.stTecLigado) { window.stTecLigado = true; window.visualViewport.addEventListener('resize', stTeclado); window.visualViewport.addEventListener('scroll', stTeclado); }
  stTeclado();
  /* foto minha em tela cheia: a proporção da foto (largura ÷ altura) decide o tamanho; fica guardada para não piscar ao redesenhar */
  const fm = ui.stFoto && ov.querySelector('.sed-minha'), fmi = fm && fm.querySelector('img');
  if (fmi) { const poe = () => { if (!fmi.naturalWidth || !ui.sn) return; ui.sn.ar = fmi.naturalWidth / fmi.naturalHeight; fm.style.setProperty('--ar', ui.sn.ar); fm.classList.remove('sem-ar'); }; if (fmi.complete) poe(); else fmi.addEventListener('load', poe); }
  /* foto minha: o + da colagem escolhe mais fotos da galeria (mesmas regras de antes) */
  const tf = document.getElementById('sedTrocaIn'); if (tf) tf.addEventListener('change', () => vezTroca(tf));
  const sf = document.getElementById('snFile'); if (sf && ui.stFoto) sf.addEventListener('change', () => snPick(sf));
  /* folha da legenda: contador perto do limite; a bolinha azul aparece quando há texto; "Concluído" do teclado confirma */
  const cap = document.getElementById('stcapin');
  if (cap) {
    cap.addEventListener('input', () => { stConta(cap); const b = document.getElementById('stlegok'); if (b) b.hidden = !cap.value.trim(); });
    cap.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); stSave(); stPanelSet(''); } });
    stConta(cap);
  }
  /* deslizar para baixo fecha a folha Marcar, a tela de texto e a da enquete, mantendo a edição (igual ao voltar) */
  ov.querySelectorAll('.sed-folha, .sed-ted, .sed-enq, .sed-legf').forEach(stDeslizar);
  /* enquete: contadores, ✓ só com pergunta e 2 opções, e "Adicionar outra opção…" vira opção ao digitar (até 4) */
  const pq = document.getElementById('stpq');
  if (pq) {
    const ok = () => { const b = document.getElementById('stpok'); if (b) b.disabled = !stEnqValida(stEnqLe()); };
    const liga = (inp) => inp.addEventListener('input', () => {
      stConta(inp); const box = inp.parentNode;
      if (box.classList.contains('sed-opadd') && inp.value) {
        box.classList.remove('sed-opadd'); const n = ov.querySelectorAll('.sed-opin').length; inp.placeholder = 'Opção ' + n; inp.setAttribute('aria-label', 'Opção ' + n);
        if (n < ST_ENQ_MAX) { const d = document.createElement('div'); d.className = 'sed-op sed-opadd'; d.innerHTML = `<input class="sed-opin" maxlength="${ST_ENQ_OP}" autocomplete="off" aria-label="Adicionar outra opção" placeholder="Adicionar outra opção…"><span class="sed-cnt" hidden></span>`; box.parentNode.appendChild(d); liga(d.querySelector('input')); }
      }
      ok();
    });
    pq.addEventListener('input', () => { stConta(pq); stTextoAltura(pq); ok(); }); stTextoAltura(pq);
    ov.querySelectorAll('.sed-opin').forEach(liga); ok();
  }
  /* busca de pessoas: filtra na hora, sem redesenhar (o teclado não fecha) */
  /* busca de pessoas: filtra na hora o que já está na tela; com 2 letras ou mais, 350 ms depois de parar de digitar,
     pergunta ao servidor, que procura em todas as contas (até 20), sem diferenciar maiúscula, minúscula ou acento */
  on('stmin', (e) => {
    ui.stMq = e.target.value; const q = stDobra(ui.stMq.trim()); let n = 0;
    const lst = document.getElementById('stplist');
    if (lst && lst.dataset.busca && q.length < 2) { lst.innerHTML = stPesHtml(ui.stPeople || [], ui.stSel || []); delete lst.dataset.busca; }
    ov.querySelectorAll('#stplist .sed-pes').forEach((b) => { const ok = !q || stDobra(b.dataset.name).includes(q); b.hidden = !ok; if (ok) n++; });
    const none = document.getElementById('stnone'); if (none) none.hidden = n > 0 || ui.stPeople == null || q.length >= 2;
    clearTimeout(stBuscaT); const vez = ++stBuscaN;
    if (q.length < 2) return;
    stBuscaT = setTimeout(async () => {
      let r; try { r = await Store.chatPeople(ui.stMq.trim()); } catch { return; }
      const l = document.getElementById('stplist'); if (vez !== stBuscaN || !l || ui.stPanel !== 'mention') return;
      /* os Sugeridos que combinam com a busca vêm primeiro (mesmo fora dos 20 do servidor); depois o resto, na ordem do servidor */
      const qq = stDobra(ui.stMq.trim()); const sugOk = (ui.stPeople || []).filter((u) => stDobra(u.name).includes(qq)); const ja = new Set(sugOk.map((u) => u.id));
      const gente = sugOk.concat((r.people || []).filter((u) => !ja.has(u.id))).slice(0, 20);
      l.innerHTML = stPesHtml(gente, ui.stSel || []); l.dataset.busca = '1';
      const nn = document.getElementById('stnone'); if (nn) nn.hidden = (r.people || []).length > 0;
    }, 350);
  });
  const mq = document.getElementById('stmin'); if (mq && mq.value) mq.dispatchEvent(new Event('input'));
}
function modalSharePost() {
  const p = ui.sharePost; if (!p) return '';
  const url = `${SITE}/s/${p.id}`;
  const txt = `UniRad: ${String(p.text || '').slice(0, 140)}${String(p.text || '').length > 140 ? '…' : ''}\n${url}`;
  return sheet('Compartilhar', `${Store.mode === 'api' ? `<button class="shrow" data-action="post-to-chat"><span class="shic">${ic('send', 20)}</span><span><b>Enviar no chat</b><small class="muted">Para um colega, em conversa privada</small></span></button>` : ''}${Store.mode === 'api' ? `<button class="shrow" data-action="post-to-status"><span class="shic">${ic('bolt', 20)}</span><span><b>Compartilhar no meu status</b><small class="muted">Fica 24 horas no seu status</small></span></button>` : ''}${!p.mine && Store.mode === 'api' ? `<button class="shrow" data-action="repost" data-id="${p.id}"><span class="shic gold">${ic('repeat', 20)}</span><span><b>${p.reposted ? 'Compartilhado no UniRad' : 'Compartilhar no UniRad'}</b><small class="muted">${p.reposted ? 'Toque para desfazer' : 'Aparece no feed de quem segue você'}</small></span></button>` : ''}
    ${p.pub ? `<button class="shrow" data-action="share-out" data-id="${p.id}"><span class="shic">${ic('out', 20)}</span><span><b>Stories e outras redes</b><small class="muted">Instagram, WhatsApp, X… com imagem e link</small></span></button>
    <a class="shrow" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(txt)}" data-action="close-modal"><span class="shic">${ic('share', 20)}</span><span><b>Enviar por WhatsApp</b></span></a>
    <button class="shrow" data-action="copy-link" data-url="${esc(url)}"><span class="shic">${ic('copy', 20)}</span><span><b>Copiar link da publicação</b><small class="muted">Abre a publicação, mesmo para quem não tem conta</small></span></button>` : ''}`);
}
/* ---------- compartilhar fora do UniRad: imagem vertical (Stories) + link ----------
   O servidor confere de novo se a publicação pode sair (aberta, não anônima, sem perfil privado, sem comunidade, sem bloqueio)
   e só então a imagem é feita, com o texto, o nome e a foto que ele devolve. */
function modalShareOut() {
  const s = ui.shareOut; if (!s) return '';
  const body = s.err ? `<p class="muted">${esc(s.err)}</p>`
    : !s.src ? '<p class="muted center" style="padding:40px 0" role="status">Gerando imagem…</p>'
    : `<img class="soimg" src="${s.src}" alt="${s.alt || 'Imagem da publicação para compartilhar'}">
      ${s.copied ? `<p class="sotip ok">${ic('check', 16)}<span><b>Link copiado!</b> No Instagram, toque no adesivo, escolha <b>Link</b> e cole.</span></p>`
        : `<p class="sotip">${ic('bolt', 16)}<span>No Instagram, toque no adesivo, escolha <b>Link</b> e cole o link ${s.outro || 'do post'}.</span></p>`}
      ${s.wa ? `<a class="btn big wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(s.wa)}">${ic('share', 20)} Enviar no WhatsApp</a>` : ''}
      ${s.feed ? `<button class="btn big out" data-action="so-feed">${ic('edit', 20)} Publicar no feed</button>` : ''}
      ${s.st ? `<button class="btn big out" data-action="so-status"${s.stBusy ? ' disabled' : ''}>${ic('plus', 20)} ${s.stBusy ? 'Abrindo…' : 'Publicar como status'}</button>` : ''}
      ${s.copyFail ? `<button class="btn big socopy" data-action="copy-link" data-url="${esc(s.url)}">${ic('copy', 20)} Copiar link</button>` : ''}
      ${s.canFiles ? `<button class="btn big ${s.copyFail ? 'out' : ''}" data-action="so-share">${ic('out', 20)} Compartilhar</button>` : ''}
      <div class="row gap8"><a class="btn ${s.canFiles || s.copyFail ? 'out' : ''}" href="${s.src}" download="${s.arq || 'unirad-publicacao.png'}" data-action="so-dl">${ic('download', 18)} Baixar imagem</a>${s.copyFail ? '' : `<button class="btn out" data-action="copy-link" data-url="${esc(s.url)}">${ic('copy', 18)} Copiar link</button>`}</div>`;
  return sheet('Compartilhar', `<div class="sobox">${body}</div>`);
}
const loadImgSoft = (src) => new Promise((res) => { if (!src) return res(null); const im = new Image(); const t = setTimeout(() => res(null), 8000); im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); }; im.src = src; });
function wrapLines(x, text, maxW) {
  const out = [];
  for (const para of String(text).replace(/\r/g, '').split('\n')) {
    if (!para.trim()) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    let line = '';
    for (let w of para.split(/\s+/).filter(Boolean)) {
      while (x.measureText(w).width > maxW) { let k = w.length - 1; while (k > 1 && x.measureText(w.slice(0, k)).width > maxW) k--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, k)); w = w.slice(k); }
      const t = line ? line + ' ' + w : w;
      if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    if (line) out.push(line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}
function rrect(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
async function storyImage(d, dark) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const C = dark ? { top: '#0b1f3a', bot: '#05080f', card: '#161e2f', text: '#e6ebf5', muted: '#93a1bb', link: '#7aadff', line: '#27324a' }
    : { top: '#0b1f3a', bot: '#1f6feb', card: '#ffffff', text: '#14213a', muted: '#5f6b80', link: '#1f6feb', line: '#e3e8f0' };
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const emb = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false }));
  const [em, av, ph] = await Promise.all([loadImgSoft(emb), d.avatar ? loadImgSoft(`/s/${d.id}/autor`) : null, d.image ? loadImgSoft(`/s/${d.id}/foto`) : null]);
  /* fundo azul da marca */
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.top); g.addColorStop(1, C.bot); x.fillStyle = g; x.fillRect(0, 0, W, H);
  /* topo: emblema + UniRad (fora da faixa que o Instagram cobre) */
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 310, 84, 0, Math.PI * 2); x.fill();
  if (em) x.drawImage(em, W / 2 - 80, 310 - 80, 160, 160);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = '800 76px UniBrand, Georgia, serif'; x.fillText('UniRad', W / 2, 476);
  /* cartão */
  const CX = 72, CW = W - 144, P = 60, IW = CW - 2 * P;
  x.textAlign = 'left'; x.font = `400 46px ${SANS}`;
  /* o cartão cabe sempre entre o título e o rodapé (530 a 1560): o texto corta e a foto encolhe se precisar */
  const LH = 64, all = wrapLines(x, d.text, IW), TOP = 530, BOT = 1560, pollH = d.poll ? 84 : 0;
  const avail = BOT - TOP - (2 * P + 112 + 44);
  let maxL = Math.floor((avail - pollH) / LH); if (ph) maxL = Math.min(4, maxL);
  const cut = all.length > maxL; if (cut) maxL -= 1;
  let lines = all.slice(0, maxL);
  if (cut) { let l = lines[lines.length - 1]; while (l && x.measureText(l + '…').width > IW) l = l.slice(0, -1); lines[lines.length - 1] = l.replace(/\s+$/, '') + '…'; }
  const phH = ph ? Math.max(200, Math.min(Math.round(IW * ph.height / ph.width), avail - pollH - (lines.length + (cut ? 1 : 0)) * LH - 36)) : 0;
  const ch = P + 112 + 44 + lines.length * LH + (cut ? LH : 0) + (d.poll ? 84 : 0) + (ph ? 36 + phH : 0) + P;
  const CY = Math.max(TOP, Math.round(TOP + (BOT - TOP - ch) / 2));
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 14; rrect(x, CX, CY, CW, ch, 44); x.fillStyle = C.card; x.fill(); x.restore();
  /* autor */
  const ax = CX + P, ay = CY + P;
  x.save(); x.beginPath(); x.arc(ax + 56, ay + 56, 56, 0, Math.PI * 2); x.clip();
  if (d.official && em) { x.fillStyle = '#fff'; x.fillRect(ax, ay, 112, 112); x.drawImage(em, ax + 6, ay + 6, 100, 100); }
  else if (av) { const s = Math.min(av.width, av.height); x.drawImage(av, (av.width - s) / 2, (av.height - s) / 2, s, s, ax, ay, 112, 112); }
  else { x.fillStyle = ['#16407a', '#5b3bb0', '#0f6e7a', '#1f7a45', '#7a2a74', '#a35a0a'][hue(d.author)]; x.fillRect(ax, ay, 112, 112); x.fillStyle = '#fff'; x.font = `700 44px ${SANS}`; x.textAlign = 'center'; x.fillText(initials(d.author), ax + 56, ay + 72); x.textAlign = 'left'; }
  x.restore();
  x.fillStyle = C.text; x.font = `700 44px ${SANS}`;
  let nm = d.author; while (nm.length > 3 && x.measureText(nm).width > IW - 200) nm = nm.slice(0, -2);
  if (nm !== d.author) nm = nm.replace(/\s+$/, '') + '…';
  x.fillText(nm, ax + 140, ay + 50);
  const nw = x.measureText(nm).width;
  if (d.official || d.verified) { const bx = ax + 140 + nw + 30, by = ay + 36; x.fillStyle = d.official || d.verde ? '#1fa85a' : '#1f6feb'; /* selo verde: igual ao da conta oficial */ x.beginPath(); x.arc(bx, by, 20, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 6; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(bx - 9, by + 1); x.lineTo(bx - 2, by + 8); x.lineTo(bx + 10, by - 7); x.stroke(); }
  x.fillStyle = C.muted; x.font = `400 34px ${SANS}`; x.fillText(d.official ? 'Publicação oficial' : 'Publicou no UniRad', ax + 140, ay + 100);
  /* texto */
  let y = ay + 112 + 44 + 46;
  x.fillStyle = C.text; x.font = `400 46px ${SANS}`;
  for (const l of lines) { x.fillText(l, ax, y); y += LH; }
  if (cut) { x.fillStyle = C.link; x.font = `600 40px ${SANS}`; x.fillText('Continue lendo no UniRad', ax, y); y += LH; }
  if (d.poll) { const py = y - 30; rrect(x, ax, py, 520, 66, 33); x.fillStyle = dark ? '#1f2a42' : '#eef2f8'; x.fill(); x.fillStyle = C.link; x.font = `600 34px ${SANS}`; x.fillText('Enquete: vote no UniRad', ax + 32, py + 45); y += 84; }
  if (ph) { const py = y - 46 + 36; x.save(); rrect(x, ax, py, IW, phH, 28); x.clip(); const r = Math.max(IW / ph.width, phH / ph.height), sw = IW / r, sh = phH / r; x.drawImage(ph, (ph.width - sw) / 2, (ph.height - sh) / 2, sw, sh, ax, py, IW, phH); x.restore(); }
  /* rodapé: endereço */
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.82)'; x.font = `400 36px ${SANS}`; x.fillText('Veja e participe em', W / 2, 1610);
  x.fillStyle = '#fff'; x.font = `800 60px ${SANS}`; x.fillText('unirad.app.br', W / 2, 1684);
  x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1714, 120, 8);
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
/* copia o link /s/ID no próprio toque (o navegador só deixa copiar logo depois de um toque) e avisa por 5 s;
   sem permissão para copiar, a folha mostra "Copiar link" em destaque */
const SO_TIP = 'Link copiado! No Instagram, toque no adesivo, escolha Link e cole.';
function soCopy(s) {
  const done = (ok) => { s.copied = ok; s.copyFail = !ok; if (ok) soNote(SO_TIP); if (ui.shareOut === s && ui.modal === 'shareout') render(); };
  try { if (!navigator.clipboard || !navigator.clipboard.writeText) return done(false); navigator.clipboard.writeText(s.url).then(() => done(true), () => done(false)); } catch { done(false); }
}
function soNote(msg) {
  let n = document.getElementById('sonote');
  if (!n) { n = document.createElement('div'); n.id = 'sonote'; n.setAttribute('role', 'status'); n.setAttribute('aria-live', 'polite'); document.body.appendChild(n); }
  n.innerHTML = `${ic('check', 20)}<span>${esc(msg)}</span>`; n.className = ''; void n.offsetWidth; n.className = 'show';
  clearTimeout(soNote.h); soNote.h = setTimeout(() => { n.className = ''; }, 5000);
}
async function openShareOut(id, swap) {
  const p = findPost((x) => x.id === id);
  ui.shareOut = { id, url: `${SITE}/s/${id}` };
  if (p && p.pub && !p.anon) soCopy(ui.shareOut); /* privacidade: só post público e não anônimo (o servidor confere de novo) */
  if (swap) { ui.modal = 'shareout'; render(); } else openOver('shareout'); /* vindo da folha "Compartilhar": troca no lugar dela */
  const s = ui.shareOut;
  try {
    const r = await Store.pubPost(id);
    const blob = await storyImage(r.post, document.documentElement.dataset.theme === 'dark');
    if (!blob) throw new Error('Não deu para gerar a imagem neste aparelho.');
    s.file = new File([blob], 'unirad-publicacao.png', { type: 'image/png' });
    s.src = URL.createObjectURL(blob);
    try { s.canFiles = !!(navigator.canShare && navigator.canShare({ files: [s.file] })); } catch { s.canFiles = false; }
  } catch (e) { s.err = e.message || 'Esta publicação não pode ser compartilhada.'; }
  if (ui.shareOut === s && ui.modal === 'shareout') render();
}
/* Mural: cartão 9:16 só com números e o nome do local ou da empresa (nada de quem relatou) */
async function muralImage(d, dark) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const C = dark ? { top: '#0b1f3a', bot: '#05080f', card: '#161e2f', text: '#e6ebf5', muted: '#93a1bb', red: '#ff7b72', line: '#27324a' }
    : { top: '#0b1f3a', bot: '#1f6feb', card: '#ffffff', text: '#14213a', muted: '#5f6b80', red: '#c62828', line: '#e3e8f0' };
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const em = await loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false })));
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.top); g.addColorStop(1, C.bot); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 310, 84, 0, Math.PI * 2); x.fill();
  if (em) x.drawImage(em, W / 2 - 80, 230, 160, 160);
  x.textAlign = 'center'; x.font = '800 76px UniBrand, Georgia, serif'; x.fillText('UniRad', W / 2, 476);
  const CX = 72, CW = W - 144, P = 64, IW = CW - 2 * P;
  x.font = `800 58px ${SANS}`; const nm = wrapLines(x, d.name, IW).slice(0, 3);
  const tipos = (d.delays.tipos || []).slice(0, 5);
  const ch = P + 44 + 30 + nm.length * 72 + 40 + 150 + (d.delays.avgDays ? 70 : 0) + 30 + tipos.length * 66 + 40 + 80 + P;
  const CY = Math.max(540, Math.round(540 + (1560 - 540 - ch) / 2));
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 14; rrect(x, CX, CY, CW, ch, 44); x.fillStyle = C.card; x.fill(); x.restore();
  let y = CY + P + 34; x.textAlign = 'left';
  x.fillStyle = C.muted; x.font = `600 36px ${SANS}`; x.fillText(d.kind === 'empresa' ? 'MURAL DE ATRASOS · EMPRESA' : 'MURAL DE ATRASOS · LOCAL', CX + P, y); y += 30;
  x.fillStyle = C.text; x.font = `800 58px ${SANS}`; for (const l of nm) { y += 72; x.fillText(l, CX + P, y); }
  y += 40 + 120; x.fillStyle = C.red; x.font = `800 130px ${SANS}`; x.fillText(String(d.delays.total), CX + P, y);
  const tw = x.measureText(String(d.delays.total)).width; x.font = `600 48px ${SANS}`; x.fillText(d.delays.total === 1 ? ' relato' : ' relatos', CX + P + tw, y); y += 30;
  if (d.delays.avgDays) { y += 60; x.fillStyle = C.text; x.font = `400 42px ${SANS}`; x.fillText(`Atraso médio de salário: ${d.delays.avgDays} dias`, CX + P, y); }
  y += 30;
  for (const t of tipos) { y += 66; x.strokeStyle = C.line; x.lineWidth = 2; x.beginPath(); x.moveTo(CX + P, y - 48); x.lineTo(CX + CW - P, y - 48); x.stroke(); x.fillStyle = C.text; x.font = `400 38px ${SANS}`; let tt = t.type; while (x.measureText(tt).width > IW - 120) tt = tt.slice(0, -2); x.fillText(tt === t.type ? tt : tt + '…', CX + P, y); x.textAlign = 'right'; x.font = `700 40px ${SANS}`; x.fillText(String(t.n), CX + CW - P, y); x.textAlign = 'left'; }
  y += 40; x.fillStyle = C.muted; x.font = `400 30px ${SANS}`; for (const l of wrapLines(x, MURAL_AVISO, IW).slice(0, 2)) { y += 40; x.fillText(l, CX + P, y); }
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.82)'; x.font = `400 36px ${SANS}`; x.fillText('Veja e relate em', W / 2, 1610);
  x.fillStyle = '#fff'; x.font = `800 60px ${SANS}`; x.fillText('unirad.app.br', W / 2, 1684);
  x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1714, 120, 8);
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
async function openMuralShare(kind, id) {
  const url = `${SITE}/?go=${kind === 'empresa' ? 'empresa' : 'local'}:${id}`;
  ui.shareOut = { id, url, alt: 'Imagem com os números do mural para compartilhar', outro: 'do mural', arq: 'unirad-mural.png', st: true, wa: `${MURAL_CHAMADA}. Veja os números no mural de atrasos do UniRad: ${url}` };
  soCopy(ui.shareOut);
  openOver('shareout');
  const s = ui.shareOut;
  try {
    const d = await Store.muralDe(kind, id);
    if (!d.delays) throw new Error('Os números aparecem quando 2 pessoas diferentes relatarem.');
    const blob = await muralImage(d, document.documentElement.dataset.theme === 'dark');
    if (!blob) throw new Error('Não deu para gerar a imagem neste aparelho.');
    s.blob = blob; s.file = new File([blob], 'unirad-mural.png', { type: 'image/png' });
    s.src = URL.createObjectURL(blob);
    try { s.canFiles = !!(navigator.canShare && navigator.canShare({ files: [s.file] })); } catch { s.canFiles = false; }
  } catch (e) { s.err = e.message || 'Não deu para compartilhar agora.'; }
  if (ui.shareOut === s && ui.modal === 'shareout') render();
}
/* Mural inteiro: cartão 9:16 só com números da região (relatos, atraso médio, profissionais unidos) e a chamada para relatar.
   Nunca mostra local nem nada de quem relatou. */
const MURAL_CHAMADA = 'Seu pagamento atrasou? Relate sem se expor';
async function muralGeralImage(d, dark) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const C = dark ? { top: '#0b1f3a', bot: '#05080f', card: '#161e2f', text: '#e6ebf5', muted: '#93a1bb', red: '#ff7b72', amber: '#f5b301', line: '#27324a' }
    : { top: '#0b1f3a', bot: '#1f6feb', card: '#ffffff', text: '#14213a', muted: '#5f6b80', red: '#c62828', amber: '#a86b00', line: '#e3e8f0' };
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const em = await loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false })));
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.top); g.addColorStop(1, C.bot); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 250, 84, 0, Math.PI * 2); x.fill();
  if (em) x.drawImage(em, W / 2 - 80, 170, 160, 160);
  x.textAlign = 'center'; x.font = '800 76px UniBrand, Georgia, serif'; x.fillText('UniRad', W / 2, 416);
  /* chamada grande */
  x.font = `800 74px ${SANS}`; const ch = wrapLines(x, MURAL_CHAMADA, W - 160).slice(0, 3);
  let y = 470; for (const l of ch) { y += 88; x.fillText(l, W / 2, y); }
  const CX = 72, CW = W - 144, P = 64;
  const linhas = [[String(d.total), d.total === 1 ? 'relato de atraso' : 'relatos de atraso', C.red], [d.avgDays ? `${d.avgDays} dias` : '—', 'atraso médio', C.amber], [Number(d.members || 0).toLocaleString('pt-BR'), 'profissionais unidos', C.text]];
  const CY = y + 70, chh = P + 50 + linhas.length * 190 + P - 40;
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 14; rrect(x, CX, CY, CW, chh, 44); x.fillStyle = C.card; x.fill(); x.restore();
  x.textAlign = 'left'; y = CY + P + 30;
  x.fillStyle = C.muted; x.font = `600 36px ${SANS}`; let rg = `MURAL DE ATRASOS · ${String(d.regiao || '').toUpperCase()}`; while (x.measureText(rg).width > CW - 2 * P && rg.length > 20) rg = rg.slice(0, -2); x.fillText(rg, CX + P, y);
  linhas.forEach(([n, l, cor], i) => {
    if (i) { x.strokeStyle = C.line; x.lineWidth = 2; x.beginPath(); x.moveTo(CX + P, y + 40); x.lineTo(CX + CW - P, y + 40); x.stroke(); }
    y += 150; x.fillStyle = cor; x.font = `800 110px ${SANS}`; x.fillText(n, CX + P, y);
    const tw = x.measureText(n).width; x.fillStyle = C.text; x.font = `500 40px ${SANS}`; let tt = l; while (x.measureText(tt).width > CW - 2 * P - tw - 24 && tt.length > 8) tt = tt.slice(0, -2); x.fillText(tt === l ? tt : tt + '…', CX + P + tw + 24, y); y += 40;
  });
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.82)'; x.font = `400 36px ${SANS}`; x.fillText('Seu relato é anônimo. Veja e relate em', W / 2, 1640);
  x.fillStyle = '#fff'; x.font = `800 60px ${SANS}`; x.fillText('unirad.app.br', W / 2, 1714);
  x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1744, 120, 8);
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
async function openMuralGeralShare() {
  const url = `${SITE}/?go=mural`;
  ui.shareOut = { id: 'mural', url, alt: 'Imagem com os números do mural de atrasos para compartilhar', outro: 'do mural', arq: 'unirad-mural.png', wa: `${MURAL_CHAMADA} no mural de atrasos do UniRad: ${url}`, st: Store.mode === 'api' };
  soCopy(ui.shareOut);
  openOver('shareout');
  const s = ui.shareOut;
  try {
    const v = ui.view === 'seguindo' ? 'mine' : ui.view;
    const st = ui.tab === 'atrasos' && ui.stats ? ui.stats : await Store.stats(scopeOf(v));
    const blob = await muralGeralImage({ regiao: viewName(v), total: st.delays ? st.delays.total : 0, avgDays: st.delays ? st.delays.avgDays : 0, members: st.members }, document.documentElement.dataset.theme === 'dark');
    if (!blob) throw new Error('Não deu para gerar a imagem neste aparelho.');
    s.blob = blob; s.file = new File([blob], 'unirad-mural.png', { type: 'image/png' });
    s.src = URL.createObjectURL(blob);
    try { s.canFiles = !!(navigator.canShare && navigator.canShare({ files: [s.file] })); } catch { s.canFiles = false; }
  } catch (e) { s.err = e.message || 'Não deu para compartilhar agora.'; }
  if (ui.shareOut === s && ui.modal === 'shareout') render();
}
/* ===== Seu 2026 no UniRad: convite no Início e cartão 9:16 com os números da própria pessoa =====
   Só aparece para quem teve atividade com o próprio nome em 2026 (nada anônimo entra). O resultado fica guardado no
   aparelho por 1 dia (não repete a leitura). Fechar o convite: ele não volta mais neste aparelho. Só no celular. */
const RETRO_X = 'unirad_retro2026_x', RETRO_DE = Date.UTC(2026, 11, 1) + 4 * 3600e3, RETRO_ATE = Date.UTC(2027, 1, 1) + 4 * 3600e3;
const retroKey = () => 'unirad_retro2026_' + (ui.user ? ui.user.id : '');
function retroGuardado() { try { const c = JSON.parse(localStorage.getItem(retroKey()) || 'null'); return c && c.d && Date.now() - c.em < 86400000 ? c.d : null; } catch { return null; } }
async function retroBusca() {
  const c = retroGuardado(); if (c) return c;
  const d = await Store.retro(); lsSet(retroKey(), JSON.stringify({ em: Date.now(), d })); return d;
}
function retroConvite() {
  if (Store.mode !== 'api' || !ui.user || wide() || atuOn() || lsN(RETRO_X)) return '';
  const t = Date.now(); if (t < RETRO_DE || t >= RETRO_ATE) return '';
  const d = retroGuardado();
  if (!d) { if (!ui.retroBusca) { ui.retroBusca = true; retroBusca().then((x) => { if (x && x.ativo && ui.tab === 'inicio') render(); }).catch(() => {}); } return ''; }
  if (!d.ativo) return '';
  return `<section class="retroinv" aria-label="Seu 2026 no UniRad"><span class="rie" aria-hidden="true">✨</span><span class="rit"><b>Seu 2026 no UniRad</b><small>Seus números do ano estão prontos</small></span><button type="button" class="rigo" data-action="retro-open">Ver</button><button type="button" class="rix" data-action="retro-x" aria-label="Fechar convite">${ic('x', 14)}</button></section>`;
}
const RETRO_ITENS = [['raiosRecebidos', '⚡', 'raios recebidos'], ['raiosDados', '⚡', 'raios que você deu'], ['posts', '📝', 'publicações'], ['seguidores', '👥', 'novos seguidores'], ['comentarios', '💬', 'comentários'], ['conquistas', '🏅', 'conquistas']];
const retroAlt = (d) => `Seu 2026 no UniRad: ${RETRO_ITENS.map(([k, , l]) => `${d[k] | 0} ${l}`).join(', ')}.`;
async function retroImage(d) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); if (!x) return null;
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"';
  const g = x.createLinearGradient(0, 0, W * 0.6, H); g.addColorStop(0, '#0b1f3a'); g.addColorStop(0.5, '#1f3a8a'); g.addColorStop(1, '#6d28d9');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.85)'; x.font = `700 42px ${SANS}, ${EMO}`; x.fillText('⚡ UniRad', 90, 180);
  x.fillStyle = '#fff'; x.font = `900 116px ${SANS}`; x.fillText('Seu 2026', 90, 350); x.fillText('no UniRad', 90, 478);
  x.font = `600 46px ${SANS}`; x.fillStyle = 'rgba(255,255,255,.9)';
  let nome = String(d.nome || ''); while (nome.length > 3 && x.measureText(nome).width > W - 180) nome = nome.slice(0, -2).trimEnd() + '…';
  x.fillText(nome, 90, 566);
  const TW = (W - 180 - 30) / 2, TH = 290;
  RETRO_ITENS.forEach(([k, e, l], i) => {
    const tx = 90 + (i % 2) * (TW + 30), ty = 650 + Math.floor(i / 2) * (TH + 30);
    x.fillStyle = 'rgba(255,255,255,.13)'; x.beginPath(); if (x.roundRect) x.roundRect(tx, ty, TW, TH, 36); else x.rect(tx, ty, TW, TH); x.fill();
    x.fillStyle = '#fff'; x.font = `800 112px ${SANS}`; x.fillText(Number(d[k] | 0).toLocaleString('pt-BR'), tx + 40, ty + 150);
    x.font = `500 36px ${SANS}, ${EMO}`; x.fillStyle = 'rgba(255,255,255,.92)'; x.fillText(`${e} ${l}`, tx + 40, ty + 225);
  });
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.8)'; x.font = `400 34px ${SANS}`; x.fillText('Só entra o que você fez com seu nome. Nada anônimo.', W / 2, 1664);
  x.fillStyle = '#fff'; x.font = `800 60px ${SANS}`; x.fillText('unirad.app.br', W / 2, 1770);
  x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1800, 120, 8);
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/jpeg', 0.9)); /* JPEG: cabe no limite de envio de foto do status */
}
async function openRetro() {
  ui.shareOut = { id: 'retro', retro: true, semAnon: true, url: SITE, alt: 'Seu 2026 no UniRad', outro: 'do UniRad', arq: 'unirad-2026.jpg', st: Store.mode === 'api' };
  openOver('retro');
  const s = ui.shareOut;
  try {
    const d = await retroBusca();
    if (!d || !d.ativo) throw new Error('Seus números aparecem quando você tiver atividade com o seu nome em 2026.');
    const blob = await retroImage(d); if (!blob) throw new Error('Não deu para gerar a imagem neste aparelho.');
    s.d = d; s.alt = retroAlt(d); s.blob = blob; s.file = new File([blob], 'unirad-2026.jpg', { type: 'image/jpeg' }); s.src = URL.createObjectURL(blob);
    try { s.canFiles = !!(navigator.canShare && navigator.canShare({ files: [s.file] })); } catch { s.canFiles = false; }
  } catch (e) { s.err = e.message || 'Não deu para abrir agora.'; }
  if (ui.shareOut === s && ui.modal === 'retro') render();
}
function modalRetro() {
  const s = ui.shareOut; if (!s || !s.retro) return '';
  const body = s.err ? `<p class="muted">${esc(s.err)}</p>`
    : !s.src ? '<p class="muted center" style="padding:40px 0" role="status">Montando seu cartão…</p>'
    : `<img class="soimg retroimg" src="${s.src}" alt="${esc(s.alt)}">
      ${s.st ? `<button class="btn big" data-action="so-status"${s.stBusy ? ' disabled' : ''}>${ic('plus', 20)} ${s.stBusy ? 'Abrindo…' : 'Publicar como status'}</button>` : ''}
      <button class="btn big out" data-action="retro-share">${ic('out', 20)} Compartilhar</button>
      <p class="muted small center retronota">Só entra o que você fez com seu nome. Nada anônimo.</p>`;
  return sheet('Seu 2026 no UniRad', `<div class="sobox">${body}</div>`);
}
/* abre "Relatar atraso" (do mural, de um local ou do convite do Início) */
async function abreRelato() {
  ui.dsel = {}; ui.dy = new Date().getFullYear();
  ui.mo = Store.mode === 'api' ? { places: null, companies: null, pl: null, co: null, q: '', cq: '' } : null;
  const mo = ui.mo, doLocal = ui.modal === 'place' && ui.place && ui.place.place ? ui.place.place.id : ''; openModal('delay');
  if (mo) { try { const r = await Store.muralOpcoes(); mo.places = r.places; mo.companies = r.companies; if (doLocal && !mo.pl) mo.pl = r.places.find((x) => x.id === doLocal) || null; } catch { mo.off = true; } if (ui.mo === mo && ui.modal === 'delay') { if (mo.off) render(); else moRefresh(); } }
}
/* convite discreto no Início: técnico ou tecnólogo que ainda não relatou. Fechar esconde de vez (guardado só no aparelho, uma gravação no toque). */
const MCONV_X = 'unirad_mconv_x', MCONV_OK = 'unirad_relatou', MCONV_CHK = 'unirad_mconv_chk';
const lsN = (k) => { try { return Number(localStorage.getItem(k) || 0); } catch { return 0; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* ignorado */ } };
function muralConvite() {
  const u = ui.user;
  if (Store.mode !== 'api' || !u || u.student || atuOn() || !['Técnico em Radiologia', 'Tecnólogo em Radiologia'].includes(u.role)) return '';
  if (lsN(MCONV_OK) || lsN(MCONV_X + ':' + u.id) || Date.now() - lsN(MCONV_X) < 7 * 86400000) return ''; /* X: some de vez para esta pessoa (o X antigo, de 7 dias, ainda vale até vencer) */
  /* pergunta ao servidor se já relatou (em outro aparelho) no máximo 1 vez por semana; até responder, não mostra */
  if (Date.now() - lsN(MCONV_CHK) > 7 * 86400000) {
    if (!ui.mconvAsk) { ui.mconvAsk = true; Store.muralRelatei().then((r) => { if (r && r.sim) lsSet(MCONV_OK, Date.now()); lsSet(MCONV_CHK, Date.now()); }).catch(() => {}).finally(() => { if (ui.tab === 'inicio' && !ui.modal) render(); }); }
    return '';
  }
  if (!wide()) return `<section class="mconv tcard" aria-label="Convite para relatar atraso"><span class="mconvic">${ic('alert', 18)}</span><span class="tct"><b>Pagamento atrasou?</b> Relate anônimo</span><button class="btn sm" data-action="mconv-relatar">Relatar</button><button class="sgx" data-action="mconv-x" aria-label="Fechar convite">${ic('x', 14)}</button></section>`;
  return `<section class="mconv" aria-label="Convite para relatar atraso"><span class="mconvic">${ic('alert', 20)}</span><span class="mconvt"><b>Seu pagamento já atrasou? Relate de forma anônima</b></span><button class="btn sm" data-action="mconv-relatar">Relatar atraso</button><button class="sgx" data-action="mconv-x" aria-label="Fechar convite">${ic('x', 14)}</button></section>`;
}
/* depois do relato: agradece e convida a compartilhar o mural */
function modalDelayOk() {
  return sheet('Relato enviado', `<div class="dlyok"><span class="dlyokic">${ic('check', 28)}</span><b>Obrigado! Seu relato conta para a categoria</b><p class="muted small">Chame colegas para relatar também. Quanto mais relatos, mais força.</p>
    <button class="btn big" data-action="mural-geral-share">${ic('out', 20)} Compartilhar mural</button><button class="btn big out" data-action="close-modal">Agora não</button></div>`);
}
MODAIS_EXTRA.delayok = () => modalDelayOk();
/* ---------- UniRad Cursos (fase 1): vitrine ----------
   O UniRad só mostra o curso: a compra é no link do vendedor. Todo curso passa pela aprovação do fundador antes de aparecer.
   Curso de vendedor em Destaque vem primeiro, com cartão maior, borda amarela e a etiqueta "Em destaque". */
const CU_MOD = { online: 'Online', presencial: 'Presencial', ebook: 'E-book' };
/* preço em reais, sempre completo enquanto digita (como no app do banco): os números entram pela direita,
   2 → 0,02 · 299 → 2,99 · 2990 → 29,90 · 125000 → 1.250,00. Só números; apagar tudo = vazio ("a combinar").
   Colar "29,9" ou "1.250" entende os reais. O valor vai ao servidor como texto, do mesmo jeito de antes. */
const precoTxt = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
const precoCent = (n) => { const c = Number(n); return Number.isFinite(c) && c > 0 ? precoTxt(Math.min(c, 999999999)) : ''; };
function precoMask(v, colado) {
  const t = String(v || '');
  if (colado && /,/.test(t)) { const [i, d = ''] = t.replace(/[^\d,]/g, '').split(','); return (i || d) ? precoCent(Number(i || 0) * 100 + Number((d + '00').slice(0, 2))) : ''; }
  if (colado && !/[,.]\d{1,2}$/.test(t.trim())) { const i = t.replace(/\D/g, ''); return i ? precoCent(Number(i) * 100) : ''; }
  const dg = t.replace(/\D/g, '').replace(/^0+/, '');
  return dg ? precoCent(dg.slice(0, 9)) : /0/.test(t) ? '0,00' : ''; /* só zero = curso grátis */
}
/* "R$ " fica escrito no começo do campo (como o https:// do link); só o número vai para o servidor */
const PRS = 'R$ ', precoCampo = (v) => PRS + (v || ''), precoVal = (v) => String(v || '').replace(/^\s*R\$\s*/i, '').trim();
document.addEventListener('input', (e) => { const t = e.target; if (!t || !t.matches || !t.matches('input[data-preco]')) return; const sem = precoVal(t.value), apaga = /^delete/.test(e.inputType || ''), v = precoCampo(apaga && !/[1-9]/.test(sem) ? '' : precoMask(sem, e.inputType === 'insertFromPaste')); if (v !== t.value) t.value = v; try { t.setSelectionRange(v.length, v.length); } catch { /* campo sem cursor */ } });
/* link de compra: sem espaços nas pontas; completa https:// quando falta (site.com, www.site.com, wa.me/..., instagram.com/...);
   http:// vira https:// (o servidor só aceita https); colar em cima do "https://" que já está no campo não duplica */
function cuLinkNorm(v) {
  let t = String(v || '').trim().replace(/\s+/g, '');
  t = t.replace(/^(?:https?:\/\/)+/i, '').replace(/^\/+/, '');
  return t ? 'https://' + t : '';
}
const cuLinkOk = (v) => { try { const u = new URL(v); return u.protocol === 'https:' && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname); } catch { return false; } };
document.addEventListener('input', (e) => { const t = e.target; if (!t || !t.matches || !t.matches('input[data-link]') || e.inputType !== 'insertFromPaste') return; const v = cuLinkNorm(t.value); if (v && v !== t.value) t.value = v; });
document.addEventListener('focusout', (e) => { const t = e.target; if (!t || !t.matches || !t.matches('input[data-link]')) return; const v = cuLinkNorm(t.value); t.value = v || 'https://'; });
const CU_FILTROS = [['todos', 'Todos'], ['online', 'Online'], ['presencial', 'Presencial'], ['ebook', 'E-books']];
const cuPreco = (c) => (c == null ? 'A combinar' : c === 0 ? 'Grátis' : 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const cuLink = (slug) => `${SITE}/curso/${slug}`;
const cuOnde = (c) => esc(CU_MOD[c.modalidade] || '') + (c.cidade ? ' · ' + esc(c.cidade) : '');
const cuConf = (c) => (c.conferido ? `<span class="cuconf">${ic('check', 12)} Vendedor conferido</span>` : '');
const cuVend = (c) => `<small class="cuv" data-action="cu-loja" data-id="${esc(c.vendedor.id)}" role="link" aria-label="Loja de ${esc(c.vendedor.name)}">${esc(c.vendedor.name)}${selo(c.vendedor)}</small>`; /* tocar no nome abre a loja */
function cuCard(c) {
  const img = c.imagem ? `<img src="${imgUrl(c.imagem)}" alt="" loading="lazy" decoding="async">` : `<span class="cuph">${ic('book', c.destaque ? 40 : 24)}</span>`;
  if (c.turbo && !c.destaque) c = { ...c, destaque: true };
  if (c.destaque) return `<button type="button" class="cucard dest" data-action="cu-abrir" data-s="${esc(c.slug)}"><span class="cuimg">${img}<i class="cutag">Em destaque</i></span><span class="cubody"><b class="cut">${esc(c.titulo)}</b><small class="cud">${esc(c.descricao)}</small><span class="cumeta">${cuOnde(c)}</span><span class="curow"><b class="cupr">${cuPreco(c.preco)}</b>${cuVend(c)}</span>${cuConf(c)}</span></button>`;
  return `<button type="button" class="cucard" data-action="cu-abrir" data-s="${esc(c.slug)}"><span class="cuimg">${img}</span><span class="cubody"><b class="cut">${esc(c.titulo)}</b><span class="cumeta">${cuOnde(c)}</span><span class="curow"><b class="cupr">${cuPreco(c.preco)}</b>${cuVend(c)}</span>${cuConf(c)}</span></button>`;
}
function modalCursos() {
  const s = ui.cu || {}, l = s.list;
  const topo = s.off ? '' : s.pode === false || isEst() ? `<p class="muted small cuest">${ic('cap', 14)} Estudante acompanha os cursos. Divulgar curso é para quem tem CRTR.</p>` : `<div class="shact cushact"><button class="btn out sm" data-action="cu-meus">Meus cursos</button><button class="btn sm" data-action="cu-novo">${ic('plus', 16)} Divulgar meu curso</button></div>`;
  const lista = s.off ? emptyState('book', 'Cursos em breve', 'A vitrine de cursos do UniRad está chegando.') : !l ? loadingBox : l.length ? `<div class="culist">${l.map(cuCard).join('')}</div>` : emptyState('book', 'Nenhum curso por aqui ainda', s.m === 'todos' ? 'Os cursos aparecem aqui depois de conferidos pelo UniRad.' : 'Nenhum curso nesta modalidade por enquanto.');
  return sheet('Cursos', `${topo}<div class="segtabs cufil" role="group" aria-label="Modalidade">${CU_FILTROS.map(([v, t]) => `<button class="${(s.m || 'todos') === v ? 'on' : ''}" data-action="cu-filtro" data-v="${v}" aria-pressed="${(s.m || 'todos') === v}">${t}</button>`).join('')}</div>
    ${lista}${l && s.more ? `<button class="btn out" data-action="cu-mais"${s.busy ? ' disabled' : ''}>${s.busy ? 'Carregando…' : 'Ver mais cursos'}</button>` : ''}
    <p class="muted small cunota">O UniRad só divulga: a compra é feita no site de quem vende.</p>
    <button class="linkbtn cufeed" data-action="cu-feed">Ver indicações de cursos no feed</button>`);
}
async function cuCarrega(mais) {
  const s = ui.cu; if (!s || s.busy) return;
  s.busy = true; if (mais) render();
  try { const r = await Store.cursos(s.m, mais ? s.list.length : 0); if (ui.cu !== s) return; s.list = mais ? s.list.concat(r.cursos) : r.cursos; s.more = !!r.more; s.off = !!r.off; s.pode = r.pode; }
  catch (e) { toast(e.message); if (!s.list) s.list = []; }
  s.busy = false; if (ui.modal === 'cursos') render();
}
function abreVitrine() { ui.cu = { m: 'todos', list: null }; if (ui.modal) openOver('cursos'); else openModal('cursos'); cuCarrega(); }
/* só abre endereço https:// (o servidor já recusa os outros; aqui é a segunda trava) */
const cuHref = (l) => (/^https:\/\/[^\s]+$/i.test(String(l || '')) ? String(l) : '#');
function modalCurso() {
  const v = ui.cuv || {}, c = v.c;
  if (!c) return sheet('Curso', `<p class="muted center" style="padding:30px 0" role="status">${v.err ? esc(v.err) : 'Carregando…'}</p>`);
  const est = c.estado && c.estado !== 'aprovado' ? `<p class="cuanal">${c.estado === 'analise' ? 'Em análise: só você vê este curso até o UniRad aprovar.' : c.estado === 'recusado' ? 'Recusado' + (c.motivo ? ': ' + esc(c.motivo) : '.') : 'Precisa de correção' + (c.motivo ? ': ' + esc(c.motivo) : '.')}</p>` : '';
  return sheet('Curso', `<div class="cudet">${est}${c.imagem ? `<img class="cudimg" src="${imgUrl(c.imagem)}" alt="Foto do curso">` : ''}
    <div class="cuchips"><span class="chip c-cursos">${cuOnde(c)}</span>${c.destaque ? '<span class="cutag in">Em destaque</span>' : ''}</div>
    <h2 class="cudt">${esc(c.titulo)}</h2><b class="cudpr">${cuPreco(c.preco)}</b>
    <p class="cudd">${esc(c.descricao)}</p>
    <button type="button" class="cudv" data-action="cu-loja" data-id="${esc(c.vendedor.id)}" aria-label="Loja de ${esc(c.vendedor.name)}">${avatar(c.vendedor.name, c.vendedor.avatar || null, 'sm')}<span><b>${esc(c.vendedor.name)}${selo(c.vendedor)}</b>${c.conferido ? cuConf(c) : '<small class="muted">Quem vende</small>'}<small class="muted cuvl">Ver a loja ›</small></span></button>
    <a class="btn big gold" href="${esc(cuHref(c.link))}" target="_blank" rel="noopener noreferrer nofollow" data-action="cu-ver" data-id="${c.id}">${ic('out', 20)} Ver curso</a>
    <button class="btn big out" data-action="cu-share">${ic('share', 20)} Compartilhar curso</button>
    <p class="muted small cunota">A compra é feita no site de quem vende. O UniRad não participa do pagamento nem da entrega do curso.</p></div>`);
}
/* loja do vendedor: os cursos aprovados dele, com link curto (/loja/nome-1a2b3c4d) */
function modalLoja() {
  const L = ui.cuLoja || {}, v = L.v;
  if (!v) return sheet('Loja', `<p class="muted center" style="padding:30px 0" role="status">${L.err ? esc(L.err) : 'Carregando…'}</p>`);
  return sheet('Loja', `<div class="culoja"><div class="culh">${avatar(v.name, v.avatar || null, 'big')}<span><b>${esc(v.name)}${selo(v)}</b>${v.conferido ? cuConf({ conferido: true }) : ''}<small class="muted">${L.cursos.length} ${L.cursos.length === 1 ? 'curso' : 'cursos'} na vitrine</small></span></div>
    <div class="row gap8 culb"><button class="btn out sm" data-action="view-user" data-id="${esc(v.id)}">${ic('user', 16)} Ver perfil</button><button class="btn out sm" data-action="cu-loja-share">${ic('share', 16)} Compartilhar loja</button></div>
    ${L.cursos.length ? `<div class="culist">${L.cursos.map(cuCard).join('')}</div>` : emptyState('book', 'Nenhum curso na vitrine', 'Quando um curso desta pessoa for aprovado, ele aparece aqui.')}
    <p class="muted small cunota">O UniRad só divulga: a compra é feita no site de quem vende.</p></div>`);
}
async function abreLoja(id) {
  ui.cuLoja = { id }; if (ui.modal) openOver('loja'); else openModal('loja');
  try { const r = await Store.cursoLoja(id); if (!ui.cuLoja || ui.cuLoja.id !== id) return; ui.cuLoja = { id, v: r.vendedor, cursos: r.cursos }; }
  catch (e) { if (ui.cuLoja && ui.cuLoja.id === id) ui.cuLoja = { id, err: e.message || 'Esta loja não está disponível.' }; }
  if (ui.modal === 'loja') render();
}
MODAIS_EXTRA.loja = () => modalLoja(); VOLTA_UM.add('loja');
async function abreCurso(slug) {
  ui.cuv = { slug }; if (ui.modal) openOver('curso'); else openModal('curso');
  const v = ui.cuv;
  try { v.c = (await Store.curso(slug)).curso; } catch (e) { v.err = e.message || 'Este curso não está disponível.'; }
  if (ui.cuv === v && ui.modal === 'curso') render();
}
function modalCursoNovo() {
  const m = ui.cuMod || 'online', E = ui.cuEdit, vl = (k) => (E && E[k] != null ? esc(String(E[k])) : '');
  const pr = E ? precoTxt(E.preco) : '';
  return sheet(E ? 'Editar curso' : 'Divulgar meu curso', `<form data-form="cursonew" novalidate>
    ${E ? '<p class="muted small cuhint2">Mudar título, descrição ou link manda o curso de novo para a análise do UniRad. Preço, tipo, cidade e foto mudam na hora. O link do curso continua o mesmo.</p>' : ''}
    <label>Título <i class="req">*</i><input name="titulo" maxlength="80" required placeholder="Ex.: Curso de proteção radiológica" value="${vl('titulo')}"></label>
    <label>Descrição curta <i class="req">*</i><textarea name="descricao" maxlength="300" rows="3" required placeholder="O que a pessoa aprende, carga horária, certificado…">${vl('descricao')}</textarea></label>
    <div class="chips" role="group" aria-label="Modalidade">${Object.entries(CU_MOD).map(([v, t]) => `<button type="button" class="chip2 ${m === v ? 'on' : ''}" data-action="cu-mod" data-v="${v}">${t}</button>`).join('')}</div>
    <label ${m === 'presencial' ? '' : 'hidden'} id="cuCid">Cidade <i class="req">*</i><input name="cidade" maxlength="60" placeholder="Ex.: Cidade Inventada" value="${vl('cidade')}"></label>
    <label>Preço <span class="muted small">(opcional)</span><input name="preco" data-preco inputmode="numeric" autocomplete="off" maxlength="15" aria-label="Preço em reais" value="${precoCampo(pr)}"></label>
    <p class="muted small cuhint">Digite só os números: 2990 vira R$ 29,90. Sem valor aparece "a combinar". Curso grátis: digite 0.</p>
    <label>Link de compra <i class="req">*</i><input name="link" data-link type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" required placeholder="https://site.com/curso" value="${esc(cuLinkNorm(vl('link') || '') || 'https://')}"></label>
    <div class="cufoto"><input type="file" id="cuFotoIn" accept="image/*" hidden><img id="cuFotoPrev" alt="Foto escolhida" ${ui.cuFoto || (E && E.imagem) ? `${!ui.cuFoto && E && E.imagem ? `src="${imgUrl(E.imagem)}"` : ''}` : 'hidden'}><button type="button" class="btn out sm" data-action="cu-foto">${ic('camera', 16)} ${ui.cuFoto || (E && E.imagem) ? 'Trocar foto' : 'Escolher foto'}</button></div>
    <p class="muted small">O UniRad confere cada curso antes de aparecer na vitrine. A compra é feita no seu link: o UniRad não cobra nada nem participa da venda.</p>
    <div class="error" id="formError" role="alert"></div><span class="sr-only" id="cuEnvOk" role="status"></span>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn cuenv" style="flex:2" type="submit">${E ? 'Salvar' : 'Enviar para análise'}</button></div></form>`);
}
function bindCursoNovo() {
  const pin = document.getElementById('cuFotoIn'), pv = document.getElementById('cuFotoPrev'); if (!pin) return;
  if (ui.cuFoto && pv) { if (!ui.cuFotoUrl) ui.cuFotoUrl = URL.createObjectURL(ui.cuFoto); pv.src = ui.cuFotoUrl; }
  pin.addEventListener('change', async () => {
    const f = pin.files && pin.files[0]; if (!f) return;
    try { ui.cuFoto = await processImage(f, 1200, 0.85); if (ui.cuFotoUrl) URL.revokeObjectURL(ui.cuFotoUrl); ui.cuFotoUrl = URL.createObjectURL(ui.cuFoto); const p2 = document.getElementById('cuFotoPrev'); if (p2) { p2.src = ui.cuFotoUrl; p2.hidden = false; } } catch (e) { toast(e.message); }
    pin.value = '';
  });
}
async function cursoEnviar(f, d) {
  const b = { titulo: String(d.get('titulo') || '').trim(), descricao: String(d.get('descricao') || '').trim(), modalidade: ui.cuMod || 'online', cidade: String(d.get('cidade') || '').trim(), preco: precoVal(d.get('preco')), link: String(d.get('link') || '').trim() };
  if (b.titulo.length < 5) return err('Dê um título de pelo menos 5 letras.');
  if (b.descricao.length < 10) return err('Escreva uma descrição curta (pelo menos 10 letras).');
  if (b.modalidade === 'presencial' && b.cidade.length < 2) return err('Curso presencial: informe a cidade.');
  b.link = cuLinkNorm(b.link); { const lk = f.querySelector('input[data-link]'); if (lk && b.link) lk.value = b.link; }
  if (!cuLinkOk(b.link)) return err('Esse link não parece certo. Cole o endereço da página de compra, por exemplo: site.com/curso ou wa.me/5592999999999');
  if (f.dataset.env) return; /* toque duplo: só um envio (não cria curso repetido) */
  f.dataset.env = '1'; err('');
  const E = ui.cuEdit, bt = f.querySelector('button[type=submit]'), ini = bt ? bt.innerHTML : '';
  const fase = (cls, html) => { if (!bt) return; bt.className = bt.className.replace(/ (busy|bok-on|berr)\b/g, '') + cls; bt.innerHTML = html; };
  if (bt) { bt.disabled = true; bt.setAttribute('aria-busy', 'true'); fase(' busy', btnFase('busy', { busy: E ? 'Salvando…' : 'Enviando…' })); }
  const t0 = Date.now(); let r;
  try { if (ui.cuFoto) b.imagem = await Store.upload(ui.cuFoto); else if (E && E.imagem) b.imagem = E.imagem; r = E ? await Store.cursoEditar(E.id, b) : await Store.cursoNovo(b); }
  catch (e) { delete f.dataset.env; { const cx = f.querySelector('[data-action=close-modal]'); if (cx) cx.hidden = false; } if (bt) { bt.disabled = false; bt.removeAttribute('aria-busy'); fase('', ini); } return err(e.message || 'Não deu para enviar agora. Confira a internet e tente de novo.'); } /* o que foi digitado continua no formulário */
  await new Promise((ok) => setTimeout(ok, Math.max(0, BTN_MIN - (Date.now() - t0))));
  const msg = !E ? 'Curso enviado! Vai para aprovação' : r && r.estado === 'analise' ? 'Salvo! Voltou para aprovação' : 'Salvo';
  if (bt) { bt.removeAttribute('aria-busy'); const cx = f.querySelector('[data-action=close-modal]'); if (cx) cx.hidden = true; fase(' bok-on', btnFase('ok', { ok: msg })); } /* confirmação ocupa a linha toda */
  const st = document.getElementById('cuEnvOk'); if (st) st.textContent = msg; /* leitor de tela */
  await new Promise((ok) => setTimeout(ok, 1800));
  ui.cuFoto = null; ui.cuFotoUrl = null; ui.cuEdit = null;
  if (ui.modal === 'cursonew') closeModal();
  toast(!E ? 'Curso enviado! Ele aparece na vitrine depois que o UniRad aprovar.' : r && r.estado === 'analise' ? 'Curso salvo. Ele voltou para a aprovação do UniRad.' : 'Curso salvo.', false, 3000, true);
  if (ui.modal === 'meuscursos') cuMeusCarrega();
}
/* compartilhar curso: as mesmas opções do compartilhar post (chat, status e outras redes, WhatsApp, copiar link) */
function modalCursoShare() {
  const c = ui.cuv && ui.cuv.c; if (!c) return '';
  const url = cuLink(c.slug), txt = `${c.titulo} · ${cuPreco(c.preco)}\nVeja no UniRad: ${url}`;
  return sheet('Compartilhar curso', `<button class="shrow" data-action="cu-chat"><span class="shic">${ic('send', 20)}</span><span><b>Enviar no chat</b><small class="muted">Para um colega, em conversa privada</small></span></button>
    <button class="shrow" data-action="cu-out"><span class="shic">${ic('out', 20)}</span><span><b>Status, Stories e outras redes</b><small class="muted">Imagem do curso com o link</small></span></button>
    <a class="shrow" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(txt)}" data-action="close-modal"><span class="shic">${ic('share', 20)}</span><span><b>Enviar por WhatsApp</b></span></a>
    <button class="shrow" data-action="copy-link" data-url="${esc(url)}"><span class="shic">${ic('copy', 20)}</span><span><b>Copiar link do curso</b><small class="muted">Abre o curso, mesmo para quem não tem conta</small></span></button>`);
}
/* cartão 9:16 do curso: foto, título, modalidade, preço e quem vende, com o link unirad.app.br */
async function cursoImage(c, dark) {
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const C = dark ? { top: '#0b1f3a', bot: '#05080f', card: '#161e2f', text: '#e6ebf5', muted: '#93a1bb' } : { top: '#0b1f3a', bot: '#1f6feb', card: '#ffffff', text: '#14213a', muted: '#5f6b80' };
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const em = await loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false })));
  const foto = c.imagem ? await loadImgSoft(imgUrl(c.imagem)) : null;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.top); g.addColorStop(1, C.bot); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 230, 74, 0, Math.PI * 2); x.fill();
  if (em) x.drawImage(em, W / 2 - 70, 160, 140, 140);
  x.textAlign = 'center'; x.font = '800 70px UniBrand, Georgia, serif'; x.fillText('UniRad', W / 2, 386);
  x.fillStyle = '#f5b301'; x.font = `700 38px ${SANS}`; x.fillText('CURSOS', W / 2, 446);
  const CX = 72, CW = W - 144, P = 60, IW = CW - 2 * P, FH = foto ? Math.round(CW * 9 / 16) : 0;
  x.font = `800 60px ${SANS}`; const tl = wrapLines(x, c.titulo, IW).slice(0, 3);
  const ch = FH + P + tl.length * 74 + 30 + 60 + 100 + 60 + P;
  const CY = 510 + Math.max(0, Math.round((1530 - 510 - ch) / 2));
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 14; rrect(x, CX, CY, CW, ch, 44); x.fillStyle = C.card; x.fill(); x.restore();
  if (foto) { x.save(); rrect(x, CX, CY, CW, ch, 44); x.clip(); const r = Math.max(CW / foto.width, FH / foto.height), fw = foto.width * r, fh = foto.height * r; x.drawImage(foto, CX + (CW - fw) / 2, CY + (FH - fh) / 2, fw, fh); x.restore(); }
  let y = CY + FH + P; x.textAlign = 'left'; x.fillStyle = C.text; x.font = `800 60px ${SANS}`;
  for (const l of tl) { y += 64; x.fillText(l, CX + P, y); y += 10; }
  y += 30 + 40; x.fillStyle = C.muted; x.font = `500 40px ${SANS}`; x.fillText((CU_MOD[c.modalidade] || '') + (c.cidade ? ' · ' + c.cidade : ''), CX + P, y);
  y += 100; x.fillStyle = dark ? '#f5b301' : '#a86b00'; x.font = `800 76px ${SANS}`; x.fillText(cuPreco(c.preco), CX + P, y);
  y += 60; x.fillStyle = C.muted; x.font = `400 36px ${SANS}`; let v = 'por ' + c.vendedor.name; while (x.measureText(v).width > IW && v.length > 8) v = v.slice(0, -2); x.fillText(v, CX + P, y);
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.82)'; x.font = `400 36px ${SANS}`; x.fillText('Veja o curso em', W / 2, 1640);
  x.fillStyle = '#fff'; x.font = `800 60px ${SANS}`; x.fillText('unirad.app.br', W / 2, 1714);
  x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1744, 120, 8);
  return await new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
async function openCursoOut(c) {
  const url = cuLink(c.slug);
  ui.shareOut = { id: 'curso', url, alt: 'Imagem do curso para compartilhar', outro: 'do curso', arq: 'unirad-curso.png', st: true, wa: `${c.titulo} · ${cuPreco(c.preco)}\nVeja no UniRad: ${url}` };
  soCopy(ui.shareOut);
  ui.modal = 'shareout'; render(); /* troca no lugar da folha "Compartilhar curso" */
  const s = ui.shareOut;
  try {
    const blob = await cursoImage(c, document.documentElement.dataset.theme === 'dark');
    if (!blob) throw new Error('Não deu para gerar a imagem neste aparelho.');
    s.blob = blob; s.file = new File([blob], 'unirad-curso.png', { type: 'image/png' });
    s.src = URL.createObjectURL(blob);
    try { s.canFiles = !!(navigator.canShare && navigator.canShare({ files: [s.file] })); } catch { s.canFiles = false; }
  } catch (e) { s.err = e.message || 'Não deu para compartilhar agora.'; }
  if (ui.shareOut === s && ui.modal === 'shareout') render();
}
/* ===== Concursos: tipo de post (cat 'concursos'), campos na coluna "concurso" ===== */
const CC_MAX = { nome: 80, orgao: 80, edital: 300, ate: 10, vagas: 5 };
const ccHttps = (u) => { try { const x = new URL(String(u || '').trim()); return x.protocol === 'https:' && x.hostname.includes('.') && !x.username && !x.password ? x.href : ''; } catch { return ''; } };
/* "15/01/2027" (ou 15/01/27) -> "2027-01-15"; vazio se não for uma data de verdade */
function ccData(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/); if (!m) return '';
  const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], mo = +m[2], d = +m[1], dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const ccDdMm = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}` : ''; };
function ccCampos(on) {
  const f = (n, l, ph, req, extra = '') => `<label>${l}${req ? ' <i class="req">*</i>' : ' <span class="muted small">(opcional)</span>'}<input name="cc_${n}" maxlength="${CC_MAX[n]}" placeholder="${ph}" autocomplete="off"${extra}></label><span class="cc-cnt muted small" data-cc="${n}" aria-hidden="true">0/${CC_MAX[n]}</span>`;
  return `<div id="concExtra" ${on ? '' : 'hidden'}>${f('nome', 'Nome do concurso', 'Ex.: Concurso Saúde 2027', 1)}${f('orgao', 'Órgão', 'Quem abriu o concurso', 1)}${f('vagas', 'Vagas', 'Ex.: 12', 0, ' inputmode="numeric"')}${f('ate', 'Inscrições até', 'dd/mm/aaaa', 1, ' inputmode="numeric"')}${f('edital', 'Link do edital', 'https://…', 1, ' type="url" inputmode="url"')}</div>`;
}
/* contador de caracteres em cada campo novo (o texto já tem limite e aviso próprios) */
function ccContadores() {
  document.querySelectorAll('#concExtra input').forEach((i) => { const o = i.parentNode.nextElementSibling; const up = () => { o.textContent = `${i.value.length}/${i.maxLength}`; }; i.addEventListener('input', up); up(); });
}
function ccContadoresMov() { document.querySelectorAll('#ccMovF input').forEach((i) => { const o = i.parentNode.nextElementSibling; i.addEventListener('input', () => { o.textContent = `${i.value.length}/${i.maxLength}`; }); }); }
function ccDoForm(d) {
  const g = (n) => String(d.get('cc_' + n) || '').trim();
  if (g('nome').length < 3) return { erro: 'Escreva o nome do concurso.' };
  if (g('orgao').length < 2) return { erro: 'Escreva o órgão do concurso.' };
  const v = g('vagas'); if (v && !/^\d{1,5}$/.test(v)) return { erro: 'Em vagas, escreva só o número.' };
  const ate = ccData(g('ate')); if (!ate) return { erro: 'Escreva até quando vão as inscrições (dd/mm/aaaa).' };
  const ed = ccHttps(g('edital')); if (!ed) return { erro: 'O link do edital precisa começar com https://' };
  return { nome: g('nome'), orgao: g('orgao'), vagas: v ? +v : null, ate, edital: ed };
}
function ccAbas() {
  const t = (c, l) => `<button type="button" role="tab" class="cctab${ui.cat === c ? ' on' : ''}" aria-selected="${ui.cat === c}" data-action="cat" data-c="${c}">${l}</button>`;
  return `<div class="cctabs" role="tablist" aria-label="Vagas e concursos">${t('vagas', '💼 Vagas')}${t('concursos', '🏛️ Concursos')}</div>`;
}
function ccCartao(p) {
  const c = p.concurso;
  if (!c) return `<span class="chip c-concursos">${CATS.concursos}</span>`;
  const enc = ccEnc(p);
  return `<span class="cctag">🏛️ CONCURSO · ${esc(c.nome)}</span>${enc ? '<span class="ccencl">ENCERRADO</span>' : ''}<div class="ccbox"><b class="ccnome">${esc(c.nome)}</b>${c.orgao ? `<span class="ccorg muted">${esc(c.orgao)}</span>` : ''}<div class="ccrow">${c.vagas ? `<span>${esc(String(c.vagas))} ${c.vagas === 1 ? 'vaga' : 'vagas'}</span>` : ''}<span class="${enc ? 'ccfim' : 'ccprz'}">${enc ? 'Inscrições encerradas em' : 'Inscrições até'} ${ccDdMm(c.ate)}</span></div>${ccHttps(c.edital) ? `<button type="button" class="cced" data-action="cc-edital" data-id="${esc(p.id)}">Ver edital ↗</button>` : ''}</div>`;
}
const ccHoje = () => new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 10); /* dia de Manaus */
const ccEnc = (p) => !!(p && p.cat === 'concursos' && p.concurso && p.concurso.ate && p.concurso.ate < ccHoje());
/* encerrados vão para o fim da lista (nada é apagado) */
const ccOrdem = (l) => (l || []).filter((p) => !ccEnc(p)).concat((l || []).filter(ccEnc));
/* sugestão que não bloqueia: tipo Vaga com "concurso", "edital" ou "banca" no texto */
const CC_PALAVRAS = /(^|[^a-zà-ú])(concursos?|editais|edital|banca)([^a-zà-ú]|$)/i;
function ccSugestao() {
  const f = document.querySelector('form[data-form="post"]'), t = f && f.querySelector('textarea[name="text"]'), sel = document.getElementById('catSel'), box = document.getElementById('ccSug');
  if (!t || !sel || !box) return;
  const up = () => { box.hidden = !(sel.value === 'vagas' && !f.dataset.ccNao && CC_PALAVRAS.test(t.value)); };
  t.addEventListener('input', up); sel.addEventListener('change', up); up();
}
/* o que dá para tirar da vaga: nome, prazo (dd/mm), link https e órgão (local) */
function ccPalpite(p) {
  const tx = String(p.text || '');
  const nm = tx.match(/((?:concurso|processo seletivo|sele[çc][ãa]o)[^.!?\n,;:]{0,70})/i);
  const dt = tx.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?(?!\d)/);
  let ate = '';
  if (dt) { const hoje = ccHoje(); const y = +hoje.slice(0, 4); ate = ccData(`${dt[1]}/${dt[2]}/${dt[3] || y}`); if (ate && !dt[3] && ate < hoje) ate = ccData(`${dt[1]}/${dt[2]}/${y + 1}`); }
  const ln = tx.match(/https:\/\/[^\s<>"']+/i);
  const nome = nm ? nm[1].trim().replace(/^./, (x) => x.toUpperCase()).slice(0, 80) : '';
  return { nome: nome.length >= 3 ? nome : '', orgao: String(p.place || '').slice(0, 80), vagas: null, ate, edital: ln ? ccHttps(ln[0]) : '' };
}
async function ccMove(id, c) {
  const r = await Store.moverConcurso(id, c);
  for (const l of [ui.posts, ui.myPosts, ui.mySaved, ui.pview && ui.pview.post ? [ui.pview.post] : null]) for (const p of l || []) if (p.id === id) { p.cat = 'concursos'; p.concurso = r.concurso; }
  if (ui.cat === 'vagas' && ui.posts) ui.posts = ui.posts.filter((p) => p.id !== id); /* sai da aba Vagas */
  toast('Movido para Concursos.');
}
function modalCcMover() {
  const g = ui.ccMov || {};
  const f = (n, l, req, v, extra = '') => `<label>${l}${req ? ' <i class="req">*</i>' : ' <span class="muted small">(opcional)</span>'}<input name="cc_${n}" maxlength="${CC_MAX[n]}" value="${esc(v || '')}" autocomplete="off"${extra}></label><span class="cc-cnt muted small" data-cc="${n}" aria-hidden="true">${String(v || '').length}/${CC_MAX[n]}</span>`;
  return sheet('Mover para Concursos', `<div id="ccMovF"><p class="muted small">Muda só o tipo do post. Texto, foto, comentários e raios ficam. Complete o que falta:</p>${f('nome', 'Nome do concurso', 1, g.nome)}${f('orgao', 'Órgão', 0, g.orgao)}${f('ate', 'Inscrições até', 1, g.ate ? `${g.ate.slice(8, 10)}/${g.ate.slice(5, 7)}/${g.ate.slice(0, 4)}` : '', ' inputmode="numeric" placeholder="dd/mm/aaaa"')}${f('edital', 'Link do edital', 0, g.edital, ' type="url" inputmode="url" placeholder="https://…"')}<div class="error" id="formError" role="alert"></div><div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button type="button" class="btn" style="flex:2" data-action="cc-mover-ok">Mover</button></div></div>`);
}
MODAIS_EXTRA.ccmover = () => modalCcMover();
function ccMoverOk() {
  const v = (n) => String((document.querySelector(`#ccMovF input[name="cc_${n}"]`) || {}).value || '').trim();
  if (v('nome').length < 3) return err('Escreva o nome do concurso.');
  const ate = ccData(v('ate')); if (!ate) return err('Escreva até quando vão as inscrições (dd/mm/aaaa).');
  const ed = v('edital'); if (ed && !ccHttps(ed)) return err('O link do edital precisa começar com https://');
  const id = ui.ccMov.id;
  ccMove(id, { nome: v('nome'), orgao: v('orgao'), vagas: null, ate, edital: ed ? ccHttps(ed) : '' }).then(() => { ui.ccMov = null; closeModal(); }).catch((e) => err(e.message));
}
function modalSaindo() {
  const u = ui.ccSai || '';
  return sheet('Você está saindo do UniRad', `<p class="muted">O edital abre em outro site:</p><p class="ccurl"><b>${esc(u)}</b></p><p class="muted small">Confira se o endereço é o oficial antes de se inscrever ou pagar qualquer taxa.</p><div class="ccsaibt"><a class="btn big" href="${esc(u)}" target="_blank" rel="noopener noreferrer" data-action="cc-sai-ok">Abrir edital</a><button type="button" class="btn out big" data-action="close-modal">Voltar</button></div>`);
}
MODAIS_EXTRA.saindo = () => modalSaindo(); VOLTA_UM.add('saindo');
function ccAcao(a, el) {
  if (a === 'cc-edital') { const p = findPost((x) => x.id === el.dataset.id); const u = p && p.concurso && ccHttps(p.concurso.edital); if (!u) return true; ui.ccSai = u; openOver('saindo'); return true; }
  if (a === 'cc-sai-ok') { setTimeout(() => closeModal(), 0); return false; }
  if (a === 'cc-sug-sim') { const b = document.querySelector('form[data-form="post"] .chips [data-v="concursos"]'); if (b) b.click(); return true; }
  if (a === 'cc-sug-nao') { const f = document.querySelector('form[data-form="post"]'); if (f) f.dataset.ccNao = '1'; const s = document.getElementById('ccSug'); if (s) s.hidden = true; return true; }
  if (a === 'cc-mover') {
    const p = findPost((x) => x.id === (ui.menu && ui.menu.id)); if (!p) return true;
    const g = ccPalpite(p);
    if (g.nome && g.ate) { closeModal(); ccMove(p.id, g).then(() => render()).catch((e) => toast(e.message)); return true; }
    ui.ccMov = { id: p.id, ...g }; ui.modal = 'ccmover'; render(); setTimeout(ccContadoresMov, 0); return true;
  }
  if (a === 'cc-mover-ok') { ccMoverOk(); return true; }
  return false;
}
/* toques da aba Cursos; devolve true quando tratou */
async function cursoAcao(a, el) {
  if (a === 'cu-vitrine') { abreVitrine(); return true; }
  if (a === 'cu-filtro') { const s = ui.cu; if (!s || s.m === el.dataset.v) return true; s.m = el.dataset.v; s.list = null; s.more = false; render(); cuCarrega(); return true; }
  if (a === 'cu-mais') { cuCarrega(true); return true; }
  if (a === 'cu-abrir') { abreCurso(el.dataset.s); return true; }
  if (a === 'cu-ver') { Store.cursoClique(el.dataset.id).catch(() => {}); return true; } /* o link abre sozinho (não impede o toque) */
  if (a === 'cu-share') { openOver('cushare'); return true; }
  if (a === 'cu-out') { const c = ui.cuv && ui.cuv.c; if (c) await openCursoOut(c); return true; }
  if (a === 'cu-chat') { const c = ui.cuv && ui.cuv.c; if (c) { openShareTo({ kind: 'curso', id: c.id, name: c.titulo, url: cuLink(c.slug), preco: cuPreco(c.preco) }); } return true; }
  if (a === 'cu-novo') { ui.cuEdit = null; ui.cuMod = 'online'; ui.cuFoto = null; ui.cuFotoUrl = null; openOver('cursonew'); return true; }
  if (a === 'cu-mod') { ui.cuMod = el.dataset.v; for (const b of document.querySelectorAll('[data-action="cu-mod"]')) b.classList.toggle('on', b === el); const cid = document.getElementById('cuCid'); if (cid) cid.hidden = ui.cuMod !== 'presencial'; return true; }
  if (a === 'cu-foto') { const pin = document.getElementById('cuFotoIn'); if (pin) pin.click(); return true; }
  if (a === 'cu-feed') { ui.stk = []; ui.modal = null; popSilently(); ui.cat = 'cursos'; await refresh({ quiet: true }); return true; }
  return false;
}
MODAIS_EXTRA.cursos = () => modalCursos(); MODAIS_EXTRA.curso = () => modalCurso(); MODAIS_EXTRA.cursonew = () => modalCursoNovo(); MODAIS_EXTRA.cushare = () => modalCursoShare();
VOLTA_UM.add('invite'); VOLTA_UM.add('cursos'); VOLTA_UM.add('curso'); VOLTA_UM.add('cursonew'); VOLTA_UM.add('cushare');
/* página pública do curso (/curso/NOME) para quem ainda não tem conta: mostra o curso e leva ao cadastro */
function screenPubCurso() {
  const v = ui.pubCurso || {}, c = v.c;
  const card = !c ? `<div class="pubcard"><p class="muted center">${v.err ? 'Este curso não está disponível.' : 'Carregando…'}</p></div>`
    : `<article class="pubcard cupub">${c.foto ? `<img class="cudimg" src="/curso/${esc(c.slug)}/foto" alt="Foto do curso">` : ''}<div class="cuchips"><span class="chip c-cursos">${cuOnde(c)}</span></div><h2 class="cudt">${esc(c.titulo)}</h2><b class="cudpr">${cuPreco(c.preco)}</b><p class="cudd">${esc(c.descricao)}</p><p class="muted small">por ${esc(c.vendedor.name)}${selo(c.vendedor)}${c.conferido ? ' · Vendedor conferido' : ''}</p></article>`;
  return `<main class="welcome pubpage">
    <div class="pubtop"><span class="wlogo">${emblem({ size: 56, text: false })}</span><b class="brand">UniRad</b></div>
    ${card}
    <p class="lead">Veja o curso no UniRad</p>
    <p class="muted center">Crie sua conta com seu CRTR para abrir o link do curso e ver outros cursos da radiologia.</p>
    <button class="btn big" data-action="go-signup">Criar conta no UniRad</button>
    <button class="btn out" data-action="go-login">Já tenho conta</button>
  </main>`;
}
/* ---------- aviso de link de venda no feed ----------
   Post ou comentário com link de plataforma de curso ou de pagamento, ou com a palavra "curso" ou "e-book" junto de um
   link, ganha um aviso discreto com atalho para a aba Cursos. Não bloqueia, não apaga e não esconde nada; não vale
   para a conta oficial. Tudo no aparelho: nenhuma leitura nem gravação no banco. */
const VENDA_DOM = ['hotmart.com', 'kiwify.com.br', 'kiwify.app', 'eduzz.com', 'monetizze.com.br', 'braip.com', 'perfectpay.com.br', 'ticto.com.br', 'greenn.com.br', 'udemy.com', 'sympla.com.br', 'mercadopago.com.br', 'mpago.la', 'pagseguro.uol.com.br', 'pag.ae', 'picpay.me', 'nubank.com.br/cobrar'];
const LINK_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']+|(?<![@\w.-])[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com\.br|net\.br|org\.br|com|app|me|la|ae|net|org|io)(?![a-z0-9-])(?:\/[^\s<>"']*)?/gi;
const VENDA_PAL = /(^|[^\p{L}])(cursos?|e-?books?)(?![\p{L}])/iu;
function temLinkVenda(t, soSite) { /* soSite: vagas e concursos só contam link de site de venda ("curso técnico" num requisito de vaga não é venda) */
  const txt = String(t || ''), links = txt.match(LINK_RE) || [];
  if (!links.length) return false;
  const ehVenda = (l) => { let u = l.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, ''); const host = u.split(/[/?#]/)[0]; return VENDA_DOM.some((d) => (d.endsWith('.') ? host.startsWith(d) : d.includes('/') ? u.startsWith(d) || u.includes('.' + d) : host === d || host.endsWith('.' + d))); };
  if (links.some(ehVenda)) return true;
  if (soSite) return false;
  if (links.every((l) => /unirad\.app\.br/i.test(l))) return false; /* link do próprio UniRad (ex.: curso já na vitrine) */
  return VENDA_PAL.test(txt.replace(LINK_RE, ' '));
}
/* janela ao publicar (só para quem escreve, só em posts): link de venda conhecido → "Ir para Cursos" ou "Publicar mesmo assim".
   O formulário fica guardado inteiro (texto, foto, enquete, anônimo) e volta igual quando a janela fecha. Uma vez por post. */
function modalVendaPub() {
  return sheet('Link de venda', `<div class="vendapub"><span class="vendapic">${ic('book', 22)}</span><b>Quer divulgar seu curso? Use a vitrine de Cursos</b>
    <p class="muted small">Lá ele aparece com foto, preço e link de compra. Seu post continua liberado se preferir publicar aqui.</p>
    <button class="btn big" data-action="vp-cursos">Ir para Cursos</button><button class="btn big out" data-action="vp-publicar">Publicar mesmo assim</button></div>`);
}
MODAIS_EXTRA.vendapub = () => modalVendaPub(); VOLTA_UM.add('vendapub');
const POST_RASC = 'unirad_post_rasc';
function vendaPubAcao(a) {
  const f = ui.postForm; if (!f) { closeModal(); return; }
  if (a === 'vp-publicar') { f.dataset.vendaOk = '1'; ui.vendaPub = true; closeModal(); return; } /* volta ao formulário e publica */
  /* Ir para Cursos: guarda o rascunho (texto, tipo e foto) e troca as duas janelas pela vitrine */
  const d = new FormData(f);
  ui.postRasc = { text: String(d.get('text') || ''), cat: ui.postComm ? 'geral' : String(d.get('cat') || ui.postCat || 'geral'), photoBlob: ui.photoBlob || null, photoKey: ui.photoKey || null };
  lsSet(POST_RASC, ui.postRasc.text);
  ui.postForm = null; ui.postComm = null; ui.stk = []; ui.skipPop = 1; history.go(-1); /* tira a entrada do post do voltar */
  ui.cu = { m: 'todos', list: null }; ui.modal = 'cursos'; render(); cuCarrega();
  toast('Rascunho do post guardado. Ele volta quando você tocar em publicar de novo.', true, 3500);
}
const vendaAviso = (texto, oficial, cmt, cat) => (Store.mode !== 'api' || oficial || !temLinkVenda(texto, cat === 'vagas' || cat === 'concursos') ? '' : `<div class="vendaav${cmt ? ' cm' : ''}" role="note">${ic('book', cmt ? 13 : 15)}<span>Quer divulgar curso? Publique na aba Cursos</span><button type="button" class="linkbtn" data-action="cu-vitrine">Abrir Cursos</button></div>`);
/* ---------- painel do vendedor: Meus cursos (estado, motivo, cliques), editar, apagar e o plano Destaque ---------- */
const CU_EST = { analise: ['Em análise', 'warn'], aprovado: ['Aprovado', 'good'], recusado: ['Recusado', 'bad'], correcao: ['Precisa de correção', 'warn'], pausado: ['Pausado', ''], retirado: ['Tirado da vitrine', 'bad'] };
const cuEstTag = (e) => { const [t, c] = CU_EST[e] || [e, '']; return `<span class="atag ${c}">${t}</span>`; };
function modalMeusCursos() {
  const M = ui.cuMeus;
  if (!M) return sheet('Meus cursos', loadingBox);
  if (M.err) return sheet('Meus cursos', `<p class="muted">${esc(M.err)}</p>`);
  const v = M.vendedor || {};
  const faltam = v.destaque ? Math.max(0, Math.ceil((v.destaque - Date.now()) / 86400000)) : 0;
  const dest = v.destaque ? `<div class="cudest on"><b>${ic('check', 16)} Destaque ativo até ${diaMes(v.destaque)}</b><small class="cufalta">${faltam <= 1 ? 'Vence hoje' : `Faltam ${faltam} dias`}</small><small class="muted">Seus cursos aparecem primeiro na vitrine, com cartão maior.</small>${!v.gratis && M.preco != null ? '<button class="btn out sm" data-action="pg-destaque">Renovar</button>' : ''}</div>`
    : `<div class="cudest">${v.venceu ? `<p class="cuvenc">Seu Destaque venceu em ${diaMes(v.venceu)}. Seus cursos continuam na vitrine, no cartão compacto.</p>` : ''}<b>Plano Destaque</b><small class="muted">Seus cursos nas primeiras posições da vitrine, com cartão maior e borda amarela.${M.preco != null ? (M.plus && M.precoPlus != null ? ` <b>${cuPreco(M.precoPlus)}</b> por mês <s class="pgcheio">${cuPreco(M.preco)}</s> <i class="pgdesc">Desconto do Plus</i>.` : ` ${cuPreco(M.preco)} por mês.${M.precoPlus != null ? ` <span class="pgconv">Com o Plus, o Destaque sai pela metade.</span>` : ''}`) : ''}${v.gratis ? ' Vendedor novo ganha 1 mês grátis.' : ''} ${v.gratis ? ' O UniRad ativa o mês grátis para você.' : ' Pagamento por Pix, conferido pelo UniRad.'}</small>${!v.gratis ? `<button class="btn out sm" data-action="pg-destaque"${M.preco == null ? ' disabled' : ''}>${M.preco == null ? 'Em breve' : 'Quero o Destaque'}</button>` : M.pediu ? '<p class="muted small cupdok">Pedido enviado. O UniRad responde pelo sino.</p>' : '<button class="btn out sm" data-action="cu-pdest">Pedir o Destaque</button>'}</div>`;
  const item = (c) => `<div class="cumeu"><div class="row between gap8"><b class="cut">${esc(c.titulo)}</b>${cuEstTag(c.estado)}</div>
    ${c.motivo && c.estado !== 'aprovado' ? `<p class="small cumot">${c.estado === 'recusado' ? 'Motivo' : 'O que corrigir'}: ${esc(c.motivo)}</p>` : ''}
    <small class="muted">${cuOnde(c)} · ${cuPreco(c.preco)} · ${c.cliques != null ? `<b class="cucl">${c.cliques} ${c.cliques === 1 ? 'clique' : 'cliques'}</b> em "Ver curso"` : `<span class="cutrava">${ic('lock', 12)} O contador é do plano Destaque</span>`}</small>
    <div class="arow gap8 cuacts"><button class="btn out sm" data-action="cu-abrir" data-s="${esc(c.slug)}">Ver</button><button class="btn out sm" data-action="cu-editar" data-id="${c.id}">Editar</button>${M.plus && M.turboOk && c.estado === 'aprovado' ? `<button class="btn out sm" data-action="cu-turbo" data-id="${c.id}">${ic('bolt', 14)} ${c.turboAte > Date.now() ? 'Em destaque' : 'Turbinar'}</button>` : ''}${c.estado === 'aprovado' ? `<button class="btn out sm" data-action="cu-pausa" data-id="${c.id}" data-p="1">Pausar</button>` : c.estado === 'pausado' ? `<button class="btn sm" data-action="cu-pausa" data-id="${c.id}" data-p="0">Reativar</button>` : ''}<button class="btn out sm danger" data-action="cu-apagar" data-id="${c.id}">${ui.cuDel === c.id ? 'Excluir de vez' : 'Excluir'}</button></div>
    ${ui.cuDel === c.id ? '<p class="small cudelav" role="alert">Excluir apaga o curso e os cliques. Não dá para desfazer. Toque em "Excluir de vez" para confirmar.</p>' : ''}</div>`;
  return sheet('Meus cursos', `${v.conferido ? `<p class="cuconfp">${cuConf({ conferido: true })} Seus cursos mostram o selo.</p>` : ''}${dest}
    <div class="shact"><button class="btn out sm" data-action="cu-loja" data-id="${esc((ui.user || {}).id || '')}">${ic('book', 16)} Minha loja</button><button class="btn sm" data-action="cu-novo">${ic('plus', 16)} Divulgar meu curso</button></div>
    ${M.cursos.length ? M.cursos.map(item).join('') : emptyState('book', 'Nenhum curso ainda', 'Divulgue seu curso: ele aparece na vitrine depois que o UniRad aprovar.')}
    <p class="muted small cunota">Cliques: cada pessoa conta uma vez por dia em cada curso. Pausar tira o curso da vitrine sem apagar; reativar volta na hora.</p>`);
}
async function cuMeusCarrega() {
  const M0 = ui.cuMeus;
  try { const r = await Store.cursosMeus(); ui.cuMeus = { ...r, pediu: M0 && M0.pediu }; } catch (e) { ui.cuMeus = { err: e.message || 'Não deu para carregar agora.' }; }
  if (ui.modal === 'meuscursos') render();
}
async function cursoAcao2(a, el) {
  if (a === 'cu-meus') { ui.cuMeus = null; ui.cuDel = null; openOver('meuscursos'); cuMeusCarrega(); return true; }
  if (a === 'cu-editar') { const c = ((ui.cuMeus || {}).cursos || []).find((x) => x.id === el.dataset.id); if (!c) return true; ui.cuEdit = c; ui.cuMod = c.modalidade; ui.cuFoto = null; ui.cuFotoUrl = null; openOver('cursonew'); return true; }
  if (a === 'cu-apagar') {
    if (ui.cuDel !== el.dataset.id) { ui.cuDel = el.dataset.id; render(); return true; }
    let msg = '';
    const ok = await btnRoda(el, async () => { try { await Store.cursoApagar(el.dataset.id); return true; } catch (e) { msg = e.message; return false; } }, { busy: 'Excluindo…', ok: 'Excluído', err: 'Tente de novo' });
    if (!ok) { toast(msg || 'Não deu para excluir agora. Tente de novo.'); return true; }
    ui.cuDel = null; toast('Curso excluído.', false, 2500, true); setTimeout(cuMeusCarrega, 1200); return true;
  }
  if (a === 'cu-pausa') {
    const pz = el.dataset.p === '1'; let msg = '';
    const ok = await btnRoda(el, async () => { try { await Store.cursoPausa(el.dataset.id, pz); return true; } catch (e) { msg = e.message; return false; } }, { busy: pz ? 'Pausando…' : 'Reativando…', ok: pz ? 'Pausado' : 'Reativado', err: 'Tente de novo' });
    if (!ok) { toast(msg || 'Não deu agora. Tente de novo.'); return true; }
    toast(pz ? 'Curso pausado: saiu da vitrine.' : 'Curso reativado: já está na vitrine.', false, 2500, true); setTimeout(cuMeusCarrega, 1200); return true;
  }
  if (a === 'cu-loja') { if (el.dataset.id) abreLoja(el.dataset.id); return true; }
  if (a === 'cu-loja-share') { const v = ui.cuLoja && ui.cuLoja.v; if (!v) return true; const url = `${SITE}/loja/${v.slug}`; try { if (navigator.share) await navigator.share({ title: `Cursos de ${v.name} no UniRad`, url }); else { await navigator.clipboard.writeText(url); toast('Link da loja copiado.'); } } catch { /* cancelado */ } return true; }
  if (a === 'adm-cu-lemb') { el.disabled = true; try { await Store.adminVendedor(el.dataset.id, { destaque: 'lembrar' }); toast('Lembrete enviado no sino.'); } catch (e) { el.disabled = false; toast(e.message); } return true; }
  if (a === 'adm-cu-tirar') { el.disabled = true; try { await Store.adminCursoDecisao(el.dataset.id, el.dataset.v || 'retirar', ''); toast(el.dataset.v === 'aprovar' ? 'Curso de volta na vitrine.' : 'Curso tirado da vitrine. Quem vende recebe um aviso.'); } catch (e) { toast(e.message); } return admLoad('cur'), true; }
  if (a === 'cu-pdest') { el.disabled = true; try { await Store.sendFeedback('sugestao', 'Quero o plano Destaque para os meus cursos (pedido feito em Meus cursos).'); if (ui.cuMeus) ui.cuMeus.pediu = true; toast('Pedido enviado ao UniRad.'); } catch (e) { el.disabled = false; toast(e.message); } render(); return true; }
  /* Painel do fundador, aba Cursos */
  if (a === 'adm-cu-ok') { el.disabled = true; try { await Store.adminCursoDecisao(el.dataset.id, 'aprovar', ''); toast('Curso aprovado. Já aparece na vitrine.'); } catch (e) { toast(e.message); } return admLoad('cur'), true; }
  if (a === 'adm-cu-mot') { ui.adm.cuMot = ui.adm.cuMot && ui.adm.cuMot.id === el.dataset.id && ui.adm.cuMot.acao === el.dataset.acao ? null : { id: el.dataset.id, acao: el.dataset.acao }; render(); const t = document.getElementById('cuMotTx'); if (t) t.focus(); return true; }
  if (a === 'adm-cu-env') {
    const mo = ui.adm.cuMot, tx = (document.getElementById('cuMotTx') || {}).value || ''; if (!mo) return true;
    if (tx.trim().length < 3) { toast(mo.acao === 'recusar' ? 'Escreva o motivo da recusa.' : 'Escreva o que precisa corrigir.'); return true; }
    el.disabled = true; try { await Store.adminCursoDecisao(mo.id, mo.acao, tx.trim()); ui.adm.cuMot = null; toast(mo.acao === 'recusar' ? 'Curso recusado. Quem vende recebe o motivo.' : 'Pedido de correção enviado.'); } catch (e) { el.disabled = false; toast(e.message); return true; } return admLoad('cur'), true;
  }
  if (a === 'adm-cu-selo') { el.disabled = true; try { await Store.adminVendedor(el.dataset.id, { conferido: el.dataset.on === '1' }); toast(el.dataset.on === '1' ? 'Selo Vendedor conferido dado.' : 'Selo tirado.'); } catch (e) { toast(e.message); } return admLoad('cur'), true; }
  if (a === 'adm-cu-dest') { el.disabled = true; try { const r = await Store.adminVendedor(el.dataset.id, { destaque: el.dataset.v }); toast(el.dataset.v === 'tirar' ? 'Destaque tirado.' : `Destaque ativo até ${diaMes(r.destaque)}${r.gratis ? ' (mês grátis)' : ''}.`); } catch (e) { toast(e.message); } return admLoad('cur'), true; }
  if (a === 'adm-cu-preco') { const v = precoVal((document.getElementById('cuPrecoIn') || {}).value); try { const r = await Store.adminCursosPreco(v); toast(r.preco == null ? 'Preço do plano: a definir.' : `Preço do plano: ${cuPreco(r.preco)} por mês.`); } catch (e) { toast(e.message); return true; } return admLoad('cur'), true; }
  return false;
}
MODAIS_EXTRA.meuscursos = () => modalMeusCursos(); VOLTA_UM.add('meuscursos');
/* aba Cursos do Painel: fila para aprovar, preço do plano Destaque e vendedores (cursos, cliques, selo, Destaque) */
function cursosPanel(A) {
  const d = A.cur;
  if (!d) return loadingBox;
  if (d.err) return `<p class="muted small">${esc(d.err)}</p>`;
  const mot = A.cuMot;
  const fila = d.fila.length ? d.fila.map((c) => `<div class="acard cufila">${c.imagem ? `<img class="aimg" src="${imgUrl(c.imagem)}" alt="" loading="lazy">` : ''}<b>${esc(c.titulo)}</b>
    <small class="muted">${cuOnde(c)} · ${cuPreco(c.preco)} · por ${esc(c.vendedor.name)}${selo(c.vendedor)}</small>
    <p class="small" style="margin:6px 0">${esc(c.descricao)}</p><a class="small culk" href="${esc(cuHref(c.link))}" target="_blank" rel="noopener noreferrer nofollow">${esc(c.link)}</a>
    ${mot && mot.id === c.id ? `<div class="lnkbox"><p class="muted small">${mot.acao === 'recusar' ? 'Motivo da recusa (quem vende recebe no sino):' : 'O que precisa corrigir (quem vende recebe no sino):'}</p><textarea id="cuMotTx" rows="2" maxlength="200" style="width:100%;font-size:16px"></textarea><div class="arow gap8" style="margin-top:6px"><button class="btn out small" data-action="adm-cu-mot" data-id="${c.id}" data-acao="${mot.acao}">Cancelar</button><button class="btn small" data-action="adm-cu-env">${mot.acao === 'recusar' ? 'Recusar' : 'Pedir correção'}</button></div></div>`
      : `<div class="arow gap8"><button class="btn small" data-action="adm-cu-ok" data-id="${c.id}">Aprovar</button><button class="btn out small" data-action="adm-cu-mot" data-id="${c.id}" data-acao="corrigir">Pedir correção</button><button class="btn out small danger" data-action="adm-cu-mot" data-id="${c.id}" data-acao="recusar">Recusar</button></div>`}</div>`).join('') : '<p class="muted small">Nenhum curso esperando aprovação.</p>';
  const preco = `<div class="acard"><b>Plano Destaque</b><p class="muted small" style="margin:4px 0 8px">Preço por mês que os vendedores veem em Meus cursos. Nada é cobrado agora: você ativa o Destaque à mão (o primeiro mês de cada vendedor é grátis).</p><div class="row gap8"><input id="cuPrecoIn" aria-label="Preço do plano em reais" data-preco inputmode="numeric" autocomplete="off" maxlength="15" value="${esc(precoCampo(precoTxt(d.preco)))}" style="flex:1;font-size:16px"><button class="btn small" data-action="adm-cu-preco">Salvar</button></div><p class="muted small" style="margin:6px 0 0">Agora: ${d.preco != null ? cuPreco(d.preco) + ' por mês' : 'a definir'}.</p></div>`;
  const vend = d.vendedores.length ? d.vendedores.map((v) => `<div class="acard cuvend"><div class="row between gap8"><b>${esc(v.name)}${selo(v)}</b><small class="muted">${v.cursos.length} ${v.cursos.length === 1 ? 'curso' : 'cursos'} · <b>${v.cliques}</b> ${v.cliques === 1 ? 'clique' : 'cliques'}</small></div>
    <div class="cuvtags">${v.conferido ? cuConf({ conferido: true }) : ''}${v.destaque ? `<span class="cutag in">Destaque até ${diaMes(v.destaque)}</span>` : ''}</div>
    ${v.cursos.map((c) => `<div class="arow2"><span><b>${esc(c.titulo)}</b></span><small class="muted">${(CU_EST[c.estado] || [c.estado])[0]} · ${c.cliques} ${c.cliques === 1 ? 'clique' : 'cliques'}</small>${c.estado === 'aprovado' ? `<button class="linkbtn small danger" data-action="adm-cu-tirar" data-id="${c.id}">Tirar da vitrine</button>` : c.estado === 'retirado' ? `<button class="linkbtn small" data-action="adm-cu-tirar" data-id="${c.id}" data-v="aprovar">Voltar à vitrine</button>` : ''}</div>`).join('')}
    <div class="arow gap8"><button class="btn out small" data-action="adm-cu-selo" data-id="${v.id}" data-on="${v.conferido ? 0 : 1}">${v.conferido ? 'Tirar selo Vendedor conferido' : 'Dar selo Vendedor conferido'}</button><button class="btn small" data-action="adm-cu-dest" data-id="${v.id}" data-v="ativar">${v.gratis ? 'Ativar Destaque (1 mês grátis)' : v.destaque ? 'Mais 1 mês de Destaque' : 'Ativar Destaque (1 mês)'}</button>${v.destaque ? `<button class="btn out small danger" data-action="adm-cu-dest" data-id="${v.id}" data-v="tirar">Tirar Destaque</button>` : ''}</div></div>`).join('') : '<p class="muted small">Ninguém divulgou curso ainda.</p>';
  /* quem vence nos próximos 7 dias ou venceu nos últimos 15 (como na aba Selos): Renovar, Lembrar, Tirar destaque */
  const agora = Date.now(), DD = 86400000;
  const venc = d.vendedores.filter((v) => v.ate && v.ate > agora - 15 * DD && v.ate < agora + 7 * DD).sort((a, b) => a.ate - b.ate);
  const vencH = venc.length ? venc.map((v) => { const f = Math.ceil((v.ate - agora) / DD); return `<div class="acard cuvenc2"><div class="row between gap8"><b>${esc(v.name)}${selo(v)}</b><span class="atag ${f <= 0 ? 'bad' : 'warn'}">${f <= 0 ? `Venceu em ${diaMes(v.ate)}` : f <= 1 ? 'Vence hoje' : `Vence em ${f} dias`}</span></div>
    <div class="arow gap8"><button class="btn small" data-action="adm-cu-dest" data-id="${v.id}" data-v="ativar">Renovar (1 mês)</button><button class="btn out small" data-action="adm-cu-lemb" data-id="${v.id}">Lembrar</button>${f > 0 ? `<button class="btn out small danger" data-action="adm-cu-dest" data-id="${v.id}" data-v="tirar">Tirar destaque</button>` : ''}</div></div>`; }).join('') : '<p class="muted small" style="margin:0 4px 8px">Ninguém vence nos próximos 7 dias.</p>';
  return `<h4 class="usec" style="margin:4px 4px 6px">Cursos para aprovar${d.fila.length ? ` (${d.fila.length})` : ''}</h4>${fila}<h4 class="usec" style="margin:16px 4px 6px">Destaque: vencimentos${venc.length ? ` (${venc.length})` : ''}</h4>${vencH}${preco}<h4 class="usec" style="margin:16px 4px 6px">Vendedores</h4>${vend}`;
}
/* página pública do post (/s/ID) para quem ainda não tem conta */
function screenPubPost() {
  const v = ui.pubView || {};
  const d = v.post;
  const card = !d ? `<div class="pubcard"><p class="muted center">${v.err ? 'Esta publicação não está disponível.' : 'Carregando…'}</p></div>`
    : `<article class="pubcard"><div class="pubhead">${d.official ? `<span class="avofc">${logo(44)}</span>` : d.avatar ? `<img class="avatar" src="/s/${d.id}/autor" alt="">` : `<div class="avatar ini av${hue(d.author)}">${esc(initials(d.author))}</div>`}<div><b>${esc(d.author)}</b>${selo(d)}<div class="muted small">${agoA(d)}</div></div></div>
      <p class="body">${esc(d.text)}</p>${d.image ? `<img class="pubimg" src="/s/${d.id}/foto" alt="Foto da publicação">` : ''}${d.poll ? '<p class="muted small">Enquete: entre para ver e votar.</p>' : ''}</article>`;
  return `<main class="welcome pubpage">
    <div class="pubtop"><span class="wlogo">${emblem({ size: 56, text: false })}</span><b class="brand">UniRad</b></div>
    ${card}
    <p class="lead">Faça parte da rede da radiologia</p>
    <p class="muted center">Crie sua conta com seu CRTR para comentar, reagir e ver mais publicações como esta.</p>
    <button class="btn big" data-action="go-signup">Criar conta no UniRad</button>
    <button class="btn out" data-action="go-login">Já tenho conta</button>
  </main>`;
}
/* ---------- Painel do fundador ---------- */
/* Visão: quadros que abrem ao tocar e só então carregam (para não pesar o banco) */
const ADM_Q = [['acao', 'Precisa de você'], ['cadastros', 'Cadastros novos'], ['alertas', 'Alertas de risco'], ['atividade', 'Atividade']];
function admQuadros(A) {
  A.qo = A.qo || {}; A.qd = A.qd || {};
  return `<div class="aqs">${ADM_Q.map(([k, l]) => { const on = !!A.qo[k], d = A.qd[k]; return `<div class="acard aq${on ? ' on' : ''}" id="aq-${k}"><button type="button" class="aqh" data-action="adm-q" data-v="${k}" aria-expanded="${on}"><b>${l}</b>${ic(on ? 'chevd' : 'chev', 18)}</button>${on ? `<div class="aqb">${!d ? '<p class="muted small">Carregando…</p>' : d.err ? `<p class="muted small">${esc(d.err)}</p>` : admQHtml(k, d, A)}</div>` : ''}</div>`; }).join('')}</div>`;
}
const aqBars = (xs, lab) => { const mx = Math.max(1, ...xs); return `<div class="aqbars" role="img" aria-label="${lab}">${xs.map((n) => `<i style="height:${Math.max(2, Math.round((n / mx) * 40))}px" title="${n}"></i>`).join('')}</div>`; };
const aqNome = (x) => `<button type="button" class="aqn" data-action="adm-find" data-q="${esc(x.name)}">${esc(x.name)}</button>`;
function admQHtml(k, d, A) {
  if (k === 'acao') {
    const it = [['CRTR para conferir', d.crtr, 'usr', 'pending'], ['Estudantes para revisar', d.est, 'usr', 'est'], ['Suspeitos (matrícula fora das regras)', d.sus, 'usr', 'suspeitos'], ['Denúncias de posts', d.posts, 'mod', ''], ['Denúncias de mensagens', d.msgs, 'mod', ''], ['Pedidos de senha', d.pw, 'usr', 'senha']];
    const tot = it.reduce((s, x) => s + x[1], 0);
    return `${tot ? '' : '<p class="aqok">Tudo em dia. Nada esperando você.</p>'}${it.map(([l, n, t, f]) => `<button type="button" class="aqrow${n ? ' tem' : ''}" data-action="adm-go" data-t="${t}" data-f="${f}"><span>${l}</span><b>${n}</b>${ic('chev', 16)}</button>`).join('')}
      <div class="aqsub">Pedidos de correção enviados (30 dias): <b>${d.fix.length}</b> ${d.fix.length === 1 ? 'pessoa' : 'pessoas'}</div>${d.fix.length ? `<div class="aqnomes">${d.fix.map(aqNome).join('')}</div>` : ''}
      <p class="muted small">Relatos de atraso não têm fila de aprovação: aparecem direto no mural.</p>`;
  }
  if (k === 'cadastros') {
    const per = A.qper || 'd7', x = d[per], mx = Math.max(1, ...x.reg.map((r) => r.n));
    return `<div class="segtabs adays">${[['hoje', 'Hoje'], ['d7', '7 dias'], ['d30', '30 dias']].map(([v, l]) => `<button type="button" class="${per === v ? 'on' : ''}" data-action="adm-qper" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="aqbig"><b>${x.n}</b> cadastros</div>
      <div class="agrid aq3"><div class="astat"><div class="muted small">Técnicos</div><div class="av">${x.por.tecnico}</div></div><div class="astat"><div class="muted small">Tecnólogos</div><div class="av">${x.por.tecnologo}</div></div><div class="astat"><div class="muted small">Estudantes</div><div class="av">${x.por.est}</div></div></div>
      <div class="aqsub">Por região</div>${x.reg.map((r) => `<div class="areg"><span>${esc(regionLabel(r.r).split(' · ')[0])}</span><div class="atrk"><div style="width:${Math.round((r.n / mx) * 100)}%"></div></div><b>${r.n}</b></div>`).join('') || '<p class="muted small">Ninguém nesse período.</p>'}
      <div class="aqsub">Por dia (30 dias)</div>${aqBars(d.dias, 'Cadastros por dia nos últimos 30 dias')}`;
  }
  if (k === 'alertas') {
    const sec = (t, h) => `<div class="aqal"><b>${ic('alert', 16)} ${t}</b>${h}</div>`;
    const out = [];
    if (d.pico) out.push(sec('Pico de cadastros', `<p class="small">${d.pico.h1} na última hora · ${d.pico.d1} nas últimas 24 h (média da semana: ${d.pico.med} por dia)</p>`));
    if (d.emails.length) out.push(sec('E-mails parecidos (7 dias)', d.emails.map((g) => `<div class="aqnomes">${g.slice(0, 6).map(aqNome).join('')}${g.length > 6 ? `<span class="muted small">+${g.length - 6}</span>` : ''}</div>`).join('')));
    if (d.mats.length) out.push(sec('Mesma matrícula em várias contas', `<p class="small">${d.mats.map((x) => `${esc(x.v)} (${x.n} contas)`).join(' · ')}</p>`));
    if (d.crtrs.length) out.push(sec('Mesmo CRTR em várias contas', `<p class="small">${d.crtrs.map((x) => `${esc(x.v)} (${x.n} contas)`).join(' · ')}</p>`));
    if (d.links.length) out.push(sec('Conta nova postando link no primeiro dia', `<div class="aqnomes">${d.links.map(aqNome).join('')}</div>`));
    if (d.susp.length) out.push(sec('Contas suspensas (as mais novas)', `<div class="aqnomes">${d.susp.map(aqNome).join('')}</div>`));
    return out.join('') || '<p class="aqok">Nenhum alerta agora.</p>';
  }
  const soma = (xs) => xs.reduce((s, n) => s + n, 0);
  return `<div class="agrid aq3"><div class="astat"><div class="muted small">Ativos hoje</div><div class="av">${d.hoje}</div></div><div class="astat"><div class="muted small">Ativos 7 dias</div><div class="av">${d.d7}</div></div><div class="astat"><div class="muted small">Usuários</div><div class="av">${d.total}</div></div></div>
    <div class="aqsub">Posts por dia (14 dias): <b>${soma(d.posts)}</b></div>${aqBars(d.posts, 'Posts por dia')}
    <div class="aqsub">Comentários por dia (14 dias): <b>${soma(d.comments)}</b></div>${aqBars(d.comments, 'Comentários por dia')}
    <div class="aqsub">Relatos de atraso por dia (14 dias): <b>${soma(d.delays)}</b></div>${aqBars(d.delays, 'Relatos por dia')}
    <div class="aqsub">Cadastros por semana (8 semanas)</div>${aqBars(d.sem, 'Cadastros por semana')}`;
}
const ADM_TABS = [['vis', 'Visão'], ['mod', 'Moderação'], ['usr', 'Usuários'], ['selo', 'Selos'], ['agd', 'Agenda'], ['avi', 'Mais']];
/* Painel › Visão: "Online agora", "Ativos hoje" (dia de Manaus) e "Últimas 24 horas". Só números, sem nomes.
   Atualiza sozinho a cada 1 minuto, só com o Painel aberto na Visão e o app à vista; o servidor guarda a conta 1 minuto. */
/* hora de Manaus (17:01), para "Atualizado às" */
const horaManaus = (t) => { try { return new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Manaus' }); } catch { return ''; } };
/* Retorno dos botões de atualizar (Painel, "Procurar atualização", puxar para atualizar), sempre igual:
   carregando ("Atualizando...") por pelo menos 0,8 s; depois "Atualizado" com check verde por 3 s; erro: "Tente de novo" em vermelho por 3 s. */
const BTN_MIN = 800, BTN_FIM = 3000;
const ICK = '<svg class="bok" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polyline points="20 6 9 17 4 12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const btnFase = (f, txt) => (f === 'busy' ? `<i class="bspin" aria-hidden="true"></i>${txt.busy || 'Atualizando...'}` : f === 'ok' ? `${ICK}${txt.ok || 'Atualizado'}` : f === 'err' ? (txt.err || 'Tente de novo') : txt.ini);
const btnCls = (f) => (f === 'busy' ? ' busy' : f === 'ok' ? ' bok-on' : f === 'err' ? ' berr' : '');
/* botão que fica na tela (sem refazer a tela): roda fn com o retorno completo; fn devolve false quando dá erro */
async function btnRoda(el, fn, txt) {
  if (!el || el.dataset.fase === 'busy') return;
  clearTimeout(el._btnT); /* tocar de novo durante "Atualizado" começa outra vez */
  const ini = el._ini || (el._ini = el.innerHTML), t0 = Date.now(), set = (f) => { el.dataset.fase = f; el.className = el.className.replace(/ (busy|bok-on|berr)\b/g, '') + btnCls(f); el.innerHTML = btnFase(f, { ...txt, ini }); el.disabled = f === 'busy'; if (f === 'busy') el.setAttribute('aria-busy', 'true'); else el.removeAttribute('aria-busy'); };
  set('busy');
  let ok = false; try { ok = (await fn()) !== false; } catch { ok = false; }
  await new Promise((r) => setTimeout(r, Math.max(0, BTN_MIN - (Date.now() - t0))));
  set(ok ? 'ok' : 'err');
  el._btnT = setTimeout(() => { delete el.dataset.fase; el.className = el.className.replace(/ (busy|bok-on|berr)\b/g, ''); el.innerHTML = ini; el.disabled = false; }, BTN_FIM);
  return ok;
}
/* Painel: linha fixa embaixo do botão ("Atualizado às 17:01" ou "Não deu para atualizar.") */
const admAtuTxt = (st) => `<span class="aatu${st.err ? ' err' : ''}" role="status">${st.err ? 'Não deu para atualizar.' : st.at ? `Atualizado às ${horaManaus(st.at)}` : ''}</span>`;
const admAtuBtn = (st, action) => `<button type="button" class="btn out sm abtu${btnCls(st.fase)}" data-action="${action}"${st.fase === 'busy' ? ' disabled aria-busy="true"' : ''}>${btnFase(st.fase, { ini: 'Atualizar' })}</button>`;
function admOnl(o) {
  if (!o) return '';
  const A = ui.adm || {}, st = A.onlSt || (A.onlSt = { at: o.em || Date.now(), fase: '', err: false });
  const n = (t, v, on) => `<div class="astat${on ? ' on' : ''}"><div class="muted small">${t}</div><div class="av">${v | 0}</div></div>`;
  return `<div class="acard aonl" id="aonl"><b>Agora no UniRad</b><div class="agrid3">${n('Online agora', o.online, true)}${n('Ativos hoje', o.hoje)}${n('Últimas 24 horas', o.h24)}</div>
    <div class="arod"><small class="muted">Atualiza sozinho a cada 1 minuto. Só números, sem nomes. "Hoje" segue o horário de Manaus.</small><div class="abox">${admAtuBtn(st, 'adm-onl')}${admAtuTxt(st)}</div></div></div>`;
}
/* manual: "Atualizando..." por pelo menos 0,8 s, depois "Atualizado" com check (ou "Tente de novo") por 3 s.
   Automático (a cada 1 minuto): só troca os números e a hora, sem mexer no botão. Troca só o cartão, sem refazer a tela. */
async function admOnlTick(manual) {
  const A = ui.adm; if (!A || ui.modal !== 'admin' || A.tab !== 'vis' || document.hidden || Store.mode !== 'api') return;
  const st = A.onlSt || (A.onlSt = { at: 0, fase: '', err: false });
  if (st.fase === 'busy') return;
  const pinta = () => { const el = document.getElementById('aonl'); if (el && ui.modal === 'admin' && A.tab === 'vis' && A.onl) el.outerHTML = admOnl(A.onl); };
  if (manual) { clearTimeout(st.tm); st.fase = 'busy'; pinta(); }
  const t0 = Date.now(); let ok = true;
  try { const o = await Store.adminOnline(); A.onl = o; st.at = o.em || Date.now(); st.err = false; } catch { ok = false; st.err = true; }
  if (!manual) { pinta(); return; }
  await new Promise((r) => setTimeout(r, Math.max(0, BTN_MIN - (Date.now() - t0))));
  st.fase = ok ? 'ok' : 'err'; pinta();
  st.tm = setTimeout(() => { st.fase = ''; pinta(); }, BTN_FIM);
}
setInterval(() => admOnlTick(false), 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) admOnlTick(false); });
/* ===== Pedir correção ===== */
const CORR_MOT = { crtr: 'CRTR errado', mat: 'Matrícula errada', escola: 'Escola ou curso errado', outro: 'Outro' };
const CORR_DO_TIPO = { crtr: ['crtr', 'outro'], est: ['mat', 'escola', 'outro'] };
function corrForm(F, u) {
  const ops = CORR_DO_TIPO[F.k] || CORR_DO_TIPO.crtr;
  return `<div class="lnkbox corrform"><p class="muted small">Motivo da correção (a pessoa vê no topo do Início, no sino, no celular e por e-mail):</p>
    <div class="corrmots" role="radiogroup" aria-label="Motivo">${ops.map((k) => `<button type="button" role="radio" aria-checked="${F.motivo === k}" class="chip2${F.motivo === k ? ' on' : ''}" data-action="adm-corr-mot" data-v="${k}">${CORR_MOT[k]}</button>`).join('')}</div>
    <input id="corrNota" maxlength="140" placeholder="${F.motivo === 'outro' ? 'Escreva o que precisa corrigir (obrigatório)' : 'Uma linha a mais (opcional)'}" value="${esc(F.nota || '')}" autocomplete="off">
    <p class="muted small">Prazo de 7 dias, contado de quando a pessoa abrir o app e vir o cartão. Lembretes nos dias 3 e 6. Depois, a conta fica limitada (não suspensa) até corrigir.</p>
    <div class="arow gap8"><button class="btn small" data-action="adm-corr-env" data-id="${u.id}">Enviar pedido</button><button class="btn out small" data-action="adm-corr-canc">Cancelar</button></div></div>`;
}
const corrDados = (o, tipo) => !o ? '' : tipo === 'est' ? `Matrícula ${esc(o.mat || '–')} · ${esc(o.escola || '–')} · ${esc(o.curso || '–')}` : `CRTR ${esc(String(o.crtr || '–'))} · ${esc(o.funcao || '–')} · ${esc(regionLabel(o.regiao).split(' · ')[0] || '–')}`;
function corrPainel(A) {
  const L = A.corrL;
  if (!L) return loadingBox;
  if (L.off) return '<p class="muted small">Falta aplicar a migração do "Pedir correção".</p>';
  if (!L.itens.length) return '<p class="muted small">Ninguém aguardando correção.</p>';
  return `<div class="corrlista">${L.itens.map((c) => {
    const sit = c.estado === 'corrigido' ? `<span class="atag good">Corrigiu · conferir</span>` : c.limitada ? '<span class="atag bad">Limitada</span>' : !c.visto ? '<span class="atag warn">Ainda não viu</span>' : `<span class="atag warn">${c.dias} ${c.dias === 1 ? 'dia restante' : 'dias restantes'}</span>`;
    return `<div class="acard corrit" data-id="${c.id}"><div class="row between"><b>${esc(c.name)}</b>${sit}</div>
      <p class="small"><b>${esc(c.motivoTxt)}</b>${c.nota ? ` · ${esc(c.nota)}` : ''}</p>
      <p class="muted small">Pedido ${ago(c.pedido)} · ${c.visto ? `viu ${ago(c.visto)}` : 'ainda não abriu o app'}</p>
      <div class="corrdif"><span><small class="muted">Antes</small>${corrDados(c.antes, c.tipo)}</span>${c.depois ? `<span><small class="muted">Depois</small>${corrDados(c.depois, c.tipo)}</span>` : '<span><small class="muted">Depois</small>ainda não corrigiu</span>'}</div>
      <div class="corrbts"><button class="btn small" data-action="adm-corr-acao" data-acao="ok" data-id="${c.id}">Ok, pode ficar</button><button class="btn out small" data-action="adm-corr-acao" data-acao="denovo" data-id="${c.id}">Pedir de novo</button>${c.estado === 'aberto' ? `<button class="btn out small" data-action="adm-corr-acao" data-acao="mais7" data-id="${c.id}">Dar mais 7 dias</button>` : ''}<button class="btn out small danger" data-action="adm-corr-acao" data-acao="suspender" data-id="${c.id}">Suspender</button></div></div>`;
  }).join('')}</div>`;
}
/* cartão FIXO no topo do Início: não some até a pessoa corrigir */
function corrCard() {
  const c = Store.mode === 'api' && ui.user && !atuOn() && ui.user.corr;
  if (!c) return '';
  if (!c.visto && !ui.corrVisto) { ui.corrVisto = true; Store.corrVisto().then((r) => { if (r && r.prazo && ui.user.corr) { ui.user.corr = { ...ui.user.corr, visto: true, prazo: r.prazo }; render(); } }).catch(() => {}); }
  const dias = c.prazo ? Math.max(0, Math.ceil((c.prazo - Date.now()) / 86400000)) : 7;
  const sub = c.limitada ? 'Sua conta está limitada: você entra e lê, mas não publica, não comenta e não relata atraso. Corrija para liberar na hora.' : `Você tem ${dias} ${dias === 1 ? 'dia' : 'dias'} para corrigir. Depois, a conta fica limitada (sem publicar nem comentar) até você corrigir.`;
  return `<section class="corrcard${c.limitada ? ' lim' : ''}" role="alert" aria-label="Correção pedida pelo UniRad"><span class="corric" aria-hidden="true">${ic('alert', 22)}</span><div class="corrtx"><b>Confira seus dados: ${esc(c.motivoTxt)}</b>${c.nota ? `<p>${esc(c.nota)}</p>` : ''}<small>${sub}</small></div><button type="button" class="btn corrbtn" data-action="${c.tipo === 'est' ? 'estfix-open' : 'crtrfix-open'}">Corrigir agora</button></section>`;
}
function modalAdmin() {
  const A = ui.adm || (ui.adm = { tab: 'vis', f: 'pending', q: '' });
  const tabs = `<div class="utabs adm">${ADM_TABS.map(([k, l]) => `<button class="${A.tab === k ? 'on' : ''}" data-action="adm-tab" data-v="${k}">${l}${k === 'mod' && A.ov && A.ov.reports ? `<i class="cnt">${A.ov.reports}</i>` : ''}</button>`).join('')}</div>`;
  const load = loadingBox;
  const stat = (t, v, s, c) => `<div class="astat"><div class="muted small">${t}</div><div class="av" ${c ? `style="color:${c}"` : ''}>${v}</div>${s ? `<div class="small ok">${s}</div>` : ''}</div>`;
  let body = '';
  if (A.tab === 'vis') {
    const o = A.ov;
    if (!o) body = load; else {
      const mx = Math.max(1, ...o.series), tot = Math.max(1, ...o.regions.map((r) => r.n));
      const sec = o.adminFails >= 3 ? `<div class="acard secwarn"><b>⚠ Atenção à sua conta</b><p class="muted">${o.adminFails} tentativas erradas de senha em conta de administrador nas últimas 24h. Se não foi você, troque sua senha.</p></div>` : o.loginFails ? `<p class="muted secnote">${o.loginFails} tentativas de login erradas nas últimas 24h (bloqueadas automaticamente após 5).</p>` : '';
      body = sec + admFila(A) + admQuadros(A) + admOnl(A.onl) + `<div class="agrid">${stat('Usuários', o.users, o.newToday ? `+${o.newToday} hoje` : '')}${stat('Ativos (7 dias)', o.active7, o.users ? Math.round((o.active7 / o.users) * 100) + '%' : '')}${stat('Posts hoje', o.postsToday)}${stat('Relatos de atraso', o.delays, o.delaysToday ? `+${o.delaysToday} hoje` : '', '#c0392b')}${stat('Status ativos', o.stories)}${stat('A conferir', o.pending, 'novos CRTR', '#b26a00')}${o.estNew !== undefined ? stat('Estudantes novos', o.estNew, 'para olhar', '#a37a00') : ''}</div>
      ${wide() ? '<div class="a2col">' : ''}<div class="acard"><div class="row between"><b>Crescimento</b><div class="segtabs adays">${[7, 30, 90].map((d) => `<button class="${(A.days || 7) === d ? 'on' : ''}" data-action="adm-days" data-v="${d}">${d} dias</button>`).join('')}</div></div>
        <div class="muted small" style="margin:6px 0">+${o.series.reduce((s, n) => s + n, 0)} cadastros em ${o.days || 7} dias · de ${o.before} para ${o.users} usuários</div>
        <div class="abars ${o.series.length > 10 ? 'dense' : ''}">${o.series.map((n) => `<div class="ab"><i style="height:${Math.max(3, Math.round((n / mx) * 56))}px"></i>${o.series.length > 10 ? '' : `<small>${n}</small>`}</div>`).join('')}</div>
        ${o.series.length > 10 ? '<div class="row between muted small"><span>há ' + o.series.length + ' dias</span><span>hoje</span></div>' : ''}</div>
      <div class="acard"><b>Usuários por região</b>${o.regions.map((r) => `<div class="areg"><span>${esc(regionLabel(r.region).split(' · ')[0])}</span><div class="atrk"><div style="width:${Math.round((r.n / tot) * 100)}%"></div></div><b>${r.n}</b></div>`).join('') || '<p class="muted small">Sem cadastros ainda.</p>'}</div>${wide() ? '</div>' : ''}`;
    }
  } else if (A.tab === 'mod') {
    const r = A.rep;
    body = !r ? load : `<p class="muted small">${r.length ? `${r.length} ${r.length > 1 ? 'itens esperando' : 'item esperando'} decisão. Posts com 3 denúncias ficam ocultos até você decidir.` : 'Nada esperando decisão. Tudo em ordem.'}</p>${r.map((x) => `<div class="acard"><div class="arow"><span class="muted small">${x.anon ? 'Anônimo · ' : ''}${esc(x.author)} · ${esc(regionLabel(x.region).split(' · ')[0])}</span><b class="red small">${x.n} ${x.n > 1 ? 'denúncias' : 'denúncia'}${x.hidden ? ' · oculto' : ''}</b></div><p style="margin:8px 0 12px">${esc(x.text).slice(0, 400)}</p>${x.image ? `<img class="aimg" src="${imgUrl(x.image)}" alt="" loading="lazy">` : ''}<div class="arow gap8"><button class="btn out small" data-action="adm-keep" data-id="${x.id}">Manter</button><button class="btn small" data-action="adm-del" data-id="${x.id}">Apagar</button><button class="btn out small danger full" data-action="adm-del" data-id="${x.id}" data-suspend="1" ${x.suspended ? 'disabled' : ''}>${x.suspended ? 'Já suspenso' : 'Apagar e suspender'}</button></div></div>`).join('')}${(A.mrep || []).length ? `<h4 class="usec" style="margin:16px 4px 6px">Mensagens denunciadas</h4>${A.mrep.map((x) => `<div class="acard"><div class="arow"><span class="muted small">${esc(x.reported)} · denunciado por ${esc(x.reporter)}</span><span class="muted small">${ago(x.t)}</span></div><p class="muted small" style="margin:6px 0 0">${esc(x.reporter)} já fez ${x.rtot} denúncia${x.rtot > 1 ? 's' : ''} · ${esc(x.reported)} já foi denunciado ${x.dtot}x por ${x.dppl} pessoa${x.dppl > 1 ? 's' : ''}</p><p style="margin:8px 0 12px;white-space:pre-line">${esc(x.text.replace(/\n?\[foto:[^\]]+\]/, '')).slice(0, 1500)}</p>${(x.text.match(/\[foto:([^\]]+)\]/) || [])[1] ? `<img class="bimg" src="${imgUrl(x.text.match(/\[foto:([^\]]+)\]/)[1])}" alt="Foto denunciada">` : ''}<div class="arow gap8"><button class="btn out small" data-action="adm-mr" data-act="dismiss" data-id="${x.id}">Descartar</button>${x.gone ? '<span class="muted small">Conta já apagada</span>' : `<button class="btn out small danger" data-action="adm-mr" data-act="suspend" data-id="${x.id}" ${x.suspended ? 'disabled' : ''}>${x.suspended ? 'Já suspenso' : 'Suspender autor'}</button>`}</div></div>`).join('')}` : ''}`;
  } else if (A.tab === 'usr') {
    const fl = [['pending', 'A conferir'], ['corr', 'Aguardando correção'], ['est', 'Estudantes'], ['suspeitos', 'Suspeitos'], ['senha', 'Senha'], ['all', 'Todos'], ['suspended', 'Suspensos']];
    const us = A.us;
    if (A.f === 'corr') body = `<div class="chips">${fl.map(([v, l]) => `<button type="button" class="chip2 ${A.f === v ? 'on' : ''}" data-action="adm-f" data-v="${v}">${l}</button>`).join('')}</div>${corrPainel(A)}`; else
    body = `<input class="asearch" id="admq" type="search" placeholder="Buscar nome, CRTR ou e-mail…" value="${esc(A.q)}" autocomplete="off"><div class="chips">${fl.map(([v, l]) => `<button type="button" class="chip2 ${A.f === v ? 'on' : ''}" data-action="adm-f" data-v="${v}">${l}</button>`).join('')}</div>
      ${!us ? load : `<div class="acard flush" id="admlist">${wide() && us.length ? '<div class="authead" aria-hidden="true"><span></span><span>Nome</span><span>CRTR</span><span>Região</span><span>Visto</span><span>Situação</span></div>' : ''}${us.map((u) => `<button class="aurow ${A.sel === u.id ? 'sel' : ''}${wide() ? ' tbl' : ''}" data-action="adm-sel" data-id="${u.id}">${avatar(u.name, u.avatar, 'sm')}${wide() ? `<span class="aun"><b>${esc(u.name)}${u.verde ? gseal(u.verde) : ''}</b><small class="muted">cadastro ${ago(u.t)}</small>${estFlags(u)}</span><span>${u.est ? `${sbadge(1)} ${esc(u.est.mat)}` : esc(u.crtr)}</span><span>${esc(regionLabel(u.region).split(' · ')[0])}</span><span class="muted">${u.seen ? ago(u.seen) : '—'}</span>` : `<span class="aun"><b>${esc(u.name)}${u.verde ? gseal(u.verde) : ''}</b><small class="muted">${u.est ? `${sbadge(1)} Matrícula ${esc(u.est.mat)}` : `CRTR ${esc(u.crtr)}`} · ${esc(regionLabel(u.region).split(' · ')[0])} · ${ago(u.t)}</small>${estFlags(u)}</span>`}<span class="atag ${u.suspended ? 'bad' : u.pw ? 'warn' : u.est ? (u.est.ok ? 'estok' : 'est') : u.verified ? 'good' : 'warn'}">${u.suspended ? 'Suspenso' : u.pw ? 'Pediu senha' : u.est ? (u.est.ok ? 'Estudante' : 'Olhar') : u.verified ? 'Verificado' : 'Conferir'}</span></button>${A.sel === u.id ? `<div class="aact">${u.est ? `<div class="estbox"><div><span class="muted small">Curso</span><b>${esc(u.est.course || 'Não informado')}</b></div><div><span class="muted small">Escola ou faculdade</span><b>${esc(u.est.school)}</b></div><div><span class="muted small">Número da matrícula (sigilo: só você vê)</span><b>${esc(u.est.mat)}</b></div><div><span class="muted small">E-mail</span><b>${esc(u.est.email || '')}</b></div></div>
      <ul class="estsig">${u.est.sus ? `<li class="bad">${ic('alert', 14)} Matrícula fora das regras novas (curta, sem número, repetida ou de teste)</li>` : ''}${u.est.dup ? `<li class="bad">${ic('alert', 14)} Matrícula repetida: o mesmo número está em mais ${u.est.dup} ${u.est.dup > 1 ? 'contas' : 'conta'}</li>` : `<li class="ok">${ic('check', 14)} Número da matrícula só nesta conta</li>`}${u.est.edu ? `<li class="edu">${ic('alert', 14)} E-mail .edu.br (de instituição de ensino)</li>` : ''}</ul>
      <p class="muted small">Estudante não recebe o selo azul. Se o nome, a escola ou o número parecerem falsos, suspenda. ${u.seen ? 'Visto ' + ago(u.seen) + '.' : ''}</p>` : `${u.exEst ? `<div class="estbox"><div><span class="muted small">Veio de estudante · número da matrícula (sigilo: só você vê)</span><b>${esc(u.exEst.mat)}</b></div><div><span class="muted small">Escola ou faculdade</span><b>${esc(u.exEst.school || '')}</b></div><div><span class="muted small">Curso</span><b>${esc(u.exEst.course || 'Não informado')}</b></div></div>${u.exEst.dup ? `<ul class="estsig"><li class="bad">${ic('alert', 14)} Matrícula repetida: o mesmo número está em mais ${u.exEst.dup} ${u.exEst.dup > 1 ? 'contas' : 'conta'}</li></ul>` : ''}` : ''}<p class="muted small">Confira o CRTR no site do conselho da região. ${u.seen ? 'Visto ' + ago(u.seen) + '.' : ''}</p>`}<div class="arow gap8">${u.admin ? (u.fundador ? '<span class="atag good">Fundador UniRad</span>' : '<span class="muted small">Administrador</span>') : `${u.est ? `<button class="btn small" data-action="adm-review" data-id="${u.id}" data-on="${u.est.ok ? 0 : 1}">${u.est.ok ? 'Voltar para a lista' : 'Ok, pode ficar'}</button>` : `<button class="btn small" data-action="adm-verify" data-id="${u.id}" data-on="${u.verified ? 0 : 1}">${u.verified ? 'Tirar selo' : 'Marcar verificado'}</button>`}<button class="btn out small danger" data-action="adm-susp" data-id="${u.id}" data-on="${u.suspended ? 0 : 1}">${u.suspended ? 'Reativar' : 'Suspender'}</button>${A.selosOn && u.verified ? (u.cortesia === 2 ? '<span class="atag good">Cortesia resgatada</span>' : `<button class="btn out small full" data-action="adm-cortesia" data-id="${u.id}">${u.cortesia ? 'Desmarcar Cortesia' : 'Marcar Cortesia UniRad'}</button>`) : ''}`}</div>${u.admin ? '' : A.notice === u.id ? `<div class="lnkbox"><p class="muted small">Chega no sino e no celular da pessoa como "Aviso do UniRad". Não abre conversa.</p><textarea id="admnt" rows="3" maxlength="300" placeholder="Escreva o aviso…" style="width:100%;font-size:16px"></textarea><div class="arow gap8" style="margin-top:6px"><button class="btn out small" data-action="adm-notice">Cancelar</button><button class="btn small" data-action="adm-notice-send" data-id="${u.id}">Enviar aviso</button></div></div>` : `<button class="btn out small full" style="margin-top:8px" data-action="adm-notice" data-id="${u.id}">${ic('bell', 18)} Enviar aviso do UniRad</button>`}${!u.admin ? (A.fixed === u.id ? '<p class="muted small estfixok">Pedido de correção enviado.</p>' : A.corrF && A.corrF.id === u.id ? corrForm(A.corrF, u) : `<button class="btn out small full" style="margin-top:8px" data-action="adm-fix" data-id="${u.id}" data-k="${u.est ? 'est' : 'crtr'}">${ic('edit', 18)} Pedir correção</button>`) : ''}${u.suspended ? '' : A.link && A.link.id === u.id ? `<div class="lnkbox"><p class="muted small">Link válido por 2 horas, uso único.</p><a class="btn wa small full" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(A.link.msg)}">${ic('share', 18)} Enviar no WhatsApp</a></div>` : `<button class="btn out small full" style="margin-top:8px" data-action="adm-reset" data-id="${u.id}">${ic('share', 18)} Gerar link de senha</button>`}</div>` : ''}`).join('') || '<p class="muted small pad8">Ninguém encontrado.</p>'}</div>${us.length && A.usTotal ? `<p class="muted small center">Mostrando ${us.length} de ${A.usTotal}</p>` : ''}${A.usMore ? `<button class="btn out" data-action="adm-more"${A.usBusy ? ' disabled' : ''}>${A.usBusy ? 'Carregando…' : 'Ver mais cadastros'}</button>` : ''}`}`;
  } else if (A.tab === 'agd') {
    body = agendaPanel(A);
  } else if (A.tab === 'mur') {
    body = muralPanel(A);
  } else if (A.tab === 'cur') {
    body = cursosPanel(A);
  } else if (A.tab === 'selo') {
    body = seloPanel(A);
  } else {
    const bk = A.bk, fmt = (t) => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    const pq = A.pq, pqCard = `<div class="acard"><b>Pergunta do dia</b><p class="muted small" style="margin:4px 0 10px">Sai sozinha todo dia às 7h (Manaus), como enquete do UniRad. Próxima da fila:</p>${!pq ? loadingBox : `<p class="small" style="margin:0 0 4px"><b>${esc(pq.text)}</b></p><p class="muted small" style="margin:0 0 10px">${pq.options.map(esc).join(' · ')}<br>Pergunta ${pq.index + 1} de ${pq.total}${pq.hoje ? ' · hoje já saiu uma' : ''}</p>`}<button class="btn out" data-action="adm-pq">Postar agora</button></div>`;
    const newsCard = `<div class="acard"><b>Notícia do dia</b><p class="muted small" style="margin:4px 0 10px">Você escreve e publica como UniRad, sempre com a fonte.</p><button class="btn" data-action="open-news">Escrever notícia</button></div>`;
    const offCard = `<div class="acard"><b>Publicações do UniRad</b><p class="muted small" style="margin:4px 0 10px">Não contam no seu perfil nem geram avisos para você. Os números de cada uma ficam aqui.</p>${!A.ct ? loadingBox : (A.ct.official || []).map((x) => `<div class="arow2"><span><b>${esc(x.text.slice(0, 90))}${x.text.length > 90 ? '…' : ''}</b><small class="muted"> ${ago(x.t)} · ⚡ ${x.likes} · 💬 ${x.comments} · ↻ ${x.reposts}</small></span><button class="btn out sm" data-action="adm-odel" data-id="${x.id}">Apagar</button></div>`).join('') || '<p class="muted small">Nenhuma publicação do UniRad ainda.</p>'}</div>`;
    const cr = A.crel, crCard = `<div class="acard"><b>Relatos do conselho</b><p class="muted small" style="margin:4px 0 10px">Tudo, mesmo abaixo de 2 pessoas. Quem relatou nunca aparece, nem aqui.</p>${!cr ? loadingBox : cr.off ? '<p class="muted small">Falta aplicar a migração dos relatos do conselho.</p>' : (cr.grupos.length ? cr.grupos.map((g) => `<div class="arow2"><span><b>${esc(crelNome(g.council))}</b><small> ${esc((CREL.find((k) => k[0] === g.topic) || [0, g.topic])[1])}</small></span><small class="muted">${pessoas(g.p)} · ${g.n} ${g.n === 1 ? 'relato' : 'relatos'}</small></div>`).join('') : '<p class="muted small">Nenhum relato ainda.</p>') + (cr.ultimos.length ? `<p class="muted small" style="margin:10px 0 4px">Últimos relatos</p>${cr.ultimos.slice(0, 20).map((u) => `<div class="arow2"><span><small>${esc(crelNome(u.council))} · ${esc((CREL.find((k) => k[0] === u.topic) || [0, u.topic])[1])}</small></span><small class="muted">${ago(u.created_at)}</small></div>`).join('')}` : '')}</div>`;
    const qzaCard = `<div class="acard"><b>Perguntas do quiz</b><p class="muted small" style="margin:4px 0 10px">“Que exame é esse?”: cadastre as radiografias (fonte livre), as 4 opções e a explicação.</p><button class="btn" data-action="qz-adm-abrir">Abrir perguntas do quiz</button></div>`;
    body = pqCard + newsCard + qzaCard + crCard + offCard + `<div class="acard"><b>Avisos oficiais</b><p class="muted small" style="margin:4px 0 10px">Vira um post do UniRad na categoria Aviso, com o selo verde, no Brasil todo e em todas as regiões.</p><button class="btn" data-action="open-announce">Publicar aviso do UniRad</button></div>
      <div class="acard"><b>Backup do banco de dados</b><p class="muted small" style="margin:4px 0 10px">Uma cópia automática todo dia (guarda as últimas ${bk ? bk.keep : 14}). Fica no seu Cloudflare, sem senhas de sessão.</p>
      ${!bk ? loadingBox : `<p class="small" style="margin:0 0 10px">${bk.last ? `Último backup: <b>${fmt(bk.last.t)}</b> · ${(bk.last.size / 1024).toFixed(0)} KB · ${bk.count} guardados` : 'Ainda não há backup. O primeiro roda de madrugada, ou toque abaixo.'}</p>`}
      ${bk && bk.fotos && !bk.fotos.off ? `<p class="small" style="margin:0 0 10px">Cópia das fotos: ${bk.fotos.nunca ? 'a primeira cópia roda de madrugada, ou toque abaixo.' : `<b>${bk.fotos.copiadas}</b> ${bk.fotos.copiadas === 1 ? 'foto copiada' : 'fotos copiadas'} · última conferência ${fmt(bk.fotos.t)}. Foto apagada fica 30 dias na cópia.`}</p>` : ''}
      <button class="btn out" data-action="adm-backup">Fazer backup agora</button></div>
      <div class="acard" id="admfb"><b>Problemas e sugestões${A.fb && A.fb.length ? ` (${A.fb.length})` : ''}</b>${!A.fb ? loadingBox : A.fb.map((f) => `<div class="arow2"><span><b>${f.kind === 'bug' ? 'Problema' : f.kind === 'denuncia' ? 'Denúncia' : 'Sugestão'}</b> <small class="muted">de ${esc(f.who)} · ${ago(f.t)}</small><small style="white-space:pre-wrap">${esc(f.text)}</small></span><button class="btn out sm" data-action="adm-fbdone" data-id="${f.id}">Resolvido</button></div>`).join('') || '<p class="muted small">Nada pendente.</p>'}</div>
      <div class="acard"><b>Comunidades</b>${!A.ct ? loadingBox : A.ct.communities.map((c) => `<div class="arow2"><span><b>${esc(c.name)}</b><small class="muted"> ${c.members} membros · ${c.posts} posts · de ${esc(c.owner)}</small></span><button class="btn out sm" data-action="adm-delc" data-id="${c.id}">Apagar</button></div>`).join('') || '<p class="muted small">Nenhuma comunidade criada.</p>'}</div>
      <div class="acard"><b>Eventos da agenda</b>${!A.ct ? loadingBox : A.ct.events.map((e) => `<div class="arow2"><span><b>${esc(e.title)}</b><small class="muted"> ${esc(e.kind)} · ${esc(e.date)} · de ${esc(e.author)}</small></span><button class="btn out sm" data-action="adm-dele" data-id="${e.id}">Apagar</button></div>`).join('') || '<p class="muted small">Nenhum evento à vista.</p>'}</div>`;
  }
  if (wide()) return sheet('Painel do fundador', `${tabs}${A.tab === 'avi' ? `<div class="acols">${body}</div>` : body}`).replace('class="sheet"', 'class="sheet adm2"');
  return sheet('Painel do fundador', `${tabs}${body}`);
}
/* ---------- Relatos e Locais: tudo do mural, mesmo abaixo de 2 pessoas (só o fundador vê) ---------- */
ADM_TABS.splice(ADM_TABS.findIndex((t) => t[0] === 'avi'), 0, ['mur', 'Relatos']); /* aba antes de "Mais" */
ADM_TABS.splice(ADM_TABS.findIndex((t) => t[0] === 'avi'), 0, ['cur', 'Cursos']); /* aba antes de "Mais" */
function muralPanel(A) {
  const M = A.mur; if (!M) return loadingBox;
  if (M.err) return `<p class="muted">${esc(M.err)}</p>`;
  const reg = (r) => esc(regionLabel(r).split(' · ')[0]);
  const t = A.murT || 'local', lista = t === 'local' ? M.places : M.companies;
  const opt = (sel) => `<option value="">Escolha…</option>${lista.map((x) => `<option value="${x.id}"${sel === x.id ? ' selected' : ''}>${esc(x.name)}${x.region ? ` · ${reg(x.region)}` : ''} (${x.n})</option>`).join('')}`;
  const ped = `<div class="acard"><b>Pedidos de inclusão${M.pedidos.length ? ` (${M.pedidos.length})` : ''}</b>${M.pedidos.map((p) => `<div class="arow2"><span><b>${esc(p.name)}</b><small class="muted"> ${p.kind === 'empresa' ? 'Empresa terceirizada' : esc(KIND_NAME[p.kind] || '')} · ${reg(p.region)} · ${ago(p.created_at)}</small></span><span class="row gap8"><button class="btn sm" data-action="mur-ped" data-id="${p.id}" data-ok="1">Incluir</button><button class="btn out sm" data-action="mur-ped" data-id="${p.id}" data-ok="0">Recusar</button></span></div>`).join('') || '<p class="muted small">Nenhum pedido esperando.</p>'}</div>`;
  const jun = `<div class="acard"><b>Juntar nomes</b><p class="muted small" style="margin:4px 0 8px">Dois nomes do mesmo lugar (ou empresa que mudou de nome): os relatos e avaliações do que some passam para o que fica.</p>
    <div class="chips"><button type="button" class="chip2 ${t === 'local' ? 'on' : ''}" data-action="mur-t" data-v="local">Local</button><button type="button" class="chip2 ${t === 'empresa' ? 'on' : ''}" data-action="mur-t" data-v="empresa">Empresa</button></div>
    <label>Nome que some<select id="murDe">${opt(A.murDe)}</select></label><label>Nome que fica<select id="murPara">${opt(A.murPara)}</select></label>
    <button class="btn out" data-action="mur-juntar">Juntar</button></div>`;
  const rel = `<div class="acard"><div class="row between"><b>Todos os relatos</b><select id="murR" aria-label="Região"><option value="0">Todas as regiões</option>${REGIONS.map((r) => `<option value="${r.id}"${(A.murR || 0) === r.id ? ' selected' : ''}>${reg(r.id)}</option>`).join('')}</select></div>
    ${M.relatos.map((r) => `<div class="arow2"><span><b>${esc(r.place || r.hospital || 'Sem local')}</b>${r.place ? '' : '<small class="muted"> (nome digitado, antes da lista)</small>'}${r.company ? `<small class="muted"> · ${esc(r.company)}</small>` : ''}<small>${esc(r.type)}${r.days ? ` · ${r.days} dias` : ''}${r.months > 1 ? ` · ${r.months} meses` : ''} · desde ${esc(fmtMonth(r.month))}</small><small class="muted">${reg(r.region)} · ${ago(r.t)}</small></span></div>`).join('') || '<p class="muted small">Nenhum relato.</p>'}</div>`;
  return ped + jun + rel;
}
/* ---------- Agenda: posts oficiais programados ---------- */
const AGD_TIPO = { dica: 'Dica', curiosidade: 'Curiosidade', direitos: 'Direitos', colega: 'Colega da semana', leve: 'Leve', convite: 'Convite', enquete: 'Enquete', texto: 'Só texto', novidade: 'Novidade do UniRad' };
const AGD_EX = 'data,horario,tipo,titulo,texto,opcoes,fonte\n08/12/2026,09:00,dica,Proteção|radiológica|em 3 passos,"Tempo, distância e blindagem. Qual você mais lembra aos colegas?",,\n09/12/2026,09:00,curiosidade,Os raios X nasceram em|1895,Röntgen descobriu os raios X em 8 de novembro.,,\n10/12/2026,18:30,enquete,Você usa dosímetro?,,Sempre|Às vezes|Nunca,';
function agendaPanel(A) {
  const st = { pending: ['warn', 'Agendado'], sending: ['warn', 'Publicando'], done: ['good', 'Publicado'], error: ['bad', 'Erro'] };
  const ck = A.agdChk;
  const prev = !ck ? '' : ck.erros.length
    ? `<div class="acard agderr" role="alert"><b>A lista tem ${ck.erros.length} ${ck.erros.length > 1 ? 'erros' : 'erro'}. Nada foi agendado.</b>${ck.erros.map((e) => `<p class="small">${e.linha ? `Linha ${e.linha}: ` : ''}${esc(e.erro)}</p>`).join('')}</div>`
    : `<div class="acard"><b>${ck.itens.length} ${ck.itens.length > 1 ? 'posts conferidos' : 'post conferido'}</b><p class="muted small" style="margin:4px 0 10px">Veja como cada um vai sair. As imagens são feitas agora e guardadas junto.</p><div class="agdprev">${ck.itens.map((it, i) => `<div class="agdit">${it.imagem ? `<img alt="Prévia da imagem" ${ck.urls && ck.urls[i] ? `src="${ck.urls[i]}"` : 'class="sk"'}>` : '<span class="agdni">Sem imagem</span>'}<span><b>${esc(it.data)} ${esc(it.horario)} · ${esc(AGD_TIPO[it.tipo])}</b><small class="muted">${esc((it.titulo || it.texto).replace(/\|/g, ' ').slice(0, 90))}</small></span></div>`).join('')}</div>
      <button class="btn full" data-action="adm-agd-save"${A.agdBusy ? ' disabled' : ''}>${A.agdBusy ? esc(A.agdBusy) : `Agendar ${ck.itens.length} ${ck.itens.length > 1 ? 'posts' : 'post'}`}</button></div>`;
  const list = !A.agd ? loadingBox : A.agd.length ? A.agd.map((it) => { const [c, l] = st[it.status] || st.pending; const open = it.status === 'pending' || it.status === 'error';
    return `<div class="agdit">${it.image ? `<img alt="" src="${imgUrl(it.image)}" loading="lazy">` : `<span class="agdni">${it.imagem ? 'Imagem pendente' : 'Sem imagem'}</span>`}<span><b>${esc(it.data)} ${esc(it.horario)} · ${esc(AGD_TIPO[it.tipo] || it.tipo)}</b><small class="muted">${esc((it.titulo || it.texto).replace(/\|/g, ' ').slice(0, 90))}</small>${it.err ? `<small class="danger">${esc(it.err)}</small>` : ''}<span class="atag ${c}">${l}</span>${open ? `<span class="agdbt">${it.imagem && !it.image ? `<button class="btn out sm" data-action="adm-agd-img" data-id="${it.id}">Gerar imagem</button>` : ''}<button class="btn out sm" data-action="adm-agd-pub" data-id="${it.id}">Publicar agora</button><button class="btn out sm danger" data-action="adm-agd-del" data-id="${it.id}">Apagar</button></span>` : ''}</span></div>`; }).join('') : '<p class="muted small">Nenhum post programado.</p>';
  return `<div class="acard"><b>Posts programados</b><p class="muted small" style="margin:4px 0 8px">Cole a lista (do Excel ou Planilhas) com as colunas <b>data, horario, tipo, titulo, texto, opcoes, fonte</b>. O horário é o de Manaus. O UniRad publica sozinho, como conta oficial, e avisa quem segue.</p>
    <details class="udet"><summary>Como preencher</summary><p class="small">Tipo: dica, curiosidade, direitos, colega, leve, convite, enquete, texto ou novidade (novidade do UniRad: aviso do próprio app, sem fonte). Em branco, usa o modelo do dia: terça dica, quarta curiosidade, quinta direitos, sexta colega, sábado leve, domingo convite (segunda sai só com texto).</p><p class="small">No título, a barra <b>|</b> marca o destaque da imagem: <i>Os raios X nasceram em|1895</i>. No tipo leve, a barra no texto separa as duas falas: <i>Vai doer?|É só ficar parado.</i></p><p class="small">Enquete: de 2 a 4 opções separadas por | (sem imagem).</p><pre class="agdex">${esc(AGD_EX)}</pre></details>
    <label class="small" for="admcsv"><b>Lista</b></label><textarea id="admcsv" rows="6" spellcheck="false" placeholder="data,horario,tipo,titulo,texto,opcoes,fonte" style="width:100%;font-size:16px;font-family:ui-monospace,monospace">${esc(A.agdCsv || '')}</textarea>
    <button class="btn out full" style="margin-top:8px" data-action="adm-agd-check">Conferir lista</button></div>${prev}
    <div class="acard"><b>Na fila e publicados</b>${list}</div>`;
}
async function agdImagem(it) { const { cartaz } = await import('./cartaz.js'); return cartaz(it); }
/* fila "Pagamentos para conferir" sempre à vista do fundador, no topo da Visão (o detalhe fica na aba Selos) */
const admFila = (A) => { const n = A.selos && A.selos.pedidos ? A.selos.pedidos.length : null; return n === null ? '' : `<div class="acard admfila${n ? ' tem' : ''}"><b>Pagamentos para conferir</b><p class="muted small">${n ? `${n} aguardando a sua conferência.` : 'Nenhum pagamento aguardando.'}</p><button class="btn ${n ? '' : 'out '}small" data-action="adm-tab" data-v="selo">Abrir a fila</button></div>`; };
async function admLoad(tab) {
  const A = ui.adm; if (!A) return;
  try {
    if (tab === 'vis') { Store.adminSelos().then((r) => { A.selos = r; if (ui.modal === 'admin' && A.tab === 'vis') render(); }).catch(() => {}); let ok = true; [A.ov, A.onl] = await Promise.all([Store.adminOverview(A.days || 7), Store.adminOnline().catch(() => { ok = false; return A.onl || null; })]); if (A.onl) A.onlSt = { at: ok ? A.onl.em || Date.now() : (A.onlSt && A.onlSt.at) || 0, fase: '', err: !ok }; }
    else if (tab === 'mod') { A.rep = (await Store.adminReports()).items; A.mrep = (await Store.adminMsgReports().catch(() => ({ items: [] }))).items; if (!A.ov) A.ov = await Store.adminOverview().catch(() => null); }
    else if (tab === 'usr' && A.f === 'corr') A.corrL = await Store.adminCorrecoes();
    else if (tab === 'usr') { const r = await Store.adminUsers(A.q, A.f); A.us = r.users; A.usMore = !!r.more; A.usTotal = r.total; A.selosOn = !!r.selos; }
    else if (tab === 'cur') { try { A.cur = await Store.adminCursos(); } catch (e) { A.cur = { err: e.message }; } }
    else if (tab === 'mur') { try { A.mur = await Store.adminMural(A.murR || 0); } catch (e) { A.mur = { err: e.message }; } }
    else if (tab === 'agd') A.agd = (await Store.adminAgenda()).itens;
    else if (tab === 'selo') A.selos = await Store.adminSelos();
    else if (tab === 'avi') { A.pq = await Store.adminPergunta().catch(() => null); A.bk = await Store.adminBackup(); A.ct = await Store.adminContent().catch(() => null); A.fb = (await Store.adminFeedback().catch(() => ({ items: [] }))).items; A.crel = await Store.adminCrel().catch(() => ({ off: true })); }
  } catch (e) { toast(e.message); }
  if (ui.modal === 'admin') render();
}

function modalLink() {
  const u = ui.linkUrl || '';
  return sheet('Você vai sair do UniRad', `<p class="muted small">Abra só links de quem você confia. Nunca informe senha ou dados de cartão.</p>
    <div class="linkurl">${esc(u)}</div>
    <div class="row gap8"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><a class="btn gold" style="flex:1;text-align:center;text-decoration:none" target="_blank" rel="noopener noreferrer nofollow" href="${esc(u)}" data-action="link-opened">Abrir link</a></div>
    <button type="button" class="linkbtn" style="width:100%;margin-top:6px" data-action="copy-link" data-url="${esc(u)}">Copiar link</button>`);
}
/* full: post aberto (texto inteiro). Na janela de comentários, comentário longo mostra até 4 linhas e "ver mais". */
function commentsList(p, full) {
  const api = Store.mode === 'api';
  const cfull = ui.cfull || (ui.cfull = new Set());
  const ctx = (c) => figKey(c.text) ? figCmt(figKey(c.text)) : (full || cfull.has(c.id) ? `<div class="ctext">${mentionHtml(c.text, names, c.mentions)}</div>` : `<div class="ctext cclamp">${mentionHtml(c.text, names, c.mentions)}</div><button type="button" class="cmais" data-action="c-mais" data-id="${esc(c.id)}" hidden>ver mais</button>`);
  const names = threadNames(p).concat(ui.user.name);
  const pin = ui.cpin && ui.cpin.post === p.id && (ui.modal === 'comments' || (ui.modal === 'pview' && wide())) ? ui.cpin : null;
  let tops = p.comments.filter((c) => !c.parent);
  if (pin) tops = tops.filter((c) => c.id === pin.top).concat(tops.filter((c) => c.id !== pin.top)); /* notificação: o comentário fica no topo */
  const reps = (id) => p.comments.filter((c) => c.parent === id);
  const one = (c, isRep) => {
    const rs = isRep ? [] : reps(c.id);
    if (c.pending || c.fail) return `<div class="cmt ${isRep ? 'rep' : ''} ${c.pending ? 'pend' : 'cfailed'}">
      ${c.official ? `<span class="avofc cav${isRep ? ' sm' : ''}">${logo(isRep ? 28 : 36, 'c' + c.id)}</span>` : avatar(c.author, c.avatar, isRep ? 'sm' : '')}
      <div class="cbody"><div class="cmeta"><b>${esc(c.author)}</b> <span class="muted">· ${c.pending ? 'enviando…' : 'agora'}</span></div>
        ${figKey(c.text) ? figCmt(figKey(c.text)) : `<div class="ctext">${mentionHtml(c.text, names, c.mentions)}</div>`}
        ${c.fail ? `<button class="cretry" data-action="c-retry" data-id="${esc(c.id)}">Não enviado · Tentar de novo</button>` : ''}</div>
    </div>`;
    return `<div class="cmt ${isRep ? 'rep' : ''}${pin && pin.cid === c.id ? ' cpin' : ''}" data-cid="${esc(c.id)}">
      ${c.official ? `<button class="avofc cav${isRep ? ' sm' : ''}" data-action="view-user" data-id="unirad" aria-label="Ver perfil do UniRad">${logo(isRep ? 28 : 36, 'c' + c.id)}</button>` : avBtn(c.author, c.avatar, c.authorId, isRep ? 'sm' : '')}
      <div class="cbody"><div class="cmeta">${c.authorId ? `<button class="cname" data-action="view-user" data-id="${c.authorId}"><b>${esc(c.author)}</b>${selo(c)}</button>` : `<b>${esc(c.author)}</b>`} <span class="muted">· ${agoA(c)}</span></div>
        ${ctx(c)}${vendaAviso(c.text, c.official, true)}
        <div class="cacts">${api ? `<button data-action="reply" data-id="${c.id}" data-name="${esc(c.author)}">Responder</button>` : ''}${rs.length ? `<button data-action="toggle-replies" data-id="${c.id}">${ui.rep[c.id] ? 'Ocultar respostas' : `Ver ${rs.length} ${rs.length === 1 ? 'resposta' : 'respostas'}`}</button>` : ''}</div></div>
      <div class="ccol">${api ? `<button class="more cmore" data-action="menu-comment" data-pid="${p.id}" data-id="${c.id}" aria-label="Opções do comentário">${ic('dots', 18)}</button>` : ''}${api ? `<button class="clike ${c.liked ? 'liked' : ''}${c.liked && c.myRx === 'haha' ? ' chah' : ''}" data-action="like-comment" data-id="${c.id}" aria-label="${c.liked && c.myRx === 'haha' ? 'Sua reação: Haha' : 'Curtir comentário'}">${c.liked && c.myRx === 'haha' ? `<span class="rxem">${HAHA}</span>` : ic('bolt', 20)}<span>${c.likes || ''}${(c.hahas || 0) > (c.liked && c.myRx === 'haha' ? 1 : 0) ? `<i class="chs">${HAHA}</i>` : ''}</span></button>` : ''}</div>
    </div>${!isRep && ui.rep[c.id] ? rs.map((r) => one(r, true)).join('') : ''}`;
  };
  return tops.map((c) => one(c, false)).join('') || emptyState('msg', 'Sem comentários ainda', 'Seja o primeiro a comentar.');
}
const commentForm = (p) => `${ui.cFigOpen === p.id ? figTray('cmt') : ''}<form class="cform" data-form="comment" data-id="${p.id}" novalidate>
      <div class="replybar" id="replybar" hidden></div><div class="qemojis" role="group" aria-label="Emojis rápidos">${['⚡','☢️','🩻','🦴','❤️','🙌','🔥','👏','😢','😍','😮','😂'].map((e)=>`<button type="button" data-action="quick-emoji" data-e="${e}" aria-label="Comentar ${e}">${e}</button>`).join('')}</div>
      <div class="cinput">${atuOn() ? `<span class="avofc avsm">${logo(28, 'cf')}</span>` : avatar(ui.user.name, ui.user.avatar, 'sm')}
        <div class="cfield"><input name="t" id="cin" maxlength="${COMENTARIO_MAX}" placeholder="Comentar…" aria-label="Escreva um comentário" autocomplete="off" enterkeyhint="send">${atuOn() ? '<span class="canon cofc" role="status">Como UniRad</span>' : `<button type="button" class="canon ${ui.cAnon ? 'on' : ''}" id="canon" data-action="toggle-canon">anônimo</button>`}</div>${Store.mode === 'api' ? `<button type="button" class="cfigb" data-action="cmt-fig" data-id="${p.id}" aria-label="Figurinhas" aria-expanded="${ui.cFigOpen === p.id}">${ic('smile', 22)}</button>` : ''}
        <button class="csend" type="submit" aria-label="Enviar comentário">${ic('send', 22)}</button></div><div class="ccnt" id="ccnt" aria-live="polite" hidden></div></form>`;
/* contador do comentário: aparece só perto do limite (últimos 100 caracteres) */
function cConta() {
  const i = document.getElementById('cin'), o = document.getElementById('ccnt'); if (!i || !o) return;
  const n = i.value.length; o.hidden = n < COMENTARIO_MAX - 100; o.textContent = `${n}/${COMENTARIO_MAX}`; o.classList.toggle('lim', n >= COMENTARIO_MAX);
}
/* ---- tela única de post aberto (chat, status, busca, salvos, avisos e links) ---- */
function modalPview(under) {
  const v = ui.pview; if (!v) return '';
  if (wide()) return pvWin(under);
  const p = v.post;
  let body;
  if (v.err) body = `<div class="pverr">${ic(v.offline ? 'alert' : 'eyeoff', 30)}<b>${v.offline ? 'Sem internet' : 'Publicação indisponível'}</b><p>${esc(v.err)}</p>${v.offline ? '<button class="btn out" data-action="pv-retry">Tentar de novo</button>' : ''}</div>`;
  else if (!p) body = `<div class="pvload" aria-label="Carregando publicação"><i></i><i></i><i></i></div>`;
  else body = `<div class="pvpost">${postCard(p)}</div>${under ? '' : `<section class="pvcm" aria-label="Comentários"><div class="ctitle">Comentários</div><div class="clist" id="clist">${commentsList(p, true)}</div><div class="mlist" id="mlist" hidden></div></section>`}`;
  return `<div class="overlay pvov"><div class="pvpage" role="dialog" aria-label="Publicação" data-stop="1">
    <div class="pvhead"><button class="ghost" data-action="close-modal" aria-label="Voltar">${ic('back', 24)}</button><b>Publicação</b></div>${under ? '' : atuBar('in')}
    <div class="pvbody" id="pvbody">${body}</div>${p && !v.err && !under ? commentForm(p) : ''}</div></div>`;
}
/* cartão do chat: ao tocar, afunda e mostra a setinha por um instante; depois abre */
/* status recebido no chat: abre só aquele status, em tela cheia */
function openStoryCard(st) {
  const mine = st.userId === ui.user.id;
  ui.svOne = { userId: st.userId, name: st.name, avatar: st.avatar || null, anon: false, mine, chat: true, stories: [{ id: st.id, text: st.text, bg: st.bg, image: st.image || null, t: st.t, seen: true, zapped: !!st.zapped, zrx: st.zrx || null, mine, anon: false, postId: st.postId || null, post: st.post || null, views: 0, zaps: 0 }] };
  ui.sv = { g: 0, i: 0 }; showStory(true); openOver('story');
}
function cardGo(el) {
  if (!el || !el.classList || reduceMotion()) return Promise.resolve();
  el.classList.add('go');
  return new Promise((r) => setTimeout(() => { el.classList.remove('go'); r(); }, 200));
}
async function openPost(id) {
  if (!id || !ui.user) return;
  ui.pview = { id, post: findPost((x) => x.id === id) || null, err: null, offline: false, goto: ui.pvGoto || null }; ui.pvGoto = null;
  ui.cpost = id; ui.cAnon = !!ui.user.anon; ui.replyTo = null; ui.rep = {}; ui.cpin = null;
  if (ui.modal) openOver('pview'); else openModal('pview');
  await loadPview();
}
async function loadPview() {
  const v = ui.pview; if (!v) return;
  const id = v.id;
  try {
    const p = await Store.post(id);
    if (ui.pview !== v) return;
    const have = findPost((x) => x.id === id);
    if (have && have !== p) { Object.assign(have, p); v.post = have; } else v.post = p;
    v.err = null; v.offline = false;
  } catch (e) {
    if (ui.pview !== v) return;
    const off = /conex|internet/i.test(e.message || '');
    if (off && v.post) toast('Sem internet. Mostrando o que já estava carregado.');
    else { v.post = null; v.err = off ? 'Não deu para abrir a publicação. Confira a conexão e tente de novo.' : e.message || 'Esta publicação não está disponível.'; v.offline = off; }
  }
  if (ui.modal === 'pview') { render(); if (v.goto && v.post) pvGoto(v); }
}
/* acha o comentário da notificação: pelo id (lista do UniRad) ou pelo texto, por quem escreveu e pela hora mais próxima.
   Nada novo no servidor: o post aberto já traz todos os comentários. */
function pvFind(p, g) {
  if (g.cid) return p.comments.find((c) => c.id === g.cid) || null;
  const snip = String(g.text || '').slice(0, 100); if (!snip) return null;
  const ok = p.comments.filter((c) => !c.pending && !c.fail && (figKey(c.text) ? 'Figurinha: ' + radNome(figKey(c.text)) : String(c.text).slice(0, 100)) === snip && (g.mine ? c.mine : !g.actorId || c.authorId === g.actorId));
  if (!ok.length) return null;
  return ok.reduce((a, c) => (Math.abs((c.t || 0) - (g.t || 0)) < Math.abs((a.t || 0) - (g.t || 0)) ? c : a));
}
function pvGoto(v) {
  const g = v.goto; v.goto = null;
  const c = pvFind(v.post, g); const h = document.getElementById('kbdhold');
  if (!c) { if (h) h.remove(); return; }
  const top = c.parent || c.id;
  ui.cpost = v.post.id; ui.cAnon = !!ui.user.anon; ui.replyTo = null; ui.rep = { [top]: true };
  ui.cpin = { post: v.post.id, top, cid: c.id };
  if (wide()) { /* computador: os comentários já ficam ao lado do post; o da notificação vai para o topo da lista */
    render();
    const el = document.querySelector(`#pvbody .cmt[data-cid="${CSS.escape(top)}"]`), b = document.getElementById('pvbody');
    if (el && b) b.scrollTop += el.getBoundingClientRect().top - b.getBoundingClientRect().top - 8;
  } else {
    openOver('comments');
    const cl = document.getElementById('clist'); if (cl) cl.scrollTop = 0;
  }
  /* raio no meu comentário: só mostra; comentário, resposta e menção: já em "Respondendo a" */
  if (!g.mine) replyMode(c.id, c.author); else if (h) h.remove();
  if (h) setTimeout(() => h.remove(), 0);
}
/* caixa de comentar em modo resposta: "Respondendo a Fulano" com X para cancelar, já com o @nome e o teclado */
function replyMode(id, name) {
  ui.replyTo = { id, name };
  const rb = document.getElementById('replybar'), ci = document.getElementById('cin'); if (!rb || !ci) return;
  rb.innerHTML = `<span>Respondendo a <b>${esc(name)}</b></span><button type="button" data-action="cancel-reply" aria-label="Cancelar resposta">${ic('x', 16)}</button>`; rb.hidden = false;
  ci.value = isAnon(name) ? '' : `@${name} `; ci.focus(); ci.setSelectionRange(ci.value.length, ci.value.length);
}
/* X do "Respondendo a": sai do modo resposta, apaga o @nome que o app escreveu e a caixa volta ao normal ("Comentar…") */
function cancelReply() {
  const r = ui.replyTo; ui.replyTo = null;
  const rb = document.getElementById('replybar'), ci = document.getElementById('cin');
  if (rb) { rb.hidden = true; rb.innerHTML = ''; }
  if (!ci) return;
  const at = r && r.name ? `@${r.name}` : '';
  if (at && ci.value.startsWith(at)) ci.value = ci.value.slice(at.length).replace(/^\s+/, '');
  if (document.activeElement === ci) ci.setSelectionRange(ci.value.length, ci.value.length);
}
/* no celular, tocar no X não tira o foco da caixa: o teclado não fecha e a tela não pula no meio do toque */
document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && e.target.closest && e.target.closest('[data-action="cancel-reply"]')) e.preventDefault(); });
/* iPhone: o teclado só abre se o foco vier do toque. Um campo invisível segura o teclado enquanto o post carrega. */
function kbdHold() {
  if (document.getElementById('kbdhold')) return;
  const i = document.createElement('input'); i.id = 'kbdhold'; i.setAttribute('aria-hidden', 'true'); i.tabIndex = -1;
  i.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0';
  document.body.appendChild(i); i.focus();
  setTimeout(() => i.remove(), 8000);
}
function modalComments() {
  const p = findPost((x) => x.id === ui.cpost);
  if (!p) return '';
  return `<div class="overlay" id="cov" data-action="close-modal"><div class="sheet csheet" role="dialog" aria-label="Comentários" data-stop="1" id="csheet">
    <div class="grab" id="cgrab"><i></i></div><div class="ctitle">Comentários</div>${atuBar('in')}
    <div class="clist" id="clist">${commentsList(p)}</div>
    <div class="mlist" id="mlist" hidden></div>
    ${commentForm(p)}</div></div>`;
}
function updateComments(p0) {
  const p = p0 || findPost((x) => x.id === ui.cpost), l = p && ui.cpost === p.id ? document.getElementById('clist') : null;
  if (!p) return;
  if (l) { l.innerHTML = commentsList(p, !!l.closest('.pvpage, .pvwin, .pvcm')); cMede(); }
  document.querySelectorAll(`.act[data-action="open-comments"][data-id="${CSS.escape(p.id)}"]`).forEach((b) => {
    const cs = b.querySelector('span'); if (cs) cs.textContent = cTotal(p) || '';
    b.setAttribute('aria-label', cmLabel(p));
  });
}
/* o feed traz só os primeiros comentários de cada post; cmore = quantos ficaram no servidor */
const cTotal = (p) => p.comments.length + (p.cmore || 0);
/* busca os comentários que não vieram no feed e acrescenta embaixo: o que já está na tela não muda nem pisca.
   Começa já no toque do botão, antes de a janela abrir. */
function loadAllComments(p) {
  if (!p || !(p.cmore > 0) || Store.mode !== 'api') return null;
  if (p.cload) return p.cload;
  p.cload = Store.post(p.id).then((np) => {
    const have = new Set(np.comments.map((c) => c.id));
    const local = p.comments.filter((c) => c.local && !have.has(c.id)); /* escritos aqui e ainda não vistos pelo servidor */
    const l = ui.cpost === p.id ? document.getElementById('clist') : null;
    const atEnd = l && l.scrollTop > 0 && l.scrollTop + l.clientHeight >= l.scrollHeight - 4;
    p.comments = np.comments.concat(local); p.cmore = 0;
    updateComments(p);
    if (atEnd) l.scrollTop = l.scrollHeight;
  }).catch((e) => {
    if (ui.cpost === p.id && ui.modal === 'comments') toast(e.offline ? 'Sem internet. Não deu para carregar todos os comentários.' : 'Não deu para carregar todos os comentários. Feche e abra de novo.');
  }).finally(() => { p.cload = null; });
  return p.cload;
}
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest && e.target.closest('[data-action="open-comments"]');
  if (b && !wide()) loadAllComments(findPost((x) => x.id === b.dataset.id));
}, { passive: true });
/* post novo do servidor (só com os primeiros comentários) sobre um que já tem todos carregados: se nada mudou, fica com todos */
function keepComments(op, np) {
  if ((op.comments || []).some((c) => c.pending || c.fail)) return { comments: op.comments, cmore: op.cmore };
  if (np.cmore > 0 && !(op.cmore > 0) && op.comments.length === cTotal(np)) return { comments: op.comments, cmore: 0 };
  return {};
}

function composer() {
  const api = Store.mode === 'api';
  return `<div class="composer"><div class="row gap8">
    ${atuOn() ? `<span class="avofc">${logo(40, 'cmp')}</span>` : avatar(ui.user.name, ui.user.avatar, ui.user.avatar ? '' : '')}
    <button class="fake" data-action="new-post">Compartilhe algo…</button>
    ${api ? `<button class="ghost" data-action="new-photo" aria-label="Postar foto">${ic('camera', 24)}</button><button class="ghost" data-action="new-poll" aria-label="Criar enquete">${ic('poll', 24)}</button>` : ''}
  </div></div>`;
}

function sheet(title, inner, sl) {
  return `<div class="overlay" data-action="close-modal"><div class="sheet" role="dialog" aria-label="${esc(title)}" data-stop="1" id="gsheet">
    <div class="grab" id="grab"><i></i></div><div class="row between"><h3>${sl ? nomeSelo(title, sl) : esc(title)}</h3><button class="ghost" data-action="close-modal" aria-label="Fechar">${ic('x')}</button></div>${inner}</div></div>`;
}

const TERMS = `<ul class="rules">
  <li><b>Nada de dados de pacientes:</b> não publique nomes, exames, laudos ou imagens. Isso é sigilo profissional e é protegido pela LGPD.</li>
  <li><b>Relate fatos, sem ofensa:</b> diga o que aconteceu (ex.: "salário de outubro atrasado"). Não xingue nem acuse sem prova.</li>
  <li><b>Documentos:</b> se mostrar contracheque ou comprovante, cubra dados que não sejam seus.</li>
  <li><b>Seu número do CRTR, e-mail e senha</b> ficam em sigilo e não aparecem para ninguém. Em posts anônimos, nem o seu nome aparece para os colegas.</li>
  <li><b>Anonimato entre os membros:</b> o sistema guarda internamente quem escreveu, só para conter abusos e permitir que você apague o que postou. Isso não é mostrado a ninguém na rede. Se um post ou comentário anônimo for denunciado, o administrador do UniRad pode ver quem escreveu, só para analisar a denúncia.</li>
  <li><b>Fotos e prints:</b> nada de imagens de pacientes, exames ou documentos de terceiros. Cubra nomes, CPF e dados pessoais antes de enviar.</li>
  <li><b>Denúncias:</b> posts denunciados por várias pessoas são ocultados até a análise. O que foi denunciado (post, comentário, mensagem ou perfil) fica guardado para o administrador por até 180 dias, mesmo que seja apagado ou que a conta seja excluída, e depois é apagado sozinho. Ao denunciar uma conversa de chat, as mensagens recentes dessa conversa (inclusive as de quem denunciou) ficam guardadas para o administrador. Se você apagar sua conta, as denúncias que você fez continuam, mas sem o seu nome.</li>
  <li><b>Mensagens privadas:</b> só você e a outra pessoa leem. O UniRad não lê conversas por rotina. Se alguém denunciar uma mensagem, o fundador passa a ver essa mensagem e as anteriores da conversa para analisar. As regras de sigilo e de nada de dados de pacientes valem também no chat.</li>
  <li>Você pode apagar sua conta e seus dados quando quiser, no Perfil. Só o que foi denunciado fica guardado, pelo prazo de até 180 dias explicado acima.</li>
  <li>O UniRad é um espaço de união da categoria e não substitui orientação de advogado ou do CRTR.</li></ul>`;

const loadingBox = '<div class="skel" role="status" aria-label="Carregando">' + [0, 1, 2].map(() => '<div class="sk"><i></i><div><b></b><b class="w90"></b><b class="w70"></b></div></div>').join('') + '</div>';

/* ---------- telas ---------- */
let installEvt = null;
const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
const installBtn = (cls = 'btn out') => (standalone() ? '' : `<button class="${cls}" data-action="install">${ic('download', 18)} Instalar app</button>`);

function catEmpty() {
  if (ui.cat === 'enquete') return emptyState('poll', 'Nenhuma enquete ainda', 'Crie uma enquete e ouça a opinião dos colegas.', 'new-poll', 'Criar enquete');
  if (ui.cat === 'vagas') return isEst() ? emptyState('briefcase', 'Nenhuma vaga por aqui', 'Quando um colega divulgar uma vaga, ela aparece aqui.') : emptyState('briefcase', 'Nenhuma vaga por aqui', 'Sabe de uma vaga? Divulgue para os colegas.', 'new-post', 'Divulgar vaga');
  if (ui.cat === 'cursos') return emptyState('book', 'Nenhum curso por aqui', 'Indique um curso ou treinamento que vale a pena.', 'new-post', 'Indicar curso');
  return emptyState('msg', 'Nada por aqui ainda', 'Seja o primeiro a publicar nesta região.', 'new-post', 'Publicar agora');
}
function screenBootFail() {
  const off = ui.bootFail === 'offline';
  return `<main class="welcome">
    <div class="wlogo">${emblem({ size: 96, text: false })}</div>
    <h1>UniRad</h1>
    <p class="lead">${off ? 'Sem internet' : 'Estamos com um problema'}</p>
    <p class="muted center">${off ? 'Sem internet. Conecte para ver as publicações.' : 'O UniRad está com problema no momento. Tente de novo em instantes.'}</p>
    <button class="btn big" data-action="boot-retry">Tentar de novo</button>
  </main>`;
}
function screenWelcome() {
  return `<main class="welcome">
    <div class="wlogo">${emblem({ size: 128, text: false })}</div>
    <h1>UniRad</h1>
    <p class="lead">${CONFIG.tagline}</p>
    <p class="muted center">A rede dos técnicos, tecnólogos e estudantes de radiologia, feita para a categoria se unir.</p>
    <ol class="wsteps">
      <li><span>1</span><div><b>Entre com CRTR ou matrícula</b><small>Profissionais e estudantes de verdade</small></div></li>
      <li><span>2</span><div><b>Compare salário e jornada</b><small>Anônimo, se quiser, da sua região</small></div></li>
      <li><span>3</span><div><b>Una forças</b><small>Mural de atrasos, vagas e direitos</small></div></li>
    </ol>
    <button class="btn big" data-action="go-signup">Criar meu cadastro</button>
    ${Store.mode === 'api' ? '<button class="btn out" data-action="go-login">Já tenho conta</button>' : ''}
    ${installBtn('btn out slim')}
    ${Store.mode === 'demo' ? '<p class="muted small center">Versão de demonstração: os dados ficam só neste aparelho.</p>' : ''}
    <p class="muted small center"><a href="sobre.html" target="_blank" rel="noopener">Sobre a UniRad</a> · <a href="termos.html" target="_blank" rel="noopener">Termos de Uso</a> · <a href="privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a></p>
  </main>`;
}

const pw = (name, label, ph, ac, val = '') => `<label>${label} <i class="req">*</i><span class="pwbox"><input name="${name}" type="password" autocomplete="${ac}" required minlength="6" placeholder="${ph}" value="${esc(val)}"><button type="button" class="eye" data-action="toggle-pw" aria-label="Mostrar senha">${ic('eye', 22)}</button></span></label>`;

function screenLogin() {
  return `<main class="pad fit">
    <button class="ghost back" data-action="go-welcome">← Voltar</button>
    <div class="authlogo"><div class="wlogo">${emblem({ size: 76, text: false })}</div><div class="brand">UniRad</div></div>
    <h2>Entrar na sua conta</h2>
    <p class="muted">Use o e-mail e a senha do seu cadastro.</p>
    <form data-form="login" novalidate>
      <label>E-mail<input name="email" type="email" autocomplete="email" required placeholder="voce@email.com"></label>
      <label>Senha<span class="pwbox"><input name="password" type="password" autocomplete="current-password" required><button type="button" class="eye" data-action="toggle-pw" aria-label="Mostrar senha">${ic('eye', 22)}</button></span></label>
      <div class="error" id="formError" role="alert"></div>
      <button class="btn big" type="submit">Entrar</button>
      <button type="button" class="linkbtn" data-action="go-forgot">Esqueci minha senha</button>
    </form>
  </main>`;
}

function screenForgot() {
  const sent = ui.forgotSent;
  return `<main class="pad fit">
    <button class="ghost back" data-action="go-welcome">← Voltar</button>
    <div class="authlogo"><div class="wlogo">${emblem({ size: 76, text: false })}</div><div class="brand">UniRad</div></div>
    <h2>Recuperar acesso</h2>
    ${sent ? `<div class="infocard"><span class="shic gold">${ic('check', 22)}</span><div><b>Pedido enviado</b><p class="small">Se esse e-mail tiver cadastro, você vai receber um link para criar a senha nova. Pode levar alguns minutos. Olhe também o <b>spam</b>.</p></div></div>
    <p class="muted small">Não chegou? Espere uns 5 minutos e tente de novo, ou fale com a equipe do UniRad.</p>
    <button class="btn out" data-action="go-welcome">Voltar para o início</button>`
    : `<p class="muted">Digite o e-mail do seu cadastro. Vamos mandar um link para você criar uma senha nova.</p>
    <form data-form="forgot" novalidate>
      <label>E-mail<input name="email" type="email" autocomplete="email" required placeholder="voce@email.com" value="${esc(ui.forgotEmail || '')}"></label>
      <div class="error" id="formError" role="alert"></div>
      <button class="btn big" type="submit">Enviar link</button>
    </form>`}
  </main>`;
}

function screenReset() {
  return `<main class="pad fit">
    <div class="authlogo"><div class="wlogo">${emblem({ size: 76, text: false })}</div><div class="brand">UniRad</div></div>
    <h2>Criar senha nova</h2>
    <p class="muted">Escolha uma senha com pelo menos 8 caracteres.</p>
    <form data-form="reset" novalidate>
      ${pw('password', 'Senha nova', 'Mínimo 8 caracteres', 'new-password')}
      ${pw('password2', 'Repita a senha', 'Digite de novo', 'new-password')}
      <div class="error" id="formError" role="alert"></div>
      <button class="btn big" type="submit">Salvar e entrar</button>
    </form>
  </main>`;
}

function regionListHtml() {
  const q = norm(ui.regionQuery);
  const list = REGIONS.filter((r) => !q || norm(r.name + ' ' + r.states).includes(q) || String(r.id) === q.replace(/\D/g, ''));
  return list.map((r) => `<button type="button" class="reg ${ui.regionPick === r.id ? 'on' : ''}" data-action="pick-region" data-id="${r.id}"><b>${esc(r.name)}</b><span class="muted small">${esc(r.states || 'estados a confirmar')}</span></button>`).join('') || '<div class="muted small pad8">Nenhuma região encontrada.</div>';
}
const pickedHtml = () => (ui.regionPick ? `${ic('check', 18)} ${esc(regionLabel(ui.regionPick))}` : '');

function screenSignup() {
  const sd = ui.sd;
  if (ui.signupStep === 1) {
    return `<main class="pad fit">
    <button class="ghost back" data-action="go-welcome">← Voltar</button>
    <div class="authlogo"><div class="wlogo">${emblem({ size: 76, text: false })}</div><div class="brand">UniRad</div></div>
    <div class="prog" aria-label="Passo 1 de 2"><i class="on"></i><i></i></div>
    <h2>Vamos começar</h2>
    <p class="muted">Passo 1 de 2 · seus dados de acesso</p>
    <form data-form="signup1" novalidate>
      <input class="hpf" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <label>Nome completo <i class="req">*</i><input name="name" autocomplete="name" required minlength="5" placeholder="Seu nome" value="${esc(sd.name || '')}"></label>
      <p class="muted small" style="margin-top:-4px">Depois você escolhe como seu nome aparece no app.</p>
      <label>E-mail <i class="req">*</i><input name="email" type="email" autocomplete="email" required placeholder="voce@email.com" value="${esc(sd.email || '')}"></label>
      ${pw('password', 'Senha', 'Mínimo 8 caracteres', 'new-password', sd.password || '')}
      ${pw('password2', 'Confirmar senha', 'Repita a senha', 'new-password', sd.password || '')}
      <div class="error" id="formError" role="alert"></div>
      <button class="btn big" type="submit">Continuar</button>
    </form>
  </main>`;
  }
  const est = ui.sdEst;
  const seg = `<div class="segtabs estseg" role="tablist" aria-label="Como você entra"><button type="button" role="tab" aria-selected="${!est}" class="${est ? '' : 'on'}" data-action="su-kind" data-v="crtr">Tenho CRTR</button><button type="button" role="tab" aria-selected="${!!est}" class="${est ? 'on' : ''}" data-action="su-kind" data-v="est">${ic('cap', 16)} Sou estudante</button></div>`;
  if (est) return `<main class="pad">
    <button class="ghost back" data-action="signup-back">← Voltar</button>
    <div class="prog" aria-label="Passo 2 de 2"><i class="on"></i><i class="on"></i></div>
    <h2>Seus dados de estudante</h2>
    <p class="muted">Passo 2 de 2 · para estudantes de radiologia</p>
    ${seg}
    <form data-form="signup" novalidate>
      <input type="hidden" name="kind" value="estudante">
      <label>Número da matrícula <i class="req">*</i><input name="mat" required maxlength="24" placeholder="Como está na sua escola ou faculdade" autocomplete="off" autocapitalize="characters"></label>
      <div class="muted small" style="margin-top:-6px">Fica em sigilo: não aparece para ninguém.</div>
      <label>Escola ou faculdade <i class="req">*</i><input name="school" required maxlength="80" placeholder="Ex.: nome da sua escola ou faculdade" autocomplete="off"></label>
      <div class="field">Região onde você estuda <i class="req">*</i>
        <div class="search">${ic('search', 18)}<input id="regionSearch" value="${esc(ui.regionQuery)}" placeholder="Busque: 19, Amazonas, Pará…" autocomplete="off"></div>
        <div class="picked" id="picked">${pickedHtml()}</div>
        <div class="reglist short" id="reglist">${regionListHtml()}</div>
      </div>
      <label>Curso <i class="req">*</i>
        <select name="course" required><option value="">Selecione</option><option>Técnico em Radiologia</option><option>Tecnólogo em Radiologia</option></select></label>
      <div class="estinfo"><span class="schk big">${ic('cap', 16)}</span><div><b>Você entra com o selo amarelo de estudante</b><p class="small">Pode ler, publicar, comentar, reagir, conversar e ver vagas. Publicar vaga ou salário, relatar atraso, avaliar e votar nas enquetes de salário e escala é para quem tem CRTR.</p></div></div>
      <label class="check"><input type="checkbox" name="decl" required><span>Declaro que as informações são verdadeiras. Se forem falsas, a conta é suspensa. <i class="req">*</i></span></label>
      ${caixaIdade()}
      <div class="error" id="formError" role="alert"></div>
      <button class="btn big" type="submit">Criar cadastro</button>
    </form>
  </main>`;
  return `<main class="pad">
    <button class="ghost back" data-action="signup-back">← Voltar</button>
    <div class="prog" aria-label="Passo 2 de 2"><i class="on"></i><i class="on"></i></div>
    <h2>Seu registro profissional</h2>
    <p class="muted">Passo 2 de 2 · para quem tem CRTR</p>
    ${seg}
    <form data-form="signup" novalidate>
      <label>Função <i class="req">*</i>
        <select name="role" id="roleSel" required><option value="">Selecione</option><option>Técnico em Radiologia</option><option>Tecnólogo em Radiologia</option></select></label>
      <div class="field">Número do CRTR <i class="req">*</i>
        <div class="crtrbox"><input name="crtr" id="crtrIn" inputmode="numeric" autocomplete="off" required maxlength="6" placeholder="00000" style="width:calc(5ch + 16px)" aria-label="Número do CRTR, só os números"><span id="crtrLetter">T</span></div>
        <div class="muted small">Só os números. A letra (T técnico, N tecnólogo) entra sozinha.</div></div>
      <div class="field">Região do seu CRTR <i class="req">*</i>
        <div class="search">${ic('search', 18)}<input id="regionSearch" value="${esc(ui.regionQuery)}" placeholder="Busque: 19, Amazonas, Pará…" autocomplete="off"></div>
        <div class="picked" id="picked">${pickedHtml()}</div>
        <div class="reglist short" id="reglist">${regionListHtml()}</div>
      </div>
      <p class="muted small">${ic('lock', 14)} Seu CRTR nunca aparece para os outros. Em cada post você escolhe se quer ficar anônimo.</p>
      ${caixaIdade()}
      <div class="error" id="formError" role="alert"></div>
      <button class="btn big" type="submit">Criar cadastro</button>
    </form>
  </main>`;
}

const SHORTCUTS = [['tudo', 'users', 'Tudo'], ['vagas', 'briefcase', 'Vagas'], ['cursos', 'book', 'Cursos'], ['enquete', 'poll', 'Enquetes']];
/* Lote 2 (celular): Pessoas, Cursos, Agenda, Comunidades e Vagas numa fileira só, com ícone, sem rolar para o lado.
   Vagas filtra o feed (toque de novo volta a tudo). Convidar colegas fica no alto da janela Pessoas. */
const ATALHOS = [['open-people', '👥', 'Pessoas'], ['cu-vitrine', '🎓', 'Cursos'], ['open-agenda', '📅', 'Agenda'], ['open-comms', '💬', 'Comunidades'], ['cat', '💼', 'Vagas']]; /* emojis coloridos (escolha do dono) */
function shortcuts() {
  if (Store.mode === 'api' && !wide()) { /* computador: como antes */
    const filtro = ui.cat === 'vagas' || ui.cat === 'concursos' ? ccAbas() : ui.cat !== 'tudo' ? `<div class="atfil"><span>Mostrando só <b>${esc((SHORTCUTS.find(([k]) => k === ui.cat) || [, , ui.cat])[2])}</b></span><button type="button" class="linkname" data-action="cat" data-c="tudo">Ver tudo</button></div>` : '';
    return `<div class="pills atal" role="group" aria-label="Atalhos">${ATALHOS.map(([a, i, l]) => {
      const vg = a === 'cat', on = vg && (ui.cat === 'vagas' || ui.cat === 'concursos');
      /* filtro ligado: anel azul discreto no círculo (tocar de novo desliga); o leitor de tela anuncia "filtro ligado" */
      return `<button type="button" class="pill atb${on ? ' on' : ''}" data-action="${a}"${vg ? ` data-c="${on ? 'tudo' : 'vagas'}" aria-pressed="${on}"${on ? ` aria-label="${l}: filtro ligado. Toque para desligar"` : ''}` : a === 'cu-vitrine' ? ' data-c="cursos"' : ''}><span class="atic" aria-hidden="true">${i}</span><span class="atl">${l}</span></button>`;
    }).join('')}</div>${filtro}`;
  }
  return `<div class="pills" role="group" aria-label="Filtrar publicações">${Store.mode === 'api' ? `<button type="button" class="pill comm" data-action="open-people">${ic('users', 16)}<span>Pessoas</span></button><button type="button" class="pill comm inv" data-action="invite">${ic('share', 16)}<span>Convidar colegas</span></button><button type="button" class="pill comm" data-action="open-comms">${ic('users', 16)}<span>Comunidades</span></button><button type="button" class="pill comm ag" data-action="open-agenda">${ic('book', 16)}<span>Agenda</span></button>` : ''}${SHORTCUTS.filter(([k]) => k !== 'enquete' || Store.mode === 'api').map(([k, i, l]) => `<button type="button" class="pill ${ui.cat === k || (k === 'vagas' && ui.cat === 'concursos') ? 'on' : ''}" ${k === 'cursos' && Store.mode === 'api' ? 'data-action="cu-vitrine"' : 'data-action="cat"'} data-c="${k}">${ic(i, 16)}<span>${k === 'tudo' ? 'Para você' : l}</span></button>`).join('')}</div>${Store.mode === 'api' && (ui.cat === 'vagas' || ui.cat === 'concursos') ? ccAbas() : ''}`;
}

/* ---------- Status (24 h) ---------- */
const storyList = () => { if (ui.svOne) return [ui.svOne]; const st = ui.stories; if (!st) return []; if (atuOn()) return st.groups.filter((g) => g.official).concat(st.groups.filter((g) => !g.official)); return (st.mine.stories.length ? [st.mine] : []).concat(st.groups); };
function storyBar() {
  if (Store.mode !== 'api' || !ui.user) return '';
  if (atuOn()) return storyBarOfc();
  const st = ui.stories, mine = st ? st.mine : { stories: [] }, off = mine.stories.length ? 1 : 0;
  const me = `<div class="stitem"><button class="stav ${mine.stories.length ? `ring${mine.stories.every((x) => x.seen) ? ' seen' : ''}` : 'add'}" ${mine.stories.length ? 'data-action="st-open" data-g="0" aria-label="Ver seu status"' : `data-action="view-user" data-id="${esc(ui.user.id)}" aria-label="Abrir seu perfil"`}>${avatar(ui.user.name, ui.user.avatar)}</button><button class="stplus out${mine.stories.length ? '' : ' novo'}" data-action="new-story" aria-label="${mine.stories.length ? 'Novo status' : 'Criar status'}">${ic('plus', 14)}</button><span class="stname">Seu status</span></div>`;
  const others = (st ? st.groups : []).map((g, i) => `<div class="stitem"><button class="stav ring ${g.seen ? 'seen' : ''}" data-action="st-open" data-g="${i + off}" aria-label="Status de ${esc(g.name)}">${g.anon ? `<div class="avatar anonst">${ic('user', 22)}</div>` : g.official ? `<span class="avofc">${logo(54, 'stb' + i)}</span>` : avatar(g.name, g.avatar)}</button><span class="stname ${g.seen ? 'muted' : 'b'}">${esc(g.anon ? 'Anônimo' : g.name.split(' ')[0])}</span></div>`).join('');
  const vs = st && st.vezSemana, sem = vs ? `<div class="stitem"><button class="stav vezsem" data-action="vez-semana" data-m="${esc(vs.id)}" aria-label="Sua vez da semana: ${esc(vs.q)}"><span class="avofc">${logo(54, 'vzs')}</span><i class="vezbdg">Sua vez</i></button><span class="stname b">Da semana</span></div>` : '';
  return `<div class="stbar" role="group" aria-label="Status">${me}${sem}${others}</div>`;
}
/* modo UniRad: a primeira bolinha é o status do UniRad (logo), e os status pessoais ficam escondidos */
function storyBarOfc() {
  const gs = ui.stories ? ui.stories.groups : [], og = gs.find((g) => g.official), rest = gs.filter((g) => !g.official), off = og ? 1 : 0;
  const me = `<div class="stitem"><button class="stav ${og ? `ring${og.seen ? ' seen' : ''}` : 'add'}" data-action="${og ? 'st-open' : 'new-story'}" data-g="0" aria-label="${og ? 'Ver status do UniRad' : 'Criar status do UniRad'}"><span class="avofc">${logo(54, 'stme')}</span>${og ? '' : `<span class="stplus">${ic('plus', 14)}</span>`}</button>${og ? `<button class="stplus out" data-action="new-story" aria-label="Novo status do UniRad">${ic('plus', 14)}</button>` : ''}<span class="stname">Seu status</span></div>`;
  const others = rest.map((g, i) => `<div class="stitem"><button class="stav ring ${g.seen ? 'seen' : ''}" data-action="st-open" data-g="${i + off}" aria-label="Status de ${esc(g.name)}">${g.anon ? `<div class="avatar anonst">${ic('user', 22)}</div>` : avatar(g.name, g.avatar)}</button><span class="stname ${g.seen ? 'muted' : 'b'}">${esc(g.anon ? 'Anônimo' : g.name.split(' ')[0])}</span></div>`).join('');
  return `<div class="stbar" role="group" aria-label="Status">${me}${others}</div>`;
}
function modalStory() {
  const list = storyList(), sv = ui.sv; if (!sv) return '';
  const g = list[sv.g], s = g && g.stories[sv.i]; if (!s) return '';
  const vz = vezDe(s), vezL = vz && vz.m && s.vezN !== 0 ? `<button type="button" class="stvezl" data-action="st-vez-mural" data-m="${esc(vz.m)}">${ic('repeat', 13)}<span>Modelo${s.vezN ? ` · ${s.vezN} status` : ''}</span></button>` : '';
  const head = g.anon ? `<div class="avatar anonst">${ic('user', 18)}</div><div><b>Anônimo</b><small>${agoA(s)}</small>${vezL}</div>`
    : g.official ? `<span class="avofc"${tapU('unirad')}>${logo(36, 'sth')}</span><div${tapU('unirad')}><b>UniRad${obadgeS()}</b><small>${ago(s.t)}</small>${vezL}</div>`
    : `${g.mine ? avatar(g.name, g.avatar) : avTap(avatar(g.name, g.avatar), g.userId, g.name)}<div${g.mine ? '' : tapU(g.userId, g.name)}><b>${g.mine ? 'Seu status' : nomeSelo(g.name, g)}</b><small>${ago(s.t)}${g.mine && s.anon ? ' · anônimo' : ''}</small>${vezL}${s.post ? `<span class="stsub">Post de ${esc(s.post.author)}</span>` : ''}</div>`;
  const bars = g.stories.map((x, k) => `<i class="${k < sv.i ? 'done' : k === sv.i ? 'cur' : ''}"><b ${k === sv.i ? 'data-cur="1"' : ''}></b></i>`).join('');
  /* PR 7a: legenda e adesivos salvos no status (texto e enquete), no mesmo lugar em que a pessoa deixou no editor */
  const sk = s.stickers, leg = s.caption || (s.postId || !s.image ? '' : s.text);
  const capH = leg ? `<p class="stcap${s.postId ? ' stcap-post' : ''}">${esc(leg)}</p>` : '';
  const body = s.post ? '' : s.image ? (sk && !s.postId ? stAdesHtml(sk, s.image, s) : `<img class="stimg" src="${imgUrl(s.image)}" alt="" decoding="async">`) + capH : `<p class="sttext">${esc(s.text)}</p>`;
  const foot = s.mine ? `<button class="stbtn" data-action="st-views">${ic('eye', 18)} <span>${s.views || 0}</span>${s.zaps ? ` ${ic('bolt', 15)} <span>${s.zaps}</span>` : ''}</button>${s.post ? '' : `<button class="stbtn stcomn" data-action="st-com-lista" aria-label="Comentários">${ic('msg', 18)} <span id="stcomn">${(s.coms || []).length}</span></button>`}<button class="stbtn ${sv.del ? 'danger' : ''}" data-action="st-del" aria-label="Apagar status">${ic('trash', 18)}${sv.del ? ' Toque de novo para apagar' : ''}</button>`
    : sv.com ? `<div class="strep stcomf"><input id="stcin" type="text" maxlength="${sv.ask ? 100 : STCOM_MAX}" placeholder="${sv.ask ? 'Sua pergunta (só quem publicou vê)' : 'Comentar no status'}" enterkeyhint="send" autocomplete="off" aria-label="${sv.ask ? 'Pergunta para a caixinha' : 'Comentário no status'}"><button class="stsend" data-action="st-com-env" aria-label="Publicar comentário">${ic('send', 18)}</button></div>`
    : g.anon || !g.chat ? `<span class="stexp">Some em ${Math.max(1, Math.ceil((s.t + 86400000 - Date.now()) / 3600000))} h</span>${stRx(s)}${stComBtn()}`
    : `<div class="strep"><input id="strin" type="text" maxlength="300" placeholder="Enviar mensagem" enterkeyhint="send" autocomplete="off" aria-label="Mensagem para ${esc(g.name)}"><button class="stsend" data-action="st-reply" aria-label="Enviar">${ic('send', 18)}</button></div>${stRx(s)}${stComBtn()}<button class="stzap" data-action="st-share" aria-label="Enviar status no chat">${ic('share', 20)}</button>`;
  const pc = s.post;
  /* publicação no status: como no Instagram, o 1º toque no cartão mostra "Veja o post ›" (e pausa); o 2º, no balão, abre */
  const pollH = pc && pc.poll && pc.poll.length ? `<div class="stpoll"><small>${ic('poll', 13)} Enquete</small>${pc.poll.map((o) => `<i>${esc(o)}</i>`).join('')}</div>` : '';
  /* post com foto: o mesmo cartão do editor (foto de cantos redondos e @autor embaixo), no lugar, tamanho e giro em que a pessoa deixou (stPostFit) */
  const ip = pc && pc.image ? ((sk && sk.items) || []).find((x) => x.k === 'img') || {} : null;
  const postBtn = !s.postId ? '' : pc ? `<div class="stcw${sv.cta ? ' cta' : ''}"><div class="stcard${ip ? ' sted' : ''}"${ip ? ` data-w="${+(sk && sk.w) || 390}" data-h="${+(sk && sk.h) || 693}" data-p="${[+ip.x || 0, +ip.y || 0, +ip.s || 1, +ip.r || 0].join(',')}"` : ''}><button type="button" class="sthit" data-action="st-card" aria-expanded="${sv.cta ? 'true' : 'false'}" aria-label="Publicação de ${esc(pc.author)}. Toque para ver o botão de abrir"></button>${ip ? `<img class="sted-img" src="${thumbUrl(pc.image)}" alt="" decoding="async"${ip.cw ? ` style="width:${+ip.cw}px;height:${+ip.ch}px"` : ''}><p class="sed-autor">@${esc(pc.author)}</p>` : `<div class="stpb"><div class="stca">${pc.ofc ? `<span class="avofc sm">${logo(28, 'stc')}</span>` : avatar(pc.author, pc.avatar || null, 'sm')}<span><b>${esc(pc.author)}</b><small>Publicação no UniRad</small></span></div>${pc.text ? `<p>${esc(pc.text)}</p>` : ''}${pollH}</div>`}<button class="stvp" data-action="st-post" data-id="${s.postId}" tabindex="${sv.cta ? '0' : '-1'}">Veja o post ${ic('chev', 14)}</button></div></div>`
    : `<div class="stcw"><div class="stcard stgone">${ic('eyeoff', 22)}<p>Esta publicação não está mais disponível.</p></div></div>`;
  const enq = stTemEnq(s) && (sk.items || []).find((x) => x.k === 'poll'), vt = s.votes && s.votes.voters;
  const resH = s.mine && enq && s.votes && s.votes.n ? `<b>Resultados da enquete</b>${enq.ops.map((o, j) => `<div class="stres"><span>${esc(o)}</span><i><i style="width:${s.votes.pct[j] || 0}%"></i></i><small>${s.votes.pct[j] || 0}% · ${s.votes.n[j] || 0} ${s.votes.n[j] === 1 ? 'voto' : 'votos'}</small></div>`).join('')}${s.image && !s.postId ? '<button type="button" class="btn stresbtn" data-action="st-res-share">Compartilhar resultados</button>' : ''}` : '';
  const votH = s.mine && enq ? `${resH}<b>Votantes</b>${!vt ? loadingBox : vt.map((v) => `<div class="stv-row stvt"${tapU(v.id, v.name)}>${avatar(v.name, v.avatar, 'sm')}<span>${nomeSelo(v.name, v)}</span><span class="stvop">${esc(enq.ops[v.opt] || '')}</span></div>`).join('') || '<p class="muted small">Ninguém votou ainda.</p>'}` : '';
  const panel = sv.panel ? `<div class="stpanel"><div class="grab"><i></i></div>${stSldPainel(s)}${votH}${stAskPainel(s)}${stComPainel(s)}<b>Quem viu</b>${!sv.viewers ? loadingBox : sv.viewers.map((v) => `<div class="stv-row"${tapU(v.id, v.name)}>${avatar(v.name, v.avatar, 'sm')}<span>${nomeSelo(v.name, v)}</span>${v.haha ? `<span class="zp">${HAHA}</span>` : v.zap ? `<span class="zp">${ic('bolt', 14)}</span>` : ''}<small class="muted">${ago(v.t)}</small></div>`).join('') || '<p class="muted small">Ninguém viu ainda.</p>'}<button class="btn out" data-action="st-views">Fechar</button></div>` : '';
  /* celular: fundo desfocado da própria imagem (fora e dentro da moldura 9:16); no computador fica escondido */
  const bimg = s.image || (pc && pc.image), blur = bimg ? `<img class="stblur" src="${thumbUrl(bimg)}" alt="" aria-hidden="true" decoding="async">` : '';
  return `<div class="overlay stv" id="stv"><div class="stwrap sb${s.image ? 'x' : s.bg}">${blur}<div class="stprog">${bars}</div>
    <div class="sthead">${head}${!s.mine && Store.mode === 'api' ? `<button class="stx stmais" data-action="st-den" aria-label="Denunciar">${ic('dots', 22)}</button>` : ''}<button class="stx" data-action="close-modal" aria-label="Fechar">${ic('x', 22)}</button></div>
    <div class="stcanvas sb${s.image ? 'x' : s.bg}" id="stcanvas">${blur}<div class="stzone" id="stzone">${body}</div><div class="stsombra" aria-hidden="true"></div>
    ${postBtn}${s.postId ? (sk ? stAdesHtml(sk, null, s) : '') + capH : ''}${stVezHtml(s)}${stExtrasHtml(s)}</div>${!s.mine && g.chat && !g.anon ? `<div class="stemo" role="group" aria-label="Respostas rápidas">${stqHtml()}</div>` : ''}<div class="stcoms" id="stcoms" aria-live="polite">${stComBaloes(s)}</div><div class="stfoot">${foot}</div>${panel}${sv.cjan ? stCJanHtml(s) : ''}</div>${wide() ? stKeys() : ''}</div>`;
}
/* ---------- "Sua vez" (corrente de status) ----------
   Cartão com a pergunta em cada status da corrente: "Sua vez" abre o editor já com a pergunta (fixa); "+N status" abre o
   mural (só o que quem olha poderia ver e que ainda está no ar). Anônimo continua anônimo. Texto sempre escapado. */
const vezDe = (s) => (s && s.stickers && (s.stickers.items || []).find((x) => x.k === 'vez')) || null;
const vezPedido = (n) => ({ ...(n && n.vez ? { vez: n.vez.m ? { m: n.vez.m } : { q: n.vez.q, semana: !!n.vez.semana } } : {}), ...(n && n.resp ? { resp: n.resp.pid } : {}) });
/* "Sua vez" como figurinha: a pergunta escrita em cima; embaixo, a pílula branca com o ícone de repetir, as 3 últimas
   miniaturas de quem entrou (anônimo = círculo genérico, nunca nome nem foto), "+N" em cinza e, depois da divisória,
   o botão "Sua vez" em azul. o: { q, m, n, ult, mine, prev } */
function vezMini(u) {
  if (!u || u.anon) return `<i class="stvzan">${ic('user', 12)}</i>`;
  if (u.ofc) return `<span class="avofc">${logo(22, 'vz' + Math.random().toString(36).slice(2, 6))}</span>`;
  return avatar(u.name, u.avatar, 'sm');
}
function vezPilula(o) {
  const th = (o.ult || []).slice(0, 3).map(vezMini).join('');
  const meio = `${ic('repeat', 17)}${th ? `<span class="stvzth">${th}</span>` : ''}${o.n ? `<small>+${o.n}</small>` : ''}`;
  const lado = o.prev ? `<span class="stvzi">${meio}</span><i class="stvzsep"></i><span class="stvzb">Sua vez</span>`
    : `<button type="button" class="stvzi" data-action="st-vez-mural" data-m="${esc(o.m)}" aria-label="Ver a corrente${o.n ? `: ${o.n} status` : ''}">${meio}</button>${o.mine ? '' : `<i class="stvzsep"></i><button type="button" class="stvzb" data-action="st-vez" data-m="${esc(o.m)}">Sua vez</button>`}`;
  return `<div class="stvz${o.prev ? ' prev' : ''}"><b class="stvzq">${esc(o.q)}</b><div class="stvzp">${lado}</div></div>`;
}
function vezPrev(n) {
  const v = n.vez;
  return `<div class="stvez prev" role="group" aria-label="Sua vez: ${esc(v.q)}">${vezPilula({ q: v.q, prev: true })}${v.m ? '' : `<button type="button" class="stvezx" data-action="sn-vez-x" aria-label="Tirar o Sua vez">${ic('x', 14)}</button>`}</div>`;
}
function vezAsk() {
  const a = ui.vezAsk; if (!a) return '';
  const ofc = ui.sn && (ui.sn.asOfc || atuOn());
  return `<div class="sn-dim" data-action="sn-vez-cancel"></div><div class="sn-esc vezask" role="dialog" aria-modal="true" aria-label="Sua vez"><b>Sua vez</b><p class="muted small">Escreva uma pergunta ou um tema. Quem vir o seu status pode responder com um status também.</p><input id="vezQ" maxlength="80" placeholder="Ex.: Mostre o seu plantão de hoje" value="${esc(a.q || '')}" autocomplete="off">${ofc ? `<label class="vezsem"><input type="checkbox" id="vezSem"${a.semana ? ' checked' : ''}> Fixar como "Sua vez da semana" no topo dos status (7 dias)</label>` : ''}<button type="button" class="btn" data-action="sn-vez-ok">Pronto</button><button type="button" class="btn out" data-action="sn-vez-cancel">Cancelar</button></div>`;
}
function stVezHtml(s) {
  const v = vezDe(s); if (!v || !v.m || s.vezN === 0) return ''; /* nada da corrente no ar: o cartão some */
  if (s.image && s.stickers && !s.postId) return ''; /* foto: a figurinha vai na camada, onde a pessoa deixou */
  return `<div class="stvez" role="group" aria-label="Sua vez: ${esc(v.q)}">${vezPilula({ q: v.q, m: v.m, n: s.vezN, ult: s.vezUlt, mine: s.mine })}</div>`;
}
async function stVezCarrega(s) {
  const v = vezDe(s); if (!v || !v.m || s.vezN != null || s.vezLoad) return;
  s.vezLoad = true;
  try { const r = await Store.vezVer(v.m); s.vezN = r.n || 0; s.vezUlt = r.ult || []; } catch { s.vezN = 0; }
  s.vezLoad = false;
  const c = curStory(); if (!c || c.s !== s) return;
  if (!s.vezN) { document.querySelectorAll('#stv .stvez, #stv .stvzl, #stv .stvezl').forEach((e) => e.remove()); return; }
  document.querySelectorAll('#stv .stvz').forEach((e) => { e.outerHTML = vezPilula({ q: v.q, m: v.m, n: s.vezN, ult: s.vezUlt, mine: s.mine }); });
  const l = document.querySelector('#stv .stvezl span'); if (l) l.textContent = `Modelo · ${s.vezN} status`;
}
/* abrir o editor de status já com a pergunta da corrente */
function vezEntra(m, q) {
  ui.stFoto = false; ui.sn = { mode: 'foto', bg: recentBgs()[0], anon: atuOn() ? false : !!(ui.user && ui.user.anon), asOfc: atuOn(), text: '', blob: null, url: null, facing: 'environment', camErr: false, vez: { m, q } };
  ui.stk = ui.stk || []; ui.stk.push(ui.modal); ui.snVez = true; return openModal('snew'); /* voltar: um passo (ao status ou ao mural) */
}
/* "Sua vez" num status com foto: o editor abre com a MESMA foto (a mesma chave, sem baixar nem enviar de novo), o "Sua vez"
   já colocado e o botão "Trocar foto". Nada do autor do status original vai junto (vale para o anônimo). */
async function vezSai() { const n = ui.sn; if (n && n.url && !n.key) URL.revokeObjectURL(n.url); ui.stVezBase = null; ui.sn = null; ui.sharePost = null; }
async function vezComFoto(s, m, q) {
  const url = imgUrl(s.image); let ar = null; try { const im = await loadImg(url); ar = im.naturalWidth / im.naturalHeight || null; } catch { /* sem a proporção: o editor ajusta */ }
  stZera(); ui.stFoto = false; ui.stRes = null; ui.stNota = null;
  ui.sn = { mode: 'foto', anon: atuOn() ? false : !!(ui.user && ui.user.anon), asOfc: atuOn(), text: '', blob: null, url, key: s.image, ar, vez: { m, q } };
  ui.stVezBase = s.id; ui.sharePost = { id: null, foto: true };
  return openOver('stedit');
}
async function vezTroca(inp) {
  const f = inp.files && inp.files[0], n = ui.sn; if (!f || !n) return;
  try {
    const b = await processImage(f, 1280, 0.82), url = URL.createObjectURL(b), im = await loadImg(url);
    if (n.url && !n.key) URL.revokeObjectURL(n.url);
    n.blob = b; n.url = url; n.key = null; n.ar = im.naturalWidth / im.naturalHeight || null; ui.stPos.img = ST_POS0().img; render();
  } catch (e) { toast(e.message || 'Não consegui abrir a foto.'); }
}
async function abreVezMural(m) {
  ui.vez = { m, d: null };
  if (ui.modal) openOver('vezmural'); else openModal('vezmural');
  try { ui.vez.d = await Store.vezVer(m, true); } catch (e) { ui.vez.err = e.message; }
  if (ui.modal === 'vezmural') render();
}
function modalVezMural() {
  const V = ui.vez || {}, d = V.d;
  if (V.err) return sheet('Sua vez', `<p class="muted">${esc(V.err)}</p>`);
  if (!d) return sheet('Sua vez', loadingBox);
  if (!d.n) return sheet('Sua vez', `<p class="vezq">${esc(d.q)}</p><p class="muted">Esta corrente terminou: não há mais status dela no ar.</p>`);
  const tile = (x, i) => `<button type="button" class="veztile" data-action="vez-abre" data-i="${i}" aria-label="Status de ${esc(x.name)}"><span class="vezth${x.image ? '' : ' sb' + (x.bg || 0)}">${x.image ? `<img src="${thumbUrl(x.image)}" alt="" decoding="async">` : `<i>${esc(String(x.text || '').slice(0, 60))}</i>`}</span><b>${esc(x.anon ? 'Anônimo' : x.name)}</b>${x.anon || !x.region ? '' : `<small class="muted">${x.region}ª Região</small>`}</button>`;
  return sheet('Sua vez', `<p class="vezq">${esc(d.q)}</p><p class="muted small">${d.n} status na corrente agora</p><button type="button" class="btn" data-action="st-vez" data-m="${esc(d.id)}">${ic('plus', 16)} Sua vez</button><div class="vezgrid">${d.itens.map(tile).join('')}</div><button type="button" class="linkbtn vezden${V.den ? ' on' : ''}" data-action="vez-den">${V.den === 2 ? 'Denúncia enviada. Obrigado.' : V.den ? 'Toque de novo para denunciar esta pergunta' : 'Denunciar esta pergunta'}</button>`);
}
MODAIS_EXTRA.vezmural = () => modalVezMural(); VOLTA_UM.add('vezmural');
const vezTela = () => (ui.modal === 'snew' ? snRender() : render());
async function vezAcao(a, el) {
  if (a === 'sn-vez') { ui.vezAsk = { q: '' }; vezTela(); const i = document.getElementById('vezQ'); if (i) i.focus(); return true; }
  if (a === 'sn-vez-cancel') { ui.vezAsk = null; vezTela(); return true; }
  if (a === 'sn-vez-x') { if (ui.sn) ui.sn.vez = null; vezTela(); return true; }
  if (a === 'sn-vez-ok') {
    const q = String((document.getElementById('vezQ') || {}).value || '').replace(/\s+/g, ' ').trim(), sem = !!(document.getElementById('vezSem') || {}).checked;
    if (q.length < 3) { toast('Escreva a pergunta do "Sua vez".'); return true; }
    if (ui.sn) ui.sn.vez = { q, semana: sem }; ui.vezAsk = null; vezTela(); return true;
  }
  if (a === 'st-vez') {
    const m = el.dataset.m, c = ui.modal === 'story' ? curStory() : null, v = c && vezDe(c.s), q = v && v.m === m ? v.q : ui.vez && ui.vez.d && ui.vez.d.id === m ? ui.vez.d.q : '';
    if (!q) return true;
    if (c && c.s.image && v && v.m === m) { await vezComFoto(c.s, m, q); return true; } /* status com foto: o editor já abre com a mesma foto */
    vezEntra(m, q); return true;
  }
  if (a === 'st-vez-mural' || a === 'vez-semana') { await abreVezMural(el.dataset.m); return true; }
  if (a === 'vez-abre') {
    const d = ui.vez && ui.vez.d, x = d && d.itens[Number(el.dataset.i)]; if (!x) return true;
    const st = { id: x.id, text: x.text, bg: x.bg, image: x.image, caption: x.caption, stickers: x.stickers, t: x.t, seen: true, mine: !!x.mine && !x.anon, anon: !!x.anon, postId: null, vezN: d.n };
    ui.svOne = { userId: x.anon ? null : x.userId, name: x.anon ? 'Anônimo' : x.name, avatar: x.avatar || null, anon: !!x.anon, official: !!x.official, mine: !!x.mine && !x.anon, chat: false, stories: [st] };
    ui.sv = { g: 0, i: 0 }; showStory(true); openOver('story'); return true;
  }
  if (a === 'vez-den') {
    const V = ui.vez; if (!V || !V.d || V.den === 2) return true;
    if (!V.den) { V.den = 1; render(); return true; }
    try { await Store.vezDenunciar(V.d.id); V.den = 2; } catch (e) { toast(e.message); V.den = 0; }
    render(); return true;
  }
  return false;
}
/* ---------- Status: Fases 2 a 4 (caixinha de perguntas, link e marcação tocáveis, desenho) e denúncia ----------
   Tudo escapado; nada de código no HTML (só data-action, tratado em stFaseAcao). */
const stItem = (s, k) => (s && s.stickers && (s.stickers.items || []).find((x) => x.k === k)) || null;
const stHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
/* link aceito: só https://, com domínio de verdade (o servidor confere de novo) */
/* link digitado: sem "https://" (ex.: meusite.com.br) completa sozinho; http://, javascript:, data:, ftp: e outros são
   recusados com o motivo. Devolve { u } ou { err } */
function linkNorm(v) {
  let t = String(v || '').trim().replace(/\s+/g, '');
  if (!t) return { err: 'Digite o endereço do link.' };
  const m = t.match(/^([a-z][a-z0-9+-]*):/i);
  if (m && !/^\d+$/.test(t.slice(m[0].length).split('/')[0])) {
    const sc = m[1].toLowerCase();
    if (sc === 'http') return { err: 'Links com http:// não são aceitos. Use um endereço seguro, que comece com https://' };
    if (sc !== 'https') return { err: `Links do tipo "${sc}:" não são aceitos. Use um endereço da internet, como https://exemplo.com` };
  } else t = 'https://' + t.replace(/^\/+/, '');
  const u = linkOk(t); return u ? { u } : { err: 'Esse endereço não parece um site. Confira e tente de novo (ex.: https://exemplo.com).' };
}
const linkOk = (v) => { const t = String(v || '').trim(); if (!/^https:\/\//i.test(t)) return ''; try { const u = new URL(t); return u.protocol === 'https:' && !u.username && !u.password && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ? u.href : ''; } catch { return ''; } };
/* status publicados antes das camadas guardaram link e caixinha no centro, sem tamanho nem giro: continuam no lugar fixo de antes */
const stFixo = (a) => !!a && !a.x && !a.y && a.s === 1 && !a.r;
function stExtrasHtml(s) {
  const resp = stItem(s, 'resp'), ask = stItem(s, 'ask'), link = stItem(s, 'link'), mt = stItem(s, 'mtag');
  let h = '';
  if (mt && mt.p && mt.p.length) h += `<div class="stmtag" role="group" aria-label="Pessoas marcadas">${mt.p.map((x) => `<button type="button" class="stmt" data-action="view-user" data-id="${esc(x.i)}">@${esc(x.n)}</button>`).join('')}</div>`;
  if (resp) h += `<div class="stresp" role="note"><small>PERGUNTA</small><b>${esc(resp.t)}</b></div>`;
  /* caixinha e link agora ficam na camada das figurinhas (stAdesHtml); aqui só os de status sem camada */
  const solto = !(s.stickers && (s.image || s.postId)), velho = (x) => solto || stFixo(x);
  if (ask && velho(ask)) h += s.mine ? `<button type="button" class="stask dono" data-action="st-ask-lista"><small>${esc(ask.q)}</small><span>Ver perguntas${s.asks ? ` (${s.asks.length})` : ''}</span></button>`
    : `<button type="button" class="stask" data-action="st-ask"><small>${esc(ask.q)}</small><span>Escreva sua pergunta</span></button>`;
  if (link && link.u && velho(link)) h += `<button type="button" class="stlink" data-action="st-link" data-u="${esc(link.u)}">${ic('link', 15)}<span>${esc(link.t || stHost(link.u))}</span></button>`;
  return h;
}
/* dono: perguntas no painel (deslizar para cima). Quem perguntou só o dono vê */
function stAskPainel(s) {
  if (!s.mine || !stItem(s, 'ask')) return '';
  const l = s.asks;
  return `<b>Perguntas</b>${!l ? loadingBox : l.length ? l.map((q) => `<div class="stv-row staskrow"><span><small class="muted">${esc(q.name)}${q.resp ? ' · respondida' : ''}</small><b>${esc(q.text)}</b></span><span class="staskb"><button class="btn small" data-action="st-ask-resp" data-id="${esc(q.id)}">Responder</button><button class="btn out small" data-action="st-ask-msg" data-id="${esc(q.id)}">Por mensagem</button><button class="btn out small" data-action="st-ask-ign" data-id="${esc(q.id)}">Ignorar</button><button class="btn out small" data-action="st-ask-del" data-id="${esc(q.id)}">Apagar</button><button class="btn out small${ui.sv && ui.sv.askDen === q.id ? ' danger' : ''}" data-action="st-ask-den" data-id="${esc(q.id)}">${ui.sv && ui.sv.askDen === q.id ? 'Toque de novo' : 'Denunciar'}</button></span></div>`).join('') : '<p class="muted small">Nenhuma pergunta ainda.</p>'}`;
}
async function stAskCarrega(s, pinta) {
  if (!s.mine || !stItem(s, 'ask') || s.askLoading) return;
  s.askLoading = true;
  try { s.asks = (await Store.storyPerguntas(s.id)).perguntas || []; } catch (e) { s.asks = []; if (pinta) toast(e.message); }
  s.askLoading = false;
  const c = curStory(); if (pinta !== false && c && c.s === s) { const o = document.getElementById('stv'); if (o) { o.outerHTML = modalStory(); bindStory(); } }
}
/* folha "Você está saindo do UniRad" (link de venda: o mesmo aviso do feed, guiando para Cursos, sem bloquear) */
function modalStLink() {
  const u = ui.stLinkAbre || '';
  return sheet('Você está saindo do UniRad', `<p class="muted">O link abre fora do app. Confira o endereço antes de continuar.</p><p class="stlinku"><b>${esc(stHost(u))}</b><br><small class="muted">${esc(u)}</small></p>${vendaAviso(u)}<a class="btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Abrir o link</a><button type="button" class="btn out" data-action="close-modal">Cancelar</button>`);
}
const DEN_OPC = [['ofensivo', 'Ofensivo ou discriminatório'], ['assedio', 'Assédio ou ameaça'], ['paciente', 'Expõe paciente ou dado de saúde'], ['golpe', 'Golpe ou spam'], ['falso', 'Informação falsa'], ['outro', 'Outro motivo']];
function modalStDen() {
  const D = ui.stDen || {}, coms = D.coms || [];
  const alvo = coms.length ? `<p class="muted small">O que você quer denunciar?</p><div class="stdenalvo"><button type="button" class="chip2${D.com ? '' : ' on'}" data-action="st-den-alvo" data-id="">Este status</button>${coms.map((c) => `<button type="button" class="chip2${D.com === c.id ? ' on' : ''}" data-action="st-den-alvo" data-id="${esc(c.id)}">Comentário: ${esc(c.text.slice(0, 40))}</button>`).join('')}</div>` : '';
  return sheet('Denunciar', `${alvo}<p class="muted small">Escolha o motivo. Quem publicou não fica sabendo quem denunciou.</p><div class="stdenmot">${DEN_OPC.map(([k, l]) => `<button type="button" class="lrow" data-action="st-den-mot" data-m="${k}"><span>${l}</span>${ic('chev', 18)}</button>`).join('')}</div>`);
}
MODAIS_EXTRA.stlink = () => modalStLink(); MODAIS_EXTRA.stden = () => modalStDen(); VOLTA_UM.add('stlink'); VOLTA_UM.add('stden');
/* ---- editor: caixinha, link e desenho (só na foto minha) ---- */
const DRAW_CORES = ['#ffffff', '#111111', '#f5b301', '#e53935', '#1d9e75', '#2e5fbf'], DRAW_ESP = [4, 8, 14];
function stFaseDlg() {
  const x = ui.stX; if (!x) return '';
  if (x === 'ask') return `<div class="sn-dim" data-action="sx-cancel"></div><div class="sn-esc vezask" role="dialog" aria-modal="true" aria-label="Pergunta aí"><b>Caixinha de perguntas</b><p class="muted small">Colegas mandam perguntas. Só você vê quem perguntou, e pode responder num status novo.</p><input id="sxAsk" maxlength="60" value="${esc((ui.stAsk && ui.stAsk.q) || 'Pergunta aí')}" autocomplete="off"><button type="button" class="btn" data-action="sx-ask-ok">Pronto</button>${ui.stAsk ? '<button type="button" class="btn out" data-action="sx-ask-tira">Tirar a caixinha</button>' : ''}<button type="button" class="btn out" data-action="sx-cancel">Cancelar</button></div>`;
  if (x === 'fig') return `<div class="sn-dim" data-action="sx-cancel"></div><div class="sxfig" id="sxFig" role="dialog" aria-modal="true" aria-label="Figurinhas"><div class="grab"><i></i></div><label class="sxfigq">${ic('search', 18)}<input id="sxFigQ" type="search" placeholder="Pesquisar" autocomplete="off" aria-label="Pesquisar figurinhas"></label><div class="sxfigl" id="sxFigL">${stFigOpcoes().map(([a, nome, ico, cor]) => `<button type="button" class="sxpil" data-action="${a}" data-fig="1" data-n="${esc(semAcento(nome))}"><span class="sxpi" style="--c:${cor}">${ico.length > 1 ? ic(ico, 18) : `<b>${ico}</b>`}</span>${esc(nome)}</button>`).join('')}<p class="muted small sxfig0" hidden>Nenhuma figurinha com esse nome.</p>${radFigHtml()}</div></div>`;
  if (x === 'emo') return `<div class="sn-dim" data-action="sx-cancel"></div><div class="sxfig sxemo" id="sxEmo" role="dialog" aria-modal="true" aria-label="Emoji"><div class="grab"><i></i></div>${emojiPickerHtml('sx-emo-ok')}</div>`;
  if (x === 'tag') return `<div class="sn-dim" data-action="sx-cancel"></div><div class="sn-esc vezask" role="dialog" aria-modal="true" aria-label="Hashtag"><b>Hashtag</b><p class="muted small">Quem tocar na figurinha abre a página do tema no feed.</p><input id="sxTag" maxlength="31" placeholder="#tema" value="${esc(ui.stTagEd != null ? ui.stTagEd : ui.stTag ? '#' + ui.stTag.t : '')}" autocomplete="off" autocapitalize="off" spellcheck="false"><p class="sxerr" id="sxTagErr" role="alert">${esc(ui.stTagErr || '')}</p><button type="button" class="btn" data-action="sx-tag-ok">Pronto</button>${ui.stTag ? '<button type="button" class="btn out" data-action="sx-tag-tira">Tirar a hashtag</button>' : ''}</div>`;
  if (x === 'sld') {
    const D = ui.stSldEd || { q: ui.stSld ? ui.stSld.q : '', e: ui.stSld ? ui.stSld.e : SLD_EMOS[0] };
    return `<div class="sn-dim" data-action="sx-cancel"></div><div class="sn-esc vezask sxsld" role="dialog" aria-modal="true" aria-label="Deslizante de emoji"><b>Deslizante de emoji</b><p class="muted small">Quem vê arrasta o emoji de 0 a 100. Você vê a média e quem respondeu.</p><button type="button" class="sxpreset" data-action="sx-sld-termo">🌡️ Termômetro do plantão</button><input id="sxSldQ" maxlength="60" placeholder="Faça uma pergunta (opcional)" value="${esc(D.q || '')}" autocomplete="off"><div class="sxsldemo" role="group" aria-label="Emoji do deslizante">${SLD_EMOS.map((e) => `<button type="button" data-action="sx-sld-e" data-e="${e}" aria-pressed="${e === D.e}" class="${e === D.e ? 'on' : ''}">${emo(e)}</button>`).join('')}</div><p class="sxerr" id="sxSldErr" role="alert">${esc(D.err || '')}</p><button type="button" class="btn" data-action="sx-sld-ok">Pronto</button>${ui.stSld ? '<button type="button" class="btn out" data-action="sx-sld-tira">Tirar o deslizante</button>' : ''}</div>`;
  }
  if (x === 'cnt') {
    const D = ui.stCntEd || { t: ui.stCnt ? ui.stCnt.t : '', d: ui.stCnt ? dtLocal(ui.stCnt.at) : '' };
    return `<div class="sn-dim" data-action="sx-cancel"></div><div class="sn-esc vezask sxcnt" role="dialog" aria-modal="true" aria-label="Contagem regressiva"><b>Contagem regressiva</b><p class="muted small">Quem vê pode pedir aviso: quando a contagem acabar, o sino avisa.</p><input id="sxCntT" maxlength="40" placeholder="Nome do evento" value="${esc(D.t || '')}" autocomplete="off"><label class="sxcntl" for="sxCntD">Data e hora (até 90 dias)</label><input id="sxCntD" type="datetime-local" min="${dtLocal(Date.now() + 120000)}" max="${dtLocal(Date.now() + CNT_MAX - 60000)}" value="${esc(D.d || '')}"><p class="sxerr" id="sxCntErr" role="alert">${esc(D.err || '')}</p><button type="button" class="btn" data-action="sx-cnt-ok">Pronto</button>${ui.stCnt ? '<button type="button" class="btn out" data-action="sx-cnt-tira">Tirar a contagem</button>' : ''}</div>`;
  }
  if (x === 'link') {
    const L = ui.stLinkEd || {}, txt = L.txt || (ui.stLink && ui.stLink.t);
    return `<div class="sxlk" role="dialog" aria-modal="true" aria-label="Adicionar link"><div class="sxlkh"><button type="button" class="sxlkb" data-action="sx-cancel" aria-label="Voltar">${ic('back', 22)}</button><b>Adicionar link</b><button type="button" class="sxlkok" data-action="sx-link-ok" aria-label="Confirmar link">${ic('check', 20)}</button></div><label class="sxlkl" for="sxLink">URL</label><input id="sxLink" type="url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="300" placeholder="https://exemplo.com" value="${esc(L.u != null ? L.u : (ui.stLink && ui.stLink.u) || '')}" autocomplete="off"><p class="sxerr" id="sxErr" role="alert">${esc(L.err || '')}</p><p class="muted small">As pessoas que virem o seu status poderão tocar na figurinha para acessar esse link.</p>${txt ? `<label class="sxlkl" for="sxLinkT">Texto da figurinha</label><input id="sxLinkT" maxlength="40" placeholder="Ex.: Inscreva-se" value="${esc(L.t != null ? L.t : (ui.stLink && ui.stLink.t) || '')}" autocomplete="off">` : `<button type="button" class="sxlkp" data-action="sx-link-txt">${ic('plus', 16)} Personalizar o texto da figurinha</button>`}${ui.stLink ? '<button type="button" class="btn out sxlkx" data-action="sx-link-tira">Tirar o link</button>' : ''}</div>`;
  }
  const d = ui.stDraw || (ui.stDraw = { strokes: [] }), c = d.c || DRAW_CORES[2], w = d.w || DRAW_ESP[1];
  return `<div class="sed-drawbar" role="toolbar" aria-label="Desenhar">${DRAW_CORES.map((k) => `<button type="button" class="sxcor${k === c ? ' on' : ''}" data-action="sx-cor" data-v="${k}" style="--c:${k}" aria-label="Cor ${k}"></button>`).join('')}<span class="sxsep"></span>${DRAW_ESP.map((k) => `<button type="button" class="sxesp${k === w ? ' on' : ''}" data-action="sx-esp" data-v="${k}" aria-label="Espessura ${k}"><i style="--w:${k}px"></i></button>`).join('')}<button type="button" class="sxbtn" data-action="sx-desfaz" ${d.strokes.length ? '' : 'disabled'}>Desfazer</button><button type="button" class="sxbtn ok" data-action="sx-cancel">Pronto</button></div>`;
}
/* caixinha e link são figurinhas como as outras (data-g): arrastam, pinçam, giram e vão para a lixeira */
const sedExtras = () => `${ui.stAsk ? `<div class="sed-ades stask prev" data-g="ask" role="img" aria-label="Caixinha: ${esc(ui.stAsk.q)}" style="transform:${stTf('ask')}"><small>${esc(ui.stAsk.q)}</small><span>Escreva sua pergunta</span></div>` : ''}${ui.stLink ? `<div class="sed-ades stlink prev" data-g="link" role="img" aria-label="Link: ${esc(ui.stLink.t || stHost(ui.stLink.u))}" style="transform:${stTf('link')}">${ic('link', 15)}<span>${esc(ui.stLink.t || stHost(ui.stLink.u))}</span></div>` : ''}<canvas class="sed-draw${ui.stX === 'draw' ? ' ativo' : ''}" id="sedDraw" aria-hidden="true"></canvas>`;
function drawPinta(cv) {
  const d = ui.stDraw; if (!cv) return; const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
  drawTraca(g, d ? d.strokes : [], r.width, r.height);
}
function drawTraca(g, strokes, W, H) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const st of strokes) { g.strokeStyle = st.c; g.lineWidth = st.w * (W / 390); g.beginPath(); st.pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H))); if (st.pts.length === 1) g.lineTo(st.pts[0][0] * W + 0.1, st.pts[0][1] * H); g.stroke(); }
}
function bindDraw() {
  const cv = document.getElementById('sedDraw'); if (!cv) return; drawPinta(cv);
  if (ui.stX !== 'draw' || cv.dataset.b) return; cv.dataset.b = '1';
  let cur = null;
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 1000) / 1000, Math.round(((e.clientY - r.top) / r.height) * 1000) / 1000]; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const d = ui.stDraw; cur = { c: d.c || DRAW_CORES[2], w: d.w || DRAW_ESP[1], pts: [pt(e)] }; d.strokes.push(cur); try { cv.setPointerCapture(e.pointerId); } catch { /* ok */ } drawPinta(cv); });
  cv.addEventListener('pointermove', (e) => { if (!cur) return; e.preventDefault(); e.stopPropagation(); cur.pts.push(pt(e)); drawPinta(cv); });
  const fim = () => { if (!cur) return; cur = null; const b = document.querySelector('[data-action="sx-desfaz"]'); if (b) b.disabled = !ui.stDraw.strokes.length; };
  cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
  ['touchstart', 'touchmove'].forEach((t) => cv.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
}
/* camada do desenho: PNG transparente do tamanho do palco (2x), enviado antes de publicar */
async function drawCamada(W, H) {
  const d = ui.stDraw; if (!d || !d.strokes.length) return null;
  const cv = document.createElement('canvas'); cv.width = Math.round(W * 2); cv.height = Math.round(H * 2);
  const g = cv.getContext('2d'); drawTraca(g, d.strokes, cv.width, cv.height);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  return blob ? Store.upload(blob, { w: cv.width, h: cv.height }) : null;
}
/* itens novos que vão junto com os adesivos (posição fixa na tela, como o cartão do "Sua vez") */
const stFaseItens = () => [...(ui.stAsk ? [{ k: 'ask', x: 0, y: 0, s: 1, r: 0, q: ui.stAsk.q }] : []), ...(ui.stLink ? [{ k: 'link', x: 0, y: 0, s: 1, r: 0, u: ui.stLink.u, ...(ui.stLink.t ? { t: ui.stLink.t } : {}) }] : [])];
/* ---------- Fase 6: deslizante de emoji e contagem regressiva ----------
   Deslizante: quem vê arrasta o emoji de 0 a 100 e solta (uma resposta por pessoa, pode trocar); depois vê a média. O dono
   vê a média na figurinha e, no painel, quem respondeu (resposta anônima sem nome). Contagem: nome do evento e o tempo que
   falta, ao vivo; "Lembrar" guarda a pessoa e o sino avisa quando acabar. Sem a tabela no banco: "ainda não disponível". */
const SLD_EMOS = ['😍', '🔥', '😂', '😮', '👏', '💯', '❤️', '😢'], CNT_MAX = 90 * 86400000;
const dtLocal = (t) => { const d = new Date(t), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`; };
function cntFalta(at) {
  const f = Math.max(0, Math.floor((at - Date.now()) / 1000)); if (!f) return 'Chegou a hora!';
  const d = Math.floor(f / 86400), z = (n) => String(n).padStart(2, '0'), hms = `${z(Math.floor((f % 86400) / 3600))}:${z(Math.floor((f % 3600) / 60))}:${z(f % 60)}`;
  return d ? `${d}d ${hms}` : hms;
}
const cntQuando = (at) => new Date(at).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
function stSldCorpo(a, s) {
  const d = (s && s.sld) || {}, mine = !!(s && s.mine), my = d.my != null ? d.my : null, v = my != null ? my : mine && d.media != null ? d.media : 0;
  const media = (mine || my != null) && d.media != null ? `<i class="stsldm" style="left:${d.media}%" aria-hidden="true"></i>` : '';
  const leg = d.off ? `<small class="stsldl">${esc(d.off)}</small>` : mine ? `<button type="button" class="stsldl" data-action="st-sld-lista">${d.total ? `Média ${d.media} · ${d.total} ${d.total === 1 ? 'resposta' : 'respostas'}` : 'Ninguém respondeu ainda'}</button>` : my != null && d.media != null ? `<small class="stsldl">Média ${d.media}</small>` : '';
  return `${enqQ(a.q)}<div class="stsldt"${s && !mine && !d.off ? ` role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}" aria-label="${enqAria('Deslizante', a.q)}"` : ''}><i class="stsldb" style="width:${v}%"></i>${media}<span class="stsldk" style="left:${v}%">${emo(a.e)}</span></div>${leg}`;
}
function stCntCorpo(a, s) {
  const d = (s && s.cnt) || {}, fim = a.at <= Date.now();
  const btn = !s || fim ? '' : d.off ? `<small class="stcntn">${esc(d.off)}</small>` : s.mine ? (d.n != null ? `<small class="stcntn">${d.n} ${d.n === 1 ? 'pessoa pediu' : 'pessoas pediram'} para lembrar</small>` : '') : `<button type="button" class="stcntav${d.on ? ' on' : ''}" data-action="st-cnt-av" aria-pressed="${!!d.on}">${d.on ? ic('check', 15) + ' Vou lembrar' : ic('bell', 15) + ' Lembrar'}</button>`;
  return `<small class="stcntk">${ic('clock', 13)} Contagem regressiva</small><b>${esc(a.t)}</b><time class="stcntt" data-at="${+a.at}">${cntFalta(+a.at)}</time><small class="stcntq">${esc(cntQuando(+a.at))}</small>${btn}`;
}
/* o relógio: um só, de 1 em 1 segundo, só enquanto houver contagem na tela */
let cntRel = null;
function stCntTick() {
  if (cntRel || !document.querySelector('.stcntt')) return;
  cntRel = setInterval(() => { const l = document.querySelectorAll('.stcntt'); if (!l.length) { clearInterval(cntRel); cntRel = null; return; } l.forEach((e) => { const t = cntFalta(+e.dataset.at); if (e.textContent !== t) e.textContent = t; }); }, 1000);
}
function stSldPinta(s) { const c = curStory(), e = document.querySelector('#stades .stsld'); if (!c || c.s !== s || !e) return; const a = stItem(s, 'sld'); if (a) e.innerHTML = stSldCorpo(a, s); bindStSld(); }
function stCntPinta(s) { const c = curStory(), e = document.querySelector('#stades .stcnt'); if (!c || c.s !== s || !e) return; const a = stItem(s, 'cnt'); if (a) e.innerHTML = stCntCorpo(a, s); stCntTick(); }
async function stSldCarrega(s, forca) {
  if (!stItem(s, 'sld') || s.sldLoading || (!forca && s.sld)) return;
  s.sldLoading = true; try { const r = await Store.storyDeslize(s.id); s.sld = r.off ? { off: r.off } : r; } catch { /* fica como está */ } s.sldLoading = false;
  stSldPinta(s); if (s.mine && ui.sv && ui.sv.panel) { const c = curStory(), o = document.getElementById('stv'); if (c && c.s === s && o) { o.outerHTML = modalStory(); bindStory(); } }
}
async function stCntCarrega(s) {
  if (!stItem(s, 'cnt') || s.cntLoading || s.cnt) return;
  s.cntLoading = true; try { const r = await Store.storyContagemVer(s.id); s.cnt = r.off ? { off: r.off } : r; } catch { /* fica como está */ } s.cntLoading = false; stCntPinta(s);
}
function stSldPainel(s) {
  const a = s.mine && stItem(s, 'sld'); if (!a) return '';
  const d = s.sld || {};
  return `<b class="stsldlista">${enqAria('Deslizante', a.q)}</b>${d.off ? `<p class="muted small">${esc(d.off)}</p>` : !d.lista ? loadingBox : `<p class="muted small">${d.total ? `Média ${d.media} · ${d.total} ${d.total === 1 ? 'resposta' : 'respostas'}` : 'Ninguém respondeu ainda.'}</p>${d.lista.map((x) => x.anon ? `<div class="stv-row stsldr"><i class="stvzan">${ic('user', 14)}</i><span>Resposta anônima</span><span class="stvop">${x.v}</span></div>` : `<div class="stv-row stsldr"${tapU(x.id, x.name)}>${avatar(x.name, x.avatar, 'sm')}<span>${nomeSelo(x.name, x)}</span><span class="stvop">${x.v}</span></div>`).join('')}`}`;
}
/* arrastar o emoji: o dedo fica com o deslizante (o status pausa e não passa); ao soltar, a resposta vai na hora */
function bindStSld() {
  const t = document.querySelector('#stades .stsld:not(.dono) .stsldt[role="slider"]'), ov = document.getElementById('stv'); if (!t || !ov || t.dataset.b) return; t.dataset.b = '1';
  const c = curStory(); if (!c) return; const s = c.s;
  let ativo = null;
  const val = (x) => { const r = t.getBoundingClientRect(); return Math.max(0, Math.min(100, Math.round(((x - r.left) / r.width) * 100))); };
  const poe = (v) => { const b = t.querySelector('.stsldb'), k = t.querySelector('.stsldk'); if (b) b.style.width = v + '%'; if (k) k.style.left = v + '%'; t.setAttribute('aria-valuenow', v); };
  ['touchstart', 'touchmove', 'touchend'].forEach((n) => t.addEventListener(n, (e) => e.stopPropagation(), { passive: true }));
  t.addEventListener('pointerdown', (e) => { e.stopPropagation(); ativo = e.pointerId; try { t.setPointerCapture(e.pointerId); } catch { /* ok */ } ov.classList.add('paused'); t.classList.add('arrasta'); poe(val(e.clientX)); });
  t.addEventListener('pointermove', (e) => { if (ativo !== e.pointerId) return; e.stopPropagation(); poe(val(e.clientX)); });
  const solta = async (e) => {
    if (ativo !== e.pointerId) return; e.stopPropagation(); ativo = null; t.classList.remove('arrasta');
    const v = val(e.clientX); poe(v); if (!stPausa()) ov.classList.remove('paused');
    const antes = s.sld; s.sld = { ...(antes || {}), my: v };
    try { const r = await Store.storyDeslizeEnvia(s.id, v); s.sld = r; } catch (er) { s.sld = antes; toast(er.message || 'Resposta não enviada. Tente de novo.'); }
    stSldPinta(s);
  };
  t.addEventListener('pointerup', solta); t.addEventListener('pointercancel', solta);
  t.addEventListener('click', (e) => e.stopPropagation());
  t.addEventListener('keydown', (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); const v = Math.max(0, Math.min(100, (+t.getAttribute('aria-valuenow') || 0) + (e.key === 'ArrowRight' ? 10 : -10))); poe(v); Store.storyDeslizeEnvia(s.id, v).then((r) => { s.sld = r; stSldPinta(s); }).catch((er) => toast(er.message)); });
}
/* folha de Figurinhas: [ação, nome, ícone, cor]; cada uma abre o que já existia (só mudou de lugar) */
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* figurinhas exclusivas da radiologia (Básico e Plus). Desenho próprio, em /fig/rad/. Sem plano: cadeado e abre o plano. */
const RAD_FIGS = [['plantao', 'Plantão'], ['raiox', 'Raio-X'], ['tomografia', 'Dia de tomografia'], ['ressonancia', 'Ressonância'], ['unida', 'Radiologia unida'], ['piso', 'Piso já!'], ['protecao', 'Proteção radiológica'], ['tecnico', 'Técnico em ação'], ['cafe', 'Café e contraste'], ['naosemexa', 'Paciente, não se mexa!'], ['respira', 'Respira e segura'], ['dosimetro', 'Dosímetro em dia'], ['sobrevivi', 'Sobrevivi ao plantão'], ['posicionamento', 'Posicionamento perfeito'], ['sextou', 'Sextou na radiologia'], ['orgulho', 'Orgulho da radiologia'], ['folga', 'Hoje tô de folga'], ['laudo', 'Cadê o laudo?'], ['bora', 'Bora, equipe!'], ['segunda', 'Socorro, é segunda!']];
const temPlanoC = () => { const u = ui.user; return !!(u && u.selo && u.selo.verde); };
/* pacote extra só do Plus (e do fundador): 10 figurinhas, no mesmo estilo; sem o Plus, cadeado */
const RAD_PLUS = [['chassi', 'Chassi na mão'], ['kvmas', 'kV e mAs no ponto'], ['rosa', 'Outubro Rosa'], ['avental', 'Avental é estilo'], ['fratura', 'Achei a fratura'], ['repete', 'Repetir? Nem pensar'], ['noturno', 'Plantão noturno'], ['colega', 'Boa, colega!'], ['marcador', 'Marcador sempre'], ['nota10', 'Técnico nota 10']];
const temPlusC = () => { const s = ui.user && ui.user.selo; return !!(s && s.verde && /plus|fundador/.test(s.plano || '')); };
const RAD_GRATIS = ['plantao', 'raiox', 'tomografia', 'ressonancia', 'unida']; /* liberadas para todo mundo; as outras ficam apagadas com cadeado */
const radLivre = (k) => temPlanoC() || RAD_GRATIS.includes(k);
/* figurinhas no chat e nos comentários: 6 grátis para todos (as 5 do status + Café e contraste); as outras com cadeado.
   O servidor confere o plano de novo (worker/figs.js). */
const FIG6 = [...RAD_GRATIS, 'cafe'];
const figLivre = (k) => FIG6.includes(k) || (RAD_FIGS.some((x) => x[0] === k) ? temPlanoC() : temPlusC());
const figKey = (t) => { const m = /^\[fig:([a-z0-9]{2,20})\]$/.exec(String(t || '')); return m && radNome(m[1]) ? m[1] : ''; };
const figCmt = (k) => `<div class="ctext cfig"><img src="/fig/rad/${k}.svg" alt="Figurinha: ${esc(radNome(k))}"></div>`;
const figTray = (ctx) => { const b = (l) => l.map(([k, n]) => `<button type="button" class="sxradb${figLivre(k) ? '' : ' lock'}" data-action="fig-pick" data-k="${k}" data-ctx="${ctx}" aria-label="${esc(n)}${figLivre(k) ? '' : ' (com selo)'}"><img src="/fig/rad/${k}.svg" alt="" loading="lazy">${figLivre(k) ? '' : `<i>${ic('lock', 12)}</i>`}</button>`).join('');
  return `<div class="figtray" role="dialog" aria-label="Figurinhas"><div class="figtrh"><b>Figurinhas</b><button type="button" class="ghost" data-action="fig-close" aria-label="Fechar figurinhas">${ic('x', 18)}</button></div><div class="figscroll">
    <h4 class="sxradh">Grátis para todos</h4><div class="sxrad figg">${b(RAD_FIGS.filter(([k]) => FIG6.includes(k)))}</div>
    <h4 class="sxradh">Radiologia ${temPlanoC() ? '' : `<small>${ic('lock', 12)} com o selo</small>`}</h4><div class="sxrad figg">${b(RAD_FIGS.filter(([k]) => !FIG6.includes(k)))}</div>
    <h4 class="sxradh">Plus ${temPlusC() ? '' : `<small>${ic('lock', 12)} do plano Plus</small>`}</h4><div class="sxrad figg">${b(RAD_PLUS)}</div></div></div>`; };
const radNome = (k) => ((RAD_FIGS.find((x) => x[0] === k) || RAD_PLUS.find((x) => x[0] === k) || [0, ''])[1]);
const radFigHtml = () => `<h4 class="sxradh">Radiologia ${temPlanoC() ? '' : `<small>5 liberadas · ${ic('lock', 12)} as outras com selo</small>`}</h4><div class="sxrad">${RAD_FIGS.map(([k, n]) => `<button type="button" class="sxradb${radLivre(k) ? '' : ' lock'}" data-action="sx-rad" data-r="${k}" aria-label="${esc(n)}${radLivre(k) ? '' : ' (dos planos)'}"><img src="/fig/rad/${k}.svg" alt="" loading="lazy">${radLivre(k) ? '' : `<i>${ic('lock', 14)}</i>`}</button>`).join('')}</div>
  <h4 class="sxradh">Plus ${temPlusC() ? '' : `<small>${ic('lock', 12)} do plano Plus</small>`}</h4><div class="sxrad">${RAD_PLUS.map(([k, n]) => `<button type="button" class="sxradb${temPlusC() ? '' : ' lock'}" data-action="sx-rad" data-r="${k}" data-plus="1" aria-label="${esc(n)}${temPlusC() ? '' : ' (do plano Plus)'}"><img src="/fig/rad/${k}.svg" alt="" loading="lazy">${temPlusC() ? '' : `<i>${ic('lock', 14)}</i>`}</button>`).join('')}</div>`;
function stFigOpcoes() {
  const sn = ui.sharePost && ui.sharePost.foto ? ui.sn : null, so = !!(sn && !sn.fila && Store.mode === 'api'), api6 = Store.mode === 'api' && !(sn && sn.fila);
  return [sn && !sn.vez ? ['sn-vez', 'Sua vez', 'repeat', '#d6336c'] : null, so ? ['sx-ask', 'Pergunta aí', '?', '#7048e8'] : null, so ? ['sx-link', 'Link', 'link', '#1f6feb'] : null,
    ui.stRes || ui.stNota ? null : ['stedit-poll', 'Enquete', 'poll', '#0c8599'], ['stedit-mention', 'Marcar pessoas', '@', '#e8590c'],
    sn && sn.fila ? null : ['sx-emo', 'Emoji', 'smile', '#f08c00'], so ? ['sx-foto', 'Foto', 'foto', '#2f9e44'] : null, sn && sn.fila ? null : ['sx-tag', 'Hashtag', 'hash', '#5c7cfa'],
    api6 ? ['sx-sld', 'Deslizante', 'slider', '#e64980'] : null, api6 ? ['sx-termo', 'Termômetro', 'slider', '#e8590c'] : null, api6 ? ['sx-cnt', 'Contagem', 'clock', '#0b7285'] : null].filter(Boolean);
}
/* Fase 5: quantas figurinhas o status já tem (o servidor aceita até ST_ADES_MAX; a posição do "Sua vez" não conta) */
const ST_ADES_MAX = 6;
function stAdesConta() {
  const foto = !!(ui.sharePost && ui.sharePost.foto);
  return (foto ? 1 : 0) + ((ui.stText || '').trim() ? 1 : 0) + (ui.stPoll || ui.stRes || ui.stNota ? 1 : 0) + stFaseItens().length + (ui.stDraw && ui.stDraw.strokes && ui.stDraw.strokes.length ? 1 : 0)
    + (ui.stEmo ? 1 : 0) + (ui.stFoto2 && foto ? 1 : 0) + (ui.stTag ? 1 : 0) + (ui.stSld ? 1 : 0) + (ui.stCnt ? 1 : 0);
}
const stAdesCheio = (tem) => { if (tem || stAdesConta() < ST_ADES_MAX) return false; ui.stX = null; render(); toast(`Este status já tem o máximo de figurinhas. Tire uma para pôr outra.`); return true; };
function stFoto2Tira() { if (ui.stFoto2 && ui.stFoto2.url) URL.revokeObjectURL(ui.stFoto2.url); ui.stFoto2 = null; }
const tagNorm = (v) => { const t = String(v || '').trim().replace(/^#+/, ''); return /^[\p{L}\d_]{2,30}$/u.test(t) && !/^\d+$/.test(t) ? t : ''; };
function bindFig() {
  const q = document.getElementById('sxFigQ');
  if (q && !q.dataset.b) {
    q.dataset.b = '1';
    q.addEventListener('input', () => { const t = semAcento(q.value.trim()); let n = 0; document.querySelectorAll('#sxFigL .sxpil').forEach((b) => { const ok = !t || b.dataset.n.includes(t); b.hidden = !ok; if (ok) n++; }); const z = document.querySelector('#sxFigL .sxfig0'); if (z) z.hidden = !!n; });
    bindSheetDrag('sxFig', 'sxFigL', () => { ui.stX = null; render(); });
  }
  const se = document.getElementById('sxEmo'), sc = document.getElementById('emscroll');
  if (se && !se.dataset.b) { se.dataset.b = '1'; if (sc) sc.dataset.a = 'sx-emo-ok'; bindSheetDrag('sxEmo', 'emscroll', () => { ui.stX = null; render(); }); }
  const tg = document.getElementById('sxTag');
  if (tg && !tg.dataset.b) { tg.dataset.b = '1'; tg.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('[data-action="sx-tag-ok"]'); if (b) b.click(); } }); }
  const fi = document.getElementById('sxFotoIn');
  if (fi && !fi.dataset.b) {
    fi.dataset.b = '1';
    fi.addEventListener('change', async () => {
      const f = fi.files && fi.files[0]; fi.value = ''; if (!f) return;
      /* o mesmo preparo das outras fotos: até 1280 px e no máximo o mesmo tamanho de envio */
      try { const b = await processImage(f, 1280, 0.82); stFoto2Tira(); ui.stFoto2 = { blob: b, url: URL.createObjectURL(b), w: b._w, h: b._h }; ui.stX = null; render(); } catch (e) { toast(e.message || NOT_PHOTO); }
    });
  }
  const l = document.getElementById('sxLink');
  if (l && !l.dataset.b) { l.dataset.b = '1'; l.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('[data-action="sx-link-ok"]'); if (b) b.click(); } }); }
}
async function stFaseAcao(a, el) {
  /* editor */
  if (a === 'sx-fig') { ui.stX = 'fig'; render(); return true; }
  if (a === 'sx-emo') { if (stAdesCheio(ui.stEmo)) return true; ui.stX = 'emo'; render(); return true; }
  if (a === 'sx-rad') { if (el.dataset.plus && !temPlusC()) { ui.stX = null; abrePagar('plus'); return true; } if (!radLivre(el.dataset.r)) { ui.stX = null; abrePagar('basico'); return true; } ui.stEmo = { e: 'rad:' + el.dataset.r }; ui.stX = null; render(); return true; }
  if (a === 'sx-emo-ok') { ui.stEmo = { e: el.dataset.e }; ui.stX = null; render(); return true; }
  if (a === 'sx-foto') { if (stAdesCheio(ui.stFoto2)) return true; ui.stX = null; render(); const i = document.getElementById('sxFotoIn'); if (i) i.click(); return true; }
  if (a === 'sx-tag') { if (stAdesCheio(ui.stTag)) return true; ui.stX = 'tag'; ui.stTagEd = null; ui.stTagErr = ''; render(); const i = document.getElementById('sxTag'); if (i) i.focus(); return true; }
  if (a === 'sx-tag-ok') {
    const v = (document.getElementById('sxTag') || {}).value || '', t = tagNorm(v);
    if (!t) { ui.stTagEd = v; ui.stTagErr = 'Use de 2 a 30 letras, números ou _ (sem espaço), por exemplo #tomografia.'; render(); const i = document.getElementById('sxTag'); if (i) i.focus(); return true; }
    ui.stTag = { t }; ui.stTagEd = null; ui.stTagErr = ''; ui.stX = null; render(); return true;
  }
  if (a === 'sx-tag-tira') { ui.stTag = null; ui.stTagEd = null; ui.stX = null; render(); return true; }
  /* Fase 6: deslizante e contagem (editor) */
  if (a === 'sx-sld') { if (stAdesCheio(ui.stSld)) return true; ui.stX = 'sld'; ui.stSldEd = null; render(); const i = document.getElementById('sxSldQ'); if (i) i.focus(); return true; }
  if (a === 'sx-sld-e') { const q = (document.getElementById('sxSldQ') || {}).value; ui.stSldEd = { ...(ui.stSldEd || {}), q: q != null ? q : '', e: el.dataset.e }; render(); return true; }
  /* Termômetro do plantão: botão próprio na bandeja; abre o deslizante já com a pergunta e o 🔥 (dá para trocar) */
  if (a === 'sx-termo') { if (stAdesCheio(ui.stSld)) return true; ui.stX = 'sld'; ui.stSldEd = { q: 'Como está o plantão hoje?', e: '🔥' }; render(); return true; }
  if (a === 'sx-sld-termo') { ui.stSldEd = { q: 'Como está o plantão hoje?', e: '🔥' }; render(); return true; }
  if (a === 'sx-sld-ok') {
    const q = String((document.getElementById('sxSldQ') || {}).value || '').replace(/\s+/g, ' ').trim(), e = (ui.stSldEd && ui.stSldEd.e) || (ui.stSld && ui.stSld.e) || SLD_EMOS[0];
    ui.stSld = { q, e }; ui.stSldEd = null; ui.stX = null; render(); return true;
  }
  if (a === 'sx-sld-tira') { ui.stSld = null; ui.stSldEd = null; ui.stX = null; render(); return true; }
  if (a === 'sx-cnt') { if (stAdesCheio(ui.stCnt)) return true; ui.stX = 'cnt'; ui.stCntEd = null; render(); const i = document.getElementById('sxCntT'); if (i) i.focus(); return true; }
  if (a === 'sx-cnt-ok') {
    const t = String((document.getElementById('sxCntT') || {}).value || '').replace(/\s+/g, ' ').trim(), d = (document.getElementById('sxCntD') || {}).value || '', at = d ? new Date(d).getTime() : NaN, agora = Date.now();
    const err = !t ? 'Dê um nome ao evento.' : !Number.isFinite(at) ? 'Escolha a data e a hora.' : at < agora + 120000 ? 'A data precisa ser no futuro.' : at > agora + CNT_MAX ? 'A contagem vai até 90 dias. Escolha uma data mais perto.' : '';
    if (err) { ui.stCntEd = { t, d, err }; render(); return true; }
    ui.stCnt = { t, at }; ui.stCntEd = null; ui.stX = null; render(); return true;
  }
  if (a === 'sx-cnt-tira') { ui.stCnt = null; ui.stCntEd = null; ui.stX = null; render(); return true; }
  if (a === 'sx-ask' || a === 'sx-link' || a === 'sx-draw') { ui.stX = a.slice(3); ui.stLinkEd = null; render(); const i = document.getElementById(a === 'sx-ask' ? 'sxAsk' : 'sxLink'); if (i) i.focus(); return true; }
  if (a === 'sx-link-txt') { ui.stLinkEd = { u: (document.getElementById('sxLink') || {}).value || '', txt: true }; render(); const i = document.getElementById('sxLinkT'); if (i) i.focus(); return true; }
  if (a === 'sx-cancel') { ui.stX = null; ui.stLinkEd = null; ui.stTagEd = null; ui.stTagErr = ''; ui.stSldEd = null; ui.stCntEd = null; render(); return true; }
  if (a === 'sx-ask-ok') { const q = String((document.getElementById('sxAsk') || {}).value || '').replace(/\s+/g, ' ').trim(); ui.stAsk = { q: q || 'Pergunta aí' }; ui.stX = null; render(); return true; }
  if (a === 'sx-ask-tira') { ui.stAsk = null; ui.stX = null; render(); return true; }
  if (a === 'sx-link-ok') {
    const i = document.getElementById('sxLink'), tt = document.getElementById('sxLinkT'), r = linkNorm(i && i.value), t = tt ? tt.value.replace(/\s+/g, ' ').trim().slice(0, 40) : (ui.stLink && ui.stLink.t) || '';
    if (r.err) { ui.stLinkEd = { u: i ? i.value : '', t: tt ? tt.value : undefined, txt: !!tt, err: r.err }; render(); const j = document.getElementById('sxLink'); if (j) j.focus(); return true; }
    ui.stLink = { u: r.u, ...(t ? { t } : {}) }; ui.stLinkEd = null; ui.stX = null; render(); return true;
  }
  if (a === 'sx-link-tira') { ui.stLink = null; ui.stLinkEd = null; ui.stX = null; render(); return true; }
  if (a === 'sx-cor') { ui.stDraw.c = el.dataset.v; document.querySelectorAll('.sxcor').forEach((b) => b.classList.toggle('on', b === el)); return true; }
  if (a === 'sx-esp') { ui.stDraw.w = Number(el.dataset.v); document.querySelectorAll('.sxesp').forEach((b) => b.classList.toggle('on', b === el)); return true; }
  if (a === 'sx-desfaz') { ui.stDraw.strokes.pop(); drawPinta(document.getElementById('sedDraw')); el.disabled = !ui.stDraw.strokes.length; return true; }
  /* visualizador */
  const c = ui.modal === 'story' || ui.modal === 'stden' ? curStory() : null;
  if (a === 'st-ask') { if (c) stComAbre(true, true); return true; }
  if (a === 'st-ask-lista') { const sv = ui.sv; if (!sv) return true; if (!sv.panel) { const b = document.querySelector('#stv [data-action="st-views"]'); if (b) b.click(); } setTimeout(() => { const t = document.querySelector('#stv .stpanel .staskrow, #stv .stpanel'); if (t) t.scrollIntoView({ block: 'start' }); }, 80); return true; }
  if (a.startsWith('st-ask-') && c) {
    const id = el.dataset.id, s = c.s;
    try {
      if (a === 'st-ask-resp') { const q = (s.asks || []).find((x) => x.id === id); if (!q) return true; ui.stFoto = false; ui.sn = { mode: 'texto', bg: recentBgs()[0], anon: !!s.anon, asOfc: atuOn(), text: '', blob: null, url: null, facing: 'environment', camErr: false, resp: { pid: id, q: q.text } }; ui.stk = ui.stk || []; ui.stk.push(ui.modal); ui.snVez = true; openModal('snew'); return true; }
      if (a === 'st-ask-msg') { /* responder em particular: abre a conversa com quem perguntou, com a pergunta já citada */
        const q = (s.asks || []).find((x) => x.id === id); if (!q || !q.uid) return true;
        const r = await Store.chatWith(q.uid), txt = `Sobre a sua pergunta no meu status: “${q.text}”\n`;
        await openChat(r.id, { id: q.uid, name: q.name, avatar: q.avatar || '', verified: false });
        const ch = chatState(); if (ch.cur && ch.cur.id === r.id) { ch.draft = txt; const i = document.getElementById('chin'); if (i) { i.value = txt; chatGrow(i); i.focus(); } }
        return true;
      }
      if (a === 'st-ask-den' && ui.sv.askDen !== id) { ui.sv.askDen = id; stAskCarrega(s); return true; }
      if (a === 'st-ask-ign') await Store.storyPerguntaAcao(s.id, id, 'ignorar');
      if (a === 'st-ask-den') { await Store.storyPerguntaAcao(s.id, id, 'denunciar'); ui.sv.askDen = null; toast('Pergunta denunciada.'); }
      if (a === 'st-ask-del') await Store.storyPerguntaApagar(s.id, id);
      s.asks = (s.asks || []).filter((x) => x.id !== id); const o = document.getElementById('stv'); if (o) { o.outerHTML = modalStory(); bindStory(); }
    } catch (e) { toast(e.message); }
    return true;
  }
  if (a === 'st-cnt-av' && c) {
    const s = c.s, d = s.cnt || {}; if (s.mine || d.off || d.pend) return true;
    const on = !d.on; d.pend = true; s.cnt = { ...d, on }; stCntPinta(s);
    try { const r = await Store.storyContagem(s.id, on); s.cnt = { ...s.cnt, on: !!r.on, pend: false }; if (r.on) toast('Pronto: quando a contagem acabar, o sino avisa.'); }
    catch (e) { s.cnt = { ...d, pend: false }; toast(e.message); }
    stCntPinta(s); return true;
  }
  if (a === 'st-sld-lista') { const sv = ui.sv; if (!sv) return true; if (!sv.panel) { const b = document.querySelector('#stv [data-action="st-views"]'); if (b) b.click(); } setTimeout(() => { const t = document.querySelector('#stv .stpanel .stsldlista'); if (t) t.scrollIntoView({ block: 'start' }); }, 80); return true; }
  if (a === 'st-link') { ui.stLinkAbre = linkOk(el.dataset.u); if (!ui.stLinkAbre) return true; openOver('stlink'); return true; }
  if (a === 'st-den') { if (!c) return true; ui.stDen = { id: c.s.id, com: '', coms: (c.s.coms || []).filter((x) => !x.eu) }; openOver('stden'); return true; }
  if (a === 'st-den-alvo') { ui.stDen.com = el.dataset.id || ''; render(); return true; }
  if (a === 'st-den-mot') {
    const D = ui.stDen; if (!D || D.env) return true; D.env = true;
    try { await Store.storyDenunciar(D.id, el.dataset.m, D.com || null); toast('Denúncia enviada. Obrigado.'); closeModal(); } catch (e) { D.env = false; toast(e.message); }
    return true;
  }
  return false;
}
/* ---------- Comentários no status ----------
   Balão entre as reações e o enviar; tocar abre o campo (até STCOM_MAX letras). Os comentários sobem em balõezinhos no
   canto de baixo à esquerda, com a foto de quem comentou, e somem sozinhos em alguns segundos. O dono vê todos (e a
   lista inteira, com Apagar, ao deslizar para cima); os outros veem o mais recente e os próprios. Texto sempre escapado. */
const STCOM_MAX = 120;
const stComBtn = () => `<button class="stzap stcom" data-action="st-com" aria-label="Comentar">${ic('msg', 21)}</button>`;
const stComApagar = (s, c) => !c.del ? '' : `<button class="stcx${ui.sv && ui.sv.comDel === c.id ? ' on' : ''}" data-action="st-com-del" data-id="${c.id}" aria-label="Apagar comentário">${ui.sv && ui.sv.comDel === c.id ? 'Apagar' : ic('x', 14)}</button>`;
/* foto de quem comentou no status: botão (anel abre o status, sem anel abre o perfil), como no resto do app */
const stcAv = (c) => (c.uid && !c.eu ? `<button class="bav stcav" data-action="view-user" data-id="${esc(c.uid)}" aria-label="Abrir perfil de ${esc(c.name)}">${avatar(c.name, c.avatar, 'sm')}</button>` : avatar(c.name, c.avatar, 'sm'));
function stComBaloes(s) {
  const l = (s.coms || []).slice(-6);
  return l.map((c, k) => `<div class="stcb${ui.sv && ui.sv.comDel === c.id ? ' fixo' : ''}" style="animation-delay:${(k * 0.7).toFixed(1)}s">${stcAv(c)}<span><b>${esc(c.name)}${selo(c)}</b>${esc(c.text)}</span>${stComApagar(s, c)}</div>`).join('');
}
function stComPainel(s) {
  if (!s.mine) return '';
  const l = s.coms;
  return `<b class="stcomlista">Comentários</b>${!l ? loadingBox : l.length ? [...l].reverse().map((c) => `<div class="stv-row stcrow">${stcAv(c)}<span><b>${esc(c.name)}${selo(c)}</b> ${esc(c.text)}</span>${stComApagar(s, c)}</div>`).join('') : '<p class="muted small">Ninguém comentou ainda.</p>'}`;
}
function stComPinta(s) {
  const c = curStory(); if (!c || c.s !== s) return;
  const b = document.getElementById('stcoms'); if (b) b.innerHTML = stComBaloes(s);
  const n = document.getElementById('stcomn'); if (n) n.textContent = (s.coms || []).length;
  if (ui.sv && ui.sv.cjan) stCJanPinta(s);
  if (s.mine && ui.sv && ui.sv.panel) { const o = document.getElementById('stv'); if (o) { o.outerHTML = modalStory(); bindStory(); } }
}
async function stComCarrega(s) {
  if (s.coms || s.comLoading || s.post) return;
  s.comLoading = true;
  try { const r = await Store.storyComments(s.id); s.coms = r.comments || []; } catch { s.coms = []; }
  for (const c of s.coms) if (c.uid && c.ring) ringX.set(c.uid, c.ring);
  s.comLoading = false; if ((s.coms || []).length || s.mine) stComPinta(s);
}
function stComAbre(on, ask) {
  const sv = ui.sv, o = document.getElementById('stv'); if (!sv || !o) return;
  sv.com = !!on; sv.ask = !!(on && ask); o.outerHTML = modalStory(); bindStory();
  const o2 = document.getElementById('stv');
  if (on) { o2.classList.add('paused', 'comentando'); const i = document.getElementById('stcin'); if (i) i.focus(); }
}
async function stComEnvia() {
  const c = curStory(), i = document.getElementById('stcin'); if (!c || !i) return;
  const t = i.value.replace(/\s+/g, ' ').trim(); if (!t) return;
  i.disabled = true;
  if (ui.sv.ask) { /* caixinha: a pergunta vai só para quem publicou */
    try { await Store.storyPergunta(c.s.id, t); ui.sv.com = false; ui.sv.ask = false; i.blur(); stComAbre(false); toast('Pergunta enviada. Só quem publicou vê.'); }
    catch (e) { i.disabled = false; toast(e.message); }
    return;
  }
  try { const r = await Store.storyComment(c.s.id, t); c.s.coms = r.comments || []; ui.sv.com = false; i.blur(); stComAbre(false); toast('Comentário publicado.'); }
  catch (e) { i.disabled = false; toast(e.message); }
}
async function stComAcao(a, el) {
  if (a === 'st-com') { stCJan(true); return true; }
  if (a === 'st-cjan-x') { stCJan(false); return true; }
  if (a === 'st-cjan-env') { await stCJanEnvia(); return true; }
  if (a === 'st-cjan-emo') { await stCJanEnvia(el.dataset.e); return true; }
  if (a === 'st-com-env') { await stComEnvia(); return true; }
  if (a === 'st-com-del') {
    const c = curStory(), id = el.dataset.id; if (!c || !ui.sv) return true;
    if (ui.sv.comDel !== id) { ui.sv.comDel = id; const o = document.getElementById('stv'); if (o) o.classList.add('paused'); stComPinta(c.s); const b = document.getElementById('stcoms'); if (b && !(c.s.mine && ui.sv.panel)) b.innerHTML = stComBaloes(c.s); return true; }
    ui.sv.comDel = null;
    try { await Store.storyCommentDel(c.s.id, id); c.s.coms = (c.s.coms || []).filter((x) => x.id !== id); toast('Comentário apagado.'); } catch (e) { toast(e.message); }
    stComPinta(c.s); const o = document.getElementById('stv'); if (o && !stPausa()) o.classList.remove('paused');
    return true;
  }
  return false;
}
/* Janela de comentários (estilo "folha que sobe"): o balão do rodapé abre, para quem comenta e para o dono. Lista com foto,
   nome e texto (o dono vê todos e apaga com ×; os outros veem o mais recente e os próprios, como antes), fileira de emojis
   que enviam na hora e o campo "Adicione um comentário". O status fica pausado; fecha deslizando para baixo, tocando fora
   ou no voltar do aparelho. Texto sempre escapado. */
const STCJ_EMO = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'];
const stPausa = () => !!(ui.sv && (ui.sv.panel || ui.sv.cjan));
function stCJanLista(s) {
  const l = s.coms;
  if (!l) return loadingBox;
  if (!l.length) return '<div class="stcjvazio"><b>Ainda não há nenhum comentário</b><small>Inicie a conversa.</small></div>';
  return `<b class="stcjt">Comentários</b>${l.map((c) => `<div class="stcjrow">${stcAv(c)}<span><b>${esc(c.name)}${selo(c)}</b>${esc(c.text)}</span>${stComApagar(s, c)}</div>`).join('')}`;
}
function stCJanHtml(s) {
  return `<div class="stcfora" data-action="st-cjan-x" aria-hidden="true"></div><div class="stcjan" id="stcjan" role="dialog" aria-modal="true" aria-label="Comentários"><div class="grab"><i></i></div><div class="stcjl" id="stcjl">${stCJanLista(s)}</div>${s.mine ? '' : `<div class="stcjemo" role="group" aria-label="Emojis rápidos">${STCJ_EMO.map((e) => `<button type="button" data-action="st-cjan-emo" data-e="${e}" aria-label="Comentar ${e}">${e}</button>`).join('')}</div><div class="stcjf">${avatar(ui.user.name, ui.user.avatar, 'sm')}<input id="stcjin" type="text" maxlength="${STCOM_MAX}" placeholder="Adicione um comentário" enterkeyhint="send" autocomplete="off" aria-label="Comentário no status"><button type="button" class="stcjenv" data-action="st-cjan-env" aria-label="Publicar comentário">${ic('send', 18)}</button></div>`}</div>`;
}
function stCJanPinta(s) {
  const l = document.getElementById('stcjl'); if (!l) return;
  l.innerHTML = stCJanLista(s); l.scrollTop = l.scrollHeight;
}
function stCJan(on, voltou) {
  const sv = ui.sv, o = document.getElementById('stv'); if (!sv || !o || !!sv.cjan === !!on) return;
  sv.cjan = !!on; sv.comDel = null; sv.com = false; sv.ask = false;
  o.outerHTML = modalStory(); bindStory();
  const o2 = document.getElementById('stv');
  if (on) { pushH(); o2.classList.add('paused'); const c = curStory(); if (c) { if (c.s.coms) stCJanPinta(c.s); else stComCarrega(c.s); } }
  else { if (!voltou) popSilently(); if (!stPausa()) o2.classList.remove('paused'); }
}
async function stCJanEnvia(txt) {
  const c = curStory(), i = document.getElementById('stcjin'); if (!c) return;
  const t = String(txt != null ? txt : i ? i.value : '').replace(/\s+/g, ' ').trim(); if (!t || ui.sv.cjEnv) return;
  ui.sv.cjEnv = true;
  try {
    const r = await Store.storyComment(c.s.id, t); c.s.coms = r.comments || [];
    if (i && txt == null) i.value = '';
    stCJanPinta(c.s); const n = document.getElementById('stcomn'); if (n) n.textContent = c.s.coms.length;
    const b = document.getElementById('stcoms'); if (b) b.innerHTML = stComBaloes(c.s);
  } catch (e) { toast(e.message); }
  ui.sv.cjEnv = false;
}
function bindStCJan() {
  const j = document.getElementById('stcjan'); if (!j) return;
  /* os toques na janela não chegam aos gestos do status (avançar, voltar, deslizar) */
  const fora = document.querySelector('#stv .stcfora');
  [j, fora].forEach((el) => el && ['touchstart', 'touchmove', 'touchend', 'pointerdown', 'pointerup'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation())));
  bindSheetDrag('stcjan', 'stcjl', () => stCJan(false));
  const i = document.getElementById('stcjin');
  if (i) {
    i.addEventListener('focus', () => stLayout());
    i.addEventListener('blur', () => setTimeout(stLayout, 150));
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); stCJanEnvia(); } });
  }
}
/* PR 7a: camada dos adesivos no status aberto. Uma caixa com a mesma proporção do palco do editor (w × h), encaixada na
   tela de quem vê; cada adesivo vai para a mesma fração da caixa, com o mesmo giro e o tamanho multiplicado pela proporção
   (stAdesFit). Na foto minha a foto também vai dentro da caixa, na posição em que ficou. Sem toque nenhum (o toque continua
   passando para trás: avançar, voltar e pausar). */
function stAdesHtml(sk, image, s = null) {
  const it = [...(sk.items || [])].sort((a, b) => (a.z || 0) - (b.z || 0));
  const h = it.map((a, i) => {
    if (a.k === 'img') return image ? `<img class="stad stad-img" data-i="${i}" src="${imgUrl(image)}" alt="" decoding="async">` : '';
    if (a.k === 'text') { const ff = (ST_FONTS.find((f) => f[0] === a.f) || ST_FONTS[0])[2]; return `<p class="stad sed-atxt" data-i="${i}" style="font-size:${+a.fs || 28}px;color:${/^#[0-9a-f]{6}$/i.test(a.c) ? a.c : '#fff'};font-family:${ff};max-width:${Math.max(120, (+sk.w || 390) - 132)}px">${esc(a.t)}</p>`; }
    if (a.k === 'draw') return a.key ? `<img class="stdraw" src="${imgUrl(a.key)}" alt="" decoding="async">` : ''; /* Fase 4: camada do desenho, do tamanho do palco */
    if (a.k === 'vez') { if (!s || !a.m || s.vezN === 0) return ''; return `<div class="stad stvzl" data-i="${i}" role="group" aria-label="Sua vez: ${esc(a.q)}">${vezPilula({ q: a.q, m: a.m, n: s.vezN, ult: s.vezUlt, mine: s.mine })}</div>`; }
    if (a.k === 'emo') return `<div class="stad stad-emo" data-i="${i}" role="img" aria-label="${esc(a.e)}">${emo(a.e)}</div>`; /* Fase 5 */
    if (a.k === 'foto') return a.key ? `<img class="stad stad-foto" data-i="${i}" src="${imgUrl(a.key)}" alt="" decoding="async">` : '';
    if (a.k === 'sld') return `<div class="stad stsld${s && s.mine ? ' dono' : ''}" data-i="${i}" role="group" aria-label="${enqAria('Deslizante', a.q)}">${stSldCorpo(a, s)}</div>`; /* Fase 6 */
    if ((a.k === 'link' || a.k === 'ask') && stFixo(a)) return '';
    if (a.k === 'link') return a.u ? `<button type="button" class="stad stlink" data-i="${i}" data-action="st-link" data-u="${esc(a.u)}">${ic('link', 15)}<span>${esc(a.t || stHost(a.u))}</span></button>` : '';
    if (a.k === 'ask') return !s ? '' : s.mine ? `<button type="button" class="stad stask dono" data-i="${i}" data-action="st-ask-lista"><small>${esc(a.q)}</small><span>Ver perguntas${s.asks ? ` (${s.asks.length})` : ''}</span></button>` : `<button type="button" class="stad stask" data-i="${i}" data-action="st-ask"><small>${esc(a.q)}</small><span>Escreva sua pergunta</span></button>`;
    if (a.k === 'cnt') return `<div class="stad stcnt" data-i="${i}" role="group" aria-label="Contagem: ${esc(a.t)}">${stCntCorpo(a, s)}</div>`;
    if (a.k === 'tag') return `<button type="button" class="stad stad-tag" data-i="${i}" data-action="open-tag" data-tag="${esc(a.t)}">#${esc(a.t)}</button>`;
    if (a.k === 'nota') return `<div class="stad sed-anota" style="${stEnqW(sk)}" data-i="${i}">${cvoteHtml(a.id, ' st')}</div>`;
    if (a.k === 'res') return `<div class="stad sed-aenq stenq stresul" style="${stEnqW(sk)}" data-i="${i}" role="group" aria-label="${enqAria('Resultado da enquete', a.q)}">${enqQ(a.q)}<div>${stResOps(a)}</div></div>`;
    if (a.k === 'poll') return s ? stEnqHtml(a, i, s, sk) : `<div class="stad sed-aenq" style="${stEnqW(sk)}" data-i="${i}" role="group" aria-label="${enqAria('Enquete', a.q)}">${enqQ(a.q)}<div>${(a.ops || []).map((o) => `<span>${esc(o)}</span>`).join('')}</div></div>`;
    return '';
  }).join('');
  const temImg = image && !it.some((a) => a.k === 'img');
  return `<div class="stades${image ? ' foto' : ''}" id="stades" data-w="${+sk.w || 390}" data-h="${+sk.h || 693}" data-it="${esc(JSON.stringify(it.map((a) => [a.x, a.y, a.s, a.r, a.k])))}">${temImg ? `<img class="stad stad-img" src="${imgUrl(image)}" alt="" decoding="async">` : ''}${h}</div>`;
}
/* PR 7b: enquete no status aberto. Quem vê toca numa opção: o voto vai na hora (pode trocar) e aparecem as porcentagens.
   O dono vê as porcentagens e, deslizando para cima, quem votou em quê. Ninguém mais vê nomes nem contagem. */
/* porcentagens aparecem só para o dono e para quem já votou (o resto chega antes, só para a conta ser imediata) */
const stEnqVer = (s) => !!(s.votes && s.votes.pct && (s.mine || s.votes.my != null));
const ST_OK = '<svg class="stvk" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function stEnqHtml(a, i, s, sk = s.stickers || {}) {
  const v = s.votes, ver = stEnqVer(s), pode = !s.mine;
  const ops = (a.ops || []).map((o, j) => {
    const p = ver ? v.pct[j] || 0 : 0, eu = !!v && v.my === j;
    const inner = `<i class="stvb" style="width:${p}%"></i>${ST_OK}<em>${esc(o)}</em><small>${ver ? p + '%' : ''}</small>`;
    return pode ? `<button type="button" class="stvo${eu ? ' eu' : ''}" data-action="st-vote" data-o="${j}" aria-pressed="${eu}" aria-label="${esc(o)}${ver ? `, ${p}%` : ''}">${inner}</button>` : `<span class="stvo">${inner}</span>`;
  }).join('');
  return `<div class="stad sed-aenq stenq${ver ? ' res' : ''}" style="${stEnqW(sk)}" data-i="${i}" role="group" aria-label="${enqAria('Enquete', a.q)}">${enqQ(a.q)}<div>${ops}</div></div>`;
}
/* PR 8: adesivo "resultado da enquete" (compartilhado pelo dono): pergunta, barras e só as porcentagens; sem votos nem nomes */
const stResOps = (a) => (a.ops || []).map((o, j) => { const p = Math.max(0, Math.min(100, +(a.pct || [])[j] || 0)); return `<span class="stvo"><i class="stvb" style="width:${p}%"></i><em>${esc(o)}</em><small>${p}%</small></span>`; }).join('');
const stTemEnq = (s) => !!(s && s.stickers && (s.stickers.items || []).some((x) => x.k === 'poll'));
/* repinta só a enquete (o status não recomeça) */
function stEnqPinta(s) {
  const c = curStory(), e = document.querySelector('#stades .stenq'); if (!c || c.s !== s || !e) return;
  const it = [...(s.stickers.items || [])].sort((a, b) => (a.z || 0) - (b.z || 0)), i = +e.dataset.i, a = it[i]; if (!a || a.k !== 'poll') return;
  /* atualiza no lugar (sem recriar): as barras deslizam da largura antiga até a nova */
  const bs = e.querySelectorAll('.stvo'), v = s.votes, ver = stEnqVer(s);
  if (bs.length !== (a.ops || []).length || !e.querySelector('.stvb')) { e.outerHTML = stEnqHtml(a, i, s); stAdesFit(); return; }
  e.classList.toggle('res', ver);
  bs.forEach((b, j) => {
    const p = ver ? v.pct[j] || 0 : 0, eu = !!v && v.my === j;
    b.classList.toggle('eu', eu);
    if (b.tagName === 'BUTTON') { b.setAttribute('aria-pressed', String(eu)); b.setAttribute('aria-label', String(a.ops[j]) + (ver ? `, ${p}%` : '')); }
    b.querySelector('.stvb').style.width = p + '%'; b.querySelector('small').textContent = ver ? p + '%' : '';
  });
}
/* voto na hora: refaz as contas com o que já se sabe (porcentagens e total) e já mostra; o servidor confirma depois */
function stVotoCalc(v, nOps, de, para) {
  const tot = (v && v.total) || 0; let n = Array(nOps).fill(0);
  if (v && v.pct && tot) { n = v.pct.map((p) => Math.round((p * tot) / 100)); let d = tot - n.reduce((x, y) => x + y, 0); for (let j = 0; d && j < nOps * 2; j++) { const k = j % nOps; if (d > 0) { n[k]++; d--; } else if (n[k] > 0) { n[k]--; d++; } } }
  if (de != null && de >= 0 && de < nOps && n[de] > 0) n[de]--;
  n[para]++; const t = n.reduce((x, y) => x + y, 0);
  const pct = n.map((x) => Math.floor((x * 100) / t)); let falta = 100 - pct.reduce((x, y) => x + y, 0);
  n.map((x, j) => [(x * 100) % t, j]).sort((a, b) => b[0] - a[0]).forEach(([, j]) => { if (falta > 0) { pct[j]++; falta--; } });
  return { my: para, pct, total: t };
}
/* porcentagens (e, para o dono, os votantes): só quando já votei ou quando o status é meu */
async function stEnqCarrega(s, forca) {
  if (!stTemEnq(s) || s.votesLoading || (!forca && s.votes && (!s.mine || s.votes.voters))) return;
  s.votesLoading = true; const antes = JSON.stringify(s.votes || null), seq = s.voteSeq || 0;
  try { const r = await Store.storyVotes(s.id); if (!s.votePend && (s.voteSeq || 0) === seq) { s.votes = r; if (r.my != null) s.myVote = r.my; } } catch { /* sem resultado: a enquete fica como está */ }
  s.votesLoading = false; if (JSON.stringify(s.votes || null) === antes) return; /* nada mudou: não redesenha (um toque em andamento não se perde) */ stEnqPinta(s);
  if (s.mine && ui.sv && ui.sv.panel) { const c = curStory(), o = document.getElementById('stv'); if (c && c.s === s && o) { o.outerHTML = modalStory(); bindStory(); } }
}
function stPostFit() {
  const c = document.querySelector('.stcard.sted'), wr = c && (c.closest('.stcanvas') || c.closest('.stwrap')); if (!c || !wr) return;
  const R = wr.getBoundingClientRect(); if (!R.width) return;
  const W = +c.dataset.w || 390, H = +c.dataset.h || 693, k = Math.min(R.width / W, R.height / H), [x, y, s, r] = (c.dataset.p || '0,0,1,0').split(',').map(Number);
  c.style.transform = `translate(-50%,-50%) translate(${x * W * k}px,${y * H * k}px) rotate(${r}deg) scale(${s * k})`;
}
function stAdesFit() {
  stPostFit();
  const b = document.getElementById('stades'), wr = b && (b.closest('.stcanvas') || b.closest('.stwrap')); if (!b || !wr) return;
  const W = +b.dataset.w || 390, H = +b.dataset.h || 693, R = wr.getBoundingClientRect(); if (!R.width) return;
  const k = Math.min(R.width / W, R.height / H), bw = W * k, bh = H * k;
  Object.assign(b.style, { width: bw + 'px', height: bh + 'px', left: (R.width - bw) / 2 + 'px', top: (R.height - bh) / 2 + 'px' });
  let it = []; try { it = JSON.parse(b.dataset.it || '[]'); } catch { it = []; }
  b.querySelectorAll('.stad[data-i]').forEach((e) => {
    const a = it[+e.dataset.i]; if (!a) return; const [x, y, s, r, kk] = a;
    e.style.transform = `translate(-50%,-50%) translate(${x * bw}px,${y * bh}px) rotate(${r}deg) scale(${kk === 'img' ? s : s * k})`;
  });
  const cap = wr.querySelector('.stcap'); if (cap && b.classList.contains('foto')) { cap.dataset.fit = '1'; cap.style.bottom = Math.max(stCapMin(), Math.round(R.height - (R.height + bh) / 2 + 12)) + 'px'; }
}
/* respostas rápidas do status (acima do teclado): ☢️ e 💀 fixos e os 4 emojis usados mais recentemente neste aparelho
   (o mesmo histórico das reações do app; nada vai para o banco); sem histórico: 😂 😮 😍 😢. O raio fica fora: é a reação, ao lado da barra */
const STQ_FIXOS = ['☢️', '💀', '😂'], STQ_PADRAO = ['😂', '😮', '😍', '😢'];
const stqLista = () => [...STQ_FIXOS, ...[...new Set([...rxHist(), ...STQ_PADRAO])].filter((e) => !STQ_FIXOS.includes(e) && e !== '⚡' && /\p{Extended_Pictographic}/u.test(e)).slice(0, 3)];
const stqHtml = () => stqLista().map((e) => `<button type="button" data-action="st-quick" data-e="${e}" aria-label="Responder com ${e}">${e}</button>`).join('');
/* celular: moldura 9:16 de ponta a ponta. A altura da tela é medida sem teclado e guardada: com o teclado aberto a moldura
   não sobe, não desce e não encolhe; a barra e os emojis ficam por cima. Teclado fechado (até pelo voltar do aparelho):
   o campo perde o foco e os emojis somem. No computador nada disso vale (a moldura ocupa a janela, como antes). */
let stH0 = 0, stW0 = 0, stTecAberto = false;
function stLayout() {
  const ov = document.getElementById('stv'), wr = ov && ov.querySelector('.stwrap'); if (!wr) return;
  const vv = window.visualViewport, hv = Math.round(vv ? vv.height : window.innerHeight), W = wr.clientWidth;
  const inp = document.getElementById('strin') || document.getElementById('stcin') || document.getElementById('stcjin'), dig = !!inp && document.activeElement === inp;
  if (W !== stW0) { stW0 = W; stH0 = 0; }
  if (!dig || !stH0) stH0 = Math.max(hv, dig ? window.innerHeight : 0);
  if (dig) { if (hv < stH0 - 120) stTecAberto = true; else if (stTecAberto && hv >= stH0 - 60) { stTecAberto = false; inp.blur(); } }
  else stTecAberto = false;
  wr.style.setProperty('--st-tec', Math.max(0, Math.round(window.innerHeight - (vv ? vv.height + vv.offsetTop : window.innerHeight))) + 'px');
  if (wide()) return;
  const ch = Math.round(W * 16 / 9), barra = 76, top = Math.max(0, Math.round((stH0 - barra - ch) / 2));
  wr.style.setProperty('--st-top', top + 'px'); wr.style.setProperty('--st-h', ch + 'px');
  stAdesFit();
  const cap = wr.querySelector('.stcap'); if (cap && !cap.dataset.fit) cap.style.bottom = stCapMin() + 'px';
  /* escrevendo: os emojis ficam soltos no meio da parte da imagem que aparece acima da pílula */
  const cv = document.getElementById('stcanvas'), ft = wr.querySelector('.stfoot');
  if (cv && ft && ov.classList.contains('digitando')) { const w0 = wr.getBoundingClientRect(), c = cv.getBoundingClientRect(), f = ft.getBoundingClientRect(); wr.style.setProperty('--st-emo', Math.round((Math.max(c.top, w0.top) + Math.min(c.bottom, f.top)) / 2 - w0.top) + 'px'); }
}
/* o emoji escolhido aparece grande em cima da imagem, sobe flutuando e some em ~1 s (com "reduzir movimento": parado, sem animação) */
function stFlutua(e) {
  const cv = document.getElementById('stcanvas'); if (!cv) return;
  const r = cv.getBoundingClientRect(), d = document.createElement('div'), vh = window.innerHeight;
  d.className = 'stflut'; d.textContent = e; d.setAttribute('aria-hidden', 'true');
  d.style.left = Math.round(r.left + r.width / 2) + 'px'; d.style.top = Math.round((Math.max(r.top, 0) + Math.min(r.bottom, vh)) / 2) + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1050);
}
/* legenda: acima da barra de mensagem (que pode ficar por cima da parte de baixo da moldura em tela baixa) */
function stCapMin() {
  if (wide()) return 96;
  const cv = document.getElementById('stcanvas'), ft = document.querySelector('#stv .stfoot'); if (!cv || !ft) return 96;
  const c = cv.getBoundingClientRect(), f = ft.getBoundingClientRect(); return Math.max(16, Math.round(c.bottom - f.top + 12));
}
/* legenda do status sempre dentro da foto: em foto deitada (mais baixa que a tela) ela sobe junto com a borda de baixo da foto */
function stCapFit(img) {
  const cap = img && img.nextElementSibling; if (!cap || !cap.classList.contains('stcap')) return;
  const z = img.parentElement.getBoundingClientRect(), r = img.getBoundingClientRect(); if (!r.height) return;
  cap.dataset.fit = '1'; cap.style.bottom = Math.max(stCapMin(), Math.round(z.bottom - r.bottom + 12)) + 'px';
}
document.addEventListener('load', (e) => { if (e.target && e.target.classList && e.target.classList.contains('stimg')) stCapFit(e.target); }, true);
window.addEventListener('resize', () => { stLayout(); const i = document.querySelector('.stimg'); if (i && i.complete) stCapFit(i); stAdesFit(); });
if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { if (ui.modal === 'story') stLayout(); });
function showStory(first) {
  const list = storyList(), sv = ui.sv; if (!sv) return;
  const g = list[sv.g], s = g && g.stories[sv.i]; if (!s) return closeModal();
  if (!s.seen) { s.seen = true; g.seen = g.stories.every((x) => x.seen); if (!atuOn() || g.official) Store.viewStory(s.id).catch(() => {}); } /* o próprio status também: o anel fica cinza depois de visto */
  sv.del = false; sv.cta = false; sv.com = false; sv.cjan = false; sv.comDel = null; clearTimeout(sv.ctaT);
  if (first) return;
  const ov = document.getElementById('stv'); if (!ov) return render();
  ov.outerHTML = modalStory(); bindStory();
}
function stNext() {
  const list = storyList(), sv = ui.sv; if (!sv) return;
  const g = list[sv.g];
  if (sv.i < g.stories.length - 1) { sv.i++; sv.panel = false; return showStory(); }
  if (sv.g < list.length - 1) { sv.g++; sv.i = 0; sv.panel = false; return showStory(); }
  closeModal();
}
function stPrev() {
  const list = storyList(), sv = ui.sv; if (!sv) return;
  if (sv.i > 0) { sv.i--; sv.panel = false; return showStory(); }
  if (sv.g > 0) { sv.g--; sv.i = list[sv.g].stories.length - 1; sv.panel = false; return showStory(); }
  sv.panel = false; showStory();
}
/* arrastar para o lado: a pessoa seguinte (←) ou a anterior (→); depois da última, fecha */
function stGrupo(d) {
  const list = storyList(), sv = ui.sv; if (!sv) return;
  const n = sv.g + d; if (n < 0) return;
  if (n >= list.length) return closeModal();
  const g = list[n], k = g.mine ? -1 : g.stories.findIndex((x) => !x.seen);
  sv.g = n; sv.i = k < 0 ? 0 : k; sv.panel = false; showStory();
}
function curStory() { const g = ui.sv && storyList()[ui.sv.g]; return g ? { g, s: g.stories[ui.sv.i] } : null; }
async function stReply(rapido) {
  const c = curStory(), inp = document.getElementById('strin'); if (!c || !inp || c.g.anon || c.g.mine) return;
  if (rapido) { try { const r = await Store.chatWith(c.g.userId); await Store.chatSend(r.id, { kind: 'stre', ref: c.s.id, text: rapido }); } catch (e) { toast(e.message); } return; }
  const msg = inp.value.trim(); if (!msg) return;
  inp.disabled = true;
  try { const r = await Store.chatWith(c.g.userId); await Store.chatSend(r.id, { kind: 'stre', ref: c.s.id, text: msg }); inp.value = ''; inp.blur(); toast('Mensagem enviada.'); } catch (e) { toast(e.message); }
  inp.disabled = false;
}
/* mostra/esconde o balão "Veja o post ›"; enquanto aparece, o status fica pausado; some sozinho em 4 s */
function stCta(on) {
  const sv = ui.sv; if (!sv) return;
  sv.cta = !!on; clearTimeout(sv.ctaT);
  const ov = document.getElementById('stv'), w = ov && ov.querySelector('.stcw');
  if (w) { w.classList.toggle('cta', !!on); const h = w.querySelector('.sthit'), b = w.querySelector('.stvp'); if (h) h.setAttribute('aria-expanded', on ? 'true' : 'false'); if (b) b.tabIndex = on ? 0 : -1; }
  if (!ov) return;
  if (on) { ov.classList.add('paused'); sv.ctaT = setTimeout(() => { if (ui.sv === sv && ui.modal === 'story') stCta(false); }, 4000); }
  else if (!stPausa() && !(document.activeElement && document.activeElement.id === 'strin')) ov.classList.remove('paused');
}
function bindStory() {
  const z = document.getElementById('stzone'), ov = document.getElementById('stv'); if (!z || !ov) return;
  stLayout(); stAdesFit();
  { const c = curStory(); if (c) { stEnqCarrega(c.s); stComCarrega(c.s); stVezCarrega(c.s); stSldCarrega(c.s); stCntCarrega(c.s); } }
  bindStCJan(); bindStSld(); stCntTick();
  const cin = ov.querySelector('#stcin');
  if (cin) {
    cin.addEventListener('focus', () => { ov.classList.add('paused', 'digitando', 'comentando'); stLayout(); });
    cin.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== cin && ui.sv && ui.sv.com && !cin.value.trim() && !cin.disabled) stComAbre(false); else if (document.activeElement !== cin) { ov.classList.remove('digitando'); stLayout(); } }, 150); });
    const rep = cin.closest('.strep'), tem = () => rep.classList.toggle('tem', !!cin.value.trim()); cin.addEventListener('input', tem); tem();
    cin.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); stComEnvia(); } });
  }
  const cur = ov.querySelector('[data-cur]');
  if (cur) cur.addEventListener('animationend', () => { if (ui.sv) stNext(); });
  if (stPausa()) ov.classList.add('paused');
  const sin = ov.querySelector('#strin');
  if (sin) {
    /* escrevendo: a pílula ocupa a largura toda, os ícones somem e os emojis aparecem acima da barra; enviar só com texto */
    const rep = sin.closest('.strep'), tem = () => rep.classList.toggle('tem', !!sin.value.trim());
    sin.addEventListener('focus', () => { const em = ov.querySelector('.stemo'); if (em) em.innerHTML = stqHtml(); /* os recentes podem ter mudado */ ov.classList.add('paused', 'digitando'); stLayout(); });
    sin.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== sin) { ov.classList.remove('digitando'); if (!stPausa()) ov.classList.remove('paused'); stLayout(); } }, 150); });
    sin.addEventListener('input', tem); tem();
    /* tocar num emoji não tira o foco do campo (o teclado não pisca antes do envio) */
    const emo = ov.querySelector('.stemo'); if (emo) emo.addEventListener('mousedown', (e) => e.preventDefault());
    sin.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); stReply(); } });
  }
  const sp = ov.querySelector('.stpanel');
  if (sp) bindSwipeDown(sp, () => { if (!ui.sv) return; ui.sv.panel = false; const o = document.getElementById('stv'); if (o) { o.outerHTML = modalStory(); bindStory(); } }, 'button');
  let t0 = 0, x0 = 0, y0 = 0;
  let swallow = false;
  /* segurar (200 ms): pausa e esconde tudo, fica só a imagem com os adesivos; soltar mostra de novo e segue de onde parou */
  let segT = 0;
  const vids = (play) => ov.querySelectorAll('video').forEach((v) => { try { if (play) v.play(); else v.pause(); } catch { /* sem vídeo */ } });
  const solta = () => { clearTimeout(segT); segT = 0; if (ov.classList.contains('segura')) { ov.classList.remove('segura'); vids(true); return true; } return false; };
  /* REGRA ÚNICA para todo tipo de status (foto, texto, enquete, post compartilhado, adesivos, links): os gestos valem na
     tela inteira do status (#stcanvas: imagem, cartão do post e camada de adesivos), não só no fundo.
     Segurar pausa e esconde tudo; deslizar para baixo fecha; toque curto no cartão/adesivo faz a ação dele; toque nas
     laterais (fora de botões) passa/volta. Depois de segurar ou arrastar, o "clique" que o navegador manda é engolido:
     um gesto nunca vira toque no cartão. Só a barra do deslizante de emoji fica com o arrasto dela (é a resposta). */
  const zc = document.getElementById('stcanvas') || z;
  const TOQUE = '.stvo, .cvote, .stvz button, .stad-tag, .stsld, .stcnt button, .stlink, .stask, button, a, [data-action]';
  const gesto = () => { ov._gesto = Date.now(); };
  ov.addEventListener('click', (e) => { if (ov._gesto && Date.now() - ov._gesto < 700 && e.target.closest && e.target.closest('#stcanvas')) { ov._gesto = 0; e.stopPropagation(); e.preventDefault(); } }, true);
  zc.addEventListener('pointerdown', (e) => { if (e.target.closest('.stsldt')) return; swallow = !!(ui.sv && ui.sv.cta) && !e.target.closest('.stcw'); t0 = Date.now(); x0 = e.clientX; y0 = e.clientY; ov.classList.add('paused'); clearTimeout(segT); ov._gesto = 0;
    segT = setTimeout(() => { segT = 0; if (t0 && ui.sv && !ui.sv.panel) { ov.classList.add('segura'); ov._seg = true; vids(false); } }, 200); });
  zc.addEventListener('pointermove', (e) => { if (t0 && (Math.abs(e.clientX - x0) > 14 || Math.abs(e.clientY - y0) > 14)) { gesto(); if (segT) { clearTimeout(segT); segT = 0; } } });
  const up = (e) => {
    if (solta()) { gesto(); t0 = 0; if (!stPausa()) ov.classList.remove('paused'); return; } /* segurou: não conta como toque */
    if (!t0) return;
    if (e.target && e.target.closest && e.target.closest(TOQUE)) { const dx = e.clientX - x0, dy = e.clientY - y0; if (Math.abs(dx) > 14 || Math.abs(dy) > 14) gesto(); t0 = 0; swallow = false; if (!stPausa()) ov.classList.remove('paused'); return; } /* tocar na opção da enquete vota; não passa o status */
    if (swallow) { swallow = false; t0 = 0; stCta(false); return; } /* toque fora do cartão com o balão aberto: só fecha o balão */ const held = Date.now() - t0, dx = e.clientX - x0, dy = e.clientY - y0; t0 = 0;
    if (!stPausa()) ov.classList.remove('paused');
    if (dy > 40 && Math.abs(dy) > Math.abs(dx)) return;
    if (held < 350 && Math.abs(dx) < 14 && Math.abs(dy) < 14) { const wr = wide() && ov.querySelector('.stwrap').getBoundingClientRect(); if (wr ? x0 < wr.left + wr.width * 0.33 : x0 < window.innerWidth * 0.33) stPrev(); else stNext(); }
  };
  zc.addEventListener('pointerup', up);
  zc.addEventListener('pointercancel', () => { if (solta()) gesto(); t0 = 0; if (!stPausa()) ov.classList.remove('paused'); });
  // deslizar para baixo em qualquer ponto da tela fecha o status (a tela acompanha o dedo);
  // para o lado troca de pessoa; para cima abre "Quem viu" (dono) ou o campo "Enviar mensagem" (quem vê)
  const wrap = ov.querySelector('.stwrap'); let sy = 0, sx = 0, dragging = false, moved = false, lado = false;
  wrap.addEventListener('pointerdown', (e) => { if (e.target.closest('input,textarea,.stpanel,.stsldt,.stcjan') || (e.target.closest('button,a') && !e.target.closest('#stcanvas'))) return; sy = e.clientY; sx = e.clientX; dragging = true; moved = false; lado = false; });
  wrap.addEventListener('pointermove', (e) => {
    if (!dragging) return; const dy = e.clientY - sy, dx = e.clientX - sx;
    if (ov._seg) return; /* segurando: arrastar não passa nem fecha */
    if (!moved && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) && !(ui.sv && ui.sv.panel) && !wide()) { moved = lado = true; ov.classList.add('paused'); wrap.style.transition = 'none'; try { wrap.setPointerCapture(e.pointerId); } catch { /* ok */ } }
    if (lado) { wrap.style.transform = `translateX(${dx}px)`; return; }
    if (!moved && (dy < 12 || Math.abs(dx) > dy)) return;
    if (!moved) { try { wrap.setPointerCapture(e.pointerId); } catch { /* ok */ } } /* o fim do arrasto chega aqui mesmo com o dedo fora do status */
    moved = true; ov.classList.add('paused');
    wrap.style.transition = 'none'; wrap.style.transform = `translateY(${Math.max(0, dy)}px)`; wrap.style.opacity = String(Math.max(0.4, 1 - dy / 600));
  });
  const end = (e) => {
    if (!dragging) return; dragging = false;
    if (ov._seg) { ov._seg = false; lado = false; moved = false; wrap.style.transition = ''; wrap.style.transform = ''; wrap.style.opacity = ''; return; }
    const dy = e.clientY - sy, dx = e.clientX - sx;
    if (lado) { lado = false; wrap.style.transition = ''; wrap.style.transform = ''; if (Math.abs(dx) > 60) return stGrupo(dx < 0 ? 1 : -1); if (!stPausa()) ov.classList.remove('paused'); return; }
    if (moved && dy > 80) return closeModal();
    if (!moved && dy < -70 && Math.abs(dy) > Math.abs(dx) && ui.sv && !ui.sv.panel) { const vb = ov.querySelector('.stfoot [data-action=st-views]'); if (vb) return vb.click(); const rin = ov.querySelector('#strin'); if (rin) return rin.focus(); }
    if (moved) { wrap.style.transition = 'transform .2s, opacity .2s'; wrap.style.transform = ''; wrap.style.opacity = ''; if (!stPausa()) ov.classList.remove('paused'); }
  };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
}
const STORY_BG_N = 48, RECENT_KEY = 'unirad-cores';
const recentBgs = () => { try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter((x) => Number.isInteger(x) && x >= 0 && x < STORY_BG_N); return [...new Set([...r, 0, 1, 2, 3])].slice(0, 4); } catch { return [0, 1, 2, 3]; } };
const pushRecentBg = (i) => { try { const r = [i, ...recentBgs().filter((x) => x !== i)].slice(0, 8); localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch { /* sem histórico */ } };
let snStream = null;
function stopCam() { if (snStream) { snStream.getTracks().forEach((t) => t.stop()); snStream = null; } }
const SNI = {
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  back: '<polyline points="15 18 9 12 15 6"/>',
  flip: '<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2"/><polyline points="18 2 19 6 15 7"/><polyline points="6 22 5 18 9 17"/>',
  img: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="9" r="1.5"/><path d="M21 16l-5-5-8 8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
const sic = (n, z = 22) => `<svg viewBox="0 0 24 24" width="${z}" height="${z}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SNI[n]}</svg>`;
/* fotos da colagem (2 a 6): tocar em uma e depois em outra troca a ordem; × tira; + acrescenta. Usada também no editor novo */
const snTira = (n) => n.parts && n.parts.length > 1 ? `<div class="sn-strip">${n.parts.map((p, k) => `<div class="sn-th ${n.sel === k ? 'sel' : ''}" data-action="sn-th" data-v="${k}"><img src="${p.url}" alt=""><b>${k + 1}</b><button class="sn-thx" data-action="sn-thx" data-v="${k}" aria-label="Tirar foto ${k + 1}">×</button></div>`).join('')}${n.parts.length < COLLAGE_MAX ? `<button class="sn-th add" data-action="sn-gallery" aria-label="Adicionar foto">+</button>` : ''}</div><p class="sn-tip">${n.sel != null ? 'Toque em outra foto para trocar de lugar.' : 'Toque em uma foto e depois em outra para trocar a ordem.'}</p>` : '';
function modalStoryNew() {
  const n = ui.sn; if (!n) return '';
  /* o fundador escolhe: publicar com o próprio nome ou como UniRad (oficial). Oficial nunca é anônimo. */
  const anon = n.asOfc ? `<span class="sn-anon sn-asofc" role="status"><span class="avofc">${logo(20, 'sn')}</span> Como UniRad</span>` : `<button type="button" class="sn-anon ${n.anon ? 'on' : ''}" data-action="sn-anon" aria-pressed="${n.anon}">${sic('user', 16)} Anônimo<i></i></button>`;
  const who = ui.user && ui.user.admin && !atuOn() && n.mode === 'texto' ? `<div class="sn-who" role="group" aria-label="Publicar como"><button type="button" class="${n.asOfc ? '' : 'on'}" data-action="sn-who" data-v="eu">${esc(ui.user.name.split(' ')[0])}</button><button type="button" class="${n.asOfc ? 'on' : ''}" data-action="sn-who" data-v="ofc">UniRad</button></div>` : '';
  const modes = `<div class="sn-modes" role="group" aria-label="Tipo de status"><button class="${n.mode === 'foto' ? 'on' : ''}" data-action="sn-mode" data-v="foto">Foto</button><button class="${n.mode === 'texto' ? 'on' : ''}" data-action="sn-mode" data-v="texto">Texto</button></div>`;
  const files = '<input type="file" id="snFile" accept="image/*" multiple hidden><input type="file" id="snCap" accept="image/*" capture="environment" hidden>';
  let frame, bar;
  if (n.mode === 'texto') {
    frame = `<div class="sn-frame sb${n.bg}"><button class="sn-gl tl" data-action="close-modal" aria-label="Fechar">${sic('x')}</button>${anon.replace('class="sn-anon', 'class="sn-anon tr')}<textarea id="sntext" maxlength="200" rows="5" placeholder="Digite seu status…">${esc(n.text)}</textarea></div>`;
    const rec = [n.bg, ...recentBgs().filter((x) => x !== n.bg)].slice(0, 4);
    bar = `<span class="sn-rec">Suas últimas cores</span><div class="sn-row"><div class="sn-dots">${rec.map((i) => `<button class="snc sb${i} ${n.bg === i ? 'on' : ''}" data-action="st-bg" data-v="${i}" aria-label="Cor ${i + 1}"></button>`).join('')}<button class="snc more" data-action="sn-pal" aria-label="Mais cores">${ic('plus', 16)}</button></div><button class="sn-pub" data-action="sn-pub">Publicar</button></div>${modes}`;
  } else if (n.blob) {
    frame = `<div class="sn-frame"><img class="sn-shot" src="${n.url}" alt="Sua foto"><button class="sn-gl tl" data-action="sn-redo" aria-label="Refazer">${sic('back')}</button>${anon.replace('class="sn-anon', 'class="sn-anon tr')}</div>`;
    const strip = snTira(n);
    bar = `${strip}<input class="sn-cap" id="sncap" maxlength="200" placeholder="Adicione uma legenda…" value="${esc(n.text)}"><div class="sn-row"><button class="sn-redo" data-action="sn-redo">Refazer</button><button class="sn-pub" data-action="sn-pub">Publicar status</button></div>`;
  } else {
    frame = `<div class="sn-frame cam ${n.facing === 'user' ? 'mir' : ''}">${n.camErr ? `<div class="sn-err"><p>Não consegui abrir a câmera aqui.</p><button class="btn" data-action="sn-native">Abrir câmera do celular</button></div>` : '<video id="snvideo" autoplay playsinline muted></video>'}<button class="sn-gl tl" data-action="close-modal" aria-label="Fechar">${sic('x')}</button><button class="sn-gl tr" data-action="sn-flip" aria-label="Virar câmera">${sic('flip')}</button><span class="sn-hint">Registre o plantão, o dia, o que quiser</span></div>`;
    bar = `<div class="sn-ctl"><button class="sn-gal" data-action="sn-gallery" aria-label="Escolher da galeria">${sic('img', 24)}</button><button class="sn-shut" data-action="sn-shoot" aria-label="Tirar foto"><i></i></button><span class="sn-gal ghost"></span></div>${modes}`;
  }
  const btn = (i) => `<button class="snc big sb${i} ${n.bg === i ? 'on' : ''}" data-action="sn-pick" data-v="${i}" aria-label="Cor ${i + 1}"></button>`;
  const pal = n.pal ? `<div class="sn-dim" data-action="sn-palx"></div><div class="sn-pal ${n.pal === 2 ? 'full' : ''}" id="snpal"><div class="sn-hd" id="snhd"><div class="grab"><i></i></div><div class="sn-palh"><b>Escolha uma cor</b><button class="stx dk" data-action="sn-palx" aria-label="Fechar">${ic('x', 20)}</button></div></div>${n.pal === 2
    ? `<div class="sn-all">${Array.from({ length: STORY_BG_N }, (_, i) => btn(i)).join('')}</div><p class="muted small center">Deslize para baixo para voltar</p>`
    : `<div class="sn-pages" id="snpages">${[0, 1].map((pg) => `<div class="sn-page">${Array.from({ length: 24 }, (_, k) => btn(pg * 24 + k)).join('')}</div>`).join('')}</div><div class="sn-pdots"><i class="on"></i><i></i></div><p class="muted small center">Deslize para o lado ou para cima</p>`}</div>` : '';
  const escV = ui.snEsc ? `<div class="sn-dim" data-action="sn-esc-x"></div><div class="sn-esc" role="dialog" aria-modal="true" aria-label="Várias fotos"><b>${ui.snEsc.length} fotos escolhidas</b><button type="button" class="btn" data-action="sn-esc" data-v="uma">Publicar uma por uma</button><button type="button" class="btn out" data-action="sn-esc" data-v="col">Colagem num status só</button><p class="muted small">Na colagem entram até ${COLLAGE_MAX} fotos.</p><button type="button" class="ghost" data-action="sn-esc-x">Cancelar</button></div>` : '';
  if (n.resp) frame = frame.slice(0, -6) + `<div class="stresp prev" role="note"><small>PERGUNTA</small><b>${esc(n.resp.q)}</b></div></div>`;
  else if (n.vez) frame = frame.slice(0, -6) + vezPrev(n) + '</div>';
  else if (n.mode === 'texto' || n.blob) frame = frame.slice(0, -6) + '<button type="button" class="sn-vezbtn" data-action="sn-vez">+ Sua vez</button></div>';
  return `<div class="overlay stv snew" id="snew">${frame}<div class="sn-bar">${who}${bar}</div>${files}${pal}${escV}${vezAsk()}</div>`;
}
async function startCam() {
  const n = ui.sn; if (!n || n.mode !== 'foto' || n.blob || n.camErr) return;
  const v = document.getElementById('snvideo'); if (!v) return;
  stopCam();
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('sem câmera');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: n.facing }, width: { ideal: 1280 } }, audio: false });
    if (ui.modal !== 'snew' || !ui.sn || ui.sn.blob) { stream.getTracks().forEach((t) => t.stop()); return; }
    snStream = stream; v.srcObject = stream;
  } catch { if (ui.sn) { ui.sn.camErr = true; snRender(); } }
}
function snRender() {
  if (ui.modal === 'stedit' && ui.stFoto) return render(); /* a foto já está no editor novo (colagem: trocar ordem, tirar, acrescentar) */
  const ov = document.getElementById('snew'); if (!ov) return;
  if (ui.sn && ui.sn.mode === 'texto') { const t = document.getElementById('sntext'); if (t) ui.sn.text = t.value; }
  if (ui.sn && ui.sn.blob) { const c = document.getElementById('sncap'); if (c) ui.sn.text = c.value; }
  ov.outerHTML = modalStoryNew(); bindSn();
}
const COLLAGE_MAX = 4; /* colagem: grade simples de até 4 fotos (1080×1920, uma imagem só) */
const FILA_MAX = 10; /* uma por uma: até 10 (o limite de status por dia) */
/* PR D: várias fotos escolhidas de uma vez: o app pergunta "Publicar uma por uma" ou "Colagem num status só" */
function snEscolhe(fs) {
  if (fs.length > FILA_MAX) toast(`No máximo ${FILA_MAX} fotos de uma vez.`);
  ui.snEsc = fs.slice(0, FILA_MAX); pushH(); snRender();
}
/* uma por uma: cada foto com a sua edição (texto, enquete, marcação, legenda), uma só escolha de Anônimo para todas */
async function filaComeca(files) {
  const n = ui.sn; if (!n) return; const itens = [];
  for (const f of files) { const b = await processImage(f, 1280, 0.82); itens.push({ blob: b, url: URL.createObjectURL(b), ar: null, st: null, cap: '', pedido: null, ok: false, err: '' }); }
  if (!itens.length) return;
  n.fila = { itens, i: 0 }; n.parts = null; n.blob = itens[0].blob; n.url = itens[0].url; n.ar = null; n.text = ''; stopCam(); snMostra();
}
const ST_CAMPOS = ['stAsk', 'stLink', 'stCap', 'stMention', 'stMentions', 'stMenId', 'stPoll', 'stText', 'stColor', 'stFont', 'stPos', 'stSize'];
function filaSalva() {
  const n = ui.sn, f = n && n.fila; if (!f) return; const it = f.itens[f.i]; stSave();
  it.st = JSON.parse(JSON.stringify(Object.fromEntries(ST_CAMPOS.map((k) => [k, ui[k] === undefined ? null : ui[k]]))));
  it.ar = n.ar; it.cap = (document.getElementById('stcapin') || {}).value || ui.stCap || ''; it.pedido = stAdesPedido(true);
}
function filaAbre(k) {
  const n = ui.sn, f = n.fila; f.i = k; const it = f.itens[k];
  stZera(); if (it.st) Object.assign(ui, JSON.parse(JSON.stringify(it.st)));
  n.blob = it.blob; n.url = it.url; n.ar = it.ar || null; render();
}
const filaVai = (k) => { filaSalva(); filaAbre(k); };
/* voltar com a fila: volta para a foto anterior (um passo), sem perder o que foi feito em cada uma */
function filaVolta() { const f = ui.sn && ui.sn.fila; if (!f || f.i < 1 || ui.stPanel || ui.stSair || ui.stEnviando) return false; filaVai(f.i - 1); return true; }
const loadImg = (url) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Não consegui abrir uma das fotos.')); im.src = url; });
function collageCells(k) {
  const X = 40, Y = 150, W = 1000, H = 1620, G = 24;
  const cols = k <= 3 ? 1 : 2, rows = Math.ceil(k / cols);
  const cw = (W - G * (cols - 1)) / cols, ch = (H - G * (rows - 1)) / rows, cells = [];
  for (let n = 0; n < k; n++) {
    const r = Math.floor(n / cols), c = n % cols, inRow = r === rows - 1 ? k - r * cols : cols;
    const x0 = X + (W - (inRow * cw + G * (inRow - 1))) / 2;
    cells.push({ x: x0 + c * (cw + G), y: Y + r * (ch + G), w: cw, h: ch });
  }
  return cells;
}
function collageBlob(parts) {
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, 1920); bg.addColorStop(0, '#0e2742'); bg.addColorStop(1, '#071626'); g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
  const cells = collageCells(parts.length);
  parts.forEach((p, i) => {
    const c = cells[i], s = Math.max(c.w / p.img.naturalWidth, c.h / p.img.naturalHeight), w = p.img.naturalWidth * s, h = p.img.naturalHeight * s;
    g.save(); g.beginPath(); g.roundRect(c.x, c.y, c.w, c.h, 26); g.clip(); g.drawImage(p.img, c.x + (c.w - w) / 2, c.y + (c.h - h) / 2, w, h); g.restore();
  });
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.86));
}
async function snRebuild() {
  const n = ui.sn; if (!n || !n.parts) return;
  if (n.parts.length === 1) { const p = n.parts[0]; n.parts = null; n.sel = null; return snSetBlob(p.blob); }
  const bl = await collageBlob(n.parts); if (!bl) throw new Error('Não consegui montar a colagem.');
  if (n.url) URL.revokeObjectURL(n.url);
  n.blob = bl; n.url = URL.createObjectURL(bl); n.ar = null; stopCam(); snMostra();
}
async function snAddParts(files) {
  const n = ui.sn; if (!n) return;
  if (!n.parts) n.parts = n.blob ? [{ blob: n.blob, url: URL.createObjectURL(n.blob), img: await loadImg(n.url) }] : [];
  const room = COLLAGE_MAX - n.parts.length; if (files.length > room) toast(`No máximo ${COLLAGE_MAX} fotos.`);
  for (const f of files.slice(0, room)) { const b = await processImage(f, 1280, 0.82), url = URL.createObjectURL(b); n.parts.push({ blob: b, url, img: await loadImg(url) }); }
  n.sel = null; await snRebuild();
}
function snSetBlob(blob) {
  const n = ui.sn; if (!n) return;
  if (n.url) URL.revokeObjectURL(n.url);
  n.blob = blob; n.url = URL.createObjectURL(blob); n.ar = null; n.text = ''; stopCam(); snMostra();
}
/* foto minha (galeria ou câmera) pronta: abre no mesmo editor do compartilhar post (imagem inteira, fundo desfocado,
   Aa, @, enquete, gestos, lixeira, legenda, voltar com aviso). As regras de foto e envio continuam as de antes. */
function stZera() { ui.stVezBase=null; ui.stOrd={}; ui.stZc=0; ui.stSld=null; ui.stSldEd=null; ui.stCnt=null; ui.stCntEd=null; stFoto2Tira(); ui.stEmo=null; ui.stTag=null; ui.stTagEd=null; ui.stTagErr=''; ui.stAsk=null; ui.stLink=null; ui.stDraw=null; ui.stX=null; ui.stNota=null; ui.stMenId={}; ui.stCap=''; ui.stMention=''; ui.stMentions=[]; ui.stSel=[]; ui.stPoll=null; ui.stText=''; ui.stColor='#ffffff'; ui.stFont='padrao'; ui.stPanel=''; ui.stDesc=false; ui.stDicaVista=false; ui.stPeople=null; ui.stMq=''; ui.stPos=ST_POS0(); ui.stArrastouEm=0; ui.stSize=28; ui.stSair=false; ui.stPollRasc=null; ui.stEnviando=false; ui.stRes=null; }
function snMostra() {
  if (ui.modal === 'stedit' && ui.stFoto) return render();
  if (ui.modal !== 'snew') return snRender();
  stZera(); ui.stFoto = true; ui.sharePost = { id: null, foto: true }; openModal('stedit');
}
/* volta da foto para a câmera (o "Refazer" de antes): tira a foto e a colagem */
function snLimpa() { const n = ui.sn; ui.stFoto = false; if (!n) return; if (n.fila) { n.fila.itens.forEach((x) => URL.revokeObjectURL(x.url)); n.fila = null; n.url = null; } if (n.parts) n.parts.forEach((x) => URL.revokeObjectURL(x.url)); n.parts = null; n.sel = null; if (n.url) URL.revokeObjectURL(n.url); n.blob = null; n.url = null; n.text = ''; }
async function snPick(inp) {
  const fs = [...(inp.files || [])]; if (!fs.length) return;
  try {
    const have = ui.sn && ui.sn.parts ? ui.sn.parts.length : 0;
    if (fs.length > 1 && !have && !(ui.sn && ui.sn.fila)) { inp.value = ''; return snEscolhe(fs); }
    if (fs.length === 1 && !have) snSetBlob(await processImage(fs[0], 1280, 0.82));
    else await snAddParts(fs);
  } catch (e) { toast(e.message); }
  inp.value = '';
}
function bindSn() {
  const ov = document.getElementById('snew'); if (!ov) return;
  const fit = () => { if (window.visualViewport) ov.style.height = window.visualViewport.height + 'px'; };
  fit(); if (window.visualViewport && !ov.dataset.vv) { ov.dataset.vv = '1'; window.visualViewport.addEventListener('resize', fit); }
  const pick = snPick;
  const a = document.getElementById('snFile'), c = document.getElementById('snCap');
  if (a) a.addEventListener('change', () => pick(a)); if (c) c.addEventListener('change', () => pick(c));
  const t = document.getElementById('sntext'); if (t) t.addEventListener('input', () => { ui.sn.text = t.value; });
  const cp = document.getElementById('sncap'); if (cp) cp.addEventListener('input', () => { ui.sn.text = cp.value; });
  const fr = ov.querySelector('.sn-frame');
  if (fr) bindSwipeDown(fr, () => { if (ui.sn && ui.sn.pal) return; stopCam(); closeModal(); }, 'input, select, button');
  const pl = document.getElementById('snpal');
  if (pl) {
    let x0 = 0, y0 = 0, mode = null;
    pl.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; mode = null; pl.style.transition = 'none'; }, { passive: true });
    pl.addEventListener('touchmove', (e) => {
      const t = e.touches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (!mode) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) <= Math.abs(dx)) mode = 'native';
        else if (ui.sn.pal === 2) { const all = pl.querySelector('.sn-all'); mode = dy > 0 && all && all.scrollTop <= 0 ? 'drag' : 'native'; }
        else mode = 'drag';
      }
      if (mode === 'drag') { e.preventDefault(); if (dy > 0) pl.style.transform = `translateY(${dy}px)`; }
    }, { passive: false });
    const end = (e) => {
      pl.style.transition = ''; pl.style.transform = '';
      const m = mode; mode = null; if (m !== 'drag') return;
      const dy = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : y0) - y0;
      if (dy > 60) { ui.sn.pal = ui.sn.pal === 2 ? 1 : 0; snRender(); }
      else if (dy < -60 && ui.sn.pal === 1) { ui.sn.pal = 2; snRender(); }
    };
    pl.addEventListener('touchend', end); pl.addEventListener('touchcancel', () => { mode = null; pl.style.transform = ''; pl.style.transition = ''; });
  }
  const pg = document.getElementById('snpages');
  if (pg) pg.addEventListener('scroll', () => { const k = Math.round(pg.scrollLeft / pg.clientWidth); document.querySelectorAll('.sn-pdots i').forEach((d, j) => d.classList.toggle('on', j === k)); }, { passive: true });
  startCam();
}
const SG_KEY = 'unirad-sg-hide';
const sgHidden = () => { try { return JSON.parse(localStorage.getItem(SG_KEY) || '[]'); } catch { return []; } };
function sgList() { const h = sgHidden(); return (ui.sugg || []).filter((p) => !h.includes(p.id)); }
function trendBar() {
  if (ui.cat !== 'tudo' || !ui.trend || !ui.trend.length) return '';
  return `<div class="trbar"><span class="trlab">${ic('bolt', 14)} Em alta</span><div class="trrow">${ui.trend.map((t) => `<button class="htag big" data-action="open-tag" data-tag="${esc(t.tag)}">#${esc(t.tag)}<small>${t.n}</small></button>`).join('')}</div></div>`;
}
async function loadTrend() {
  if (Store.mode !== 'api' || !ui.user) return;
  ui.trend = [];
  try { ui.trend = (await Store.trending()).tags; if (ui.tab === 'inicio' && !ui.modal && ui.trend.length) render(); } catch { /* em alta é opcional */ }
}
function installBar() {
  if (Store.mode !== 'api' || standalone()) return '';
  let t = 0; try { t = Number(localStorage.getItem('unirad_inst_hide') || 0); } catch { /* ignorado */ }
  if (Date.now() < t) return '';
  if (!wide()) return `<section class="instbar tcard" aria-label="Instalar o app"><span class="instic">${ic('download', 18)}</span><span class="tct"><b>Instale o UniRad</b> no celular</span><button class="btn sm" data-action="install">Instalar</button><button class="sgx" data-action="inst-hide" aria-label="Agora não">${ic('x', 14)}</button></section>`;
  return `<section class="instbar" aria-label="Instalar o app"><span class="instic">${ic('download', 22)}</span><span class="instt"><b>Instale o UniRad no celular</b><small>Abre como app, direto da tela inicial, e recebe avisos.</small></span><button class="btn sm" data-action="install">Instalar</button><button class="sgx" data-action="inst-hide" aria-label="Agora não">${ic('x', 14)}</button></section>`;
}
/* Lote 2: no topo do Início, um cartão fino só, um de cada vez: o convite do atraso (quando vale) ou o de instalar */
function topoCartao() { if (wide()) return installBar() + muralConvite(); /* computador: como antes */ return muralConvite() || installBar();
}
function suggestBar() {
  if (Store.mode !== 'api' || ui.cat !== 'tudo' || atuOn()) return '';
  const l = sgList(); if (!l.length) return '';
  return `<section class="sgbar" aria-label="Colegas que você pode conhecer"><div class="sgh"><b>Colegas que você pode conhecer</b><button class="linkname" data-action="open-people">Ver todos</button></div><div class="sgrow">${l.map((p) => `<div class="sgc"><button class="sgx" data-action="sg-hide" data-id="${p.id}" aria-label="Dispensar">${ic('x', 14)}</button><button class="sgp" data-action="view-user" data-id="${p.id}">${avatar(p.name, p.avatar, 'lg')}<b>${esc(p.name)}${selo(p)}</b><small class="muted">${esc(p.role)}</small><small class="sgw">${esc(p.why)}</small></button><button class="btn small" data-action="sg-follow" data-id="${p.id}">Seguir</button></div>`).join('')}</div></section>`;
}
async function loadSugg() {
  if (Store.mode !== 'api' || !ui.user) return;
  try { ui.sugg = (await Store.suggestions()).people; if (ui.tab === 'inicio' && !ui.modal) render(); } catch { /* sugestão é opcional */ }
}
async function loadStories() {
  if (Store.mode !== 'api' || !ui.user) return;
  loadQuiz(); /* cartão do quiz (fica guardado por 10 minutos) */
  try { const br = ui.view === 'brasil', d = await Store.stories(br); /* "Brasil todo" também traz status de perfis públicos de outras regiões */ if ((ui.view === 'brasil') !== br) return; ui.stories = d; rgAgenda(); if (ui.tab === 'inicio' && !ui.modal) { const old = document.querySelector('.stbar'); if (old) { const sc = old.scrollLeft; old.outerHTML = storyBar(); const nb = document.querySelector('.stbar'); if (nb) { nb.scrollLeft = sc; carUpd(nb); } } else render(); } } catch { /* sem status */ }
}

/* ---- Início fluido: volta onde estava, novidades em silêncio, rolagem infinita e post novo no topo ---- */
const newId = () => {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const homeKey = () => ui.view + '|' + ui.cat;
const HOME_TTL = 30 * 60000;
function leaveHome() { if (ui.tab === 'inicio') { ui.homeY = window.scrollY; ui.homeAt = Date.now(); } hideFresh(); }
/* volta ao Início sem esqueleto, no mesmo ponto; busca novidades sem mexer na tela */
function backHome() {
  ui.tab = 'inicio';
  if (ui.homeView) { ui.view = ui.homeView; ui.homeView = null; }
  if (ui.posts && ui.homeK === homeKey() && Date.now() - (ui.homeAt || 0) < HOME_TTL) {
    render(); window.scrollTo(0, ui.homeY || 0);
    checkFresh();
    return;
  }
  window.scrollTo(0, 0); refresh();
}
const cardEl = (id) => document.querySelector(`main.feed article.post[data-pid="${CSS.escape(id)}"]`);
/* Um post mudou (voto, edição, denúncia, apagado): troca só ele nas listas e redesenha só o cartão dele.
   O feed não volta para a 1ª página, não encolhe e a tela não pula. */
const postHolders = () => [ui.posts, ui.myPosts, ui.mySaved, ui.commPosts, ui.pview && ui.pview.post ? [ui.pview.post] : null, ui.srPost ? [ui.srPost] : null];
function paintPost(id) {
  if (ui.modal || ui.tab !== 'inicio') return render();
  const p = (ui.posts || []).find((x) => x.id === id);
  if (p) patchCard(p);
}
/* troca só o que mudou num cartão do feed e mantém o registro do último desenho em dia
   (assim o próximo redesenho não precisa comparar o feed inteiro) */
function patchCard(p) {
  const el = cardEl(p.id); if (!el) return false;
  if (shellMO.takeRecords().length) shellHtmlLast = null;
  const old = cardHtmlLast.get(p.id), html = postCard(p);
  const t = document.createElement('template'); t.innerHTML = html;
  patchNode(el, t.content.firstElementChild);
  shellMO.takeRecords();
  if (shellHtmlLast && old && shellHtmlLast.indexOf(old) >= 0 && shellHtmlLast.indexOf(old) === shellHtmlLast.lastIndexOf(old)) shellHtmlLast = shellHtmlLast.replace(old, () => html);
  else shellHtmlLast = null;
  return true;
}
function putPost(np) {
  const done = new Set();
  for (const l of postHolders()) for (const p of l || []) {
    if (p.id !== np.id || done.has(p)) continue;
    done.add(p);
    /* campos que dependem de onde o post aparece (compartilhado por alguém, fixado no perfil) ficam como estão */
    const keep = { t: p.t, sharedBy: p.sharedBy, pinned: p.pinned };
    Object.assign(p, np, keep, keepComments(p, np));
  }
  paintPost(np.id);
}
function dropPost(id) {
  for (const k of ['posts', 'myPosts', 'mySaved', 'commPosts', 'fresh']) if (ui[k]) ui[k] = ui[k].filter((p) => p.id !== id);
  const el = !ui.modal && ui.tab === 'inicio' && cardEl(id);
  if (el) el.remove(); else render();
}
/* busca de novo só este post no servidor; se não estiver mais disponível (apagado, escondido por denúncias), sai da tela */
const syncSeq = {};
async function syncPost(id) {
  if (Store.mode !== 'api' || !id) return;
  const my = syncSeq[id] = (syncSeq[id] || 0) + 1;
  let np;
  try { np = await Store.post(id); } catch (e) { if (my === syncSeq[id] && (e.status === 403 || e.status === 404)) dropPost(id); return; }
  if (my !== syncSeq[id]) return;
  if (np) putPost(np); else dropPost(id);
}
const postOfComment = (cid) => findPost((p) => (p.comments || []).some((c) => c.id === cid));
async function checkFresh() {
  if (Store.mode !== 'api' || !ui.posts) return;
  const k = homeKey(), seq = ui.seq;
  let r; try { r = await Store.posts({ scope: scopeOf(ui.view), cat: ui.cat }); } catch { return; }
  if (ui.tab !== 'inicio' || homeKey() !== k || seq !== ui.seq || !ui.posts) return;
  const have = new Map(ui.posts.map((p) => [p.id, p]));
  /* números e reações dos posts que já estão na tela (curtidas feitas em outra aba, por exemplo) */
  r.posts.forEach((np) => {
    const op = have.get(np.id);
    if (!op || op.comments.some((c) => c.pending || c.fail)) return;
    const nx = { ...op, ...np, ...keepComments(op, np) };
    if (JSON.stringify(nx) === JSON.stringify(op)) return;
    Object.assign(op, nx);
    const el = !ui.modal && cardEl(op.id); if (el) el.outerHTML = postCard(op);
  });
  const top = ui.posts.length ? ui.posts[0].t : 0;
  /* novo = vem antes do primeiro post que já está na tela (pela ordem do servidor): post anônimo só tem a hora cheia */
  const ix = ui.posts.length ? r.posts.findIndex((x) => x.id === ui.posts[0].id) : -1;
  ui.fresh = r.posts.filter((np, i) => !have.has(np.id) && (ix >= 0 ? i < ix : np.t > top));
  showFresh();
}
function hideFresh() { const b = document.getElementById('freshpill'); if (b) b.remove(); }
function showFresh() {
  hideFresh();
  const n = (ui.fresh || []).length; if (!n || ui.tab !== 'inicio') return;
  const b = document.createElement('button'); b.id = 'freshpill'; b.type = 'button'; b.className = 'freshpill';
  b.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>${n === 1 ? '1 nova publicação' : n + ' novas publicações'}`;
  b.addEventListener('click', freshShow);
  document.body.appendChild(b);
}
function freshShow() {
  const f = ui.fresh || []; ui.fresh = []; hideFresh();
  if (f.length) prependPosts(f);
  window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
}
/* põe posts no topo do feed sem redesenhar a tela */
function prependPosts(list) {
  const ids = new Set(list.map((p) => p.id));
  ui.posts = list.concat((ui.posts || []).filter((p) => !ids.has(p.id)));
  if (ui.tab !== 'inicio' || ui.modal) return render();
  ids.forEach((id) => { const el = cardEl(id); if (el) el.remove(); });
  const first = document.querySelector('main.feed article.post');
  if (!first) return render();
  first.insertAdjacentHTML('beforebegin', list.map(postCard).join(''));
  if (!reduceMotion()) list.forEach((p) => { const el = cardEl(p.id); if (el) el.classList.add('pnew'); });
}
/* depois de publicar: o post entra no topo, sem esqueleto; se não couber no filtro atual, recarrega como antes */
async function afterPublish(id, k0) {
  if (!id || ui.tab !== 'inicio' || !ui.posts || homeKey() !== k0 || Store.mode !== 'api') { ui.trend = undefined; if (ui.tab !== 'inicio') ui.homeK = null; return refresh(); }
  render(); /* fecha a janela de publicar sem tocar no feed já carregado */
  const seq = ++ui.seq;
  let r; try { r = await Store.posts({ scope: scopeOf(ui.view), cat: ui.cat }); } catch { r = null; }
  if (seq !== ui.seq || ui.tab !== 'inicio' || homeKey() !== k0) return;
  const np = r && r.posts.find((x) => x.id === id);
  if (!np) { ui.trend = undefined; return refresh(); }
  const have = new Set(ui.posts.map((p) => p.id)), top = ui.posts.length ? ui.posts[0].t : 0;
  const ix = ui.posts.length ? r.posts.findIndex((x) => x.id === ui.posts[0].id) : -1;
  const add = r.posts.filter((x, i) => !have.has(x.id) && ((ix >= 0 ? i < ix : x.t > top) || x.id === id));
  ui.fresh = (ui.fresh || []).filter((x) => !add.some((a) => a.id === x.id)); hideFresh();
  window.scrollTo({ top: 0, behavior: 'auto' });
  prependPosts(add);
}
/* rolagem infinita: carrega mais perto do fim; se falhar, mostra "Tentar de novo" e não fica repetindo */
let moreObs = null;
/* Lote 4: fim do feed com convite (Brasil todo e Seguir colegas). Só quando a lista acabou de verdade. */
function fimFeed() {
  if (Store.mode !== 'api' || !ui.user || !ui.posts || !ui.posts.length || ui.cat !== 'tudo' || atuOn()) return '';
  const mine = ui.view === 'mine';
  return `<section class="feedfim" id="feedfim"><span class="ffic" aria-hidden="true">✅</span><b>${mine ? 'Você viu tudo da sua região' : 'Você viu tudo por aqui'}</b><p class="muted small">${mine ? 'Veja o que os colegas do Brasil todo estão contando ou siga mais gente.' : 'Siga mais colegas para ver mais publicações.'}</p><div class="ffbt">${mine ? '<button class="btn sm" data-action="view" data-v="brasil">Ver Brasil todo</button>' : ''}<button class="btn out sm" data-action="open-people">Seguir colegas</button></div></section>`;
}
function moreHtml() {
  if (ui.posts && !ui.more && !ui.moreFail) return fimFeed();
  if (!ui.posts || (!ui.more && !ui.moreFail)) return '';
  return `<div class="feedmore" id="feedmore">${ui.moreFail ? '<span class="muted small">Não foi possível carregar mais publicações.</span><button class="btn out" data-action="load-more">Tentar de novo</button>' : '<span class="fmspin" role="status" aria-label="Carregando mais publicações"></span>'}</div>`;
}
function setupMore() {
  if (moreObs) { moreObs.disconnect(); moreObs = null; }
  const el = document.getElementById('feedmore');
  if (!el || ui.moreFail || ui.tab !== 'inicio') return;
  if (!('IntersectionObserver' in window)) { el.innerHTML = '<button class="btn out" data-action="load-more">Ver mais publicações</button>'; return; }
  moreObs = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) loadMore(); }, { rootMargin: '0px 0px 800px 0px' });
  moreObs.observe(el);
}
function paintMore() { const el = document.getElementById('feedmore'); if (el) { el.outerHTML = moreHtml() || ''; } setupMore(); }
async function loadMore() {
  if (ui.moreBusy || !ui.more || !ui.posts || ui.tab !== 'inicio') return;
  ui.moreBusy = true;
  const k = homeKey(), seq = ui.seq, last = ui.posts[ui.posts.length - 1];
  let r;
  try { r = await Store.posts({ scope: scopeOf(ui.view), cat: ui.cat, before: last && (last.ck ? `${last.t}~${last.ck}` : last.t) }); }
  catch { ui.moreBusy = false; if (homeKey() === k && seq === ui.seq) { ui.moreFail = true; paintMore(); } return; }
  ui.moreBusy = false;
  if (homeKey() !== k || seq !== ui.seq || !ui.posts) return;
  const have = new Set(ui.posts.map((p) => p.id));
  let add = r.posts.filter((p) => !have.has(p.id));
  if (ui.cat === 'concursos') add = ccOrdem(add);
  ui.posts = ui.posts.concat(add); ui.more = !!r.more && add.length > 0; ui.moreFail = false;
  const el = document.getElementById('feedmore');
  if (!el || ui.tab !== 'inicio') return;
  el.insertAdjacentHTML('beforebegin', add.map(postCard).join(''));
  paintMore();
}
/* envia o comentário em segundo plano; reenviar usa o mesmo id */
async function sendComment(p, c) {
  c.pending = true; c.fail = false; updateComments(p);
  try {
    const r = await Store.addComment(p.id, c.text, c.anon, c.parent, c.id);
    c.pending = false; if (r && r.t) c.t = r.t; if (r && r.mentions) c.mentions = r.mentions;
    maybeAskPush();
  } catch (e) {
    c.pending = false; c.fail = true;
    if (/Confirme a sua senha/.test(e.message || '')) { atuSet(false); render(); } /* a confirmação de 24 h venceu: volta à conta pessoal */
    if (!/conex|internet/i.test(e.message || '')) toast(e.message);
    else if (ui.cpost !== p.id || ui.modal !== 'comments') toast('Comentário não enviado. Abra os comentários para tentar de novo.');
  }
  updateComments(p);
}

/* topo do feed enxuto: "Em alta" entra depois do 3º post e "Colegas que você pode conhecer" depois do 6º
   (com menos posts, no fim da lista), em vez de empurrar o primeiro post para baixo */
/* sugestão discreta para quem já tinha conta e ainda não segue o UniRad (some ao seguir ou dispensar) */
const OFC_SG_KEY = 'unirad_ofc_sg';
function ofcSuggest() {
  if (Store.mode !== 'api' || !ui.user || ui.user.ofc !== false || ui.user.admin) return '';
  try { if (localStorage.getItem(OFC_SG_KEY)) return ''; } catch { /* ignorado */ }
  return `<section class="ofcsg" aria-label="Sugestão: seguir o UniRad"><button class="ofcsgp" data-action="view-user" data-id="unirad"><span class="avofc">${logo(40, 'sg')}</span><span><b>UniRad${obadgeS()}</b><small class="muted">Siga a conta oficial para receber as novidades do app.</small></span></button><button class="btn small" data-action="ofc-follow">Seguir</button><button class="ghost ofcsgx" data-action="ofc-sg-hide" aria-label="Dispensar sugestão">${ic('x', 16)}</button></section>`;
}
function feedCards(posts) {
  if (!posts.length) return '';
  const tr = trendBar(), sg = suggestBar(), of = ofcSuggest(), gs = gInicio(), at = (n) => Math.min(n, posts.length) - 1;
  return posts.map((p, i) => postCard(p) + (i === 0 && gs ? `<div class="fins gfins">${gs}</div>` : '') + (i === at(1) && of ? `<div class="fins">${of}</div>` : '') + (i === at(3) && tr ? `<div class="fins">${tr}</div>` : '') + (i === at(6) && sg ? `<div class="fins">${sg}</div>` : '')).join('');
}
function screenHome() {
  return `<main class="feed">
    ${corrCard()}
    ${storyBar()}
    ${quizCard()}
    ${topoCartao()}
    ${viewSwitch(Store.mode === 'api')}
    ${shortcuts()}
    ${retroConvite()}
    ${composer()}
    ${!ui.posts ? loadingBox : feedCards(ui.posts) || (ui.view === 'seguindo' ? emptyState('users', 'Você ainda não segue ninguém', 'Toque no nome de um colega e escolha Seguir para ver as publicações dele aqui.', 'open-search', 'Buscar colegas') : catEmpty())}
    ${moreHtml()}
  </main>`;
}

const fmtMonth = (m) => { const [y, mo] = String(m || '').split('-'); return MES[Number(mo) - 1] ? `${MES[Number(mo) - 1]}/${y}` : ''; };
const pageHead = (t, s) => `<div class="phd"><h2>${t}</h2><p>${s}</p></div>`;
function screenDelays() {
  if (!ui.stats) return `<main class="pad">${viewSwitch()}${loadingBox}</main>`;
  const { members, national, delays } = ui.stats;
  const MARCOS = [100, 500, 1000, 5000, 10000, 50000];
  const meta = MARCOS.find((m) => national < m) || MARCOS[MARCOS.length - 1];
  const showBar = national >= 50;
  const pct = Math.min(100, Math.round((national / meta) * 100));
  const av = celular() ? ui.atrVis : null; if (av) av.dot[ui.asub === 'aval' ? 'aval' : 'mural'] = false;
  const sdot = (k) => (av && av.dot[k] ? '<i class="adot" aria-label="tem novidade"></i>' : '');
  const anov = av && av.n ? `<div class="atrnov" role="status">${ic('bell', 16)} ${av.n} ${av.n === 1 ? 'novidade' : 'novidades'} desde sua última visita</div>` : '';
  const asub = Store.mode === 'api' ? `<div class="utabs"><button class="${ui.asub === 'aval' ? '' : 'on'}" data-action="asub" data-v="mural">Atrasos${sdot('mural')}</button><button class="${ui.asub === 'aval' ? 'on' : ''}" data-action="asub" data-v="aval">Avaliações${sdot('aval')}</button></div>` : '';
  if (ui.asub === 'aval' && Store.mode === 'api') return `<main class="pad">${pageHead('Atrasos', 'Relatos e avaliações da sua região')}${viewSwitch()}${asub}${anov}${isEst() ? `<div class="estinfo"><span class="schk big">${ic('cap', 16)}</span><div><b>Avaliar local ou empresa: ${CRTR_ONLY}</b><p class="small">Você pode ver as avaliações dos colegas e usar na hora de escolher onde trabalhar.</p></div></div>` : '<button class="btn gold" data-action="pick-place" style="margin-bottom:10px">Avaliar um local</button>'}${avalSection()}</main>`;
  return `<main class="pad">
    ${pageHead('Atrasos', 'Relatos e avaliações da sua região')}
    ${viewSwitch()}
    ${asub}${anov}
    <section class="hero">
      <div class="small">Profissionais unidos · ${esc(viewName(ui.view))}</div>
      <div class="big-n">${members.toLocaleString('pt-BR')}</div>
      ${showBar ? `<div class="small">Próxima meta do Brasil: ${meta.toLocaleString('pt-BR')} (${national.toLocaleString('pt-BR')} hoje)</div>
      <div class="bar"><i style="width:${pct}%"></i></div>` : `<div class="small">Cada cadastro fortalece a categoria. <a href="#" data-action="invite" style="color:#fff;font-weight:700;display:inline-block;padding:8px 0">Convide seus colegas</a>.</div>`}
    </section>
    <div class="row between mhd"><h3 class="sec">Mural de atrasos</h3>${Store.mode === 'api' ? `<button class="linkbtn mshare" data-action="mural-geral-share">${ic('out', 16)} Compartilhar mural</button>` : ''}</div>
    ${!delays.total && Store.mode === 'api' ? `<section class="muralvazio"><span class="ffic" aria-hidden="true">🤝</span><b>Ainda não há relatos aqui</b><p class="small">${isEst() ? 'Quando um colega relatar um atraso, aparece aqui. Ninguém vê quem relatou.' : 'Seja quem abre o caminho, de forma anônima. Ninguém vê quem relatou.'}</p>${isEst() ? '' : '<button class="btn sm" data-action="new-delay">Relatar atraso</button>'}</section>` : ''}
    <div class="grid2" ${!delays.total && Store.mode === 'api' ? 'hidden' : ''}>
      <div class="stat red"><div class="small">Relatos</div><div class="n">${delays.total}</div></div>
      <div class="stat amber"><div class="small">Atraso médio</div><div class="n">${delays.avgDays ? delays.avgDays + ' dias' : '—'}</div></div>
    </div>
    ${ui.user && ui.user.student ? `<div class="estinfo"><span class="schk big">${ic('cap', 16)}</span><div><b>Relatar atraso e avaliar local: ${CRTR_ONLY}</b><p class="small">Como estudante, você acompanha o mural, as avaliações e as vagas. Os números daqui contam só quem tem CRTR.</p></div></div>` : `<div class="row gap8"><button class="btn big" style="flex:1" data-action="new-delay">${ic('plus', 18)} Relatar atraso</button>${Store.mode === 'api' ? `<button class="btn big out" style="flex:1" data-action="pick-place">Avaliar local</button>` : ''}</div>`}

    ${delays.recent && delays.recent.length ? `<h3 class="sec">Relatos recentes</h3><div class="list">${delays.recent.map((r, i) => muralRow(r, !!(ui.atrVis && i < ui.atrVis.nr))).join('')}</div>` : emptyState('alert', 'Nenhum relato por aqui', ...(isEst() ? ['Quando alguém relatar um atraso ou pagamento abaixo do piso, aparece aqui.'] : ['Quando alguém relatar um atraso ou pagamento abaixo do piso, aparece aqui. Seu relato pode ser anônimo.', 'new-delay', 'Relatar atraso']))}
    ${delays.min ? muralTop(delays) : delays.top.length ? `<div class="card"><div class="small muted">Locais mais citados</div>${delays.top.map((t) => `<div class="row between li"><span>${esc(t.hospital)}</span><b>${t.n} relatos</b></div>`).join('')}</div>`
      : `<p class="muted small">Locais aparecem aqui quando houver ao menos ${CONFIG.hideHospitalBelow} relatos sobre o mesmo, para proteger quem relata.</p>`}
    ${delays.min ? `<p class="muted small maviso">${MURAL_AVISO}</p>` : ''}
  </main>`;
}

/* Mural fase 1: o local só aparece com relatos de 2 pessoas diferentes; a hora vem em horas (nunca minutos) */
const muralNovo = () => !!(Store.mode === 'api' && ui.muralSim);
const MURAL_AVISO = 'Relatos feitos por membros. A UniRad não verifica cada relato.';
function muralQuando(h) {
  if (h == null) return '';
  if (h < 1) return 'há menos de 1 h';
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24); if (d < 30) return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
  const m = Math.floor(d / 30); return `há ${m} ${m === 1 ? 'mês' : 'meses'}`;
}
function muralRow(r, novo) {
  const quando = r.h != null ? muralQuando(r.h) : ago(r.t);
  const onde = r.place ? `<button class="mlocal" data-action="open-place" data-id="${r.place.id}" data-pt="atrasos">${esc(r.place.name)}</button>` : r.espera ? '<span class="mespera">Local aparece quando mais uma pessoa relatar</span>' : '';
  const emp = r.company ? `<button class="mlocal emp" data-action="mural-empresa" data-id="${r.company.id}">Empresa: ${esc(r.company.name)}</button>` : '';
  return `<div class="lrow static mrow${novo ? ' novo' : ''}"><span>${novo ? atrNovo() : ''}${onde}${emp}${onde && !emp ? '<br>' : ''}${esc(r.type)}${r.days ? ` · ${r.days} dias` : ''}${r.months > 1 ? ` · ${r.months} meses` : ''}<br><span class="muted small">${quando}</span></span><b class="redtxt">${esc(fmtMonth(r.month))}</b></div>`;
}
const relN = (n) => `${n} ${n === 1 ? 'relato' : 'relatos'}`;
function muralTop(d) {
  const it = [...d.top.map((t) => ({ ...t, name: t.hospital })), ...(d.topC || [])].sort((a, b) => b.n - a.n).slice(0, 6);
  if (!it.length) return `<p class="muted small">Um local aparece aqui quando ao menos ${d.min} pessoas diferentes relatarem, para proteger quem relata.</p>`;
  return `<div class="card"><div class="small muted">Locais mais citados</div>${it.map((t) => `<div class="mtop"><button class="mtopn" data-action="${t.kind === 'empresa' ? 'mural-empresa' : 'open-place'}" data-id="${t.id}" data-pt="atrasos"><span><b>${esc(t.name)}</b>${t.kind === 'empresa' ? `<small class="muted">Empresa${t.locais && t.locais.length ? ` · ${esc(t.locais.join(', '))}` : ''}${t.outros ? ` · e mais ${t.outros} ${t.outros === 1 ? 'local' : 'locais'}` : ''}</small>` : ''}</span><b>${relN(t.n)}</b></button><button class="mshare" data-action="mural-share" data-k="${t.kind}" data-id="${t.id}" aria-label="Compartilhar ${esc(t.name)}">${ic('out', 18)}</button></div>`).join('')}</div>`;
}
function muralAtrasosHtml(dl, kind, id) {
  if (!dl) return `<p class="muted small">Ainda não há relatos suficientes. ${kind === 'empresa' ? 'A empresa aparece' : 'O local aparece'} com relatos de 2 pessoas diferentes ou mais, para proteger quem relata.</p>`;
  return `<div class="stat red"><div class="small">${kind === 'empresa' ? 'Relatos sobre esta empresa' : 'Relatos sobre este local'}</div><div class="n">${dl.total}</div></div>${dl.avgDays ? `<p class="muted small">Atraso médio de salário: ${dl.avgDays} dias.</p>` : ''}
    ${(dl.tipos || []).map((t) => `<div class="row between li"><span>${esc(t.type)}</span><b>${t.n}</b></div>`).join('')}
    ${kind === 'empresa' && (dl.locais || dl.outros) ? `<div class="usec">Locais com relatos</div><p class="small">${esc((dl.locais || []).join(', ')) || '—'}${dl.outros ? ` <span class="muted">e mais ${dl.outros} ${dl.outros === 1 ? 'local que ainda não aparece' : 'locais que ainda não aparecem'}</span>` : ''}</p>` : ''}
    <button class="btn out" data-action="mural-share" data-k="${kind}" data-id="${id}">${ic('out', 18)} Compartilhar números</button>
    <p class="muted small maviso">${MURAL_AVISO}</p>`;
}

/* ---------- locais e empresas avaliados ---------- */
const KIND_NAME = { hospital: 'Hospital', upa: 'UPA', clinica: 'Clínica', outro: 'Outro' };
const TOPIC_META = [
  ['piso', 'Paga o piso salarial?', 'yn', ['Sim, paga', 'Não paga', 'Às vezes'], 'Não paga o piso salarial'],
  ['jornada', 'Cumpre a jornada?', 'yn', ['Cumpre', 'Não cumpre', 'Às vezes'], 'Não cumpre a jornada'],
  ['pagamento', 'Paga em dia?', 'yn', ['Em dia', 'Atrasa', 'Às vezes'], 'Atrasa o pagamento'],
  ['estrutura', 'Estrutura e equipamentos', 'scale'],
  ['protecao', 'Proteção: aventais e blindagem', 'scale'],
  ['dosimetro', 'Dosímetro e vistoria', 'scale'],
  ['ambiente', 'Ambiente e respeito', 'scale']
];
const PAYM = TOPIC_META.slice(0, 3), LOCM = TOPIC_META.slice(3);
const COEX = [
  ['desconto', 'Faz desconto no valor da nota?', 'yn', ['Não faz desconto', 'Faz desconto', 'Às vezes'], 'Faz desconto no valor da nota'],
  ['exigiu', 'Pediram para você virar sócio ou abrir empresa?', 'yn', ['Não pediram', 'Pediram', 'Mais ou menos'], 'Pediram para virar sócio ou abrir empresa']
];
const COM = [...PAYM, ...COEX];
const VINC = [[1, 'Carteira assinada (CLT)', 'CLT'], [2, 'Prestador de serviço (emito nota)', 'Prestador'], [3, 'Sócio da empresa (cotista)', 'Sócio'], [4, 'Outro', 'Outro']];
const WORDS = ['Péssimo', 'Ruim', 'Regular', 'Bom', 'Ótimo'];
const wordOf = (avg) => WORDS[Math.min(4, Math.max(0, Math.round(avg) - 1))];
const scoreCls = (v) => (v == null ? '' : v < 2.5 ? 'bad' : v >= 4 ? 'good' : 'mid');
const RING = { bad: '#e24b4a', mid: '#ef9f27', good: '#639922', '': '#c5cddb' };
const sigla = (n) => String(n).split(/\s+/).filter((w) => w.length > 1 || /\d/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
function ring(v, size = 48) {
  const c = 2 * Math.PI * 19, pct = v == null ? 0 : Math.max(0.05, v / 5), cls = scoreCls(v);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 48 48" role="img" aria-label="${v == null ? 'Sem nota ainda' : 'Nota ' + String(v).replace('.', ',')}"><circle cx="24" cy="24" r="19" fill="none" stroke="#e7ecf4" stroke-width="5"/><circle cx="24" cy="24" r="19" fill="none" stroke="${RING[cls]}" stroke-width="5" stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 24 24)"/><text x="24" y="29" text-anchor="middle" font-size="${v == null ? 16 : 14}" font-weight="600" fill="#0b1f3a">${v == null ? '–' : String(v).replace('.', ',')}</text></svg>`;
}
const THEME_KEY = 'unirad-tema';
const getTheme = () => { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch { return 'auto'; } };
function applyTheme() {
  const t = getTheme(), h = new Date().getHours(), dark = t === 'escuro' || (t === 'auto' && (h >= 18 || h < 6));
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0a0f1a' : '#0b1f3a');
}
applyTheme();
/* automático: escuro das 18h às 6h; confere a cada minuto e ao voltar para o app */
const autoTick = () => { if (getTheme() === 'auto') { const before = document.documentElement.dataset.theme; applyTheme(); if (document.documentElement.dataset.theme !== before && typeof render === 'function' && ui.user) render(); } };
setInterval(autoTick, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) autoTick(); });
const normQ = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
function entityCard(kind, e) {
  const alert = e.crit ? `<span class="ptag bad">${e.crit} ${e.crit === 1 ? 'alerta' : 'alertas'}</span>` : e.geral != null ? '<span class="ptag good">Sem alertas</span>' : '<span class="ptag">Poucas respostas</span>';
  const meta = kind === 'place' ? `${KIND_NAME[e.kind] || ''} · ${e.raters} ${e.raters === 1 ? 'avaliação' : 'avaliações'}` : `Empresa · ${e.places} ${e.places === 1 ? 'local' : 'locais'} · ${e.raters} ${e.raters === 1 ? 'avaliação' : 'avaliações'}`;
  const nv = kind === 'place' && ui.atrVis && ui.atrVis.places.has(e.id) ? atrNovo() : '';
  return `<button class="ecard${nv ? ' novo' : ''}" data-action="${kind === 'place' ? 'open-place' : 'open-company'}" data-id="${e.id}"><span class="sgl av${hue(e.name)}">${esc(sigla(e.name))}</span><span class="einfo"><b>${esc(e.name)}</b>${nv}<span class="muted small">${meta}</span>${alert}</span>${ring(e.geral)}</button>`;
}
function entityList() {
  const comp = ui.atab === 'empresas', q = normQ(ui.aq || '');
  let list = (comp ? ui.companies : ui.places) || [];
  if (q) list = list.filter((e) => normQ(e.name).includes(q));
  if (ui.asort === 'alertas') list = list.filter((e) => e.crit > 0).sort((a, b) => b.crit - a.crit);
  else if (ui.asort === 'melhores') list = list.filter((e) => e.geral != null).sort((a, b) => b.geral - a.geral);
  return list.map((e) => entityCard(comp ? 'company' : 'place', e)).join('') || (isEst() ? (q ? emptyState('search', 'Nada encontrado', 'Ainda não há avaliação com esse nome.') : emptyState('shield', comp ? 'Nenhuma empresa avaliada' : 'Nenhum local avaliado', 'Quando quem tem CRTR avaliar, aparece aqui.')) : q ? emptyState('search', 'Nada encontrado', 'Toque em "Avaliar" para cadastrar.') : emptyState('shield', comp ? 'Nenhuma empresa avaliada' : 'Nenhum local avaliado', 'Sua avaliação ajuda os colegas. Toque em "Avaliar" para começar.'));
}
function avalSection() {
  const comp = ui.atab === 'empresas';
  const sorts = [['mais', 'Mais avaliados'], ['alertas', 'Com alertas'], ['melhores', 'Melhores']].map(([v, l]) => `<button type="button" class="chip2 ${ui.asort === v ? 'on' : ''}" data-action="asort" data-v="${v}">${l}</button>`).join('');
  return `<div class="searchbar">${ic('search', 18)}<input id="aq" type="search" placeholder="Buscar hospital, UPA ou empresa" value="${esc(ui.aq || '')}" autocomplete="off" enterkeyhint="search"></div>
    <div class="segtabs"><button class="${comp ? '' : 'on'}" data-action="atab" data-v="locais">Locais</button><button class="${comp ? 'on' : ''}" data-action="atab" data-v="empresas">Empresas</button></div>
    <div class="chips" role="group" aria-label="Ordenar">${sorts}</div>
    <div id="alist">${entityList()}</div>`;
}
function psheet(label, inner) {
  return `<div class="overlay" data-action="close-modal"><div class="sheet psheet" role="dialog" aria-label="${esc(label)}" data-stop="1" id="gsheet"><div class="cover"></div><button class="ghost cclose" data-action="close-modal" aria-label="Fechar">${ic('x', 22)}</button>${inner}</div></div>`;
}
function topicBar(m, t) {
  if (!t || !t.visible) return `<div class="tp"><div class="tph"><span>${m[1]}</span><span class="muted small">poucas respostas</span></div></div>`;
  const yn = m[2] === 'yn';
  const val = yn ? (t.state === 'crit' ? m[3][1] : t.state === 'good' ? m[3][0] : m[3][2]) : wordOf(t.avg);
  const w = yn ? t.pctNao : Math.round((t.avg / 5) * 100);
  const cls = yn ? (t.state === 'crit' ? 'bad' : t.state === 'good' ? 'good' : 'mid') : scoreCls(t.avg);
  return `<div class="tp"><div class="tph"><span>${m[1]}</span><b class="${cls}">${val}</b></div><div class="tbar"><i class="${cls}" style="width:${Math.max(4, w)}%"></i></div><div class="muted small">${yn ? `${t.pctNao}% dizem que não · ` : ''}${t.n} ${t.n === 1 ? 'resposta' : 'respostas'}</div></div>`;
}
function alertBoxes(topics, metas) {
  const crit = metas.filter((m) => topics[m[0]] && topics[m[0]].state === 'crit');
  const good = metas.filter((m) => topics[m[0]] && topics[m[0]].state === 'good');
  const ct = (m) => { const t = topics[m[0]]; return m[2] === 'yn' ? `${m[4]} (${t.pctNao}%)` : `${m[1]}: ${wordOf(t.avg)}`; };
  const gt = (m) => { const t = topics[m[0]]; return m[2] === 'yn' ? `${m[1].replace('?', '')}: sim (${t.pctSim}%)` : `${m[1]}: ${wordOf(t.avg)}`; };
  return `${crit.length ? `<div class="critbox"><b>${crit.length} ${crit.length === 1 ? 'ponto crítico' : 'pontos críticos'}</b>${crit.map((m) => `<div>${esc(ct(m))}</div>`).join('')}</div>` : ''}${good.length ? `<div class="goodbox"><b>Pontos bons</b>${good.map((m) => `<div>${esc(gt(m))}</div>`).join('')}</div>` : ''}`;
}
function modalPlace() {
  const d = ui.place; if (!d) return psheet('Local', loadingBox);
  const { place, topics } = d, tab = ui.ptab || 'resumo';
  const direct = PAYM.filter((m) => topics[m[0]] && topics[m[0]].visible);
  const body = tab === 'empresas'
    ? (d.companies.length ? d.companies.map((c) => { const crit = COM.filter((m) => c.topics[m[0]] && c.topics[m[0]].state === 'crit').map((m) => m[4]); const good = PAYM.filter((m) => c.topics[m[0]] && c.topics[m[0]].state === 'good').length; return `<button class="ecard" data-action="open-company" data-id="${c.id}" data-place="${place.id}"><span class="sgl av${hue(c.name)}">${esc(sigla(c.name))}</span><span class="einfo"><b>${esc(c.name)}</b>${crit.length ? `<span class="small redtxt">${esc(crit.join(' · '))}</span>` : good ? '<span class="small goodtxt">Sem alertas de pagamento</span>' : '<span class="muted small">Poucas respostas</span>'}</span>${ring(c.geral)}</button>`; }).join('') : '<p class="muted small">Nenhuma empresa avaliada neste local ainda. Toque em "Avaliar" e informe quem contrata você.</p>')
    : tab === 'atrasos'
      ? (muralNovo() ? muralAtrasosHtml(d.delays, 'local', place.id) : d.delays ? `<div class="stat red"><div class="small">Relatos sobre este local</div><div class="n">${d.delays.total}</div></div>${d.delays.avgDays ? `<p class="muted small">Atraso médio de salário: ${d.delays.avgDays} dias.</p>` : ''}` : '<p class="muted small">Ainda não há relatos suficientes sobre este local. Aparecem com 3 relatos ou mais, para proteger quem relata.</p>') + '<button class="btn out" data-action="new-delay">Relatar atraso</button>'
      : `${alertBoxes(topics, [...LOCM, ...PAYM])}<div class="tps">${LOCM.map((m) => topicBar(m, topics[m[0]])).join('')}${direct.length ? `<div class="usec">Contratação direta</div>${direct.map((m) => topicBar(m, topics[m[0]])).join('')}` : ''}</div>${place.geral == null ? '<p class="muted small">Cada assunto só aparece depois de 3 respostas, para proteger quem avalia.</p>' : ''}`;
  return psheet(place.name, `<div class="prow2"><span class="sgl big av${hue(place.name)}">${esc(sigla(place.name))}</span>${ring(place.geral, 58)}</div>
    <h3 class="ptitle">${esc(place.name)}</h3><div class="muted small">${KIND_NAME[place.kind] || ''} · ${place.raters} ${place.raters === 1 ? 'avaliação' : 'avaliações'} · ${d.companies.length} ${d.companies.length === 1 ? 'empresa contrata' : 'empresas contratam'} aqui</div>
    <div class="row gap8" style="margin:12px 0"><button class="btn gold" style="flex:1" data-action="rate-place" data-id="${place.id}">Avaliar</button><button class="btn out" style="flex:1" data-action="watch" data-kind="place" data-id="${place.id}">${d.watching ? 'Acompanhando' : 'Acompanhar'}</button></div>
    <div class="ptabs">${[['resumo', 'Resumo'], ['empresas', 'Empresas'], ['atrasos', 'Atrasos']].map(([v, l]) => `<button class="${tab === v ? 'on' : ''}" data-action="ptab" data-v="${v}">${l}</button>`).join('')}</div>
    <div class="pbody">${body}</div>`);
}
function vinculoBar(v) {
  if (!v) return '';
  const cols = { 1: '#639922', 2: '#e24b4a', 3: '#ef9f27', 4: '#c5cddb' };
  return `<div class="tp"><div class="tph"><span>Como os profissionais são contratados</span></div><div class="vbar">${VINC.map(([k]) => (v[k] ? `<i style="width:${v[k]}%;background:${cols[k]}"></i>` : '')).join('')}</div><div class="vleg muted small">${VINC.filter(([k]) => v[k]).map(([k, , s]) => `<span><i style="background:${cols[k]}"></i>${s} ${v[k]}%</span>`).join('')}</div></div>`;
}
function modalCompany() {
  const d = ui.company; if (!d) return psheet('Empresa', loadingBox);
  const { company, topics } = d;
  return psheet(company.name, `<div class="prow2"><span class="sgl big av${hue(company.name)}">${esc(sigla(company.name))}</span>${ring(company.geral, 58)}</div>
    <h3 class="ptitle">${esc(company.name)}</h3><div class="muted small">Empresa terceirizada · atua em ${d.places.length} ${d.places.length === 1 ? 'local' : 'locais'} · ${company.raters} ${company.raters === 1 ? 'avaliação' : 'avaliações'}</div>
    <div class="row gap8" style="margin:12px 0"><button class="btn out" style="flex:1" data-action="watch" data-kind="company" data-id="${company.id}">${d.watching ? 'Acompanhando' : 'Acompanhar'}</button></div>
    ${alertBoxes(topics, COM)}${vinculoBar(d.vinculos)}<div class="tps">${COM.map((m) => topicBar(m, topics[m[0]])).join('')}</div>
    ${company.geral == null ? '<p class="muted small">Cada assunto só aparece depois de 3 respostas, para proteger quem avalia.</p>' : ''}
    ${'delays' in d ? `<div class="usec">Atrasos</div>${muralAtrasosHtml(d.delays, 'empresa', company.id)}` : ''}
    <div class="usec">Onde atua</div>${d.places.map((pl) => `<button class="lrow" data-action="open-place" data-id="${pl.id}"><span><b>${esc(pl.name)}</b><br><span class="muted small">${KIND_NAME[pl.kind] || ''}</span></span>${ic('chev', 18)}</button>`).join('') || '<p class="muted small">Ainda sem locais.</p>'}`);
}
/* avaliar: primeiro escolhe o local e quem contrata, depois uma pergunta por tela */
function modalPick() {
  const rt = ui.rt, q = normQ(rt.pname || ''), cq = normQ(rt.cname || '');
  const psug = !rt.placeId && q.length >= 2 ? (ui.places || []).filter((p) => normQ(p.name).includes(q)).slice(0, 4) : [];
  const csug = rt.employer === 'company' && cq.length >= 2 ? (ui.companies || []).filter((c) => normQ(c.name).includes(cq)).slice(0, 4) : [];
  const sugRow = (act, e, extra = '') => `<button type="button" class="lrow" data-action="${act}" data-id="${e.id}">${`<span><b>${esc(e.name)}</b><br><span class="muted small">${extra} já avaliado</span></span>`}${ic('chev', 18)}</button>`;
  return sheet('Avaliar', `
    ${rt.placeId ? `<div class="muted small">Local</div><div class="fixedname">${esc(rt.pname)}</div>` : `<div class="muted small">Qual é o local?</div>
      <div class="chips" role="group" aria-label="Tipo do local">${['hospital', 'upa', 'clinica', 'outro'].map((v) => `<button type="button" class="chip2 ${rt.kind === v ? 'on' : ''}" data-action="pick-kind" data-v="${v}">${KIND_NAME[v]}</button>`).join('')}</div>
      <label>Nome do local<input id="pickName" maxlength="80" placeholder="Ex.: nome do hospital ou da clínica" value="${esc(rt.pname || '')}" autocomplete="off"></label>
      <div id="pickSug">${psug.map((p) => sugRow('pick-existing', p, KIND_NAME[p.kind] + ' ·')).join('')}</div>`}
    <div class="muted small" style="margin-top:10px">Quem contrata você?</div>
    <div class="chips" role="group" aria-label="Quem contrata"><button type="button" class="chip2 ${rt.employer === 'company' ? 'on' : ''}" data-action="pick-emp" data-v="company">Empresa terceirizada</button><button type="button" class="chip2 ${rt.employer === 'direct' ? 'on' : ''}" data-action="pick-emp" data-v="direct">O próprio local</button></div>
    ${rt.employer === 'company' ? `<label>Nome da empresa<input id="pickCo" maxlength="80" placeholder="Empresa para quem você presta serviço" value="${esc(rt.cname || '')}" autocomplete="off"></label><div id="pickCoSug">${csug.map((c) => sugRow('pick-co', c, 'Empresa ·')).join('')}</div>
      <div class="muted small" style="margin-top:10px">Como você é contratado?</div>
      <div class="chips" role="group" aria-label="Tipo de contratação">${VINC.map(([k, l]) => `<button type="button" class="chip2 ${rt.vinculo === k ? 'on' : ''}" data-action="pick-vinc" data-v="${k}">${l}</button>`).join('')}</div>` : ''}
    <p class="muted small">Você responde primeiro sobre ${rt.employer === 'company' ? 'a empresa' : 'a contratação'} (piso, jornada, pagamento${rt.employer === 'company' ? ', desconto na nota' : ''}) e depois sobre o local. É anônimo e dá para pular perguntas.</p>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" data-action="pick-go">Começar</button></div>`);
}
function modalRate() {
  const rt = ui.rt; if (!rt || !rt.steps) return sheet('Avaliar', loadingBox);
  const st = rt.steps[rt.i], n = rt.steps.length, m = st.m, v = (st.target === 'company' ? rt.mineC : rt.mineP)[m[0]];
  const opts = m[2] === 'yn'
    ? [[5, m[3][0], 'good'], [1, m[3][1], 'bad'], [3, m[3][2], 'mid']].map(([val, l, c]) => `<button type="button" class="ropt ${c} ${v === val ? 'on' : ''}" data-action="rstep" data-v="${val}">${l}</button>`).join('')
    : WORDS.map((w, i) => `<button type="button" class="ropt s${i + 1} ${v === i + 1 ? 'on' : ''}" data-action="rstep" data-v="${i + 1}">${w}</button>`).join('');
  const who = st.target === 'company' ? `Sobre ${rt.cname}` : st.target === 'direct' ? 'Sobre a contratação' : `Sobre ${rt.pname}`;
  return sheet('Avaliar', `<div class="prog">${rt.steps.map((_, i) => `<i class="${i <= rt.i ? 'on' : ''}"></i>`).join('')}</div>
    <div class="muted small">${esc(who)} · ${rt.i + 1} de ${n}</div>
    <div class="rq">${m[1]}</div><div class="ropts">${opts}</div>
    <div class="row between rnav"><button class="linkbtn" data-action="rback" ${rt.i === 0 ? 'disabled' : ''}>Voltar</button><button class="linkbtn" data-action="rskip">${rt.i === n - 1 ? 'Concluir' : 'Pular'}</button></div>`);
}
const COUNCIL_META = [
  ['cresp', 'Responde quando você procura', 'scale'],
  ['cfisc', 'Fiscaliza hospitais e empresas', 'scale'],
  ['cconta', 'Presta contas à categoria', 'scale'],
  ['cdef', 'Defende piso e jornada', 'scale'],
  ['couve', 'Ouve a categoria', 'scale']
];
const councilName = (c) => (c.id === 'conter' ? 'CONTER' : `CRTR · ${regionLabel(c.region).split(' · ')[0]}`);
const councilSub = (c) => (c.id === 'conter' ? 'Conselho Nacional' : 'Conselho da sua região');
function councilCard(c) {
  return `<button class="ecard" data-action="open-council" data-id="${c.id}"><span class="sgl av${c.id === 'conter' ? 0 : 2}">${c.id === 'conter' ? 'CT' : 'CR'}</span><span class="einfo"><b>${esc(councilName(c))}</b><span class="muted small">${councilSub(c)} · ${c.raters} ${c.raters === 1 ? 'avaliação' : 'avaliações'}</span>${c.crit ? `<span class="ptag bad">${c.crit} ${c.crit === 1 ? 'alerta' : 'alertas'}</span>` : c.geral != null ? '<span class="ptag good">Sem alertas</span>' : '<span class="ptag">Poucas respostas</span>'}</span>${ring(c.geral)}</button>`;
}
const unionGoal = (n) => [100, 500, 1000, 5000, 10000].find((g) => n < g) || 10000;
function conselhoSection() {
  if (Store.mode !== 'api' || !ui.councils) return '';
  return `<h3 class="usec">Conselho: cobrar quem fiscaliza</h3>
    <p class="muted small">A nota é do órgão, nunca de uma pessoa. Cada assunto aparece com 3 respostas ou mais.</p>
    ${ui.councils.map(councilCard).join('')}
    <button class="btn out" data-action="open-demands" style="margin:2px 0 10px">Ver e fazer cobranças ao conselho</button>
    ${ui.crelOn ? `<div class="crelbox"><b>Relatos sobre o conselho</b><p class="muted small">Problema com o órgão? Escolha o assunto. Sem texto e sem nome: ninguém vê quem relatou.</p>
      <button class="btn gold" data-action="crel-new">Relatar problema com o conselho</button>
      <div class="crelver">${ui.councils.map((c) => `<button class="lrow" data-action="crel-open" data-id="${c.id}"><span>Ver relatos · <b>${esc(councilName(c))}</b></span>${ic('chev', 18)}</button>`).join('')}</div></div>` : ''}
    <div class="unioncard elec plain"><b>Eleições do conselho</b>
      <p>Data, local e candidatos devem ser conferidos só em fonte oficial. Compare as propostas e vote.</p>
      <a class="btn out" target="_blank" rel="noopener noreferrer" href="https://www.conter.gov.br" style="text-align:center;text-decoration:none">Ver no site do CONTER</a></div>`;
}
/* Relatos sobre o conselho: assunto fixo, sem texto livre, sem nome; aparece com 2 pessoas diferentes */
const CREL = [['fisc', 'Fiscalização que não funciona'], ['demora', 'Demora no atendimento'], ['transp', 'Falta de transparência'], ['cobranca', 'Cobrança de anuidade ou taxa'], ['eleicao', 'Eleições e votação'], ['outro', 'Outro']];
const CREL_AVISO = 'Relatos feitos por membros sobre o órgão. A UniRad não verifica cada relato e não envia denúncias ao conselho.';
const crelNome = (id) => (id === 'conter' ? 'CONTER' : councilName({ id, region: Number(String(id).slice(5)) }));
const pessoas = (n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
function modalCrelNew() {
  const c = ui.crn || {};
  return sheet('Relatar problema com o conselho', `<div class="muted small">Qual conselho?</div>
    <div class="chips" role="group" aria-label="Conselho">${(ui.councils || []).map((x) => `<button type="button" class="chip2 ${c.council === x.id ? 'on' : ''}" data-action="crn-c" data-v="${x.id}" aria-pressed="${c.council === x.id}">${esc(councilName(x))}</button>`).join('')}</div>
    <div class="muted small" style="margin-top:12px">Qual o assunto?</div>
    <div class="crelopts" role="group" aria-label="Assunto">${CREL.map(([k, l]) => `<button type="button" class="ropt ${c.topic === k ? 'on' : ''}" data-action="crn-t" data-v="${k}" aria-pressed="${c.topic === k}">${l}</button>`).join('')}</div>
    <p class="muted small">É anônimo: ninguém vê quem relatou, nem a equipe do UniRad. Cada assunto conta você 1 vez por conselho a cada 30 dias.</p>
    <p class="muted small maviso">${CREL_AVISO}</p>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" data-action="crel-send">Enviar relato</button></div>`);
}
function modalCrel() {
  const C = ui.crel; if (!C || !C.d) return sheet(C ? crelNome(C.id) : 'Conselho', C && C.err ? `<p class="muted">${esc(C.err)}</p>` : loadingBox);
  const d = C.d, mx = Math.max(1, ...d.topics.map((t) => t.p));
  const lbl = (k) => (CREL.find((x) => x[0] === k) || [k, k])[1];
  return sheet(`Relatos · ${crelNome(d.id)}`, `<div class="stat red"><div class="small">Pessoas que relataram problemas</div><div class="n">${d.total}</div></div>
    ${d.topics.length ? `<div class="crelbars">${d.topics.map((t) => `<div class="crb"><div class="row between"><span>${esc(lbl(t.topic))}</span><b>${pessoas(t.p)}</b></div><div class="crtrk"><i style="width:${Math.max(4, Math.round((t.p / mx) * 100))}%"></i></div></div>`).join('')}</div>` : ''}
    <p class="muted small">Cada assunto aparece quando ${d.min} pessoas diferentes relatarem. Abaixo disso, conta só no total.</p>
    ${d.topics.length ? `<button class="btn out" data-action="crel-share" data-id="${d.id}">${ic('out', 18)} Compartilhar</button>` : ''}
    <p class="muted small maviso">${CREL_AVISO}</p>`);
}
MODAIS_EXTRA.crnew = () => modalCrelNew(); MODAIS_EXTRA.crel = () => modalCrel(); VOLTA_UM.add('crnew'); VOLTA_UM.add('crel');
async function openCrel(id, swap) {
  ui.crel = { id }; if (swap) { ui.modal = 'crel'; render(); } else openOver('crel');
  const C = ui.crel;
  try { C.d = await Store.crelResumo(id); } catch (e) { C.err = e.message; }
  if (ui.crel === C && ui.modal === 'crel') render();
}
/* cartão 9:16 dos relatos sobre o conselho: só o nome do órgão, assuntos e número de pessoas */
async function crelImage(d, dark) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const C = dark ? { top: '#0b1f3a', bot: '#05080f', card: '#161e2f', text: '#e6ebf5', muted: '#93a1bb', bar: '#ff7b72', trk: '#27324a' }
    : { top: '#0b1f3a', bot: '#1f6feb', card: '#ffffff', text: '#14213a', muted: '#5f6b80', bar: '#c62828', trk: '#e3e8f0' };
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const em = await loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false })));
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.top); g.addColorStop(1, C.bot); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 310, 84, 0, Math.PI * 2); x.fill();
  if (em) x.drawImage(em, W / 2 - 80, 230, 160, 160);
  x.textAlign = 'center'; x.font = '800 76px UniBrand, Georgia, serif'; x.fillText('UniRad', W / 2, 476);
  const CX = 72, CW = W - 144, P = 64, IW = CW - 2 * P, tp = d.topics.slice(0, 6), mx = Math.max(1, ...tp.map((t) => t.p));
  const ch = P + 34 + 30 + 72 + 40 + 120 + 40 + tp.length * 120 + 30 + 80 + P;
  const CY = Math.max(540, Math.round(540 + (1560 - 540 - ch) / 2));
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 14; rrect(x, CX, CY, CW, ch, 44); x.fillStyle = C.card; x.fill(); x.restore();
  let y = CY + P + 34; x.textAlign = 'left';
  x.fillStyle = C.muted; x.font = `600 36px ${SANS}`; x.fillText('RELATOS SOBRE O CONSELHO', CX + P, y); y += 30 + 72;
  x.fillStyle = C.text; x.font = `800 62px ${SANS}`; x.fillText(crelNome(d.id), CX + P, y); y += 40 + 110;
  x.fillStyle = C.bar; x.font = `800 120px ${SANS}`; x.fillText(String(d.total), CX + P, y);
  const tw = x.measureText(String(d.total)).width; x.font = `600 44px ${SANS}`; x.fillText(d.total === 1 ? ' pessoa relatou' : ' pessoas relataram', CX + P + tw, y); y += 40;
  for (const t of tp) {
    y += 56; x.fillStyle = C.text; x.font = `400 38px ${SANS}`; x.fillText((CREL.find((k) => k[0] === t.topic) || [0, t.topic])[1], CX + P, y);
    x.textAlign = 'right'; x.font = `700 38px ${SANS}`; x.fillText(String(t.p), CX + CW - P, y); x.textAlign = 'left';
    y += 24; rrect(x, CX + P, y, IW, 22, 11); x.fillStyle = C.trk; x.fill(); rrect(x, CX + P, y, Math.max(22, Math.round(IW * t.p / mx)), 22, 11); x.fillStyle = C.bar; x.fill(); y += 40;
  }
  y += 10; x.fillStyle = C.muted; x.font = `400 28px ${SANS}`; for (const l of wrapLines(x, CREL_AVISO, IW).slice(0, 3)) { y += 38; x.fillText(l, CX + P, y); }
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.82)'; x.font = `400 36px ${SANS}`; x.fillText('Veja e relate em', W / 2, 1610);
  x.fillStyle = '#fff'; x.font = `800 60px ${SANS}`; x.fillText('unirad.app.br', W / 2, 1684);
  x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1714, 120, 8);
  return await new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
async function openCrelShare(id) {
  const url = `${SITE}/?go=conselho:${id}`;
  ui.shareOut = { id, url, alt: 'Imagem dos relatos sobre o conselho para compartilhar', outro: 'do resumo', arq: 'unirad-conselho.png', st: true, wa: `Relatos sobre o ${crelNome(id)} no UniRad. Problema com o conselho? Relate sem se expor: ${url}` };
  soCopy(ui.shareOut); openOver('shareout');
  const s = ui.shareOut;
  try {
    const d = ui.crel && ui.crel.id === id && ui.crel.d ? ui.crel.d : await Store.crelResumo(id);
    if (!d.topics.length) throw new Error('Os assuntos aparecem quando 2 pessoas diferentes relatarem.');
    const blob = await crelImage(d, document.documentElement.dataset.theme === 'dark');
    if (!blob) throw new Error('Não deu para gerar a imagem neste aparelho.');
    s.blob = blob; s.file = new File([blob], 'unirad-conselho.png', { type: 'image/png' });
    s.src = URL.createObjectURL(blob);
    try { s.canFiles = !!(navigator.canShare && navigator.canShare({ files: [s.file] })); } catch { s.canFiles = false; }
  } catch (e) { s.err = e.message || 'Não deu para compartilhar agora.'; }
  if (ui.shareOut === s && ui.modal === 'shareout') render();
}
/* Nota do CRTR ou do CONTER: cartão 9:16 com a nota geral, quantas avaliações e os assuntos que já têm 3 respostas.
   Nunca mostra quem avaliou. */
const nota1 = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
async function councilImage(c, dark, fundo = false) {
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const C = dark ? { top: '#0b1f3a', bot: '#05080f', card: '#161e2f', text: '#e6ebf5', muted: '#93a1bb', trk: '#27324a' }
    : { top: '#0b1f3a', bot: '#1f6feb', card: '#ffffff', text: '#14213a', muted: '#5f6b80', trk: '#e3e8f0' };
  const COR = { bad: '#e24b4a', mid: '#ef9f27', good: '#639922', '': '#93a1bb' };
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const em = await loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false })));
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.top); g.addColorStop(1, C.bot); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W / 2, 250, 84, 0, Math.PI * 2); x.fill();
  if (em) x.drawImage(em, W / 2 - 80, 170, 160, 160);
  x.textAlign = 'center'; x.font = '800 76px UniBrand, Georgia, serif'; x.fillText('UniRad', W / 2, 416);
  x.font = `600 40px ${SANS}`; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText('Como a categoria avalia o', W / 2, 520);
  x.fillStyle = '#fff'; x.font = `800 76px ${SANS}`; x.fillText(councilName(c), W / 2, 610);
  if (fundo) return await new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
  const tp = COUNCIL_META.filter((m) => c.topics[m[0]] && c.topics[m[0]].visible).slice(0, 5);
  const CX = 72, CW = W - 144, P = 64, IW = CW - 2 * P, cls = scoreCls(c.geral);
  const ch = P + 130 + 60 + tp.length * 112 + P;
  const CY = 680;
  x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 14; rrect(x, CX, CY, CW, ch, 44); x.fillStyle = C.card; x.fill(); x.restore();
  let y = CY + P + 110; x.textAlign = 'left';
  x.fillStyle = COR[cls]; x.font = `800 140px ${SANS}`; const nt = nota1(c.geral); x.fillText(nt, CX + P, y);
  const tw = x.measureText(nt).width; x.fillStyle = C.text; x.font = `700 46px ${SANS}`; x.fillText(`de 5 · ${wordOf(c.geral)}`, CX + P + tw + 20, y - 50);
  x.fillStyle = C.muted; x.font = `400 36px ${SANS}`; x.fillText(`${c.raters} ${c.raters === 1 ? 'avaliação' : 'avaliações'}`, CX + P + tw + 20, y); y += 40;
  for (const m of tp) {
    const t = c.topics[m[0]], k = scoreCls(t.avg);
    y += 60; x.fillStyle = C.text; x.font = `400 36px ${SANS}`; let lb = m[1]; while (x.measureText(lb).width > IW - 200 && lb.length > 8) lb = lb.slice(0, -2); x.fillText(lb === m[1] ? lb : lb + '…', CX + P, y);
    x.textAlign = 'right'; x.fillStyle = COR[k]; x.font = `700 36px ${SANS}`; x.fillText(wordOf(t.avg), CX + CW - P, y); x.textAlign = 'left';
    y += 22; rrect(x, CX + P, y, IW, 20, 10); x.fillStyle = C.trk; x.fill(); rrect(x, CX + P, y, Math.max(20, Math.round(IW * t.avg / 5)), 20, 10); x.fillStyle = COR[k]; x.fill(); y += 30;
  }
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `800 54px ${SANS}`;
  let yc = CY + ch + 130; for (const l of wrapLines(x, 'Avalie o seu conselho. É anônimo.', W - 160).slice(0, 2)) { x.fillText(l, W / 2, yc); yc += 66; }
  x.fillStyle = 'rgba(255,255,255,.82)'; x.font = `400 36px ${SANS}`; x.fillText('Veja e avalie em', W / 2, 1660);
  x.fillStyle = '#fff'; x.font = `800 60px ${SANS}`; x.fillText('unirad.app.br', W / 2, 1734);
  x.fillStyle = '#f5b301'; x.fillRect(W / 2 - 60, 1764, 120, 8);
  return await new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
/* votar dentro do compartilhamento: a nota do CRTR ou do CONTER vira um quadro com os 5 assuntos e as notas de 1 a 5,
   no post do feed (link ?go=nota:ID no texto) e no status (adesivo "nota"). Anônimo; só pode avaliar quem é da região. */
const NOTA_RE = /https?:\/\/\S*\?go=nota:(conter|crtr-\d{1,2})\b/;
const cvNome = (id) => councilName({ id, region: id === 'conter' ? null : Number(String(id).slice(5)) });
function cvoteHtml(id, st = '') {
  const e = (ui.cv || {})[id], d = e && e.d, nome = cvNome(id);
  if (!e) setTimeout(() => cvLoad(id), 0);
  const quem = !d || d.pode ? '' : isEst() ? 'Estudante acompanha a nota. Avaliar é para quem tem CRTR.' : `Só quem é da ${regionLabel(d.region).split(' · ')[0]} avalia este CRTR.`;
  const linhas = COUNCIL_META.map((m) => {
    const t = d && d.topics[m[0]], meu = d && d.mine[m[0]];
    const bts = d && d.pode ? [1, 2, 3, 4, 5].map((v) => `<button type="button" class="cvb${meu === v ? ' on' : ''}" data-action="cv-rate" data-id="${id}" data-t="${m[0]}" data-v="${v}" aria-pressed="${meu === v}" aria-label="${m[1]}: ${v}, ${WORDS[v - 1]}">${v}</button>`).join('')
      : `<small class="cvw ${t && t.visible ? scoreCls(t.avg) : ''}">${t && t.visible ? wordOf(t.avg) : '—'}</small>`;
    const pct = t && t.visible && t.pct != null ? `<em class="cvp">${t.pct}% bom ou ótimo</em><i class="cvbar"><i style="width:${t.pct}%"></i></i>` : `<em class="cvp cvp0">poucas respostas</em>`;
    return `<div class="cvr"><span>${m[1]}${d ? pct : ''}</span><div class="cvbs">${bts}</div></div>`;
  }).join('');
  const nota = !d ? 'Carregando a nota…' : d.geral != null ? `Nota ${nota1(d.geral)} de 5 · ${wordOf(d.geral)} · ${d.raters} ${d.raters === 1 ? 'avaliação' : 'avaliações'}` : 'Ainda sem nota: cada assunto aparece com 3 respostas';
  return `<div class="cvote${st}" data-cv="${id}" role="group" aria-label="Avalie o ${esc(nome)}"><b class="cvh">Avalie o ${esc(nome)}</b><div class="cvs">${nota}</div>${d && d.pode ? '<div class="cvleg"><span>1 = Péssimo</span><span>5 = Ótimo</span></div>' : ''}${linhas}<div class="cvf">${quem || 'Anônimo: ninguém vê a sua nota.'}</div></div>`;
}
async function cvLoad(id) {
  ui.cv = ui.cv || {}; const e = ui.cv[id] || (ui.cv[id] = { d: null });
  if (e.busy) return; e.busy = true;
  try { e.d = await Store.council(id); } catch { e.d = e.d || { id, region: id === 'conter' ? null : Number(String(id).slice(5)), raters: 0, geral: null, topics: {}, mine: {}, pode: false }; }
  e.busy = false; cvPinta(id);
}
/* troca só os quadros na tela (sem redesenhar o feed nem o status aberto) */
function cvPinta(id) {
  for (const el of document.querySelectorAll(`.cvote[data-cv="${id}"]`)) { const w = document.createElement('div'); w.innerHTML = cvoteHtml(id, el.classList.contains('st') ? ' st' : ''); el.replaceWith(w.firstElementChild); }
}
const cvPost = (p) => { const m = NOTA_RE.exec(p.text || ''); return m ? cvoteHtml(m[1]) : ''; };
const semNotaLink = (t) => String(t || '').replace(NOTA_RE, '').replace(/\n{3,}/g, '\n\n').trim();
async function openCouncilShare(id) {
  const c = (ui.councils || []).find((x) => x.id === id); if (!c) return;
  const url = `${SITE}/?go=nota:${id}`;
  ui.shareOut = { id, url, alt: `Imagem com a nota do ${councilName(c)} para compartilhar`, outro: 'da nota', arq: 'unirad-nota-conselho.png', st: true, nota: id,
    feed: `Como você avalia o ${councilName(c)}? Vote aqui, é anônimo.\n${url}`,
    wa: c.geral != null ? `Como a categoria avalia o ${councilName(c)}: nota ${nota1(c.geral)} de 5 (${wordOf(c.geral)}). Avalie você também, é anônimo: ${url}` : '' };
  soCopy(ui.shareOut); openOver('shareout');
  const s = ui.shareOut;
  try {
    if (c.geral == null) throw new Error('A nota aparece depois de 3 respostas em cada assunto.');
    const blob = await councilImage(c, document.documentElement.dataset.theme === 'dark');
    if (!blob) throw new Error('Não deu para gerar a imagem neste aparelho.');
    s.blob = blob; s.file = new File([blob], 'unirad-nota-conselho.png', { type: 'image/png' });
    s.src = URL.createObjectURL(blob);
    try { s.canFiles = !!(navigator.canShare && navigator.canShare({ files: [s.file] })); } catch { s.canFiles = false; }
  } catch (e) { s.err = e.message || 'Não deu para compartilhar agora.'; }
  if (ui.shareOut === s && ui.modal === 'shareout') render();
}
function modalCouncil() {
  const c = (ui.councils || []).find((x) => x.id === ui.councilSel);
  if (!c) return psheet('Conselho', loadingBox);
  return psheet(councilName(c), `<div class="prow2"><span class="sgl big av${c.id === 'conter' ? 0 : 2}">${c.id === 'conter' ? 'CT' : 'CR'}</span>${ring(c.geral, 58)}</div>
    <h3 class="ptitle">${esc(councilName(c))}</h3><div class="muted small">${councilSub(c)} · ${c.raters} ${c.raters === 1 ? 'avaliação' : 'avaliações'}</div>
    <div class="row gap8" style="margin:12px 0"><button class="btn gold" style="flex:1" data-action="rate-council" data-id="${c.id}">Avaliar</button><button class="btn out" style="flex:1" data-action="open-demands">Cobranças</button></div>
    ${c.geral != null && Store.mode === 'api' ? `<button class="btn out cshare" data-action="council-share" data-id="${c.id}">${ic('out', 18)} Compartilhar nota</button>` : ''}
    ${alertBoxes(c.topics, COUNCIL_META)}<div class="tps">${COUNCIL_META.map((m) => topicBar(m, c.topics[m[0]])).join('')}</div>
    ${c.geral == null ? '<p class="muted small">Cada assunto só aparece depois de 3 respostas, para proteger quem avalia.</p>' : ''}`);
}
function modalDemands() {
  const list = ui.demands;
  const lbl = (d) => (d.body === 'conter' ? 'Para o CONTER' : 'Para o seu CRTR');
  return sheet('Cobranças ao conselho', `<p class="muted small">Cobre o órgão, nunca uma pessoa. Quanto mais colegas apoiam, mais forte fica o pedido. Ninguém vê quem apoiou.</p>
    <button class="btn gold" data-action="new-demand" style="margin-bottom:10px">Fazer uma cobrança</button>
    ${!list ? loadingBox : list.map((d) => `<div class="dcard"><div class="muted small">${lbl(d)} · ${ago(d.t)}</div><p>${esc(d.text)}</p><div class="row between"><span><b>${d.n}</b> ${d.n === 1 ? 'colega apoia' : 'colegas apoiam'}</span><span>${d.mine ? `<button class="linkbtn" data-action="del-demand" data-id="${d.id}">Apagar</button>` : ''}<button class="chip2 ${d.sup ? 'on' : ''}" data-action="support-demand" data-id="${d.id}">${d.sup ? 'Você apoia' : 'Eu também'}</button></span></div></div>`).join('') || '<p class="muted small">Nenhuma cobrança ainda. Seja o primeiro.</p>'}`);
}
function modalDemandNew() {
  const dn = ui.dnew || { body: 'crtr', text: '' };
  return sheet('Fazer uma cobrança', `<div class="muted small">Cobrar quem?</div>
    <div class="chips" role="group" aria-label="Destino"><button type="button" class="chip2 ${dn.body === 'crtr' ? 'on' : ''}" data-action="dbody" data-v="crtr">Meu CRTR</button><button type="button" class="chip2 ${dn.body === 'conter' ? 'on' : ''}" data-action="dbody" data-v="conter">CONTER</button></div>
    <label>O que você quer cobrar?<textarea id="dtext" rows="4" maxlength="200" placeholder="Ex.: Fiscalizar empresas que obrigam o profissional a virar sócio">${esc(dn.text)}</textarea></label>
    <p class="muted small">Cobre o órgão. Não cite pessoas pelo nome nem coloque links. É anônimo.</p>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" data-action="send-demand">Publicar cobrança</button></div>`);
}
async function openPlace(id, pt) { ui.place = null; ui.ptab = pt === 'atrasos' ? 'atrasos' : 'resumo'; openOver('place'); ui.place = await Store.place(id); if (ui.modal === 'place') render(); }
async function refreshLists() {
  try { const sc = scopeOf(ui.view === 'seguindo' ? 'mine' : ui.view); const [a, b] = await Promise.all([Store.places(sc), Store.companies()]); ui.places = a.places; ui.companies = b.companies; } catch { /* ignorado */ }
}
function buildSteps(rt) {
  const co = rt.employer === 'company', pay = (co ? COM : PAYM).map((m) => ({ m, target: co ? 'company' : 'direct' }));
  return [...pay, ...LOCM.map((m) => ({ m, target: 'place' }))];
}
async function finishRate() {
  if (ui.rt.council) { const cid = ui.rt.council; (ui.stk || []).pop(); popSilently(); ui.rt = null; try { ui.councils = (await Store.councils()).councils; } catch { /* ignorado */ } ui.councilSel = cid; ui.modal = 'council'; render(); toast('Avaliação salva. Obrigado!'); return; }
  const id = ui.rt.placeId, prop = id; if (ui.rt.fromPlace) { (ui.stk || []).pop(); popSilently(); } ui.rt = null;
  await atrProprio(prop);
  await refreshLists();
  ui.place = await Store.place(id); ui.ptab = 'resumo'; ui.modal = 'place'; render(); toast('Avaliação salva. Obrigado!');
}

const SM = 1621; /* salário mínimo 2026 (Decreto 12.797/2025) */
function calcResult(sal, h) {
  if (!(sal > 0) || !(h > 0)) return '<p class="muted small center">Digite seu salário e sua carga semanal.</p>';
  const brl = (n) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const hora = sal / (h * 4.345), base = 545 * 2 * 1.4, hoje = SM * 2 * 1.4;
  const cmp = (v, nome, nota) => `<div class="cres ${sal < v ? 'bad' : 'good'}"><b>${sal < v ? brl(v - sal) + ' abaixo' : 'Na referência ou acima'}</b><span>${nome}: ${brl(v)}. ${nota}</span></div>`;
  const jor = h > 24 ? `<div class="cres bad"><b>Jornada acima do limite</b><span>A lei fala em 24 h por semana. Você faz cerca de ${Number(h.toFixed(1)).toLocaleString('pt-BR')} h: ${Number((h - 24).toFixed(1)).toLocaleString('pt-BR')} h a mais.</span></div>` : '<div class="cres good"><b>Jornada dentro do limite</b><span>Até 24 h por semana, como a lei prevê.</span></div>';
  return `<div class="chora"><span>Sua hora vale</span><b>${brl(hora)}</b></div>
    ${cmp(base, 'Piso pela decisão do STF', '2 salários mínimos de 2011 (R$ 545) + 40% de insalubridade.')}
    ${cmp(hoje, 'Se usasse o mínimo de hoje', '2 × R$ 1.621 + 40%. Isso é discutido na justiça, não é regra.')}${jor}
    <p class="muted small">Lei 7.394/85 e ADPF 151 do STF. Convenção coletiva ou lei do seu estado pode fixar valor maior. Confirme com o sindicato ou o CRTR.</p>`;
}
const brMask = (d) => { d = String(d).replace(/\D/g, '').replace(/^0+/, '').slice(0, 9); return d ? (Number(d) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''; };
const brNum = (d) => Number(String(d).replace(/\D/g, '') || 0) / 100;
function calcOutHtml() {
  const c = ui.calc;
  if (c.mode === 'plantao') {
    const n = Number(c.n) || 0, v = brNum(c.v), dur = Number(c.dur) || 12;
    if (!n || !v) return '<p class="muted small center">Digite quantos plantões você faz e quanto recebe por plantão.</p>';
    const tot = n * v, hs = (n * dur) / 4.345;
    return `<div class="cres plain"><b>${n} ${n === 1 ? 'plantão' : 'plantões'} de ${dur} h = ${(n * dur).toLocaleString('pt-BR')} h por mês</b><span>Total no mês: R$ ${tot.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · cerca de ${hs.toFixed(1).replace('.', ',')} h por semana</span></div>${calcResult(tot, hs)}`;
  }
  return calcResult(brNum(c.sal), Number(c.h));
}
function modalCalc() {
  const c = ui.calc || (ui.calc = { mode: 'fixo', sal: '', h: '', n: '', v: '', dur: 12, esc: '' });
  const tabs = `<div class="utabs">${[['fixo', 'Salário fixo'], ['plantao', 'Por plantão']].map(([k, l]) => `<button class="${c.mode === k ? 'on' : ''}" data-action="calc-mode" data-v="${k}">${l}</button>`).join('')}</div>`;
  const form = c.mode === 'plantao'
    ? `<div class="muted small" style="margin:2px 0 6px">Qual é a sua escala? (horas de trabalho por horas de folga)</div><div class="chips" id="calcEsc">${['12x36', '12x48', '24x48', '24x72', 'outra'].map((k) => `<button type="button" class="chip2 ${c.esc === k ? 'on' : ''}" data-action="calc-esc" data-v="${k}">${k === 'outra' ? 'Outra' : k.replace('x', ' por ')}</button>`).join('')}</div>
       <p class="muted small" style="margin:6px 0 0">${c.esc && c.esc !== 'outra' ? `Escala ${c.esc.replace('x', ' h de trabalho e ')} h de folga: dá cerca de ${c.n} plantões em 30 dias. Ajuste se o seu mês for diferente.` : 'Escolha a escala ou preencha abaixo.'}</p>
       <label>Quantos plantões por mês<input id="calcN" inputmode="numeric" maxlength="2" placeholder="Ex.: 10" value="${esc(c.n)}" autocomplete="off"></label>
       <label>Valor de cada plantão<input id="calcV" class="money" inputmode="numeric" placeholder="R$ 0,00" value="${c.v ? 'R$ ' + brMask(c.v) : ''}" autocomplete="off"></label>
       <div class="muted small" style="margin:4px 0 6px">Duração do plantão</div><div class="chips" id="calcDur">${[6, 12, 24].map((d) => `<button type="button" class="chip2 ${Number(c.dur) === d ? 'on' : ''}" data-action="calc-dur" data-v="${d}">${d} h</button>`).join('')}</div>`
    : `<label>Seu salário por mês<input id="calcSal" class="money" inputmode="numeric" placeholder="R$ 0,00" value="${c.sal ? 'R$ ' + brMask(c.sal) : ''}" autocomplete="off"></label>
       <label>Horas por semana<input id="calcH" inputmode="numeric" maxlength="2" placeholder="Ex.: 24" value="${esc(c.h)}" autocomplete="off"></label>`;
  return sheet('Calculadora do piso', `<p class="muted small">Veja se o que você recebe bate com a lei.</p>${tabs}${form}
    <div id="calcOut">${calcOutHtml()}</div>
    <a class="btn wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent('Faça a conta do seu piso no UniRad: ' + SITE)}">${ic('share', 18)} Chamar colegas no WhatsApp</a>`);
}
/* Aba Direitos (dez/2026): conteúdo do guia "CRTR, CONTER e as Leis da Radiologia" (pesquisa de 9–10/12/2026).
   Regras editoriais (seção 13 do guia): sem piso nacional único, sem "piso 2026", projetos de lei marcados
   "em tramitação, ainda não é lei", férias por regime, sem somar insalubridade + periculosidade, PJ sem
   "sempre legal/ilegal", sem nomes de dirigentes nem de empregadores. O que o guia marca como PENDENTE
   aparece como "em verificação". A UniRad não recebe denúncia nem dado pessoal: só aponta os canais oficiais. */
const DR_DATA = '10/12/2026';
const DRL = {
  lei: ['Lei 7.394/1985 (Planalto)', 'https://www.planalto.gov.br/ccivil_03/leis/l7394.htm'],
  dec: ['Decreto 92.790/1986 (texto no CRTR-PR)', 'https://crtrpr.org.br/dec-92-7901986/'],
  faq: ['Perguntas frequentes (CRTR Ceará)', 'https://crtrceara.gov.br/perguntas-frequentes/'],
  res14: ['Resolução CONTER 14/2017 (DOU)', 'https://www.in.gov.br/materia/-/asset_publisher/Kujrw0TZC2Mb/content/id/1774733/do1-2018-01-12-resolucao-n-14-de-27-de-dezembro-de-2017-1774729'],
  clt: ['CLT (Planalto)', 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm'],
  crtr19: ['CRTR 19ª Região (AM/RR)', 'https://crtr19.gov.br/'],
  crtr14: ['CRTR 14ª Região', 'https://www.crtr14.gov.br/'],
  l1234: ['Lei 1.234/1950 (Planalto)', 'https://portaldalegislacao.presidencia.gov.br/ccivil_03/leis/1950-1969/l1234.htm'],
  cart: ['Cartilha dos Profissionais 2026 (CONTER)', 'https://conter.gov.br/wp-content/uploads/2026/07/Cartilha-dos-Profissionais.pdf'],
  reg: ['Regimentos do CONTER', 'https://conter.gov.br/regimentos/'],
  pls: ['Projetos de lei (CONTER)', 'https://conter.gov.br/projetosdelei'],
  conter: ['Site do CONTER', 'https://conter.gov.br/'],
  mpt: ['Ministério Público do Trabalho', 'https://mpt.mp.br/'],
  mte: ['Ministério do Trabalho e Emprego', 'https://www.gov.br/trabalho-e-emprego/pt-br'],
  decpl: ['Decreto 92.790/1986 (Planalto)', 'https://www.planalto.gov.br/ccivil_03/decreto/d92790.htm']
};
const DR_REGIAO = 'Isso depende da sua região, confira sua convenção.';
const DR_TRAM = 'Em tramitação, ainda não é lei';
/* cada direito: t título, s linha curta, o "o que é", v "o que vale para você", r depende da região, p em verificação, f fontes */
const DIREITOS = [
  { id: 'registro', t: 'Registro no CRTR', s: 'Sem registro, não pode trabalhar.',
    o: 'A inscrição no CRTR da região onde você trabalha é obrigatória para auxiliar, técnico e tecnólogo em radiologia. Protocolo não autoriza: trabalhar só com o protocolo é exercício ilegal.',
    v: ['Recém-formado: existe registro provisório de 180 dias, prorrogável por igual período, com a declaração de conclusão e o histórico.', 'O CRTR tem 45 dias para decidir o pedido. Se negar, você pode recorrer ao CONTER em até 30 dias.', 'Mudou de estado? Precisa de transferência ou inscrição secundária. Trabalho eventual de até 90 dias por ano em outra região dispensa a secundária, mas ficar mais de 30 dias deve ser comunicado ao CRTR.', 'Em Manaus, o registro é no CRTR da 19ª Região (AM/RR).'],
    f: ['dec', 'res14', 'faq', 'crtr19'] },
  { id: 'jornada', t: 'Jornada de 24 horas por semana', s: 'O direito mais firme da categoria.',
    o: 'A Lei 7.394/1985, no art. 14, fixa a jornada de 24 horas semanais. Os CRTRs e a Justiça reafirmam essa regra.',
    v: ['Como as 24 horas se dividem na semana (horas por dia, plantões) é definido pela convenção coletiva e pelo seu contrato.'],
    r: 1, f: ['lei'] },
  { id: 'horaextra', t: 'Hora extra', s: 'Passou da jornada, é extra.',
    o: 'A CLT (art. 59) limita a hora extra, em regra, a 2 horas por dia. O percentual do adicional e o divisor usado para calcular a hora vêm da convenção coletiva.',
    v: ['Anote seus horários e guarde a escala: é a sua prova.', 'Não existe percentual nem divisor nacional único para a radiologia.'],
    r: 1, f: ['clt'] },
  { id: 'salario', t: 'Salário até o 5º dia útil', s: 'Atrasou, é infração trabalhista.',
    o: 'Pela CLT (art. 459, §1º), o salário de quem é CLT deve ser pago até o 5º dia útil do mês seguinte ao trabalhado.',
    v: ['Atraso é infração trabalhista, como lembrou o CRTR da 19ª Região em novembro de 2026.', 'Quem cobra salário não é o CRTR: é o sindicato, o MTE, o MPT e a Justiça do Trabalho. Veja “Onde denunciar”.'],
    f: ['clt', 'crtr19'] },
  { id: 'adicionais', t: 'Adicional de 40% e outros adicionais', s: 'Risco de vida e insalubridade: 40%.',
    o: 'A Lei 7.394/1985 (art. 16) e a Súmula 358 do TST garantem 40% de adicional de risco de vida e insalubridade. A base sobre a qual os 40% incidem é discutida na Justiça desde a ADPF 151 do STF (liminar de 2011).',
    v: ['Confira no contracheque se os 40% aparecem.', 'Para a atividade própria da categoria, o TST entende que não precisa de perícia: vale a lei especial.', 'Insalubridade e periculosidade (30%) não se somam: você fica com o mais favorável (CLT, art. 193, §2º).', 'Adicional noturno: 20% das 22h às 5h, com hora noturna de 52min30s (CLT, art. 73). A convenção pode prever mais.', 'Adicionais entram no cálculo de férias + 1/3, 13º, FGTS e INSS.'],
    r: 1, f: ['lei', 'clt'] },
  { id: 'piso', t: 'Piso salarial', s: 'Não existe um valor único para o Brasil.',
    o: 'A lei de 1985 ligava o piso ao salário mínimo, mas o STF (ADPF 151, liminar de 2011) proibiu essa ligação. A base ficou congelada no valor de 2011 até que uma lei federal, uma convenção coletiva ou uma lei estadual fixe outra.',
    v: ['Vale o piso da convenção coletiva (CCT/ACT) da sua região, dentro da vigência dela.', 'Onde não há convenção nem lei estadual, as fontes divergem. Leitura 1: o CRTR da 14ª Região corrige a base de 2011 pelo IPCA todo ano, como referência orientativa só para quem não tem convenção nem lei estadual. Leitura 2: o TRT-7, em decisão de 2026, entendeu que a base continua congelada no valor de 2011 e só convenção ou lei atualiza.', 'Atenção: em algumas convenções o piso já inclui os 40%; em outras, os 40% são pagos por cima do piso.', 'No seu caso, confirme com o sindicato ou com um advogado trabalhista.'],
    p: 'Convenção coletiva da radiologia no Amazonas: em verificação.', r: 1, f: ['lei', 'crtr14'] },
  { id: 'ferias', t: 'Férias', s: 'Depende do seu regime.',
    o: 'A lei da radiologia não traz regra própria de férias: esse trecho foi vetado em 1985. Por isso, verifique seu regime (CLT, servidor federal ou CCT).',
    v: ['CLT: 30 dias a cada 12 meses trabalhados, com 1/3 a mais, salvo regra da convenção.', 'Servidor da União ou de autarquia que opera raios X: a Lei 1.234/1950 prevê 20 dias por semestre.', 'Convenção coletiva: pode trazer regra própria.'],
    p: 'Celetista de hospital público ou autarquia: em verificação.', r: 1, f: ['l1234', 'clt'] },
  { id: 'saude', t: 'Saúde e segurança', s: 'Dosímetro, EPI e proteção radiológica.',
    o: 'Você tem direito a condições seguras de trabalho: dosímetro, EPI e controle da radiação. O serviço deve ter um SATR (Supervisor das Aplicações das Técnicas Radiológicas), que acompanha procedimentos, treinamento, uso de dosímetros e escala.',
    v: ['O SATR (Resolução CONTER 11/2011) não é o mesmo que o SPR, o Supervisor de Proteção Radiológica, que segue as normas da CNEN.', 'Faltou dosímetro, laudo radiométrico ou EPI? Veja “Onde denunciar”.'],
    f: ['cart'] },
  { id: 'participacao', t: 'Participação no conselho', s: 'Votar, ser votado e recorrer.',
    o: 'Todo profissional com registro regular pode votar e ser votado nas eleições do CRTR e do CONTER. O cargo de conselheiro é honorífico, sem salário.',
    v: ['Você pode recorrer ao CONTER contra a negativa de registro e contra sanções.', 'O calendário das eleições 2026–2030 foi suspenso em 09/10/2026. Confira a situação atual no site do CONTER.'],
    p: 'Duração do mandato e atribuições do presidente: em verificação (Regimento Interno do CONTER, Res. 14/2025).', f: ['cart', 'reg'] },
  { id: 'projetos', t: 'Projetos de lei', s: 'Ainda não mudaram nada.',
    o: 'Projeto de lei só muda algum direito depois de aprovado e sancionado. Até lá, vale a lei atual.',
    v: [`PL 5631/2026 (Senado). ${DR_TRAM}. Atualiza a Lei 7.394: atribuições de técnico e tecnólogo, estágio obrigatório e jornada de 24h para quem trabalha exposto à radiação ionizante. Não cria piso novo.`, `PL 2456/2025 (Câmara). ${DR_TRAM}. Trata de piso nacional para técnicos em radiologia. O valor que circula nas redes sociais não foi confirmado no texto oficial.`],
    p: 'Andamento atual dos projetos: em verificação.', f: ['pls'] }
];
const DR_DIA = [
  { t: 'Meu salário atrasou', b: ['Passou do 5º dia útil, é infração trabalhista (CLT, art. 459).', 'Guarde contracheques, extratos e mensagens com você. Não poste nem envie esses documentos aqui.', 'Para fiscalizar: MTE. Para receber o que é devido: sindicato ou advogado, com reclamação na Justiça do Trabalho.', 'O CRTR 19 fez visita sobre atrasos em novembro de 2026, mas ele mesmo avisa: a cobrança de valores segue as vias trabalhistas.'] },
  { t: 'Faço mais de 24 horas por semana', b: ['A lei fixa 24 horas semanais. O que passar disso precisa estar de acordo com a convenção e ser pago como hora extra.', DR_REGIAO, 'Anote os horários. Jornada excessiva pode ser denunciada ao MPT e ao MTE.'] },
  { t: 'Me contrataram como PJ', b: ['PJ não é sempre legal nem sempre ilegal: depende da realidade do trabalho.', 'A Justiça olha sinais como: só você pode fazer o serviço, ordens e escala impostas, um único tomador, uniforme e ponto da empresa, integração total à rotina.', 'Já houve casos com vínculo reconhecido e casos em que o STF cassou esse reconhecimento. Para o seu caso, procure sindicato ou advogado.', 'Como PJ, o registro no CRTR continua obrigatório. A empresa prestadora de radiologia também precisa de registro.'] },
  { t: 'Como funciona o plantão', b: ['Escala é definida pela convenção coletiva e pelo contrato, não por uma tabela nacional.', 'Plantão noturno tem adicional noturno (no mínimo 20% pela CLT; a convenção pode prever mais).', DR_REGIAO] }
];
/* "Onde denunciar" (seção 11 do guia): cada problema com o seu canal oficial; só links, nada é enviado à UniRad */
const DR_DEN = [
  { p: 'Exercício ilegal, profissional sem registro, estágio irregular, ética', c: 'CRTR da sua região', n: 'Em Manaus: CRTR da 19ª Região (AM/RR). Denúncia de exercício ilegal pode ser anônima; denúncia ética exige identificação.', l: ['crtr19', 'conter'] },
  { p: 'Irregularidade do próprio CRTR', c: 'CONTER', n: 'Pelo site do CONTER.', l: ['conter'] },
  { p: 'Falta de dosímetro, de laudo radiométrico, higiene ou segurança', c: 'Vigilância Sanitária', n: 'Do seu município ou estado.', e: 'Link da Vigilância Sanitária de Manaus: em verificação.' },
  { p: 'Falta de EPI, jornada excessiva, assédio, violações trabalhistas', c: 'MPT', n: 'Plataforma de denúncias do MPT.', l: ['mpt'] },
  { p: 'Falta de contrato, salário pago irregular, jornada abusiva', c: 'MTE', n: 'Pelo site do MTE.', e: 'Telefone 158: em verificação.', l: ['mte'] },
  { p: 'Salário, horas extras, convenção não cumprida', c: 'Sindicato da categoria', n: 'O sindicato da sua região intermedia com MTE, CRTR, CONTER e MPT.' },
  { p: 'Cobrança de valores (salário atrasado, verbas rescisórias)', c: 'Justiça do Trabalho', n: 'Reclamação trabalhista, com sindicato ou advogado.' }
];
const DR_AVISO = 'conteúdo informativo, com base em pesquisa realizada em 9–10 de dezembro de 2026. Não substitui a lei, a CCT/ACT, o contrato ou a orientação do sindicato, do CRTR ou de advogado. Valores de piso são sempre apresentados com abrangência, vigência e fonte; projetos de lei estão marcados como “em tramitação — ainda não é lei”.';
/* "Conselhos: quem faz o quê" (dez/2026): só informativo, fixo no app (0 leituras do D1). Conferido no texto do Planalto
   em 15/12/2026: Lei 7.394/1985, art. 12; Decreto 92.790/1986, arts. 12 a 24, com a redação do Decreto 9.531/2018.
   As funções de cada cargo da diretoria e a dupla assinatura não estão no decreto: aparecem como "em verificação".
   Sem nomes de pessoas, sem valores, sem opinião. */
const DR_CONS_DATA = '15/12/2026';
const DR_CONS = [
  { h: 'Como funciona', b: ['A profissão é regulada pela Lei 7.394/1985 e pelo Decreto 92.790/1986.', 'O sistema tem um Conselho Nacional, o CONTER, com sede em Brasília, e Conselhos Regionais, os CRTRs, cada um na sua região. Uma região pode abranger mais de um estado.'] },
  { h: 'O que o CONTER faz', b: ['Orienta, disciplina e fiscaliza o exercício da profissão no país, coordenando a fiscalização dos CRTRs.', 'Edita as normas e o código de ética.', 'Julga recursos contra decisões dos CRTRs, como registro negado, punição por ética e assuntos de eleição.', 'Orienta e supervisiona os CRTRs: aprova o regimento de cada um e analisa a prestação de contas anual.'] },
  { h: 'O que cada CRTR faz', b: ['Registra os profissionais da região e emite a carteira profissional.', 'Fiscaliza o exercício da profissão na região.', 'Apura denúncias de ética e aplica as penalidades previstas.', 'Cobra anuidades e taxas.'] },
  { h: 'Quem é quem', b: ['Conselheiros: são eleitos pelos profissionais registrados. Juntos formam o plenário, que decide.', 'Diretoria: presidente, secretário e tesoureiro, escolhidos entre os conselheiros.'],
    p: 'Em verificação: o que cada cargo faz (o presidente representa o conselho, convoca e preside o plenário; o secretário cuida das atas e documentos; o tesoureiro cuida das finanças e da prestação de contas) e a exigência de dupla assinatura nas movimentações financeiras. O decreto não detalha isso: depende do regimento de cada conselho.' },
  { h: 'De onde vem o dinheiro', b: ['Anuidades, taxas (como a de inscrição e a da carteira) e multas.', 'Pelo decreto, 1/3 das anuidades, da taxa da carteira e das multas vai para o CONTER, e 2/3 ficam com o CRTR.'],
    p: 'A regra pode ter mudado por lei ou norma mais nova: em verificação.' },
  { h: 'Onde conferir', b: ['No site do CONTER e no site do CRTR da sua região: procure a prestação de contas, as atas e as resoluções.', 'No site do CONTER você encontra o CRTR da sua região.'] }
];
const DR_CONS_AVISO = 'Cada CRTR tem regimento próprio e as normas mudam com o tempo. Este texto é informativo e não é orientação jurídica. Confira sempre nos sites oficiais.';
const drLink = (k, cls = 'drlk') => { const [t, u] = DRL[k]; return `<a class="${cls}" target="_blank" rel="noopener noreferrer" href="${u}">${esc(t)} ${ic('link', 14)}</a>`; };
const drPend = (t) => `<p class="drpend">${ic('eye', 14)} ${esc(t)}</p>`;
function modalConselhos() {
  return sheet('Conselhos: quem faz o quê', `<div class="drbody drcons">${DR_CONS.map((x) => `<h5>${esc(x.h)}</h5><ul>${x.b.map((y) => `<li>${esc(y)}</li>`).join('')}</ul>${x.p ? drPend(x.p) : ''}`).join('')}
    <div class="drsrc"><span>Fonte:</span>${['lei', 'decpl', 'conter'].map((k) => drLink(k)).join('')}<small>Verificado em ${DR_CONS_DATA}</small></div>
    <p class="draviso" role="note"><b>Aviso:</b> ${esc(DR_CONS_AVISO)}</p></div>`);
}
function drCard(d) {
  return `<details class="drcard" id="dr-${d.id}"><summary><span><b>${esc(d.t)}</b><small>${esc(d.s)}</small></span>${ic('chev', 18)}</summary><div class="drbody">
    <h5>O que é</h5><p>${esc(d.o)}</p>
    <h5>O que vale para você</h5><ul>${d.v.map((x) => `<li>${esc(x).replace(esc(DR_TRAM), `<span class="drtram">${esc(DR_TRAM)}</span>`)}</li>`).join('')}</ul>
    ${d.r ? `<p class="drreg">${ic('pin', 14)} ${esc(DR_REGIAO)}</p>` : ''}${d.p ? drPend(d.p) : ''}
    <div class="drsrc"><span>Fonte:</span>${d.f.map((k) => drLink(k)).join('')}<small>Verificado em ${DR_DATA}</small></div></div></details>`;
}
/* Bloco "Na sua região" (aba Direitos): dados em regioes.json (raiz do repo), editável pelo lápis do GitHub; 0 leituras do D1.
   Cada pessoa vê só a região do perfil; sem região, uma lista que não salva nada. Nunca mostra valor de piso (R$).
   Convenção com data final já passada aparece sozinha como "Vigência encerrada, nova em verificação". */
const NR_MED = 'https://www3.mte.gov.br/sistemas/mediador/';
/* onde: de onde veio a conferência (ex.: "no Mediador (MTE)"), campo opcional conferido_onde em regioes.json */
const NR_RODAPE = (d, onde) => `Informação orientativa, conferida ${onde ? `${onde} ` : ''}em ${d}. Confirme com seu sindicato ou CRTR. Não é orientação jurídica.`;
const nrDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
/* nenhum valor (R$), nenhum percentual e nenhum "piso 2026" no bloco: texto com isso não aparece */
const nrSafe = (t) => (/R\$|%|\d+[.,]\d{2}\b|piso\s*20\d\d/i.test(String(t || '')) ? '' : String(t || ''));
const NR_VER = 'em verificação';
function nrStatus(l) {
  const fim = nrDate(l.vigencia_fim), hoje = new Date().toLocaleDateString('sv');
  if (l.situacao === 'em verificação' || (!l.convencao && l.situacao !== 'sem sindicato')) return ['ver', 'Em verificação'];
  if (l.situacao === 'encerrada' || (l.vigencia_fim && l.vigencia_fim < hoje)) return ['enc', fim ? `Vigência encerrada em ${fim}, nova em verificação` : 'Vigência encerrada, nova em verificação'];
  if (l.situacao === 'vigente') return ['ok', 'Vigente'];
  return ['ver', 'Em verificação'];
}
/* registro só aparece em convenção confirmada: "em verificação" esconde o número (fica no regioes.json) */
const nrReg = (l) => (l.registro && nrStatus(l)[0] !== 'ver' ? l.registro : '');
function nrConv(l) {
  if (!l.convencao) return `<div class="nrconv"><span class="nrlab">Convenção coletiva</span><p class="nrver">${ic('eye', 14)} Em verificação</p></div>`;
  const [k, t] = nrStatus(l), ini = nrDate(l.vigencia_inicio), fim = nrDate(l.vigencia_fim);
  return `<div class="nrconv"><span class="nrlab">Convenção coletiva</span><b>${esc(nrSafe(l.convencao))}</b>
    <span class="nrst ${k}">${esc(t)}</span>
    <p class="nrmeta">Vigência: ${ini && fim ? `${ini} a ${fim}` : fim ? `até ${fim}` : NR_VER}</p>
    <p class="nrmeta">Registro no Mediador: ${nrReg(l) ? `<b class="nrreg">${esc(nrReg(l))}</b>` : NR_VER}</p>
    ${nrSafe(l.para_quem) ? `<p class="nrmeta">Para quem: ${esc(nrSafe(l.para_quem))}</p>` : ''}${nrSafe(l.onde_vale) ? `<p class="nrmeta">Onde vale: ${esc(nrSafe(l.onde_vale))}</p>` : ''}</div>`;
}
function nrEstado(uf, ls) {
  const sind = [...new Set(ls.map((l) => nrSafe(l.sindicato)).filter(Boolean))];
  const semSind = ls.some((l) => l.situacao === 'sem sindicato');
  const notas = [...new Set(ls.map((l) => nrSafe(l.nota)).filter(Boolean))];
  return `<div class="nruf">${uf ? `<span class="nrufn">${esc(uf)}</span>` : ''}
    <div class="nrrow"><span class="nrlab">Sindicato da categoria</span>${semSind ? '' : sind.length ? sind.map((x) => `<b>${esc(x)}</b>`).join('') : `<p class="nrver">${ic('eye', 14)} Em verificação</p>`}</div>
    ${notas.map((n) => `<p class="nrnota">${esc(n)}</p>`).join('')}
    ${semSind ? '' : (ls.some((l) => l.convencao) ? ls.filter((l) => l.convencao) : [ls[0] || {}]).map(nrConv).join('')}</div>`;
}
function nrBlock() {
  if (!ui.nr) setTimeout(nrLoad, 0); /* aba aberta direto (link, volta ao app): busca os dados também */
  const st = ui.nr || {};
  const head = '<h3 class="usec" id="dr-regiao">Na sua região</h3>';
  const reg = Number(ui.user && ui.user.region) || Number(ui.nrPick) || 0;
  if (st.status === 'err') return `${head}<div class="nrcard nrmsg"><p>Não foi possível carregar os dados da sua região agora.</p><button class="btn out small" data-action="nr-retry">Tentar de novo</button></div>`;
  if (st.status !== 'ok') return `${head}<div class="nrcard nrmsg" aria-busy="true"><span class="nrsk"></span><span class="nrsk s"></span><span class="nrsk"></span><p class="muted small">Carregando os dados da sua região…</p></div>`;
  const d = st.data;
  if (!reg || reg < 1 || reg > 19) {
    return `${head}<div class="nrcard"><p>Escolha sua região do CRTR para ver o sindicato e a convenção. <b>Nada é salvo no seu perfil.</b></p>
      <label class="nrpick"><span>Região do CRTR</span><select data-action="nr-pick" aria-label="Região do CRTR"><option value="">Escolha a região</option>${d.regioes.map((r) => `<option value="${r.regiao}">${r.regiao}ª Região · ${esc(r.estados)}</option>`).join('')}</select></label></div>`;
  }
  const r = d.regioes.find((x) => x.regiao === reg) || { regiao: reg, estados: '', sede: '' };
  const ls = d.linhas.filter((l) => l.regiao === reg);
  const ufs = [...new Set(ls.map((l) => l.estado))];
  const ult = ls.slice().sort((x, y) => String(x.conferido_em).localeCompare(String(y.conferido_em))).pop() || {};
  const conf = nrDate(ult.conferido_em || d.conferido_em), onde = nrSafe(ult.conferido_onde);
  const regs = ls.filter((l) => nrReg(l));
  return `${head}<div class="nrcard">
    <div class="nrtop"><span class="nrnum">${reg}ª Região</span><div><b>${esc(r.estados)}</b><small>CRTR ${reg} · sede em ${esc(r.sede || NR_VER)}</small></div></div>
    ${r.crtr_nota ? `<p class="nrnota">${esc(nrSafe(r.crtr_nota))}</p>` : ''}
    ${ufs.length ? ufs.map((u) => nrEstado(ufs.length > 1 || r.estados.includes(' e ') ? u : '', ls.filter((l) => l.estado === u))).join('') : nrEstado('', [])}
    <div class="nrmed"><a class="btn out small drbtn" target="_blank" rel="noopener noreferrer" href="${NR_MED}">Consultar no Mediador (MTE) ${ic('link', 14)}</a><small>${regs.length ? `Busque pelo número do registro: ${regs.map((l) => `<b>${esc(nrReg(l))}</b>`).join(', ')}` : 'No Mediador você busca as convenções registradas no Ministério do Trabalho.'}</small></div>
    <span class="nrlab">Canais</span>
    <div class="drlinks">${r.crtr_site ? `<a class="btn out small drbtn" target="_blank" rel="noopener noreferrer" href="${esc(r.crtr_site)}">CRTR ${reg} ${ic('link', 14)}</a>` : `<a class="btn out small drbtn" target="_blank" rel="noopener noreferrer" href="https://conter.gov.br/">Achar o CRTR ${reg} no CONTER ${ic('link', 14)}</a>`}
      <a class="btn out small drbtn" target="_blank" rel="noopener noreferrer" href="https://mpt.mp.br/">MPT ${ic('link', 14)}</a>
      <a class="btn out small drbtn" target="_blank" rel="noopener noreferrer" href="https://www.gov.br/trabalho-e-emprego/pt-br">MTE ${ic('link', 14)}</a></div>
    ${Store.mode === 'api' && ui.user && ui.user.region ? `<button type="button" class="nrtr" data-action="tr-open">Não é a sua região? Trocar</button>` : ''}
    <p class="nrfoot">${esc(NR_RODAPE(conf, onde))}${nrSafe(r.rodape_extra) ? `<br>${esc(nrSafe(r.rodape_extra))}` : ''}</p></div>`;
}
async function nrLoad() {
  if (ui.nr && (ui.nr.status === 'ok' || ui.nr.status === 'loading')) return;
  ui.nr = { status: 'loading' }; if (ui.tab === 'direitos') render();
  try { const r = await fetch('/regioes.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(); const data = await r.json(); ui.nr = { status: 'ok', data }; }
  catch { ui.nr = { status: 'err' }; }
  if (ui.tab === 'direitos') render();
}
function screenRights() {
  return `<main class="pad drpage">${pageHead('Direitos', 'O que a lei diz e o que vale para você, em linguagem de plantão.')}
    <section class="drhero" aria-label="Resumo">
      <b class="drh">Em 1 minuto</b>
      <div class="drnums"><span><b>24h</b><small>jornada por semana</small></span><span><b>40%</b><small>risco de vida e insalubridade</small></span><span><b>Piso</b><small>depende da convenção ou da lei da sua região</small></span></div>
      <p><b>CONTER e CRTR</b> cuidam do registro e fiscalizam o exercício da profissão. <b>Não negociam piso nem cobram salário atrasado:</b> isso é com o sindicato, o MTE, o MPT e a Justiça do Trabalho.</p>
      <p>A <b>jornada é de 24 horas por semana</b> (Lei 7.394/1985) e o <b>adicional de risco de vida e insalubridade é de 40%</b>. <b>Não existe um piso único para o Brasil:</b> vale o da convenção coletiva da sua região.</p>
      <button class="btn gold" data-action="dr-go" data-v="dr-denunciar">Onde denunciar</button>
    </section>
    ${nrBlock()}
    <h3 class="usec" id="dr-direitos">Seus direitos</h3>
    <div class="drlist">${DIREITOS.map(drCard).join('')}</div>
    <h3 class="usec" id="dr-dia">No dia a dia</h3>
    <div class="drlist">${DR_DIA.map((x) => `<details class="drcard"><summary><span><b>${esc(x.t)}</b></span>${ic('chev', 18)}</summary><div class="drbody"><ul>${x.b.map((y) => `<li>${esc(y)}</li>`).join('')}</ul></div></details>`).join('')}</div>
    <h3 class="usec" id="dr-denunciar">Onde denunciar</h3>
    <div class="drwarn"><p><b>Denunciar fiscaliza e pune, mas não paga o que é devido.</b> Para receber, é reclamação trabalhista (com sindicato ou advogado), que pode correr ao mesmo tempo.</p>
      <p>A UniRad não recebe denúncias nem dados pessoais (CRTR, CPF, holerite). Denuncie direto no canal oficial.</p></div>
    <div class="drlist">${DR_DEN.map((x) => `<div class="drden"><b>${esc(x.p)}</b><span class="drch">${esc(x.c)}</span><p>${esc(x.n)}</p>${x.e ? drPend(x.e) : ''}${x.l ? `<div class="drlinks">${x.l.map((k) => drLink(k, 'btn out small drbtn')).join('')}</div>` : ''}</div>`).join('')}</div>
    <div class="list"><a class="lrow" target="_blank" rel="noopener" href="https://www.conter.gov.br"><span>CONTER e CRTRs<br><span class="muted small">No site do CONTER você encontra o CRTR da sua região.</span></span>${ic('chev', 18)}</a></div>
    <div class="drlist"><button type="button" class="drcard drconsc" data-action="open-cons"><span><b>Conselhos: quem faz o quê</b><small>CONTER, CRTR, quem decide e de onde vem o dinheiro.</small></span>${ic('chev', 18)}</button></div>
    ${conselhoSection()}
    ${Store.mode === 'api' && ui.union ? `<div class="unioncard"><b>Um sindicato para a nossa categoria</b>
      <p><b>${ui.union.count}</b> ${ui.union.count === 1 ? 'profissional apoia' : 'profissionais apoiam'} · meta ${unionGoal(ui.union.count)}</p>
      <div class="ubar" role="progressbar" aria-label="Progresso da meta do sindicato" aria-valuemin="0" aria-valuemax="${unionGoal(ui.union.count)}" aria-valuenow="${ui.union.count}"><i style="width:${Math.max(2, Math.min(100, Math.round((ui.union.count / unionGoal(ui.union.count)) * 100)))}%"></i></div>
      <p class="small">${ui.union.mine ? 'Seu apoio já conta.' : 'Seu apoio conta.'} Ninguém vê seu nome.</p>
      <button class="btn ${ui.union.mine ? 'out' : 'gold'}" data-action="union">${ui.union.mine ? 'Apoiando (tocar para retirar)' : 'Quero apoiar'}</button></div>` : ''}
    <div class="unioncard how plain"><b>Como criar um sindicato</b>
      <p>Não encontramos sindicato registrado para a categoria no Amazonas. Estes são os passos, resumidos:</p>
      <ol class="steps4">
        <li><span>1</span><div><b>Reunir a categoria.</b> Quanto mais gente apoiar, mais força. O contador acima ajuda.</div></li>
        <li><span>2</span><div><b>Assembleia de fundação.</b> Com aviso público no Diário Oficial da União e em jornal.</div></li>
        <li><span>3</span><div><b>Estatuto em cartório.</b> Define a categoria e a região de forma clara e é aprovado na assembleia.</div></li>
        <li><span>4</span><div><b>Registro no Ministério do Trabalho.</b> Só depois o sindicato representa a categoria e negocia piso.</div></li>
      </ol>
      <p class="small">Informativo geral, não é aconselhamento jurídico. O trâmite precisa de advogado trabalhista.</p>
      <a class="btn out" target="_blank" rel="noopener noreferrer" href="https://www.gov.br/trabalho-e-emprego/pt-br/servicos/sindicatos/cadastro-de-entidades/PORTARIAMTEN3.472de2023Consolidada.pdf" style="text-align:center;text-decoration:none">Ver regras no Ministério do Trabalho</a></div>
    <footer class="draviso" role="note"><b>Aviso legal:</b> ${esc(DR_AVISO)}</footer>
  </main>`;
}

function profileForm(u) {
  return `<form data-form="profile" novalidate>
      <label>Nome que aparece no app <i class="req">*</i><input name="dname" maxlength="40" required placeholder="Ex.: seu primeiro nome ou apelido" value="${esc(u.name)}"></label>
      <p class="muted small" style="margin-top:-4px">Pode ser só o primeiro nome, um apelido ou como preferir. Troca também nas suas publicações antigas (as anônimas continuam anônimas).</p>
      ${u.id && Store.mode === 'api' ? `<button type="button" class="lrow regrow" data-action="tr-open"><span>Região do CRTR<small class="muted">${esc(trLabel(Number(u.region)))}</small></span><span class="lkn">Trocar</span>${ic('chev', 18)}</button>` : ''}
      <p class="muted small">O resto é opcional. Só aparece para os outros membros quando você posta sem anonimato e alguém toca no seu nome. Seu CRTR, e-mail e senha nunca aparecem.</p>
      <label>Bio<textarea name="bio" rows="3" maxlength="160" placeholder="Ex.: Técnico em radiologia há 8 anos, em Manaus 🩻" data-count="bioN">${esc(u.bio || '')}</textarea></label><div id="bmlist" class="mlist pml" hidden></div>
      <p class="muted small fcount" style="margin-top:-4px">Emojis, quebras de linha e @menções. <span id="bioN">${[...(u.bio || '')].length}</span>/160</p>
      ${u.linksReady ? `<button type="button" class="lrow lkrow" data-action="links-edit" data-k="me"><span>Links</span><span class="lkn">${(u.links || []).length}</span>${ic('chev', 18)}</button>` : ''}
      ${gOn() ? `<button type="button" class="lrow lkrow" data-action="gostos-edit"><span>Hobbies e gostos<small class="muted">${gResumo()}</small></span>${ic('chev', 18)}</button>` : ''}
      <div class="field">Cor da capa<div class="covers" id="covers">${[0, 1, 2, 3, 4, 5].map((i) => `<button type="button" class="cvsw cv${i} ${(u.cover | 0) === i ? 'on' : ''}" data-action="pick-cover" data-v="${i}" aria-label="Capa ${i + 1}"></button>`).join('')}</div><input type="hidden" name="cover" value="${u.cover | 0}"></div>
      <label>Onde trabalha<input name="workplace" maxlength="80" placeholder="Ex.: hospital ou clínica de imagem" value="${esc(u.workplace || '')}"></label>
      <label>Capacitações<textarea name="trainings" rows="3" maxlength="500" placeholder="Cursos e treinamentos (tomografia, ressonância, radioproteção…)">${esc(u.trainings || '')}</textarea></label>
      <label>Experiências<textarea name="experience" rows="3" maxlength="500" placeholder="Onde já atuou e em quais áreas">${esc(u.experience || '')}</textarea></label>
      <div class="error" id="formError" role="alert"></div>
      <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Salvar</button></div>
    </form>`;
}
/* Trocar região: lista das 19 regiões com os estados por extenso, confirmação e limite de 1 troca a cada 30 dias (o servidor confere) */
const TR_NOMES = { 1: 'Distrito Federal', 2: 'Ceará', 3: 'Minas Gerais', 4: 'Rio de Janeiro', 5: 'São Paulo', 6: 'Rio Grande do Sul', 7: 'Alagoas e Sergipe', 8: 'Bahia', 9: 'Goiás e Tocantins', 10: 'Paraná', 11: 'Santa Catarina', 12: 'Mato Grosso do Sul e Mato Grosso', 13: 'Espírito Santo', 14: 'Pará e Amapá', 15: 'Pernambuco', 16: 'Rio Grande do Norte e Paraíba', 17: 'Maranhão e Piauí', 18: 'Rondônia e Acre', 19: 'Amazonas e Roraima' };
const trLabel = (r) => `${r}ª Região · ${TR_NOMES[r] || ''}`;
/* estudante que já tem CRTR: vira técnico ou tecnólogo na própria conta (mesmas regras do cadastro; sem volta) */
/* ---------- Selo verde e Cortesia UniRad (sem cobrança nesta etapa) ---------- */
const PLANO_NOME = { basico: 'Básico', plus: 'Plus', cortesia: 'Cortesia UniRad', fundador: 'Fundador UniRad', destaque: 'Destaque' };
const diaMes = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
/* Perfil (só o dono vê): botão de resgatar a Cortesia, ou a situação do selo verde */
function seloPerfil(sl) {
  if (sl.convite) return `<div class="prow"><button class="btn gift" data-action="cortesia-open">${ic('gift', 16)} Resgatar Cortesia UniRad</button></div>`;
  if (!sl.verde) return '';
  /* Fundador UniRad: todos os benefícios, para sempre; sem data, renovação, pedido ou preço */
  if (sl.fundador) return `<div class="selobox"><span class="ochk" aria-hidden="true">${OFC_SVG(22)}</span><span><b>Selo verde · Fundador UniRad</b><small class="muted">Todos os benefícios de todos os planos, para sempre.</small></span></div>`;
  const pago = !!sl.ate;
  const sub = !pago ? 'Sem vencimento e sem mensalidade. Um presente do UniRad.' : sl.cortesia ? `${PLANO_NOME[sl.plano] || ''} até ${diaMes(sl.ate)}. Depois, continua a sua Cortesia.` : `Vence em ${diaMes(sl.ate)}.`;
  return `<div class="selobox"><span class="ochk" aria-hidden="true">${OFC_SVG(22)}</span><span><b>Selo verde · ${pago ? PLANO_NOME[sl.plano] || 'Plano' : 'Cortesia UniRad'}</b><small class="muted">${sub}</small></span>${pago ? '<button class="btn out small" data-action="selo-renovar">Renovar</button>' : ''}</div>`;
}
/* resgate da Cortesia: passo a passo curto, de agradecimento */
function modalCortesia() {
  const c = ui.cort || (ui.cort = { i: 0 }), i = c.i;
  const dots = i < 3 ? `<div class="onbdots">${[0, 1, 2].map((k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>` : '';
  const hero = `<div class="onbhero cortg">${ic('gift', 38)}</div>`;
  let body = '', btn = '', act = 'cort-next';
  if (i === 0) {
    body = `${hero}<h3 class="onbt">Obrigado por espalhar o UniRad!</h3><p class="onbp">Você ajudou muitos colegas da radiologia a conhecer o app. Isso fez a nossa rede crescer, e a gente quer agradecer de um jeito especial.</p>`;
    btn = 'Continuar';
  } else if (i === 1) {
    body = `${hero}<h3 class="onbt">Sua Cortesia UniRad</h3><p class="onbp">Um presente nosso para você:</p>
      <ul class="onbl"><li><b>Selo verde</b> ${greenbadge()} no seu perfil, ao lado do seu nome.</li><li><b>Para sempre:</b> sem mensalidade e sem data para acabar.</li><li><b>As novidades do plano Básico</b> chegam para você junto, sem precisar fazer nada.</li></ul>`;
    btn = 'Continuar';
  } else if (i === 2) {
    body = `${hero}<h3 class="onbt">Tudo pronto</h3><p class="onbp">Toque abaixo e o selo verde aparece na hora no seu perfil.</p>`;
    btn = c.busy ? 'Resgatando…' : 'Resgatar meu selo verde'; act = 'cort-resgatar';
  } else {
    body = `<div class="onbhero cortg">${ic('heart', 38)}</div><h3 class="onbt">Pronto! Seu selo verde chegou</h3><p class="onbp">Ele já aparece no seu perfil e nas publicações com o seu nome. Obrigado por fazer parte do UniRad.</p>`;
    btn = 'Ver meu perfil'; act = 'close-modal';
  }
  return `<div class="overlay" data-action="close-modal"><div class="sheet onb" role="dialog" aria-label="Cortesia UniRad" data-stop="1" id="gsheet"><div class="grab" id="grab"><i></i></div>${dots}${body}
    <button class="btn" style="width:100%;margin-top:14px" data-action="${act}"${c.busy ? ' disabled' : ''}>${btn}</button>${i < 3 ? '<button class="linkbtn small" style="margin-top:6px" data-action="close-modal">Agora não</button>' : ''}</div></div>`;
}
/* Renovar: ainda não há tela de compra (nada é cobrado nesta etapa) */
function modalRenovar() {
  return sheet('Renovar selo verde', `<div class="onbhero cortg">${ic('check', 34)}</div><p class="onbp center">Em breve você vai poder renovar o seu selo verde por aqui.</p><p class="muted small center">Enquanto isso, nada muda no seu perfil. Se tiver alguma dúvida, fale com a equipe do UniRad.</p><button class="btn" style="width:100%;margin-top:10px" data-action="close-modal">Entendi</button>`);
}
/* ---------- Compra por Pix manual: selo Básico (Perfil) e Destaque dos cursos (Meus cursos) ----------
   O membro vê os benefícios e o valor, copia a chave Pix do UniRad (cadastrada pelo fundador no Painel), paga no banco
   dele e toca em "Já paguei" com o nome de quem pagou. O fundador confere e confirma no Painel › Selos.
   Nada é cobrado pelo app: não existe cartão nem integração com banco nesta etapa. */
const reaisDe = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const PAG_INFO = {
  basico: { t: 'Plano Básico', b: [['Selo verde', 'No seu perfil e nas suas publicações, no lugar do azul.'], ['Mais alcance', 'Você aparece primeiro na busca de pessoas e nas sugestões para seguir.'], ['Figurinhas da radiologia', '20 figurinhas exclusivas para o seu status.'], ['Banner do Instagram no perfil', 'Seu @ em destaque, logo abaixo da bio.'], ['Agendar posts', 'Até 5 posts agendados ao mesmo tempo.'], ['Apoiador UniRad', 'Uma etiqueta no seu perfil.']] },
  plus: { t: 'Plano Plus', b: [['Tudo do Básico', 'Com até 3 pílulas de links no perfil: Instagram, YouTube, Facebook ou site.'], ['Currículo digital', 'Link público e PDF, sem seus contatos. Quem tiver interesse fala com você pelo UniRad, e você decide se libera o contato.'], ['Turbinar 1 post ou curso por mês', 'O post fica em destaque no Início por 24 horas, na sua região e no Brasil todo. Ou o curso sobe na aba Cursos, logo depois dos que têm Destaque.'], ['Destaque de Cursos pela metade', 'Quem vende curso paga 50% do Destaque enquanto o Plus estiver ativo.'], ['Vaga em primeira mão', 'Com "Avisar de vagas" ligado, você é avisado primeiro e sempre no celular.'], ['30 figurinhas da radiologia', 'As 20 do Básico e mais 10 que só o Plus tem.'], ['Agendar sem limite', 'O Básico agenda 5 posts de cada vez.']] },
  destaque: { t: 'Plano Destaque', b: [['Primeiro na vitrine', 'Seus cursos aparecem antes dos outros na aba Cursos.'], ['Cartão maior', 'Com borda amarela e o selo "Em destaque".'], ['Sem perder nada', 'Quando vence, o curso continua na vitrine; só sai do topo.']] }
};
/* cada plano tem a sua janela (o Plus abre por cima do Básico e o voltar volta para ele) */
const PAG_MODAL = { plus: ['pagplus', 'pgP'] };
async function abrePagar(plano) {
  const [mo, key] = PAG_MODAL[plano] || ['pagar', 'pg'];
  const P = (ui[key] = { plano, d: null });
  if (ui.modal) openOver(mo); else openModal(mo);
  try { P.d = await Store.seloCompra(); } catch (e) { P.err = e.message; }
  if (['pagar', 'pagplus', 'pagpix'].includes(ui.modal)) render();
}
const pagAtual = () => (ui.modal === 'pagpix' ? ui.pgX : ui.modal === 'pagplus' ? ui.pgP : ui.pg);
/* Destaque com desconto do Plus: preço cheio riscado + etiqueta; sem Plus, convite discreto */
const pagRisco = (P) => { const x = P.plano === 'destaque' && P.d && P.d.destaque; return x && x.descontoPlus ? ` <s class="pgcheio">${reaisDe(x.cheio)}</s> <i class="pgdesc">Desconto do Plus</i>` : ''; };
const pagConvite = (P) => { const x = P.plano === 'destaque' && P.d && P.d.destaque; return x && x.convitePlus ? `<p class="muted small pgconv">Com o Plus, o Destaque sai pela metade (${reaisDe(x.convitePlus)}).</p>` : ''; };
function pagValor(P) { const d = P.d; return P.plano === 'destaque' ? (d.destaque ? d.destaque.centavos : null) : d.planos[P.plano] ? d.planos[P.plano].centavos : null; }
function modalPagar(P0) {
  const P = P0 || ui.pg || {}, I = PAG_INFO[P.plano] || PAG_INFO.basico;
  if (P.err) return sheet(I.t, `<p class="muted">${esc(P.err)}</p>`);
  if (!P.d) return sheet(I.t, loadingBox);
  const d = P.d, v = pagValor(P), dest = P.plano === 'destaque';
  const lista = `<ul class="pgben">${I.b.map(([t, s]) => `<li>${ic('check', 18)}<span><b>${t}</b><small class="muted">${s}</small></span></li>`).join('')}</ul>`;
  const preco = `<p class="pgpreco">${v != null ? `<b>${reaisDe(v)}</b> por mês${pagRisco(P)}` : '<b>Preço a definir</b>'}</p>${v != null ? pagConvite(P) : ''}`;
  const ped = d.pedido;
  let acao;
  const ativo = dest ? d.destaque && d.destaque.ate : d.ate && d.plano === P.plano;
  if (!dest && d.pode) acao = `<p class="muted small pgnota">${esc(d.pode)}</p>`;
  else if (!dest && d.cortesia && P.plano === 'basico') acao = '<p class="muted small pgnota">Você já tem o Básico para sempre, pela Cortesia UniRad.</p>';
  else if (ped) acao = `<div class="pgesp">${ic('clock', 18)}<span><b>Pagamento aguardando conferência</b><small class="muted">${esc(PLANO_NOME[ped.plano] || ped.plano)} · ${reaisDe(ped.centavos)} · código ${esc(ped.id)}. Você recebe um aviso no sino quando for conferido.</small></span></div>`;
  else if (P.plano === 'basico' && d.gratis) acao = `<button class="btn big" data-action="pg-gratis"${P.busy ? ' disabled' : ''}>${P.busy ? 'Ativando…' : 'Começar 1 mês grátis'}</button><p class="muted small pgnota">Os primeiros 30 dias são grátis, sem Pix, uma única vez. Depois, para continuar, é ${reaisDe(v)} por mês.</p>`;
  else if (dest && !d.destaque) acao = '<p class="muted small pgnota">Em breve.</p>';
  else if (dest && !d.destaque.gratisUsado) acao = '<p class="muted small pgnota">Seu primeiro mês de Destaque é grátis: peça em Meus cursos, no botão "Pedir o Destaque".</p>';
  else if (!d.chave || v == null) acao = '<button class="btn big" disabled>Em breve</button>';
  else acao = `<button class="btn big" data-action="pg-pix">${ativo ? 'Renovar por mais 30 dias' : dest ? 'Quero o Destaque' : P.plano === 'plus' ? 'Quero o Plus' : 'Quero o selo Básico'}</button>`;
  const sit = ativo ? `<p class="pgativo">${ic('check', 16)} Ativo até ${diaMes(dest ? d.destaque.ate : d.ate)}</p>` : '';
  const plusLk = P.plano === 'basico' && d.planos.plus && !d.pode ? `<button class="linkbtn" data-action="pg-plus">Conhecer o plano Plus (${reaisDe(d.planos.plus.centavos)} por mês)</button>` : '';
  return sheet(I.t, `<div class="pghero">${dest ? ic('medal', 30) : OFC_SVG(34)}</div>${sit}${lista}${preco}${P.plano === 'plus' && !ped ? pagTroca(d) : ''}${acao}${plusLk}`);
}
/* subir do Básico para o Plus: a conta, em palavras simples, antes de pagar (os dias do mês grátis não convertem) */
const diasTx = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
function pagTroca(d) {
  const t = d && d.troca; if (!t) return '';
  const conta = t.diasPagos ? `Faltam ${diasTx(t.diasPagos)} de Básico pago, ${t.diasPlus ? `viram ${diasTx(t.diasPlus)} de Plus` : 'que não chegam a 1 dia de Plus'}.` : '';
  const gr = t.diasGratis ? `${conta ? ' ' : ''}Os ${diasTx(t.diasGratis)} que faltam do mês grátis não viram Plus.` : '';
  return `<div class="pgesp pgtroca">${ic('clock', 18)}<span><b>Do Básico para o Plus</b><small class="muted">${conta}${gr} Com o pagamento, o Plus vale 30 dias${t.diasPlus ? ` + ${diasTx(t.diasPlus)}` : ''}, contados do dia da confirmação.</small></span></div>`;
}
function modalPagPix() {
  const P = ui.pgX || {}, d = P.d;
  if (!d || !d.chave) return sheet('Pagar por Pix', loadingBox);
  const v = pagValor(P);
  return sheet('Pagar por Pix', `<p class="muted small" style="margin:0 0 10px">${esc((PAG_INFO[P.plano] || {}).t || '')} · 30 dias</p>${P.plano === 'plus' ? pagTroca(d) : ''}
    <div class="pgval"><small class="muted">Valor</small><b>${reaisDe(v)}</b>${pagRisco(P)}</div>
    <div class="pgchave"><small class="muted">Chave Pix do UniRad (chave aleatória)</small><code>${esc(d.chave)}</code><button class="btn out sm" data-action="pg-copiar">${ic('copy', 16)} Copiar chave</button></div>
    ${d.codigo ? `<div class="pgcod"><small class="muted">Código do pedido: escreva na descrição do Pix</small><b>${esc(d.codigo)}</b><button class="btn out sm" data-action="pg-copcod">${ic('copy', 16)} Copiar código</button></div>` : ''}
    <ol class="pgpassos"><li>Copie a chave e abra o app do seu banco.</li><li>Faça um Pix de <b>${reaisDe(v)}</b>${d.codigo ? ` e cole o código <b>${esc(d.codigo)}</b> na descrição` : ' para essa chave'}.</li><li>Volte aqui e toque em <b>Já paguei</b>.</li></ol>
    <label>Nome que aparece no seu Pix <span class="muted small">(opcional)</span><input id="pgPag" maxlength="60" autocomplete="name" placeholder="Ajuda a achar o pagamento no extrato"></label>
    <div class="error" id="pgErr" role="alert"></div>
    <button class="btn big" data-action="pg-enviar"${P.busy ? ' disabled' : ''}>${P.busy ? 'Enviando…' : 'Já paguei'}</button>
    <p class="muted small pgnota">O UniRad confere o pagamento e ativa. Você recebe um aviso no sino.</p>`);
}
MODAIS_EXTRA.pagar = () => modalPagar(ui.pg); MODAIS_EXTRA.pagplus = () => modalPagar(ui.pgP); MODAIS_EXTRA.pagpix = () => modalPagPix(); VOLTA_UM.add('pagar'); VOLTA_UM.add('pagplus'); VOLTA_UM.add('pagpix');
async function pagAcao(a, el) {
  const P = pagAtual();
  if (a === 'pg-basico') { await abrePagar('basico'); return true; }
  if (a === 'pg-destaque') { await abrePagar('destaque'); return true; }
  if (a === 'pg-plus') { await abrePagar('plus'); return true; }
  if (!P) return false;
  if (a === 'pg-pix') { P.ja = false; ui.pgX = P; openOver('pagpix'); return true; }
  if (a === 'pg-copcod') { const c = P.d && P.d.codigo; if (!c) return true; try { await navigator.clipboard.writeText(c); toast('Código copiado.'); } catch { toast(c); } return true; }
  if (a === 'pg-copiar') { try { await navigator.clipboard.writeText(P.d.chave); toast('Chave Pix copiada.'); } catch { toast(P.d.chave); } return true; }
  if (a === 'pg-ja') { P.ja = true; render(); const i = document.getElementById('pgPag'); if (i) i.focus(); return true; }
  if (a === 'pg-gratis') {
    P.busy = true; render();
    try { await Store.seloGratis(); toast('Pronto! Seu selo verde está ativo.'); ui.user = { ...ui.user, ...(await Store.meNow()) }; ui.posts = null; P.d = await Store.seloCompra(); } catch (e) { toast(e.message); }
    P.busy = false; render(); return true;
  }
  if (a === 'pg-enviar') {
    const nome = ((document.getElementById('pgPag') || {}).value || '').trim();
    const er = document.getElementById('pgErr');
    if (nome && nome.length < 3) { if (er) er.textContent = 'Escreva o nome como aparece no Pix, ou deixe em branco.'; return true; } /* opcional */
    P.busy = true; render();
    try { await Store.seloPedido(P.plano, nome); P.d = await Store.seloCompra(); P.busy = false; P.ja = false; toast('Enviado. O UniRad vai conferir o pagamento.'); closeModal(); }
    catch (e) { P.busy = false; render(); const e2 = document.getElementById('pgErr'); if (e2) e2.textContent = e.message; }
    return true;
  }
  return false;
}
/* ---------- Plano Plus: currículo digital (unirad.app.br/cv/NOME) e contador de visitas ----------
   Perfil › "Currículo digital" (só com o Plus): o dono marca o que fica público, copia o link e vê quantas vezes ele
   foi aberto (só ele vê o número). Quem abre o link com conta vê o currículo aqui; sem conta, vê e é levado ao cadastro. */
const cvLink = (slug) => `${location.origin}/cv/${slug}`;
function cvCartao(cv, foto) {
  const sec = (t, l) => (l.length ? `<h4 class="cvsec">${t}</h4><ul class="cvlist">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  return `<div class="cvtop">${foto ? `<img class="avatar xl" src="${esc(foto)}" alt="">` : `<div class="avatar xl ini av${hue(cv.nome)}">${esc(initials(cv.nome))}</div>`}
    <div><h3 class="cvnome">${esc(cv.nome)}</h3><div class="muted">${esc(cv.funcao)}${cv.regiao ? ' · ' + esc(regionLabel(cv.regiao).split(' · ')[0]) : ''}</div>${cv.verificado ? `<span class="cvverif">${ic('check', 12)} ${esc(cv.verificado)}</span>` : ''}</div></div>
    ${cv.disponivel ? `<div class="cvdisp">${ic('check', 14)} Disponível para o mercado</div>` : ''}${cv.resumo ? `<p class="cvres">${esc(cv.resumo)}</p>` : ''}${cv.bio ? `<p class="cvbio">${esc(cv.bio)}</p>` : ''}${sec('Formação', cv.formacao || [])}${sec('Locais de trabalho', cv.locais || [])}
    ${!(cv.formacao || []).length && !(cv.locais || []).length && !cv.bio && !cv.resumo ? '<p class="muted small">Nada marcado para mostrar ainda.</p>' : ''}`;
}
async function abreCvMeu() {
  ui.cvm = null; if (ui.modal) openOver('cvmeu'); else openModal('cvmeu');
  try { ui.cvm = await Store.cvMeu(); } catch (e) { ui.cvm = { err: e.message }; }
  if (ui.modal === 'cvmeu') render();
}
function modalCvMeu() {
  const M = ui.cvm;
  if (!M) return sheet('Currículo digital', loadingBox);
  if (M.err) return sheet('Currículo digital', `<p class="muted">${esc(M.err)}</p>`);
  if (!M.plus) return sheet('Currículo digital', '<p class="muted">O currículo digital é um benefício do plano Plus.</p>');
  const o = M.opcoes, x = M.mostrar;
  const chk = (k, v, label, on) => `<label class="cvchk"><input type="checkbox" data-cvk="${k}" value="${esc(v)}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;
  const link = M.slug ? `<div class="pgchave"><small class="muted">Seu link</small><code>${esc(cvLink(M.slug))}</code><div class="arow gap8"><button class="btn out sm" data-action="cv-copiar">${ic('copy', 16)} Copiar link</button><button class="btn out sm" data-action="cv-ver">Ver meu currículo</button></div></div>
    <p class="cvvis">${ic('eye', 18)} <span>Aberto <b>${M.visitas}</b> ${M.visitas === 1 ? 'vez' : 'vezes'}</span><small class="muted">Só você vê este número.</small></p>`
    : '<p class="muted small">Marque o que quer mostrar e toque em Salvar para criar o seu link.</p>';
  const extra = M.v2 ? `<label class="cvchk cvon"><input type="checkbox" id="cvdisp"${M.disponivel ? ' checked' : ''}><span><b>Disponível para o mercado</b><small class="muted">Mostra a etiqueta e o botão "Tenho interesse". Você decide cada pedido.</small></span></label>
    <label>Resumo curto <span class="muted small">(opcional)</span><textarea id="cvres" rows="3" maxlength="300" placeholder="Ex.: 6 anos em tomografia e raio-X, plantão noturno, gosto de ensinar estagiários.">${esc(M.resumo || '')}</textarea></label>
    <button type="button" class="lrow" data-action="cv-pedidos"><span>Pedidos de contato<small class="muted">Quem tocou em "Tenho interesse"</small></span>${ic('chev', 18)}</button>` : '';
  return sheet('Currículo digital', `${link}${extra}
    <h4 class="cvsec">O que fica público</h4><p class="muted small" style="margin:0 0 6px">Seu nome e sua função sempre aparecem. O resto, só o que você marcar.</p>
    ${o.foto ? chk('a', '1', 'Foto do perfil', x.a) : ''}${chk('r', '1', 'Região', x.r)}${o.bio ? chk('b', '1', 'Bio', x.b) : ''}
    <h4 class="cvsec">Formação</h4>${o.formacao.length ? o.formacao.map((l) => chk('f', l, l, x.f.includes(l))).join('') : '<p class="muted small">Adicione capacitações em Editar perfil.</p>'}
    <h4 class="cvsec">Locais de trabalho</h4>${o.local ? chk('w', '1', o.local + ' (atual)', x.w) : ''}${o.locais.length ? o.locais.map((l) => chk('t', l, l, x.t.includes(l))).join('') : o.local ? '' : '<p class="muted small">Adicione experiências em Editar perfil.</p>'}
    <button class="btn big" style="margin-top:12px" data-action="cv-salvar"${M.busy ? ' disabled' : ''}>${M.busy ? 'Salvando…' : 'Salvar'}</button>`);
}
function modalCv() {
  const v = ui.cvv || {};
  if (v.err) return sheet('Currículo', `<p class="muted">${esc(v.err)}</p>`);
  if (!v.cv) return sheet('Currículo', loadingBox);
  return sheet('Currículo', `<div class="cvcard">${cvCartao(v.cv, v.cv.foto ? `/cv/${v.cv.slug}/foto` : '')}</div>${cvBotoes(v.cv, !v.dono)}`);
}
/* botões do currículo (com e sem conta): Tenho interesse (se disponível), Baixar PDF e Compartilhar */
const cvBotoes = (cv, pode) => `${pode && cv.disponivel ? `<button class="btn big" style="width:100%;margin-top:10px" data-action="cv-int-abrir" data-s="${esc(cv.slug)}" data-n="${esc(cv.nome)}">Tenho interesse</button>` : ''}
    <div class="row gap8" style="margin-top:8px"><button class="btn out" style="flex:1" data-action="cv-pdf">${ic('out', 18)} Baixar PDF</button><button class="btn out" style="flex:1" data-action="cv-share" data-s="${esc(cv.slug)}">${ic('share', 18)} Compartilhar</button></div>
    <p class="muted small center" style="margin-top:8px">Este currículo não mostra telefone, e-mail, WhatsApp nem número do CRTR.</p>`;
/* "Tenho interesse": com conta vira pedido de contato; sem conta, nome + contato + mensagem. Quem decide é o dono. */
function modalCvInt() {
  const c = ui.cvInt || {};
  if (c.ok) return sheet('Mensagem enviada', `<div class="dlyok"><span class="dlyokic">${ic('check', 28)}</span><b>Pronto! ${esc(c.nome || 'A pessoa')} recebe um aviso</b><p class="muted small">Ela decide se responde e se libera o contato dela. Os dados dela não aparecem até ela aprovar.</p><button class="btn big" data-action="close-modal">Fechar</button></div>`);
  return sheet('Tenho interesse', `<form data-form="cvint" novalidate><p class="muted small" style="margin:0 0 10px">Mande uma mensagem curta para ${esc(c.nome || 'esta pessoa')}. O contato dela só aparece se ela aprovar.</p>
    ${c.semConta ? '<label>Seu nome <i class="req">*</i><input name="nome" maxlength="60" autocomplete="name" placeholder="Ex.: Recrutadora Exemplo" required></label><label>Seu contato <i class="req">*</i><input name="contato" maxlength="80" placeholder="E-mail ou telefone" required></label>' : ''}
    <label>Mensagem <i class="req">*</i><textarea name="msg" rows="3" maxlength="300" placeholder="Ex.: Temos uma vaga de técnico em tomografia. Podemos conversar?" required></textarea></label>
    ${c.semConta ? '<p class="muted small">Sem conta no UniRad: no máximo 3 mensagens por hora.</p>' : ''}
    <div class="error" id="formError" role="alert"></div>
    <button class="btn big" type="submit"${c.busy ? ' disabled' : ''}>${c.busy ? 'Enviando…' : 'Enviar'}</button></form>`);
}
/* o dono decide o pedido (aviso no sino). Com conta: liberar o contato (só o que ele digitar), responder pelo chat sem liberar, ou recusar.
   Sem conta: a pessoa deixou um contato; o dono copia e fala com ela, ou recusa. */
function modalCvPed() {
  const d = ui.cvPed || {};
  if (d.err) return sheet('Pedido de contato', `<p class="muted">${esc(d.err)}</p>`);
  const x = d.p; if (!x) return sheet('Pedido de contato', loadingBox);
  const SIT = ['', 'Você liberou o seu contato.', 'Você respondeu pelo chat.', 'Você recusou este pedido.'];
  const topo = `<div class="cvped"><b>${esc(x.nome)}</b><small class="muted">${x.comConta ? 'Tem conta no UniRad' : 'Sem conta no UniRad'} · pelo seu currículo</small><p>"${esc(x.msg)}"</p>${x.contato ? `<small>Contato deixado: <b>${esc(x.contato)}</b></small>` : ''}</div>`;
  if (x.situacao) return sheet('Pedido de contato', `${topo}<p class="muted small">${SIT[x.situacao] || ''}</p>${x.comConta ? `<button class="btn big out" data-action="cv-ped" data-v="chat">Abrir conversa</button>` : ''}`);
  if (d.lib) return sheet('Liberar meu contato', `<form data-form="cvlib" novalidate>${topo}<label>O contato que você quer enviar <i class="req">*</i><input name="contato" maxlength="80" placeholder="Ex.: seu WhatsApp ou e-mail" required></label>
    <p class="muted small">Só ${esc(x.nome)} recebe, no sino. Nada mais do seu perfil é enviado.</p><div class="error" id="formError" role="alert"></div>
    <button class="btn big" type="submit">Enviar meu contato</button></form>`);
  return sheet('Pedido de contato', `${topo}
    <p class="muted small">${x.comConta ? 'Seu contato só é enviado se você tocar em "Liberar meu contato". Ninguém vê seus dados antes.' : 'Quem escreveu não tem conta. Se quiser conversar, use o contato que a pessoa deixou.'}</p>
    ${x.comConta ? '<button class="btn big" data-action="cv-ped" data-v="lib">Liberar meu contato</button><button class="btn big out" data-action="cv-ped" data-v="chat">Responder sem liberar</button>' : `<button class="btn big" data-action="cv-ped" data-v="copiar" data-c="${esc(x.contato || '')}">${ic('copy', 18)} Copiar contato da pessoa</button>`}
    <button class="btn big out danger" data-action="cv-ped" data-v="recusar">Recusar</button>`);
}
/* lista de pedidos (Perfil › Currículo digital › Pedidos de contato) */
function modalCvPeds() {
  const L = ui.cvPeds;
  if (!L) return sheet('Pedidos de contato', loadingBox);
  if (L.err) return sheet('Pedidos de contato', `<p class="muted">${esc(L.err)}</p>`);
  const SIT = ['Novo', 'Contato liberado', 'Respondido', 'Recusado'];
  return sheet('Pedidos de contato', L.itens.length ? `<div class="list">${L.itens.map((x) => `<button class="lrow" data-action="cv-ped-abrir" data-id="${x.id}"><span>${esc(x.nome)}<small class="muted">${esc(x.msg.slice(0, 60))}</small></span><small class="${x.situacao ? 'muted' : 'cvnovo'}">${SIT[x.situacao] || ''}</small>${ic('chev', 18)}</button>`).join('')}</div>` : '<p class="muted">Ninguém tocou em "Tenho interesse" ainda. Ligue "Disponível para o mercado" para mostrar o botão.</p>');
}
/* PDF do currículo: montado aqui no celular (impressão do aparelho: "Salvar como PDF"), sem custo de servidor */
function cvPdf(cv) {
  if (!cv) return;
  let box = document.getElementById('cvprint'); if (!box) { box = document.createElement('div'); box.id = 'cvprint'; document.body.appendChild(box); }
  box.innerHTML = `<div class="cvcard">${cvCartao(cv, cv.foto ? `/cv/${cv.slug}/foto` : '')}</div><p class="cvpfoot">Currículo no UniRad · ${esc(cvLink(cv.slug))}</p>`;
  document.documentElement.classList.add('cvimprime');
  const fim = () => { document.documentElement.classList.remove('cvimprime'); box.innerHTML = ''; window.removeEventListener('afterprint', fim); };
  window.addEventListener('afterprint', fim);
  setTimeout(() => { try { window.print(); } catch { fim(); } setTimeout(fim, 60000); }, 300);
}
/* turbinar 1 post por mês (Plus): o post fica em destaque no Início por 24 horas */
function modalTurbo() {
  const t = ui.turbo || {};
  if (t.curso) {
    if (t.ate) return sheet('Curso turbinado', `<div class="dlyok"><span class="dlyokic">${ic('bolt', 28)}</span><b>Seu curso sobe na aba Cursos até ${new Date(t.ate).toLocaleString('pt-BR', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Manaus' })}</b><p class="muted small">Ele aparece marcado como "Em destaque". O próximo turbinar (post ou curso) fica livre daqui a 30 dias.</p><button class="btn big" data-action="close-modal">Entendi</button></div>`);
    return sheet('Turbinar curso', `<div class="dlyok"><span class="dlyokic">${ic('bolt', 28)}</span><b>Subir este curso na aba Cursos por 24 horas?</b><p class="muted small">Você tem <b>1 turbinar por mês</b> no plano Plus, para um post <b>ou</b> um curso. O curso aparece logo depois dos cursos com Destaque, marcado como "Em destaque". Nenhum outro curso sai da vitrine.</p><button class="btn big" data-action="turbo-ok"${t.busy ? ' disabled' : ''}>${ic('bolt', 18)} ${t.busy ? 'Turbinando…' : 'Turbinar agora'}</button><button class="btn big out" data-action="close-modal">Agora não</button></div>`);
  }
  if (t.ate) return sheet('Post turbinado', `<div class="dlyok"><span class="dlyokic">${ic('bolt', 28)}</span><b>Seu post fica em destaque até ${new Date(t.ate).toLocaleString('pt-BR', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'America/Manaus' })}</b><p class="muted small">Ele aparece no Início da sua região e do Brasil todo, marcado como "Em destaque". O próximo turbinar fica livre daqui a 30 dias.</p><button class="btn big" data-action="close-modal">Entendi</button></div>`);
  return sheet('Turbinar post', `<div class="dlyok"><span class="dlyokic">${ic('bolt', 28)}</span><b>Mostrar este post para mais gente por 24 horas?</b><p class="muted small">Você tem <b>1 turbinar por mês</b> no plano Plus. Quem não segue você também pode ver o post no Início, marcado como "Em destaque". Nada é escondido de ninguém.</p><button class="btn big" data-action="turbo-ok"${t.busy ? ' disabled' : ''}>${ic('bolt', 18)} ${t.busy ? 'Turbinando…' : 'Turbinar agora'}</button><button class="btn big out" data-action="close-modal">Agora não</button></div>`);
}
MODAIS_EXTRA.turbo = () => modalTurbo(); MODAIS_EXTRA.cvint = () => modalCvInt(); MODAIS_EXTRA.cvped = () => modalCvPed(); MODAIS_EXTRA.cvpeds = () => modalCvPeds();
VOLTA_UM.add('cvint'); VOLTA_UM.add('cvped'); VOLTA_UM.add('cvpeds'); VOLTA_UM.add('turbo');
async function abreCv(slug) {
  ui.cvv = {}; if (ui.modal) openOver('cv'); else openModal('cv');
  try { ui.cvv.cv = (await Store.cvVer(slug)).cv; } catch (e) { ui.cvv.err = e.message; }
  if (ui.modal === 'cv') render();
}
MODAIS_EXTRA.cvmeu = () => modalCvMeu(); MODAIS_EXTRA.cv = () => modalCv(); VOLTA_UM.add('cvmeu'); VOLTA_UM.add('cv');
async function cvAcao(a, el) {
  if (a === 'cv-meu') { await abreCvMeu(); return true; }
  if (a === 'cv-copiar' || a === 'cv-share') {
    const url = cvLink(el.dataset.s || (ui.cvm && ui.cvm.slug));
    if (a === 'cv-share' && navigator.share) { try { await navigator.share({ title: 'Meu currículo no UniRad', url }); } catch { /* cancelado */ } return true; }
    try { await navigator.clipboard.writeText(url); toast('Link do currículo copiado.'); } catch { toast(url); } return true;
  }
  if (a === 'cv-ver') { ui.cvv = { cv: ui.cvm && ui.cvm.cv, dono: true }; openOver('cv'); return true; }
  if (a === 'cv-pdf') { cvPdf((ui.modal === 'cv' && ui.cvv && ui.cvv.cv) || (ui.pubCv && ui.pubCv.cv)); return true; }
  if (a === 'cv-int-abrir') { ui.cvInt = { slug: el.dataset.s, nome: el.dataset.n, semConta: !ui.user }; if (ui.modal) openOver('cvint'); else openModal('cvint'); return true; }
  if (a === 'cv-pedidos') { ui.cvPeds = null; openOver('cvpeds'); try { ui.cvPeds = { itens: (await Store.cvMeuPedidos()).pedidos }; } catch (e) { ui.cvPeds = { err: e.message }; } if (ui.modal === 'cvpeds') render(); return true; }
  if (a === 'cv-ped-abrir') { ui.cvPed = {}; if (ui.modal) openOver('cvped'); else openModal('cvped'); try { ui.cvPed.p = (await Store.cvPedido(el.dataset.id)).pedido; } catch (e) { ui.cvPed.err = e.message; } if (ui.modal === 'cvped') render(); return true; }
  if (a === 'cv-ped') {
    const d = ui.cvPed, x = d && d.p; if (!x) return true; const v = el.dataset.v;
    if (v === 'lib') { d.lib = true; render(); return true; }
    if (v === 'copiar') { try { await navigator.clipboard.writeText(el.dataset.c || ''); toast('Contato copiado.'); } catch { toast(el.dataset.c || ''); } return true; }
    if (v === 'chat') { try { if (!x.situacao) await Store.cvPedidoAcao(x.id, { acao: 'responder' }); x.situacao = x.situacao || 2; const r = await Store.chatWith(x.de); ui.stk = []; ui.modal = null; await openChat(r.id, { id: x.de, name: x.nome, avatar: x.avatar || '' }); } catch (e) { toast(e.message); } return true; }
    if (v === 'recusar') { try { await Store.cvPedidoAcao(x.id, { acao: 'recusar' }); x.situacao = 3; render(); toast('Pedido recusado. A pessoa não recebe aviso.'); } catch (e) { toast(e.message); } return true; }
    return true;
  } /* o dono vendo não conta visita */
  if (a === 'cv-salvar') {
    const M = ui.cvm; if (!M) return true;
    const m = { a: false, r: false, b: false, w: false, f: [], t: [] };
    document.querySelectorAll('input[data-cvk]').forEach((i) => { if (!i.checked) return; const k = i.dataset.cvk; if (k === 'f' || k === 't') m[k].push(i.value); else m[k] = true; });
    M.busy = true; render();
    const dsp = document.getElementById('cvdisp'), res = document.getElementById('cvres');
    try { ui.cvm = await Store.cvSalvar(m, M.v2 ? { disponivel: !!(dsp && dsp.checked), resumo: res ? res.value : '' } : {}); toast('Currículo salvo.'); } catch (e) { M.busy = false; toast(e.message); }
    render(); return true;
  }
  return false;
}
/* convite do desafio do quiz (/desafio/CÓDIGO) para quem ainda não tem conta (ou não entrou): depois do cadastro ou da entrada, cai direto no desafio */
function screenPubDesafio() {
  const v = ui.pubDq || {}, d = v.d;
  const card = !d ? `<div class="pubcard"><p class="muted center">${v.err ? 'Este desafio não existe ou já foi apagado.' : 'Carregando…'}</p></div>`
    : `<article class="pubcard qdpub"><span class="qdpubic" aria-hidden="true">⚔️</span><b class="qdtit">${esc(d.dono)} te desafiou</b><p>“Que exame é esse?” · ${d.tipo === '1x1' ? '1 contra 1' : `Grupo de ${d.max}`}</p>
      <div class="qdchips"><span>${d.n} perguntas</span><span>⏱ ${d.vencido ? 'acabou' : 'falta ' + qdFalta(d.falta)}</span><span>🩻 radiologia</span></div></article>`;
  const fim = d && (d.vencido || d.cheio);
  return `<main class="welcome pubpage">
    <div class="pubtop"><span class="wlogo">${emblem({ size: 56, text: false })}</span><b class="brand">UniRad</b></div>
    ${card}
    <p class="muted center">${fim ? (d.vencido ? 'Este desafio já acabou.' : 'Este desafio já está cheio.') + ' Crie sua conta e desafie seus colegas.' : 'Para aceitar, crie a sua conta no UniRad (é grátis). Depois você joga na hora.'}</p>
    <button class="btn big" data-action="go-signup">${fim ? 'Criar conta no UniRad' : 'Criar conta e jogar'}</button>
    <button class="btn out" data-action="go-login">Já tenho conta: entrar</button>
  </main>`;
}
/* página pública do currículo (/cv/NOME) para quem ainda não tem conta */
function screenPubCv() {
  const v = ui.pubCv || {}, cv = v.cv;
  const card = !cv ? `<div class="pubcard"><p class="muted center">${v.err ? 'Este currículo não está disponível.' : 'Carregando…'}</p></div>`
    : `<article class="pubcard cvcard">${cvCartao(cv, cv.foto ? `/cv/${cv.slug}/foto` : '')}${cvBotoes(cv, true)}</article>`;
  return `<main class="welcome pubpage">
    <div class="pubtop"><span class="wlogo">${emblem({ size: 56, text: false })}</span><b class="brand">UniRad</b></div>
    ${card}
    <p class="lead">Currículo no UniRad</p>
    <p class="muted center">A rede dos profissionais da radiologia. Crie sua conta com seu CRTR.</p>
    <button class="btn big" data-action="go-signup">Criar conta no UniRad</button>
    <button class="btn out" data-action="go-login">Já tenho conta</button>
  </main>`;
}
/* Painel > Selos */
function seloPanel(A) {
  const S = A.selos;
  if (!S) return loadingBox;
  const stat = (t, v) => `<div class="astat"><div class="muted small">${t}</div><div class="av">${v}</div></div>`;
  const who = (x, sub) => `<span class="selwho"${tapU(x.user || x.id, x.name)}>${avatar(x.name, x.avatar, 'sm')}<span><b>${esc(x.name)}${x.blue ? bluebadge() : ''}${x.verde ? gseal(x.verde) : ''}</b><small class="muted">${sub || ''}</small></span></span>`;
  const b = (act, id, label, cls = 'out') => `<button class="btn ${cls} small" data-action="${act}" data-id="${esc(id)}">${label}</button>`;
  const conv = (x) => b('adm-selo-conv', x.id || x.user, 'Conversar');
  const quando = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ped = S.pedidos.length ? S.pedidos.map((x) => `<div class="selrow pgrow">${who(x, `<b class="pgpl">${esc(PLANO_NOME[x.plano] || x.plano)} · ${reaisDe(x.centavos || 0)}</b>${x.descontoPlus ? ` <i class="pgdesc">Desconto do Plus (cheio ${reaisDe(x.cheio)})</i>` : ''}<br>Pagador: ${esc(x.pagador || 'não informado')}<br>${quando(x.t)} · código ${esc(x.id)}`)}${A.recusa === x.id
    ? `<div class="pgrec"><input id="selRecMot" maxlength="140" placeholder="Motivo (ex.: Pix não encontrado)"><div class="arow gap8">${b('adm-selo-recusa', '', 'Cancelar')}${b('adm-selo-recusar', x.id, 'Recusar pagamento', 'out danger')}</div></div>`
    : `<div class="arow gap8">${b('adm-selo-ativar', x.id, 'Ativar', '')}${b('adm-selo-recusa', x.id, 'Recusar')}${b('adm-selo-conv', x.user, 'Conversar')}</div>`}</div>`).join('') : '<p class="muted small">Nenhum pagamento para conferir.</p>';
  const tirar = (x) => (A.tirar === x.id ? b('adm-selo-tirar', x.id, 'Toque de novo para tirar', 'out danger') : b('adm-selo-tirar', x.id, 'Tirar selo', 'out danger'));
  const com = S.com.length ? S.com.map((x) => `<div class="selrow">${who(x, (x.blue ? 'Verificado · ' : 'Sem o azul · ') + (x.ate ? `${PLANO_NOME[x.plano] || x.plano} · vence ${diaMes(x.ate)}${x.cortesia ? ' · depois volta à Cortesia' : ''}${x.gratis ? ' · já usou o mês grátis' : ''}` : 'Cortesia · sem data'))}<div class="arow gap8">${x.ate ? b('adm-selo-renovar', x.id, 'Renovar', '') + b('adm-selo-lembrar', x.id, 'Lembrar') : ''}${conv(x)}${tirar(x)}</div></div>`).join('') : '<p class="muted small">Ninguém com selo verde ainda.</p>';
  const venc = S.vencidos.length ? `<div class="acard"><b>Venceram (últimos 60 dias)</b>${S.vencidos.map((x) => `<div class="selrow">${who(x, `${PLANO_NOME[x.plano] || x.plano} · venceu ${diaMes(x.ate)}`)}<div class="arow gap8">${b('adm-selo-renovar', x.id, 'Renovar', '')}${b('adm-selo-lembrar', x.id, 'Lembrar')}${conv(x)}</div></div>`).join('')}</div>` : '';
  const marc = S.marcadas.length ? S.marcadas.map((x) => `<div class="selrow">${who(x, 'Marcada · aguardando o resgate')}<div class="arow gap8">${conv(x)}${b('adm-cortesia', x.id, 'Desmarcar')}</div></div>`).join('') : '';
  return `<div class="agrid">${stat('Com selo verde', S.com.length)}${stat('Vencem em 7 dias', S.vence7)}${stat('Pagamentos para conferir', S.pedidos.length)}</div>
    <p class="muted small">Pix manual: o membro paga na chave abaixo e toca em "Já paguei". Confira no extrato do banco antes de confirmar. O selo verde só vale para quem já tem o selo azul.</p>
    <div class="acard"><b>Pagamentos para conferir</b>${ped}</div>
    <div class="acard"><b>Chave Pix</b><p class="muted small" style="margin:4px 0 8px">Use a chave aleatória do Pix (nunca CPF, telefone ou e-mail). Vazia: a compra mostra "Em breve".</p><input id="pixIn" maxlength="40" autocomplete="off" spellcheck="false" placeholder="Chave aleatória" value="${esc(S.chave || '')}"><div class="arow gap8" style="margin-top:8px">${b('adm-pix', '', 'Salvar chave', '')}</div></div>
    <div class="acard"><b>Com selo verde</b>${com}</div>${venc}
    <div class="acard"><b>Cortesia UniRad</b><p class="muted small" style="margin:4px 0 8px">Para marcar alguém, vá em Usuários, abra a pessoa (precisa ter o selo azul) e toque em "Marcar Cortesia UniRad". Ela vê no Perfil o botão para resgatar. A Cortesia dá o selo verde do Básico, sem data e sem mensalidade.</p>${marc || '<p class="muted small">Ninguém marcado esperando o resgate.</p>'}</div>`;
}
/* avisos do selo verde no sino (os de vencimento têm o botão Renovar) */
const SELON = ['selo5', 'selo0', 'selox', 'selolemb', 'selook', 'selorec', 'cortesia', 'dest5', 'dest0', 'destx', 'destlemb'], SELO_RENOVA = ['selo5', 'selo0', 'selox', 'selolemb'], DEST_RENOVA = ['dest5', 'dest0', 'destx', 'destlemb'];
function modalEstFix() {
  const e = ui.estFix;
  return sheet('Corrigir dados de estudante', !e ? '<p class="muted small">Carregando…</p>' : `<p class="muted small" style="margin:0 0 10px">Confira e corrija o número da matrícula, a escola e o curso. A matrícula fica em sigilo: só a equipe do UniRad vê.</p>
    <form data-form="estfix" novalidate>
      <label>Número da matrícula <i class="req">*</i><input name="mat" required maxlength="24" value="${esc(e.mat)}" placeholder="Como está na sua escola ou faculdade" autocomplete="off" autocapitalize="characters"></label>
      <div class="muted small" style="margin-top:-6px">Pelo menos 4 letras ou números, com algum número.</div>
      <label>Escola ou faculdade <i class="req">*</i><input name="school" required maxlength="80" value="${esc(e.school)}" placeholder="Ex.: nome da sua escola ou faculdade" autocomplete="off"></label>
      <label>Curso <i class="req">*</i>
        <select name="course" required><option value="">Selecione</option>${EST_CURSOS.map((c) => `<option${e.course === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
      <div class="error" id="formError" role="alert"></div>
      <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Salvar</button></div>
    </form>`);
}
function modalCrtrFix() {
  const c = ui.crtrFix;
  if (!c) return sheet('Corrigir meu CRTR', '<p class="muted small">Carregando…</p>');
  const op = (v) => `<option${c.role === v ? ' selected' : ''}>${v}</option>`;
  return sheet('Corrigir meu CRTR', `<p class="muted small" style="margin:0 0 10px">Corrija o número, a função ou a região do seu CRTR. Ao salvar, sua conta volta para a conferência: o selo azul sai até a equipe do UniRad conferir de novo.</p>
    <form data-form="crtrfix" novalidate>
      <label>Função <i class="req">*</i>
        <select name="role" id="roleSel" required>${op('Técnico em Radiologia')}${op('Tecnólogo em Radiologia')}</select></label>
      <div class="field">Número do CRTR <i class="req">*</i>
        <div class="crtrbox"><input name="crtr" id="crtrIn" inputmode="numeric" autocomplete="off" required maxlength="6" placeholder="00000" value="${esc(c.crtr)}" style="width:calc(5ch + 16px)" aria-label="Número do CRTR, só os números"><span id="crtrLetter">${c.role === 'Tecnólogo em Radiologia' ? 'N' : 'T'}</span></div>
        <div class="muted small">Só os números. A letra (T técnico, N tecnólogo) entra sozinha.</div></div>
      <div class="field">Região do seu CRTR <i class="req">*</i>
        <div class="search">${ic('search', 18)}<input id="regionSearch" value="${esc(ui.regionQuery)}" placeholder="Busque: 19, Amazonas, Pará…" autocomplete="off"></div>
        <div class="picked" id="picked">${pickedHtml()}</div>
        <div class="reglist short" id="reglist">${regionListHtml()}</div>
      </div>
      <p class="muted small">${ic('lock', 14)} Seu CRTR nunca aparece para os outros. No máximo 3 correções por dia.</p>
      <div class="error" id="formError" role="alert"></div>
      <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Salvar correção</button></div>
    </form>`);
}
function modalCrtr() {
  return sheet('Já tenho meu CRTR', `<p class="muted small" style="margin:0 0 10px">Parabéns pela formatura! Informe o seu CRTR e sua conta passa a ser de técnico ou tecnólogo na hora. Seus posts, comentários, seguidores e conversas continuam com você.</p>
    <form data-form="becomecrtr" novalidate>
      <label>Função <i class="req">*</i>
        <select name="role" id="roleSel" required><option value="">Selecione</option><option>Técnico em Radiologia</option><option>Tecnólogo em Radiologia</option></select></label>
      <div class="field">Número do CRTR <i class="req">*</i>
        <div class="crtrbox"><input name="crtr" id="crtrIn" inputmode="numeric" autocomplete="off" required maxlength="6" placeholder="00000" style="width:calc(5ch + 16px)" aria-label="Número do CRTR, só os números"><span id="crtrLetter">T</span></div>
        <div class="muted small">Só os números. A letra (T técnico, N tecnólogo) entra sozinha.</div></div>
      <div class="field">Região do seu CRTR <i class="req">*</i>
        <div class="search">${ic('search', 18)}<input id="regionSearch" value="${esc(ui.regionQuery)}" placeholder="Busque: 19, Amazonas, Pará…" autocomplete="off"></div>
        <div class="picked" id="picked">${pickedHtml()}</div>
        <div class="reglist short" id="reglist">${regionListHtml()}</div>
      </div>
      <p class="muted small">${ic('lock', 14)} Seu CRTR nunca aparece para os outros. Depois da troca, o selo amarelo sai e a conta não volta a ser de estudante. A equipe do UniRad confere o CRTR, como faz com todo cadastro novo.</p>
      <div class="error" id="formError" role="alert"></div>
      <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Confirmar meu CRTR</button></div>
    </form>`);
}
function modalRegPick() {
  const cur = Number(ui.user.region);
  return sheet('Trocar região', `<p class="muted small" style="margin:0 0 8px">Escolha a região do CRTR onde você está registrado. A região define o que aparece em "Minha região" e no bloco "Na sua região".</p>
    <div class="list">${Array.from({ length: 19 }, (_, i) => i + 1).map((r) => `<button type="button" class="lrow" data-action="tr-pick" data-v="${r}" ${r === cur ? 'aria-current="true"' : ''}><span><b>${r}ª Região</b><small class="muted">${esc(TR_NOMES[r])}</small></span>${r === cur ? '<span class="badge2">Atual</span>' : ic('chev', 18)}</button>`).join('')}</div>`);
}
function modalRegConf() {
  const to = ui.trTo, from = Number(ui.user.region);
  return sheet('Confirmar troca', `<div class="trbox"><span class="trfrom">${esc(trLabel(from))}</span>${ic('chev', 18)}<b class="trto">${esc(trLabel(to))}</b></div>
    <h5 class="trh">O que muda</h5>
    <ul class="trul"><li>"Minha região" no Início passa a mostrar a ${to}ª Região.</li><li>O bloco "Na sua região" (aba Direitos) mostra o sindicato e as convenções da ${to}ª.</li><li>Sugestões de colegas "da sua região", alertas de vagas, agenda e locais passam a ser da ${to}ª.</li></ul>
    <h5 class="trh">O que não muda</h5>
    <ul class="trul"><li>Seus posts, atrasos e avaliações já publicados continuam na região em que foram feitos.</li><li>Seguidores, conversas e o número do seu CRTR.</li></ul>
    <p class="trlim">${ic('alert', 14)}<span>Depois de trocar, você só poderá trocar de novo em 30 dias.</span></p>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button type="button" class="btn" style="flex:2" data-action="tr-ok">Trocar para a ${to}ª Região</button></div>`);
}
function modalEditProfile() {
  /* voltou da tela de links: mantém o que já tinha digitado */
  const d = ui.pfDraft;
  return sheet('Editar perfil', profileForm(d ? { ...ui.user, name: d.dname, bio: d.bio, workplace: d.workplace, trainings: d.trainings, experience: d.experience, cover: Number(d.cover) || 0 } : ui.user));
}
/* lista de links (ver todos) */
function modalLinksView() {
  const l = ui.linksView || [];
  return sheet('Links', `<div class="lklist">${l.map((x) => `<button type="button" class="lkitem" data-action="open-link" data-url="${esc(x.url)}">${ic('link', 18)}<span><b>${esc(linkLabel(x))}</b><small class="muted">${esc(String(x.url).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""))}</small></span></button>`).join('')}</div>`);
}
/* editar links: lista + "Adicionar link" (até 3) */
function modalLinksEdit() {
  const e = ui.lk; if (!e) return '';
  return sheet('Links', `<div class="lklist">${e.links.map((x, k) => `<button type="button" class="lkitem" data-action="link-open-edit" data-i="${k}">${ic('link', 18)}<span><b>${esc(linkLabel(x))}</b><small class="muted">${esc(x.url)}</small></span>${ic('chev', 18)}</button>`).join('')}</div>
    ${e.links.length < 3 ? `<button type="button" class="btn out lkadd" data-action="link-open-edit" data-i="-1">${ic('plus', 16)} Adicionar link</button>` : '<p class="muted small center">Você já tem 3 links, o máximo.</p>'}
    <p class="muted small">Até 3 links. Só endereços http:// ou https://. Quem toca no link vê um aviso antes de sair do UniRad.</p>`);
}
/* tela "Adicionar link": URL e Título, confirmar (✓) no canto superior direito */
function modalLinkForm() {
  const e = ui.lk; if (!e || !e.cur) return '';
  const c = e.cur;
  return `<div class="overlay lkpage" data-action="close-modal"><div class="lkscreen" role="dialog" aria-label="${c.i < 0 ? 'Adicionar link' : 'Editar link'}" data-stop="1">
    <div class="lkhead"><button type="button" class="ghost" data-action="close-modal" aria-label="Voltar">${ic('back', 22)}</button><h3>${c.i < 0 ? 'Adicionar link' : 'Editar link'}</h3><button type="button" class="ghost lkok" data-action="link-save" aria-label="Confirmar">${ic('check', 24)}</button></div>
    <form data-form="linkf" novalidate><label>URL<input id="lkurl" name="url" inputmode="url" autocomplete="url" autocapitalize="off" spellcheck="false" maxlength="300" placeholder="https://" value="${esc(c.url)}"></label>
    <label>Título<input id="lktitle" name="title" maxlength="30" placeholder="Ex.: Meu currículo" value="${esc(c.title)}"></label>
    <div class="error" id="formError" role="alert"></div></form>
    ${c.i >= 0 ? '<button type="button" class="lkdel" data-action="link-del">Remover link</button>' : ''}</div></div>`;
}
/* conta oficial: bio e links (só o fundador) */
function modalOfcEdit() {
  const e = ui.ofcEd; if (!e) return '';
  return sheet('Editar perfil do UniRad', `<form data-form="ofcp" novalidate><label>Bio<textarea name="bio" rows="3" maxlength="160" data-count="ofcN">${esc(e.bio)}</textarea></label><div id="bmlist" class="mlist pml" hidden></div>
    <p class="muted small fcount" style="margin-top:-4px">Emojis, quebras de linha e @menções. <span id="ofcN">${[...e.bio].length}</span>/160</p>
    <button type="button" class="lrow lkrow" data-action="links-edit" data-k="ofc"><span>Links</span><span class="lkn">${e.links.length}</span>${ic('chev', 18)}</button>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Salvar</button></div></form>`);
}
async function loadMyPosts() {
  if (Store.mode !== 'api' || !ui.user) return;
  const id = ui.user.id;
  try {
    if (!ui.myPosts) { ui.myPosts = (await Store.userPosts(id)).posts; if (ui.tab === 'perfil') render(); }
  } catch { ui.myPosts = []; if (ui.tab === 'perfil') render(); }
}
const photoGrid = (list, empty) => { const ph = (list || []).filter((p) => p.image); return ph.length ? `<div class="pgrid">${ph.map((p) => `<button class="pgi" ${celular() ? `data-action="st-post" data-id="${p.id}" aria-label="Abrir publicação"` : `data-action="zoom" data-src="${esc(imgUrl(p.image))}" aria-label="Ampliar foto"`}><img src="${thumbUrl(p.image)}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>` : emptyState('camera', 'Nenhuma foto ainda', empty); };
/* ---------- Hobbies e gostos + "Pessoas em comum" (migração 0040) ----------
   Lista fechada (ninguém digita texto), até 5 por grupo. No perfil: até 3 bolinhas (1 hobby, 1 música e 1 série ou filme;
   o que é em comum vem primeiro) e o selinho "+N", que abre a folha com tudo. Só aparece quando o servidor já tem as tabelas
   (ui.user.gostos existe). Nunca usa posts: nada anônimo é revelado. */
const GOSTO_GRUPOS = [['hobby', 'Hobbies'], ['musica', 'Música'], ['tela', 'Séries e filmes']];
const GOSTO = {};
[
  ['hobby', [['futebol', 'Futebol', '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 3v4.5M16 10.4l4.3-1.4M14.5 15l2.7 3.7M9.5 15l-2.7 3.7M8 10.4 3.7 9"/>'],
    ['academia', 'Academia', '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>'],
    ['corrida', 'Corrida', '<circle cx="14" cy="4.5" r="1.8"/><path d="M9 21l3-6 3 2v5M7 11l3-3h4l2 4 3 1M12 15l-1-4"/>'],
    ['bike', 'Bike', '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9 8 6H6M15 9l-3 7"/>'],
    ['guitarra', 'Guitarra', '<path d="M20 4l-6.5 6.5M18 3l3 3"/><path d="M13 10.5a3.5 3.5 0 0 0-5 .5c-.8 1-1.5 1.2-3 1.5A3 3 0 0 0 3.5 18 4 4 0 0 0 9 19.5c.3-1.5.5-2.2 1.5-3a3.5 3.5 0 0 0 .5-5"/><circle cx="9" cy="15" r="1"/>'],
    ['bateria', 'Bateria', '<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9M8 3l3 5M16 3l-3 5"/>'],
    ['teclado', 'Teclado', '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 6v7M12 6v7M17 6v7"/>'],
    ['canto', 'Canto', '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>'],
    ['games', 'Games', '<path d="M6 8h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 13H9l-1.6 1.8A3 3 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/><path d="M7 11v2M6 12h2M16 11h.01M18 13h.01"/>'],
    ['moto', 'Moto', '<circle cx="5" cy="16" r="3"/><circle cx="19" cy="16" r="3"/><path d="M5 16h5l3-5h4l2 5M13 11l-2-4H8M15 7h3"/>'],
    ['carro', 'Carro', '<path d="M5 17H3v-5l2-5h14l2 5v5h-2M3 12h18M9.5 17h5"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>'],
    ['pesca', 'Pesca', '<path d="M3 12c3-4 6.5-5.5 10.5-5 3 .4 5.3 2.3 6.5 5-1.2 2.7-3.5 4.6-6.5 5-4 .5-7.5-1-10.5-5z"/><path d="M3 12 1 9v6z"/><circle cx="15.5" cy="11" r=".7"/>'],
    ['viagem', 'Viagem', '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'],
    ['leitura', 'Leitura', '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>'],
    ['familia', 'Família', '<circle cx="8" cy="6" r="2.5"/><circle cx="16" cy="6" r="2.5"/><circle cx="12" cy="13" r="2"/><path d="M4 21v-6a4 4 0 0 1 4-4M20 21v-6a4 4 0 0 0-4-4M9 21v-2a3 3 0 0 1 6 0v2"/>'],
    ['pets', 'Pets', '<circle cx="5.5" cy="10" r="2"/><circle cx="9.5" cy="5.5" r="2"/><circle cx="14.5" cy="5.5" r="2"/><circle cx="18.5" cy="10" r="2"/><path d="M12 12c-3 0-6 4-6 6.5 0 1.7 1.5 2.5 3 2.5 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.5 0 3-.8 3-2.5C18 16 15 12 12 12z"/>'],
    ['concurso', 'Concurso', '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6"/>'],
    ['danca', 'Dança', '<circle cx="13" cy="4" r="2"/><path d="M8 9l4-2 3 3 4 1M12 7l-1 6 3 3v5M11 13l-4 3-2 4"/>'],
    ['culinaria', 'Culinária', '<path d="M6 13.9A4 4 0 0 1 7.5 6a5 5 0 0 1 9 0A4 4 0 0 1 18 13.9V20H6zM6 17h12"/>']]],
  ['musica', [['sertanejo', 'Sertanejo', '<path d="M3 15c3 2 15 2 18 0M6 15c0-4 1-9 3-9 1 0 2 1 3 1s2-1 3-1c2 0 3 5 3 9"/>'],
    ['pagode', 'Pagode', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><path d="M12 4v1.5M12 18.5V20M4 12h1.5M18.5 12H20"/>'],
    ['forro', 'Forró', '<path d="M4 7h3v10H4zM17 7h3v10h-3zM7 8l2.5 8L12 8l2.5 8L17 8"/>'],
    ['rock', 'Rock', '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M16 11V5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2a1.5 1.5 0 0 1 3 0M11 11h5"/>'],
    ['mpb', 'MPB', '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'],
    ['funk', 'Funk', '<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><circle cx="12" cy="6.5" r="1.2"/>'],
    ['eletronico', 'Eletrônico', '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>'],
    ['rap', 'Rap', '<circle cx="15" cy="9" r="5"/><path d="M11.5 12.5 4 20l1 1 7.5-7.5"/>'],
    ['brega', 'Brega', '<path d="M9 18V6l10-2v8"/><circle cx="6.5" cy="18" r="2.5"/><path d="M17 21s-3-1.8-3-3.8a1.5 1.5 0 0 1 3-.7 1.5 1.5 0 0 1 3 .7c0 2-3 3.8-3 3.8z"/>'],
    ['antigas', 'Músicas antigas', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 6a6 6 0 0 0-6 6"/>'],
    ['internacional', 'Internacional', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>']]],
  ['tela', [['acao', 'Ação', '<path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z"/>'],
    ['comedia', 'Comédia', '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9.5h.01M15 9.5h.01"/>'],
    ['terror', 'Terror', '<path d="M5 21V10a7 7 0 0 1 14 0v11l-2.5-2-2.3 2-2.2-2-2.2 2-2.3-2z"/><path d="M9.5 10h.01M14.5 10h.01"/>'],
    ['romance', 'Romance', '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/>'],
    ['dorama', 'Dorama', '<circle cx="12" cy="12" r="2"/><path d="M12 10c-2-4 0-7 0-7s2 3 0 7M14 12c4-2 7 0 7 0s-3 2-7 0M12 14c2 4 0 7 0 7s-2-3 0-7M10 12c-4 2-7 0-7 0s3-2 7 0"/>'],
    ['anime', 'Anime', '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'],
    ['documentario', 'Documentário', '<rect x="2" y="7" width="14" height="10" rx="2"/><path d="M16 11l6-3v8l-6-3"/>'],
    ['ficcao', 'Ficção', '<path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>'],
    ['drama', 'Drama', '<path d="M3 4h10v6a5 5 0 0 1-10 0z"/><path d="M6 8h.01M10 8h.01M6 12a2.5 2.5 0 0 1 4 0"/><path d="M14 9h7v6a5 5 0 0 1-8.5 3.5"/><path d="M16 12h.01M19 12h.01M16 15a2.5 2.5 0 0 0 3 0"/>'],
    ['suspense', 'Suspense', '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
    ['desenho', 'Desenho', '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'],
    ['novela', 'Novela', '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M17 2l-5 5-5-5"/>']]]
].forEach(([g, l]) => l.forEach(([id, n, p]) => { GOSTO[id] = [g, n, p]; }));
const GOSTO_MAX = 5;
const gIc = (id, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(GOSTO[id] || [])[2] || ''}</svg>`;
const gNome = (id) => (GOSTO[id] ? GOSTO[id][1] : '');
const gOn = () => Store.mode === 'api' && !!(ui.user && ui.user.gostos) && !atuOn();
const gMeus = () => (ui.user && ui.user.gostos ? ui.user.gostos.itens.filter((i) => GOSTO[i]) : []);
const gPrimeiro = (n) => String(n || '').trim().split(/\s+/)[0];
/* até 3 bolinhas: 1 hobby, 1 música e 1 série/filme (o que é em comum primeiro); faltando grupo, completa com o que sobrou */
function gTres(itens, eq) {
  const ord = (l) => [...l.filter((x) => eq.has(x)), ...l.filter((x) => !eq.has(x))];
  const gr = GOSTO_GRUPOS.map(([k]) => ord(itens.filter((i) => GOSTO[i] && GOSTO[i][0] === k)));
  const out = gr.map((l) => l[0]).filter(Boolean), resto = gr.flatMap((l) => l.slice(1));
  while (out.length < 3 && resto.length) out.push(resto.shift());
  return out;
}
function gBolinhas(itens, comum, uid) {
  itens = (itens || []).filter((i) => GOSTO[i]);
  if (!itens.length) return '';
  const eq = new Set(comum || []), l = gTres(itens, eq), n = itens.length - l.length;
  return `<div class="gbubs" role="group" aria-label="Hobbies e gostos">${l.map((id, i) => { const ult = i === l.length - 1 && n > 0; return `<button type="button" class="gbub${eq.has(id) ? ' eq' : ''}" data-action="gostos-ver" data-id="${esc(uid)}" aria-label="${esc(gNome(id))}${ult ? ` e mais ${n}` : ''}. Ver todos os hobbies e gostos"><i>${gIc(id)}</i><span>${esc(gNome(id))}</span>${ult ? `<b class="gn" aria-hidden="true">+${n}</b>` : ''}</button>`; }).join('')}</div>`;
}
const gFaixa = (comum) => ((comum || []).length ? `<div class="gcom">${ic('users', 18)}<span>Vocês têm em comum: <b>${comum.filter((i) => GOSTO[i]).map((i) => esc(gNome(i))).join(' • ')}</b></span></div>` : '');
const gLinhas = (t) => String(t || '').split('\n').map((s) => s.replace(/^[-•*\s]+/, '').trim()).filter(Boolean);
const gConq = (b) => (b || []).filter((x) => x.id !== 'verificado');
/* três atalhos: Capacitações, Experiências e Conquistas (medalhas automáticas) */
function gAtalhos(u, me) {
  const c = [['cap', 'cap', gLinhas(u.trainings).length, 'Capacitações'], ['exp', 'briefcase', gLinhas(u.experience).length, 'Experiências'], ['conq', 'medal', gConq(u.badges).length, 'Conquistas']];
  return `<div class="gatl">${c.map(([t, i, n, l]) => `<button type="button" data-action="atalho" data-t="${t}" data-me="${me ? 1 : 0}" aria-label="${l}: ${n}"><i>${ic(i, 20)}</i><b>${n}</b><span>${l}</span></button>`).join('')}</div>`;
}
/* bio em 3 linhas: o "ver mais" só aparece quando passa de 3 linhas (medido depois de desenhar) */
function gResumo() {
  const m = gMeus(); if (!m.length) return 'Nenhum escolhido';
  const n = (k) => m.filter((i) => GOSTO[i][0] === k).length, h = n('hobby'), mu = n('musica'), t = n('tela');
  return [h ? `${h} ${h === 1 ? 'hobby' : 'hobbies'}` : '', mu ? `${mu} ${mu === 1 ? 'música' : 'músicas'}` : '', t ? `${t} ${t === 1 ? 'série ou filme' : 'séries e filmes'}` : ''].filter(Boolean).join(' · ');
}
const celular = () => window.matchMedia('(max-width:1023px)').matches;
/* bio cortada em 3 linhas: no celular, tocar em qualquer parte do texto (ou em "mais"/"menos") abre e fecha; links e @ da bio continuam com o toque deles */
const gBio = (u, html, cls) => (celular() ? gBioCel(u, html, cls) : gBio0(u, html, cls));
const gBioCel = (u, html, cls) => { const t = cls === 'pbio' ? 'p' : 'div', ab = ui.bioOpen === u.id; return `<${t} class="${cls}${ab ? ' bab' : ' bclamp'}" data-action="bio-mais" data-id="${esc(u.id)}"${ab ? ' role="button" tabindex="0" aria-expanded="true"' : ''}>${html}</${t}><button type="button" class="bmore" data-action="bio-mais" data-id="${esc(u.id)}" aria-expanded="${ab}"${ab ? '' : ' hidden'}>${ab ? 'menos' : 'mais'}</button>`; };
const gBio0 = (u, html, cls) => (ui.bioOpen === u.id ? `<${cls === 'pbio' ? 'p' : 'div'} class="${cls}">${html}</${cls === 'pbio' ? 'p' : 'div'}>` : `<${cls === 'pbio' ? 'p' : 'div'} class="${cls} bclamp">${html}</${cls === 'pbio' ? 'p' : 'div'}><button type="button" class="bmore" data-action="bio-mais" data-id="${esc(u.id)}" hidden>ver mais</button>`);
/* convite único "Mostrar quando estou online?" (quem tem conta e nunca ligou a chave). Abriu: não aparece de novo. */
function modalPresConv() {
  return sheet('Mostrar quando você está online?', `<div class="pconv"><p><span class="pcdot" aria-hidden="true"></span>Com isso ligado, os colegas veem uma <b>bolinha verde</b> no seu avatar quando você está no app, e "Ativo há…" depois.</p>
    <p class="muted small">Desligado, você também não vê a dos outros. Nunca aparece em nada anônimo. Dá para mudar quando quiser em Perfil › Configurações.</p>
    <div class="row gap8 pcbt"><button type="button" class="btn out" data-action="close-modal">Agora não</button><button type="button" class="btn gold" data-action="pres-conv-on">Ativar</button></div></div>`);
}
function presConvite() {
  if (!ui.user || !ui.user.presencaConvite || Store.mode !== 'api') return;
  setTimeout(() => {
    if (!ui.user || !ui.user.presencaConvite || ui.modal || ui.tab !== 'inicio' || document.hidden) return;
    ui.user.presencaConvite = false;
    Store.presencaVista().catch(() => {});
    openModal('presconv');
  }, 1500);
}
/* comentário longo: o "ver mais" só aparece quando o texto passa de 4 linhas */
function cMede() {
  document.querySelectorAll('.cclamp').forEach((el) => { const b = el.nextElementSibling; if (b && b.classList.contains('cmais')) b.hidden = !(el.scrollHeight > el.clientHeight + 2); });
}
function gBioMede() {
  cMede();
  document.querySelectorAll('.bclamp').forEach((el) => { const b = el.nextElementSibling; const corta = el.scrollHeight > el.clientHeight + 2; if (b && b.classList.contains('bmore')) b.hidden = !corta; if (el.dataset.action && corta) { el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-expanded', 'false'); el.setAttribute('aria-label', 'Ver bio inteira'); } });
}
function modalGostos() {
  const g = ui.gview || { itens: [], comum: [] }, eq = new Set(g.comum || []);
  const grp = GOSTO_GRUPOS.map(([k, t]) => { const l = g.itens.filter((i) => GOSTO[i] && GOSTO[i][0] === k); return `<div class="ggrp"><h4>${t}</h4><div class="gchips">${l.length ? l.map((id) => `<span class="gchip${eq.has(id) ? ' eq' : ''}">${gIc(id, 18)}${esc(gNome(id))}</span>`).join('') : '<span class="gvazio">Nada por aqui</span>'}</div></div>`; }).join('');
  return sheet(g.me ? 'Seus hobbies e gostos' : `Hobbies e gostos de ${g.nome}`, `${g.me ? '' : `<span class="gaviso">${ic('users', 16)} Em comum com você: ${eq.size}</span>`}${grp}${g.me ? `<button class="btn out" data-action="gostos-edit">${ic('edit', 16)} Mudar meus hobbies e gostos</button>` : `${eq.size ? '<p class="muted small gnota">Em amarelo: o que vocês dois escolheram.</p>' : ''}${g.mostrar === false ? '<p class="muted small gnota">Esta pessoa mostra só o que vocês têm em comum.</p>' : ''}`}`);
}
function modalAtalho() {
  const a = ui.atl || {}, u = (a.me ? ui.user : ui.viewUser) || {}, nm = gPrimeiro(u.name);
  const T = { cap: ['Capacitações', 'Minhas capacitações', gLinhas(u.trainings)], exp: ['Experiências', 'Minhas experiências', gLinhas(u.experience)] };
  if (a.t === 'conq') {
    const l = gConq(u.badges);
    return sheet(a.me ? 'Minhas conquistas' : `Conquistas de ${nm}`, l.length ? `${l.map((x) => `<div class="gmed"><i>${ic('medal', 22)}</i><span><b>${esc(x.name)}</b><small>${esc(x.desc)}</small></span></div>`).join('')}<p class="muted small gnota">As conquistas chegam sozinhas, conforme ${a.me ? 'você participa' : 'a pessoa participa'}.</p>` : emptyState('medal', 'Nenhuma conquista ainda', a.me ? 'Publique, ganhe raios e seguidores: as conquistas chegam sozinhas.' : 'As conquistas chegam sozinhas, conforme a pessoa participa.'));
  }
  const [t, tm, l] = T[a.t] || T.cap;
  return sheet(a.me ? tm : `${t} de ${nm}`, l.length ? `<ul class="glist">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : emptyState(a.t === 'exp' ? 'briefcase' : 'cap', 'Nada por aqui ainda', a.me ? 'Você pode preencher no Editar perfil.' : 'Esta pessoa ainda não preencheu.'));
}
function modalGostosEdit() {
  const e = ui.ged || { sel: [] }, S = new Set(e.sel);
  const grp = GOSTO_GRUPOS.map(([k, t]) => { const l = Object.keys(GOSTO).filter((i) => GOSTO[i][0] === k); return `<div class="ggrp"><h4><span>${t}</span><span id="gcnt-${k}">${l.filter((i) => S.has(i)).length}/${GOSTO_MAX}</span></h4><div class="gchips">${l.map((id) => `<button type="button" class="gchip${S.has(id) ? ' on' : ''}" data-action="ged-tog" data-id="${id}" aria-pressed="${S.has(id)}">${gIc(id, 18)}${esc(gNome(id))}</button>`).join('')}</div></div>`; }).join('');
  return sheet('Hobbies e gostos', `<p class="gintro">Escolha até ${GOSTO_MAX} em cada grupo. Exemplo: futebol, guitarra, academia. É assim que você encontra pessoas parecidas com você.</p>
    <p class="gpriv">${ic('lock', 15)} Só aparece se você deixar.</p>${grp}
    <div class="list gsws"><label class="lrow"><span>Mostrar meus hobbies no perfil<small class="muted">Desligado: você continua nas conexões, mas quem vê seu perfil só enxerga o que tem em comum com você.</small></span><input type="checkbox" class="sw" data-action="ged-sw" data-k="mostrar" ${e.mostrar !== false ? 'checked' : ''}></label>
    <label class="lrow"><span>Aparecer em Pessoas em comum<small class="muted">Desligado: você não aparece nas sugestões de ninguém.</small></span><input type="checkbox" class="sw" data-action="ged-sw" data-k="sugerir" ${e.sugerir !== false ? 'checked' : ''}></label></div>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button type="button" class="btn" style="flex:2" data-action="ged-save"${e.busy ? ' disabled' : ''}>${e.busy ? 'Salvando…' : 'Salvar'}</button></div>`);
}
/* Início: cartão "Pessoas em comum" (logo depois do 1º post) ou o convite para quem ainda não escolheu */
async function loadGsug() {
  ui.gsug = { people: null };
  try { const r = await Store.gostosSug(); ui.gsug = { people: r.people || [] }; } catch { ui.gsug = { people: [] }; }
  if (ui.tab === 'inicio' && !ui.modal) render();
}
function gInicio() {
  if (!gOn() || ui.cat !== 'tudo') return '';
  if (!gMeus().length) return `<button type="button" class="gconv ginv" data-action="gostos-edit"><i>${ic('users', 18)}</i><span><b>Ache colegas parecidos com você</b><small class="muted">Escolha seus hobbies e gostos</small></span>${ic('chev', 18)}</button>`;
  if (!ui.gsug) { loadGsug(); return ''; }
  const l = (ui.gsug.people || []);
  if (!l.length) return '';
  return `<section class="gppl" aria-label="Pessoas em comum"><h3>${ic('users', 18)} Pessoas em comum</h3><p>Colegas com gostos parecidos com os seus</p><div class="gtrk">${l.map((p) => { const mot = [...(p.motivo || []).filter((i) => GOSTO[i]).map(gNome), ...(p.regiao ? ['Mesma região'] : [])].join(' • '); return `<div class="gpc"><button type="button" class="gpp" data-action="view-user" data-id="${esc(p.id)}">${presAvId(avatar(p.name, p.avatar, 'lg'), p.id)}<span class="gnm"><span>${esc(p.name)}</span>${selo(p)}</span>${presLn(p.id)}<small class="muted">${esc(p.role || '')}</small></button><span class="gwhy">${gIc((p.motivo || [])[0] || '', 16)}<span>${esc(mot)}</span></span><div class="gbt"><button class="btn out" data-action="chat-with" data-id="${esc(p.id)}">${ic('msg', 15)} Conversar</button><button class="btn ${p.st ? 'out' : 'navy'}" data-action="gs-follow" data-id="${esc(p.id)}">${p.st ? 'Seguindo' : 'Seguir'}</button></div></div>`; }).join('')}</div></section>`;
}
const badgesHtml = (b) => (b && b.length ? `<div class="bdgs">${b.map((x) => `<span class="bdg" title="${esc(x.desc)}">${ic('bolt', 13)} ${esc(x.name)}</span>`).join('')}</div>` : '');
const ptabs = (cur, act) => `<div class="segtabs ptabs" role="group" aria-label="Seção">${[['posts', 'Publicações', 'grade'], ['fotos', 'Fotos', 'foto']].map(([v, t, i]) => `<button class="${cur === v ? 'on' : ''}" data-action="${act}" data-v="${v}" aria-label="${t}">${celular() ? ic(i, 24) : t}</button>`).join('')}</div>`;
/* números como no Instagram (só celular): até 9.999 com ponto; depois "12,3 mil" e "1,2 mi" */
const nAbr = (n) => { n = n | 0; if (!celular()) return String(n); const f = (v) => (Math.floor(v * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 }); return n >= 1e6 ? f(n / 1e6) + ' mi' : n >= 1e4 ? f(n / 1e3) + ' mil' : n.toLocaleString('pt-BR'); };
const rotPub = (n, des) => (celular() ? ((n | 0) === 1 ? 'publicação' : 'publicações') : des);
function myPostsSection() {
  const list = ui.myPosts;
  if (!list) loadMyPosts();
  const ft = ui.profTab === 'fotos';
  return `<h4 class="usec" id="mypostsec" style="margin:16px 4px 6px">Suas publicações</h4>${ptabs(ft ? 'fotos' : 'posts', 'prof-tab')}
    <div class="myposts">${!list ? loadingBox : ft ? photoGrid(list, 'As fotos que você publicar aparecem aqui.') : list.map(postCard).join('') || `<div class="gpub"><i>${ic('medal', 26)}</i><b>Faça sua primeira publicação</b><p>E ganhe a conquista Primeira publicação</p><button class="btn" data-action="new-post">${ic('plus', 16)} Publicar agora</button><button class="linkbtn small gapres" data-action="post-apresento">Sugestão: “Me apresento…”</button></div>`}</div>`;
}
/* ---- Mensagens do UniRad (modo UniRad): o que chegou pelo "Fale com o UniRad"; as conversas pessoais ficam escondidas ---- */
async function loadOfcMsg() {
  try { ui.ofcMsg = (await Store.adminFeedback()).items || []; } catch (e) { ui.ofcMsg = []; toast(e.message); }
  if (ui.modal === 'ofcmsg') render();
}
function modalOfcMsg() {
  const l = ui.ofcMsg;
  const rows = !l ? loadingBox : l.length ? l.map((f) => `<div class="omrow"><span class="omic ${f.kind !== 'sugestao' ? 'bug' : ''}">${ic(f.kind !== 'sugestao' ? 'alert' : 'msg', 18)}</span><span class="omtx"><b>${f.kind === 'bug' ? 'Problema' : f.kind === 'denuncia' ? 'Denúncia' : 'Sugestão'}</b> <small class="muted">de ${esc(f.who)} · ${ago(f.t)}</small><small>${esc(f.text)}</small></span><button class="btn out sm" data-action="adm-fbdone" data-id="${f.id}">Resolvido</button></div>`).join('') : emptyState('msg', 'Nenhuma mensagem nova', 'O que as pessoas mandarem pelo "Fale com o UniRad" aparece aqui.');
  return sheet('Mensagens do UniRad', `<p class="muted small omnote"><span class="avofc">${logo(18, 'omn')}</span> Enviadas pelo "Fale com o UniRad". Suas conversas pessoais ficam escondidas enquanto você atua como UniRad.</p><div class="omlist">${rows}</div>`);
}
/* atalho do Painel do fundador no canto da capa do Perfil (só o fundador; o de Configurações continua) */
const fndBtn = () => `<button type="button" class="pfnd" data-action="open-admin">${ic('shield', 15)}<span>Painel do fundador</span></button>`;
/* ---- Perfil do UniRad: na aba Perfil enquanto o fundador atua como UniRad ---- */
async function loadOfcProf(more) {
  const o = ui.ofcProf || (ui.ofcProf = { u: null, posts: null, more: false, busy: false });
  if (o.busy) return; o.busy = true;
  try {
    if (!more) { const [u, r] = await Promise.all([Store.getUser('unirad'), Store.userPosts('unirad')]); o.u = u; o.posts = r.posts; o.more = !!r.more; }
    else { const last = o.posts[o.posts.length - 1]; const r = await Store.userPosts('unirad', false, last && (last.ck ? `${last.t}~${last.ck}` : last.t)); const have = new Set(o.posts.map((p) => p.id)); o.posts = o.posts.concat(r.posts.filter((p) => !have.has(p.id))); o.more = !!r.more; }
  } catch (e) { if (!o.posts) o.posts = []; toast(e.message); }
  o.busy = false; if (ui.tab === 'perfil' && ui.ofcProf === o) render();
}
function screenProfileOfc() {
  const o = ui.ofcProf;
  if (!o) { loadOfcProf(); return `<main class="prof">${loadingBox}</main>`; }
  const u = o.u || { posts: 0, followers: 0, bio: '', links: [] };
  const pic = `<span class="avofc huge">${logo(96, 'perfofc')}</span>`;
  const n = (ui.user && ui.user.ofcUnread) || 0;
  const stats = `<div class="pstats rede ofcst"><button type="button" data-action="u-posts"><b>${nAbr(u.posts)}</b><span>${rotPub(u.posts, (u.posts | 0) === 1 ? 'post' : 'posts')}</span></button><button type="button" data-action="u-list" data-id="unirad" data-t="followers"><b>${nAbr(u.followers)}</b><span>seguidores</span></button></div>`;
  const list = o.posts === null ? loadingBox : o.posts.length ? o.posts.map(postCard).join('') : emptyState('msg', 'Nenhuma publicação do UniRad ainda', 'Os posts publicados como UniRad aparecem aqui.', 'open-announce', 'Publicar aviso');
  return `<main class="prof ofcprof">
    <section class="phero ig ofcp"><div class="pcover cv0"></div>${ui.user && ui.user.admin ? fndBtn() : ''}
      <div class="pig"><button class="pav" data-action="zoom" data-src="${ofcPic()}" aria-label="Ampliar foto">${pic}</button>${stats}</div>
      <h2 class="pname"><button type="button" class="atusel" data-action="atu-open" aria-haspopup="dialog" aria-label="Atuar como: UniRad. Toque para trocar">UniRad${obadgeS()}${ic('chevd', 20)}</button></h2>
      <div class="muted">Conta oficial</div>
      ${u.bio ? `<p class="pbio">${bioHtml(u.bio, u.bioMents)}</p>` : ''}${linksLine(u.links, 'user', u)}
      <div class="prow"><button class="btn" data-action="open-announce">${ic('plus', 16)} Publicar aviso</button><button class="btn out" data-action="ofc-edit">Editar perfil</button></div>
    </section>
    <div class="list ofcatl">
      <button class="lrow" data-action="open-notifs"><span>Caixa do UniRad<small class="muted">Comentários nos posts do UniRad e respostas aos comentários do UniRad</small></span>${n ? `<b class="ntb">${n > 9 ? '9+' : n}</b>` : ''}${ic('chev', 18)}</button>
      <button class="lrow" data-action="ofc-fb"><span>Mensagens recebidas<small class="muted">Fale com o UniRad: problemas e sugestões enviados</small></span>${ic('chev', 18)}</button>
      <button class="lrow" data-action="share-profile" data-id="unirad" data-name="UniRad"><span>Compartilhar o perfil do UniRad</span>${ic('chev', 18)}</button>
      <button class="lrow atuoff" data-action="atu-off"><span>Sair do modo UniRad<small class="muted">Volta para a sua conta pessoal</small></span>${ic('chev', 18)}</button>
    </div>
    <h4 class="usec" id="mypostsec" style="margin:16px 4px 6px">Publicações do UniRad</h4>
    <div class="myposts">${list}</div>
    ${o.more ? `<div class="feedmore"><button class="btn out" data-action="ofc-more" ${o.busy ? 'disabled' : ''}>${o.busy ? 'Carregando…' : 'Ver mais publicações'}</button></div>` : ''}
  </main>`;
}
/* Lote 5: completar o perfil em 3 passos (foto, hobbies, capacitação). Só o que já existe; some quando os 3 estão feitos. */
function perfilPassos(u) {
  const l = [['foto', 'Foto', !!u.avatar, 'change-avatar']];
  if (gOn()) l.push(['hobbies', 'Hobbies', gMeus().length > 0, 'gostos-edit']);
  l.push(['cap', 'Capacitação', !!String(u.trainings || '').trim(), 'edit-profile']);
  return l;
}
function perfilCompleta(u) {
  if (Store.mode !== 'api' || !u || atuOn()) return '';
  const l = perfilPassos(u), f = l.filter((x) => x[2]).length;
  if (f === l.length) return '';
  return `<section class="pcomp" aria-label="Complete seu perfil"><div class="pcomph"><b>Complete seu perfil</b><span class="muted small">${f} de ${l.length}</span></div><div class="pcbar" role="progressbar" aria-valuemin="0" aria-valuemax="${l.length}" aria-valuenow="${f}"><i style="width:${Math.round((f / l.length) * 100)}%"></i></div><div class="pcsteps">${l.map(([k, t, ok, a]) => ok ? `<span class="pcst ok" data-k="${k}">${ic('check', 14)} ${t}</span>` : `<button type="button" class="pcst" data-k="${k}" data-action="${a}">${ic('plus', 14)} ${t}</button>`).join('')}</div></section>`;
}
function screenProfile() {
  if (atuOn()) return screenProfileOfc();
  const u = ui.user, api = Store.mode === 'api';
  const row = (act, label, cls = '') => `<button class="lrow ${cls}" data-action="${act}"><span>${label}</span>${ic('chev', 18)}</button>`;
  return `<main class="prof">
    <section class="phero ig"><div class="pcover cv${(u.cover | 0)}"></div>${api && u.admin ? fndBtn() : ''}
      <div class="pig"><div class="avwrap">${bigAv({ ...u, ring: myRing() }, 'xl')}${api ? `<input type="file" id="avatarIn" accept="image/*" hidden><button class="avedit" data-action="change-avatar" aria-label="Trocar foto">${ic('camera', 16)}</button>` : ''}</div>${api && u.posts !== undefined ? `<div class="pstats rede"><button type="button" data-action="u-posts"><b>${celular() ? nAbr(u.posts) : u.posts}</b><span>${rotPub(u.posts, u.posts === 1 ? 'post' : 'posts')}</span></button><button type="button" data-action="open-followers"><b>${nAbr(u.followers)}</b><span>${u.followers === 1 ? 'seguidor' : 'seguidores'}</span></button><button type="button" data-action="open-following"><b>${nAbr(u.following)}</b><span>seguindo</span></button></div>` : ''}</div>
      <h2 class="pname">${api && u.admin ? `<button type="button" class="atusel" data-action="atu-open" aria-haspopup="dialog" aria-label="Atuar como: ${atuOn() ? 'UniRad' : esc(u.name)}. Toque para trocar">${esc(u.name)}${xbadge(u)}${ic('chevd', 20)}</button>` : `${esc(u.name)}${xbadge(u, true)}`}</h2>
      <div class="muted">${esc(u.role)} · ${esc(regionLabel(u.region).split(' · ')[0])}</div>
      ${u.bio ? gBio(u, bioHtml(u.bio, u.bioMents), 'pbio') : ''}${gOn() ? (gMeus().length ? gBolinhas(gMeus(), [], 'me') : `<button type="button" class="gconv" data-action="gostos-edit"><i>${ic('plus', 18)}</i><span><b>Escolha seus hobbies e gostos</b><small class="muted">Para achar colegas parecidos com você</small></span>${ic('chev', 18)}</button>`) : ''}${linksLine(u.links, 'me', u)}
      ${u.workplace ? `<div class="pchips"><span class="pchip">${ic('pin', 14)} ${esc(u.workplace)}</span></div>` : ''}
      ${api ? gAtalhos(u, true) : ''}
      <div class="prow"><button class="btn out" data-action="edit-profile">Editar perfil</button><button class="btn out" data-action="share-profile" data-id="${u.id}" data-name="${esc(u.name)}" data-mine="1">${ic('share', 16)} Compartilhar<span class="lblp"> perfil</span></button></div>
      ${api && u.student ? `<div class="prow"><button class="btn out" data-action="crtr-open">${ic('cap', 16)} Já tenho meu CRTR</button></div><div class="prow"><button class="btn out" data-action="estfix-open">${ic('edit', 16)} Corrigir dados de estudante</button></div>` : ''}${api && u.selo ? (u.selo.fundador && u.selo.verde ? `<button type="button" class="gselo" data-action="selo-det"><span class="ochk" aria-hidden="true">${OFC_SVG(18)}</span><span><b>Selo verde · Fundador UniRad</b></span>${ic('chev', 16)}</button>` : seloPerfil(u.selo)) : ''}${api && u.verified && !u.student && !(u.selo && (u.selo.verde || u.selo.convite)) ? `<button type="button" class="gselo pgent" data-action="pg-basico"><span class="ochk" aria-hidden="true">${OFC_SVG(18)}</span><span><b>Planos UniRad</b><small class="muted">Selo verde · R$ 9,90 por mês · 1º mês grátis</small></span>${ic('chev', 16)}</button>` : ''}${api && u.plusAberto && u.selo && u.selo.verde && !u.selo.fundador && u.selo.plano !== 'plus' ? `<button type="button" class="gselo pgent" data-action="pg-plus"><span class="ochk" aria-hidden="true">${OFC_SVG(18)}</span><span><b>Plano Plus</b><small class="muted">Primeiro na busca e currículo digital</small></span>${ic('chev', 16)}</button>` : ''}${api && u.plusAberto && u.selo && (u.selo.plano === 'plus' || u.selo.fundador) ? `<button type="button" class="gselo pgent" data-action="cv-meu">${ic('briefcase', 18)}<span><b>Currículo digital</b><small class="muted">Seu link e quantas vezes ele foi aberto</small></span>${ic('chev', 16)}</button>` : ''}
    </section>
    ${quizPerfil()}
    ${perfilCompleta(u)}
    ${api ? myPostsSection() : ''}
    <h4 class="usec" style="margin:18px 4px 6px">Configurações</h4>
    <div class="list">
      <div class="lrow themerow"><span>Aparência</span><div class="segtabs" role="group" aria-label="Aparência">${[['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Automático']].map(([v, l]) => `<button type="button" class="${getTheme() === v ? 'on' : ''}" data-action="theme" data-v="${v}">${l}</button>`).join('')}</div></div>
      <label class="lrow"><span>Começar posts como anônimo</span><input type="checkbox" class="sw" data-action="toggle-anon" ${u.anon ? 'checked' : ''}></label>
      ${api && u.presenceReady ? `<label class="lrow"><span>Mostrar quando estou online<small class="muted">Os colegas veem uma bolinha verde quando você está no app e "Ativo há…" depois. Desligado, ninguém vê a sua e você também não vê a dos outros. Nunca aparece em nada anônimo. Os números do Painel do UniRad contam todas as pessoas, sem mostrar nomes.</small></span><input type="checkbox" class="sw" data-action="toggle-presence" ${u.presence ? 'checked' : ''}></label>` : ''}
      ${api ? `<label class="lrow"><span>Avisar de vagas<small class="muted">Receba um aviso no sino e no celular quando sair vaga nova na sua região. No máximo 3 por dia.</small></span><input type="checkbox" class="sw" data-action="toggle-jobalert" ${u.jobAlert ? 'checked' : ''}></label>
      <label class="lrow"><span>Perfil privado<small class="muted">Só quem você aprovar vê sua bio e publicações.</small></span><input type="checkbox" class="sw" data-action="toggle-private" ${u.private ? 'checked' : ''}></label>
      ${api && celular() ? `<button class="lrow" data-action="senha-open"><span>Trocar senha<small class="muted">Pede a senha atual. Os outros aparelhos saem da conta.</small></span>${ic('chev', 18)}</button>` : ''}
      ${api && !u.admin && !u.student ? `<button class="lrow" data-action="crtrfix-open"><span>Corrigir meu CRTR<small class="muted">Número, função ou região errados? Corrija aqui.</small></span>${ic('chev', 18)}</button>` : ''}
      ${api && u.admin ? `<button class="lrow" data-action="open-admin"><span>Painel do fundador</span>${ic('chev', 18)}</button>` : ''}
      ${api && u.admin ? `<button class="lrow" data-action="open-announce"><span>Publicar aviso do UniRad</span>${ic('chev', 18)}</button>` : ''}
      ${pushSupported() ? `<label class="lrow"><span>Avisos no celular<small class="muted">${standalone() || !isIOS() ? 'Receba avisos mesmo com o app fechado.' : 'No iPhone, instale o app na tela inicial primeiro.'}</small></span><input type="checkbox" class="sw" data-action="toggle-push" ${ui.pushOn ? 'checked' : ''}></label>` : ''}
      ${api && !u.admin && u.selo && u.selo.plano ? `<button class="lrow" data-action="open-suporte"><span>Suporte direto UniRad<small class="muted">Fale direto com a equipe do UniRad.</small></span>${ic('chev', 18)}</button>` : ''}
      ${api ? `<button class="lrow" data-action="open-fb"><span>Reportar problema ou sugestão</span>${ic('chev', 18)}</button>` : ''}
      ${api ? `<button class="lrow" data-action="open-saved"><span>Posts salvos</span>${ic('chev', 18)}</button>` : ''}
      ${api && (podeAgendar() || agdMarcou()) ? `<button class="lrow" data-action="open-agd"><span>Posts agendados</span>${ic('chev', 18)}</button>` : ''}
      <button class="lrow" data-action="open-people"><span>Pessoas no UniRad</span>${ic('chev', 18)}</button>
      <button class="lrow" data-action="open-followers"><span>Seguidores e seguindo${u.pending ? `<b class="badge">${u.pending}</b>` : ''}</span>${ic('chev', 18)}</button>
      <button class="lrow" data-action="open-blocked"><span>Pessoas bloqueadas</span>${ic('chev', 18)}</button>` : ''}
      <a class="lrow" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(INVITE())}"><span>Convidar pelo WhatsApp</span>${ic('chev', 18)}</a>
      ${row('copy-link', 'Copiar link de convite')}
      ${standalone() ? '' : row('install', 'Instalar app')}
      ${api ? row('open-guide', 'Como usar o UniRad') : ''}
      ${row('show-terms', 'Regras do UniRad')}
      <a class="lrow" href="sobre.html" target="_blank" rel="noopener"><span>Sobre a UniRad</span>${ic('chev', 18)}</a>
      <a class="lrow" href="termos.html" target="_blank" rel="noopener"><span>Termos de Uso</span>${ic('chev', 18)}</a>
      <a class="lrow" href="privacidade.html" target="_blank" rel="noopener"><span>Política de Privacidade</span>${ic('chev', 18)}</a>
      ${row('logout', 'Sair')}
      ${row('ask-delete', 'Apagar minha conta e meus dados', 'danger')}
    </div>
    <div class="verrow"><span class="muted small" id="vernum">${ui.ver ? `Versão ${ui.ver}` : 'Versão'}</span><button type="button" class="btn out sm abtu" data-action="ver-procura">Procurar atualização</button></div>
    ${Store.mode === 'demo' ? '<p class="muted small center">Modo demonstração: os dados ficam só neste aparelho.</p>' : ''}
  </main>`;
}

/* ---------- chat privado ---------- */
const REACTS = ['❤️', '😂', '🩻', '⚡', '🦴', '☢️', '👏'];
const HAHA_N = ['haha', 'chaha', 'hahastory'];
/* status: raio e 😂 lado a lado (uma reação por pessoa: tocar na outra troca, tocar na mesma tira) */
const stRx = (s) => `<button class="stzap ${s.zapped && s.zrx !== 'haha' ? 'on' : ''}" data-action="st-zap" data-r="raio" aria-label="Reagir com raio">${ic('bolt', 22)}</button>`; /* o 😂 fica na grade de emojis de "Enviar mensagem" */
const RXH = 'unirad_rxhist';
const rxHist = () => { try { const l = JSON.parse(localStorage.getItem(RXH) || '[]'); return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []; } catch { return []; } };
function rxUsed(e) { try { localStorage.setItem(RXH, JSON.stringify([e, ...rxHist().filter((x) => x !== e)].slice(0, 12))); } catch { /* ignorado */ } }
/* as 6 da barra: as últimas usadas e as padrão; o 😂 está sempre entre elas */
const rxQuick = () => { const q = [...new Set([...rxHist(), ...REACTS])].slice(0, 6); return q.includes('😂') ? q : [...q.slice(0, 5), '😂']; };
const EMOJI_CATS = [
  ['Rostos', '😀😃😄😁😆😅😂🤣🥲☺️😊😇🙂🙃😉😌😍🥰😘😗😙😚😋😛😝😜🤪🤨🧐🤓😎🥸🤩🥳😏😒😞😔😟😕🙁☹️😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😥😓🤗🤔🫡🤭🤫🤥😶😐😑😬🙄😯😦😧😮😲🥱😴🤤😪😵🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👿👻💀☠️🤡💩🤖'],
  ['Gestos', '👍👎👊✊🤛🤜👏🙌👐🤲🤝🙏✌️🤞🫰🤟🤘👌🤌🤏👈👉👆👇☝️✋🤚🖐️🖖👋🤙💪🦾🖕✍️🤳💅🫶🫵'],
  ['Corações', '❤️🧡💛💚💙💜🖤🤍🤎💔❣️💕💞💓💗💖💘💝💟♥️'],
  ['Saúde e trabalho', '🩻🩺💉💊🩹🦴🦷🧠🫀🫁🧬🔬🔭🧪🌡️🏥🚑⚕️☢️☣️⚡🔋💡🔧🛠️📋📝📄📊📈📉📅⏰⌛🕒💼🎓📚🖥️💻📱'],
  ['Comemorar', '🎉🎊🎈🎁🏆🥇🥈🥉🏅🎯🔥✨⭐🌟💫💥💯✅☑️✔️❌❗❓‼️⚠️🚨🔔📣📢'],
  ['Natureza e comida', '🌞🌙⭐☁️🌧️⛈️🌈❄️🌸🌹🌻🌱🌳🍀🐶🐱🦁🐯🐴🦋🐝🍎🍌🍉🍇🍓🍕🍔🍟🌭🥪🌮🍫🍩🍪🎂☕🍺🍷🥂'],
  ['Outros', '👀🧠👑💎🔑🔒🤌🙈🙉🙊💤💭🗯️💬👥🫂🚀✈️🚗🏍️⚽🏀🎵🎶🎤🎧🎮🇧🇷'],
];
const splitEm = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('pt', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment) : Array.from(s));
const EMOJI_KW = {
  '😂': 'rir risada kkk engracado', '🤣': 'rir risada kkk engracado', '😍': 'amei apaixonado amor', '🥰': 'amor carinho', '😘': 'beijo amor', '😢': 'triste chorar', '😭': 'chorar triste',
  '😡': 'raiva bravo', '😠': 'raiva bravo', '😮': 'surpresa uau', '😱': 'susto medo', '🤔': 'pensando duvida', '😴': 'sono dormir', '😎': 'legal oculos', '🥳': 'festa parabens',
  '👍': 'joinha curtir ok', '👎': 'nao curti ruim', '👏': 'palmas parabens aplauso', '🙌': 'maos comemorar', '🙏': 'obrigado orar por favor', '💪': 'forca musculo', '🤝': 'acordo aperto de mao',
  '👀': 'olhos olhando', '🔥': 'fogo quente top', '✨': 'brilho estrela', '💯': 'cem perfeito', '🎉': 'festa parabens', '🏆': 'trofeu campeao', '✅': 'certo ok confirmado',
  '❌': 'errado nao', '⚠️': 'atencao alerta', '🚨': 'alerta sirene', '❤️': 'coracao amor vermelho', '🧡': 'coracao laranja', '💛': 'coracao amarelo', '💚': 'coracao verde', '💙': 'coracao azul',
  '💜': 'coracao roxo', '🖤': 'coracao preto', '💔': 'coracao partido triste', '🩻': 'raio x radiografia radiologia', '🩺': 'estetoscopio saude medico', '💉': 'injecao vacina contraste',
  '💊': 'remedio comprimido', '🦴': 'osso radiografia', '🦷': 'dente', '🧠': 'cerebro mente', '🫀': 'coracao orgao', '🫁': 'pulmao', '☢️': 'radiacao radioativo radiologia', '☣️': 'risco biologico',
  '⚡': 'raio energia', '🏥': 'hospital', '🚑': 'ambulancia', '💼': 'trabalho pasta', '⏰': 'hora despertador plantao', '📅': 'agenda data', '🎓': 'formatura estudante curso',
  '☕': 'cafe', '🍕': 'pizza', '🍔': 'hamburguer lanche', '🍺': 'cerveja', '🎂': 'bolo aniversario', '🏍️': 'moto', '🚗': 'carro', '⚽': 'futebol bola', '🇧🇷': 'brasil bandeira',
  '🙈': 'macaco vergonha', '💀': 'caveira morri', '🤡': 'palhaco', '🫂': 'abraco', '💬': 'conversa mensagem', '🌹': 'rosa flor', '🌞': 'sol dia', '🌙': 'lua noite'
};
const EMOJI_TABS = [['🕒', 'Recentes'], ['😀', 'Rostos'], ['👍', 'Gestos'], ['❤️', 'Corações'], ['🩻', 'Saúde e trabalho'], ['🎉', 'Comemorar'], ['🍀', 'Natureza e comida'], ['💡', 'Outros']];
const normEm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const emBtn = (action, e) => `<button type="button" data-action="${action}" data-e="${e}" aria-label="Reagir ${e}">${emo(e)}</button>`;
const emSec = (id, title, list, action) => list.length ? `<h4 class="emcat" id="${id}">${title}</h4><div class="emgrid">${list.map((e) => emBtn(action, e)).join('')}</div>` : '';
function emojiGridHtml(action) {
  const rec = rxHist().slice(0, 21);
  return emSec('emsec-0', 'Suas reações', rxQuick(), action) + emSec('emsec-r', 'Recentes', rec, action)
    + EMOJI_CATS.map(([n, s], i) => emSec('emsec-' + (i + 1), n, splitEm(s), action)).join('');
}
function emojiSearchHtml(q, action) {
  const t = normEm(q); if (!t) return emojiGridHtml(action);
  const seen = new Set(), out = [];
  EMOJI_CATS.forEach(([n, s]) => splitEm(s).forEach((e) => {
    if (seen.has(e)) return;
    if (normEm(n).includes(t) || normEm(EMOJI_KW[e] || '').includes(t) || e === q.trim()) { seen.add(e); out.push(e); }
  }));
  return out.length ? `<div class="emgrid">${out.map((e) => emBtn(action, e)).join('')}</div>` : '<p class="muted center" style="padding:24px 8px">Nenhum emoji encontrado.</p>';
}
function emojiPickerHtml(action) {
  return `<div class="emsearch">${ic('search', 18)}<input id="emq" type="search" placeholder="Pesquisar" autocomplete="off" enterkeyhint="search"></div>
    <div class="emscroll" id="emscroll">${emojiGridHtml(action)}</div>
    <div class="emtabs" id="emtabs">${EMOJI_TABS.map(([e, n], i) => `<button type="button" data-action="em-tab" data-i="${i}" aria-label="${n}" class="${i === 0 ? 'on' : ''}">${e}</button>`).join('')}</div>`;
}
const fname = (n) => String(n || '').split(' ')[0];
const hm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dayLabel = (t) => {
  const d = new Date(t), n = new Date(), y = new Date(Date.now() - 86400000);
  if (d.toDateString() === n.toDateString()) return 'Hoje';
  if (d.toDateString() === y.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
};
const chatState = () => (ui.chat = ui.chat || { list: null, people: null, view: 'list', q: '', cur: null, draft: '', saved: '', editing: null, menu: null, reply: null });
/* foto/selo do outro lado da conversa: a conta oficial aparece com a logo e o selo oficial */
let chAvK = 0;
const chatAv = (o, cls = '') => (o && o.official ? `<span class="avofc${cls === 'sm' ? ' avsm' : ''}">${logo(cls === 'sm' ? 28 : 44, 'cav' + (chAvK++))}</span>` : avatar(o.name, o.avatar, cls));
const chatBadge = (o) => selo(o);
function updateDmBadge() {
  const n = (ui.user && (atuOn() ? ui.user.ofcDms : ui.user.dms)) || 0;
  for (const id of ['dmbadge', 'dmbadge2']) { const b = document.getElementById(id); if (b) { b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n || ''); } }
}
function chatRowsHtml() {
  const c = chatState();
  if (!c.list) return loadingBox;
  if (!c.list.length) return atuOn() ? emptyState('send', 'Nenhuma conversa do UniRad ainda', 'Toque no lápis para mandar mensagem como UniRad para qualquer pessoa.', 'chat-new', 'Nova conversa') : emptyState('send', 'Puxe conversa com um colega', 'Mande um oi para quem você segue: pode ser uma dúvida de plantão, uma vaga ou só para trocar ideia.', 'chat-new', 'Nova conversa');
  const w2 = wide(), curId = w2 && (ui.modal === 'chat' || ui.modal === 'cmenu') && c.cur ? c.cur.id : '';
  return `<p class="muted small chhint">${w2 ? 'Clique com o botão direito numa conversa para excluir ou silenciar.' : 'Segure uma conversa para excluir ou silenciar.'}</p>` + c.list.map((x) => `<button class="chrow ${x.unread ? 'unr' : ''}${x.id === curId ? ' cur' : ''}" data-action="chat-open" data-id="${x.id}" data-uid="${x.other.id}">${presAv(chatAv(x.other, ''), x.other.presence)}<span class="chtx"><b>${esc(x.other.name)}${chatBadge(x.other)}${x.plano ? '<span class="chplano">Plano</span>' : ''}</b><small class="muted ${x.other.presence && x.other.presence.on && !x.unread && !x.blocked && !(celular() && x.last) ? 'pron' : ''}">${x.blocked ? 'Você bloqueou esta pessoa' : x.other.presence && !x.unread && !(celular() && x.last) ? presTxt(x.other.presence) : x.last ? (x.last.deleted ? (x.last.mine ? 'Você apagou uma mensagem' : 'Mensagem apagada') : x.last.fig ? `${x.last.mine ? 'Você enviou' : esc(fname(x.other.name)) + ' enviou'} uma figurinha` : `${x.last.mine ? 'Você: ' : ''}${esc(x.last.text)}`) : ''}</small></span><span class="chmeta"><small class="muted">${ago(x.t)}${x.muted ? ' 🔕' : ''}</small>${x.unread ? `<i class="chdot">${x.unread > 9 ? '9+' : x.unread}</i>` : ''}</span></button>`).join('');
}
function chatPeopleHtml() {
  const c = chatState();
  if (!c.people) return loadingBox;
  const q = normQ(c.q || '');
  const list = c.people.filter((p) => !q || normQ(p.name).includes(q));
  if (!c.people.length) return emptyState('users', 'Ninguém por aqui ainda', 'Quando mais colegas entrarem, eles aparecem aqui para você conversar.');
  return list.map((p) => `<button class="chrow" data-action="chat-start" data-id="${p.id}">${avatar(p.name, p.avatar, '')}<span class="chtx"><b>${esc(p.name)}${selo(p)}</b></span></button>`).join('') || '<p class="muted small center pad8">Ninguém com esse nome.</p>';
}
function modalInbox() {
  const c = chatState(), nw = c.view === 'new';
  return `<div class="chatfs" role="dialog" aria-label="Mensagens"><header class="chh"><button class="ghost" data-action="${nw ? 'chat-list' : 'close-modal'}" aria-label="Voltar">${ic('back', 24)}</button><b>${nw ? 'Nova conversa' : atuOn() ? 'Mensagens do UniRad' : 'Mensagens'}</b>${nw ? '<span style="width:44px"></span>' : `<button class="ghost" data-action="chat-new" aria-label="Nova conversa">${ic('edit', 22)}</button>`}</header>
    ${nw ? '<div class="chsearch"><input id="chq" type="search" placeholder="Buscar entre quem você segue…" autocomplete="off"></div>' : ''}
    ${!nw && atuOn() ? `<button class="chrow chofc" data-action="ofc-fb">${chatAv({ official: true }, '')}<span class="chtx"><b>Fale com o UniRad</b><small class="muted">Sugestões e problemas enviados pelo app</small></span>${ic('chev', 18)}</button>` : ''}
    <div class="chbody" id="chlist">${nw ? chatPeopleHtml() : chatRowsHtml()}</div></div>`;
}
const TK = (inner) => `<svg class="tk" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
function msgTick(m, t) {
  if (!m.mine) return '';
  if (m.pending) return `<span class="tkw wait" title="Enviando">${TK('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>')}</span>`;
  if (t.otherRead >= m.t) return `<span class="tkw seen" title="Visto">${TK('<polyline points="1.5 12.5 6.5 17.5 15 7"/><polyline points="10 15 12.5 17.5 21.5 7"/>')}</span>`;
  return `<span class="tkw" title="Enviado">${TK('<polyline points="4 12.5 9.5 18 20 6.5"/>')}</span>`;
}
const CHTIP = 'unirad_chtip';
const chatTipSeen = () => { try { return !!localStorage.getItem(CHTIP); } catch { return false; } };
const chatTipDone = () => { try { localStorage.setItem(CHTIP, '1'); } catch { /* ignorado */ } };
function chatTipHtml() {
  if (chatTipSeen()) return '';
  if (wide()) return `<div class="chtip" role="note"><span class="chtic">${ic('send', 18)}</span><span class="chtt"><b>Dicas do chat</b><small><u>Passe o mouse</u> numa mensagem: aparecem “Responder” e “⋯”.<br><u>Botão direito</u> abre o menu: reagir, copiar, editar ou apagar.<br><u>Enter</u> envia; <u>Shift+Enter</u> quebra a linha.</small></span><button class="ghost" data-action="chat-tip-x" aria-label="Fechar dica">${ic('x', 18)}</button></div>`;
  return `<div class="chtip" role="note"><span class="chtic">${ic('send', 18)}</span><span class="chtt"><b>Dicas do chat</b><small><u>Toque</u> numa mensagem para reagir, copiar, editar ou apagar.<br><u>Dois toques</u> dão um raio ⚡.<br><u>Arraste</u> para o lado para responder aquela mensagem.</small></span><button class="ghost" data-action="chat-tip-x" aria-label="Fechar dica">${ic('x', 18)}</button></div>`;
}
function chatMsgsHtml() {
  const t = ui.chat.cur;
  if (!t.msgs) return loadingBox;
  if (!t.msgs.length) return t.other.official && !t.asOfc ? '<p class="muted small center chempty">Fale direto com a equipe do UniRad.</p>' : `<p class="muted small center chempty">Diga olá para ${esc(fname(t.other.name))} 👋</p>`;
  let out = (t.more ? `<div class="chmore"><button type="button" data-action="chat-older"${t.olderBusy ? ' disabled' : ''}>${t.olderBusy ? 'Carregando…' : 'Ver mensagens anteriores'}</button></div>` : '') + chatTipHtml(), day = '', lastMine = null;
  for (let i = t.msgs.length - 1; i >= 0; i--) if (t.msgs[i].mine && !t.msgs[i].deleted && !t.msgs[i].pending) { lastMine = t.msgs[i].id; break; }
  for (const m of t.msgs) {
    const d = dayLabel(m.t); if (d !== day) { out += `<div class="chday"><span>${d}</span></div>`; day = d; }
    const nx = t.msgs[t.msgs.indexOf(m) + 1], lastOfRun = !nx || nx.mine !== m.mine || dayLabel(nx.t) !== d;
    const wrapOt = (h) => m.mine ? h : `<div class="brow">${lastOfRun && t.other.id ? `<button type="button" class="bav" data-action="view-user" data-id="${t.other.id}" aria-label="Ver perfil de ${esc(fname(t.other.name))}">${chatAv(t.other, 'sm')}</button>` : '<span class="bav"></span>'}${h}</div>`;
    if (m.stre && !m.deleted) { out += stReHtml(m, t) + rxRowHtml(m); continue; }
    if (m.fig && !m.deleted) { out += wrapOt(`<div class="bfig ${m.mine ? 'me' : 'ot'}${m.pending ? ' pend' : ''}" ${m.pending ? '' : `data-action="chat-bub" data-id="${m.id}" tabindex="0"`} role="img" aria-label="Figurinha: ${esc(radNome(m.fig))}"><img src="/fig/rad/${m.fig}.svg" alt=""><small class="muted">${hm(m.t)}</small></div>`) + rxRowHtml(m); continue; }
    if (m.deleted) { out += wrapOt(`<div class="bub ${m.mine ? 'me' : 'ot'} del"><i>${m.mine ? 'Você apagou esta mensagem' : 'Mensagem apagada'}</i></div>`); continue; }
    const rq = m.reply ? `<div class="rq">${m.reply.gone ? '<i>Mensagem original indisponível</i>' : `<b>${m.reply.mine ? 'Você' : esc(fname(t.other.name))}</b><span>${esc(m.reply.text)}</span>`}</div>` : '';
    const im = m.image ? `<img class="bimg" src="${imgUrl(m.image)}" alt="Foto enviada" loading="lazy">` : '';
    const goneTxt = (w) => (w === 'private' ? 'Siga o perfil para ver esta publicação.' : w === 'sprivate' ? 'Siga o perfil para ver este status.' : w === 'expired' ? 'Este status não está mais no ar.' : w === 'unavailable' ? 'Este perfil não está mais disponível.' : w === 'blocked' ? 'Este conteúdo não está disponível.' : 'Esta publicação foi apagada pelo autor.');
    const goneCard = (w) => `<div class="pcard gone">${ic(w === 'private' || w === 'sprivate' ? 'lock' : 'eyeoff', 18)}<i>${goneTxt(w)}</i></div>`;
    const pgo = (t) => `<i class="pgo" aria-hidden="true">${t}${ic('chev', 14)}</i>`;
    const pc = m.post ? (m.post.gone ? goneCard(m.post.why) : `<button class="pcard postc" data-action="chat-post" data-id="${m.id}" aria-label="Abrir publicação de ${esc(m.post.author)}">${m.post.image ? `<img src="${thumbUrl(m.post.image)}" alt="" loading="lazy">` : ''}<span><small>${esc(m.post.poll ? 'Enquete' : CAT_NAME[m.post.cat] || 'Publicação')} · ${esc(m.post.author)}${m.post.official ? obadgeS() : ''}</small><b class="ptx">${esc(m.post.text.slice(0, 120) || (m.post.poll ? 'Enquete' : ''))}</b></span>${pgo('Ver publicação')}</button>`) : '';
    const cd = m.card ? (m.card.gone ? goneCard(m.card.why || 'unavailable') : `<button class="pcard" data-action="chat-profile" data-id="${m.card.id}" aria-label="Abrir perfil de ${esc(m.card.name)}">${m.card.official ? `<span class="avofc avsm">${logo(28, 'pc')}</span>` : avatar(m.card.name, m.card.avatar, 'sm')}<span><b>${esc(m.card.name)}${m.card.official ? obadgeS() : vbadge(m.card.verified, m.card.verde)}</b><small>${esc(m.card.role)}</small></span>${pgo('Ver perfil')}</button>`) : '';
    const so = m.story;
    const sc = so ? (so.gone ? goneCard(so.why) : `<button class="pcard postc stc" data-action="chat-story" data-id="${m.id}" aria-label="Abrir status de ${esc(so.name)}">${so.image ? `<img src="${imgUrl(so.image)}" alt="" loading="lazy">` : ''}<span><small>Status · ${esc(so.name)} · ${ago(so.t)}</small><b class="ptx">${esc(so.post ? so.post.text.slice(0, 120) : so.text.slice(0, 120) || 'Foto')}</b></span>${pgo('Ver status')}</button>`) : '';
    out += wrapOt(`<div class="bub ${m.mine ? 'me' : 'ot'} ${m.pending ? 'pend' : ''} ${m.image && !m.text ? 'imgonly' : ''}" ${m.pending ? '' : `data-action="chat-bub" data-id="${m.id}" role="button" tabindex="0"`}>${rq}${im}${cd}${pc}${sc}${m.text ? `<span class="bt">${esc(m.text)}</span>` : ''}<small>${hm(m.t)}${m.edited ? ' · editada' : ''}${msgTick(m, t)}</small></div>`);
    out += rxRowHtml(m);
  }
  return out;
}
/* reação ou resposta a um status, como no Instagram: linha cinza, miniatura 9:16, emoji grande na quina ou o texto num balão */
const soEmoji = (t) => /^\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}]*$/u.test(String(t || '').trim());
function stReHtml(m, t) {
  const so = m.story, reac = soEmoji(m.text), raio = m.text.trim() === '⚡';
  const lab = m.mine ? (reac ? 'Você reagiu ao status' : 'Você respondeu ao status') : (reac ? 'Reagiu ao seu status' : 'Respondeu ao seu status');
  const th = !so || so.gone ? '<span class="strth gone"><i>Status indisponível</i></span>'
    : `<button type="button" class="strth sb${so.image ? 'x' : so.bg}" data-action="chat-story" data-id="${m.id}" aria-label="Abrir o status">${so.image ? `<img src="${thumbUrl(so.image)}" alt="" loading="lazy">` : `<span class="strtx">${esc((so.post ? so.post.text : so.text).slice(0, 80))}</span>`}</button>`;
  const emo = reac ? `<span class="stremo${raio ? ' raio' : ''}" aria-label="${raio ? 'Raio' : esc(m.text)}">${raio ? ic('bolt', 40) : esc(m.text.trim())}</span>` : '';
  const corpo = `<div class="stre ${m.mine ? 'me' : 'ot'}" data-action="chat-bub" data-id="${m.id}" role="button" tabindex="0"><small class="strl">${lab}</small><div class="strw">${th}${emo}</div>${reac ? '' : `<div class="bub ${m.mine ? 'me' : 'ot'} strb"><span class="bt">${esc(m.text)}</span></div>`}<small class="strh">${hm(m.t)}${m.mine ? msgTick(m, t) : ''}</small></div>`;
  return m.mine ? corpo : `<div class="brow strow">${t.other.id ? `<button type="button" class="bav" data-action="view-user" data-id="${t.other.id}" aria-label="Ver perfil de ${esc(fname(t.other.name))}">${chatAv(t.other, 'sm')}</button>` : '<span class="bav"></span>'}${corpo}</div>`;
}
function rxRowHtml(m) {
  if (!m.reactions || !m.reactions.length) return '';
  return `<div class="rx ${m.mine ? 'me' : 'ot'}" data-mid="${esc(m.id)}">${m.reactions.map((r) => `<span class="${r.e === m.myReaction ? 'on' : ''}" data-e="${esc(r.e)}">${emo(r.e)}${r.n > 1 ? `<i>${r.n}</i>` : ''}</span>`).join('')}</div>`;
}
/* troca só a linha de reações de uma mensagem; anima a reação nova (se pedido) */
function patchMsgRx(m, popE) {
  const box = document.getElementById('chmsgs');
  const bub = box && box.querySelector(`[data-action="chat-bub"][data-id="${CSS.escape(m.id)}"]`);
  if (!bub) return chatPaint();
  const wrap = bub.closest('.brow') || bub;
  const old = wrap.nextElementSibling && wrap.nextElementSibling.matches('.rx[data-mid]') ? wrap.nextElementSibling : null;
  const html = rxRowHtml(m);
  let row = null;
  if (!html) { if (old) old.remove(); }
  else { const tmp = document.createElement('div'); tmp.innerHTML = html; row = tmp.firstElementChild; if (old) old.replaceWith(row); else wrap.after(row); }
  if (row && popE && !reduceMotion()) { const sp = [...row.querySelectorAll('span[data-e]')].find((x) => x.dataset.e === popE); if (sp) sp.classList.add('rxchip'); }
  return row;
}
/* fecha o menu da mensagem sem redesenhar a conversa (o voltar do celular continua certo) */
function closeCmenuQuiet() {
  if (ui.modal !== 'cmenu') return closeModal();
  ui.modal = backModal(); if (!ui.modal) ui.stk = []; popSilently(); ui.prevModal = ui.modal;
  if (ui.modal !== 'chat') return render();
  const ov = document.getElementById('gsheet'); const o = ov && ov.closest('.overlay');
  if (!o) return render();
  if (reduceMotion()) { o.remove(); return; }
  o.classList.add('closing'); o.style.pointerEvents = 'none'; setTimeout(() => o.remove(), 180);
}
/* ⚡ grande por cima da bolha (dois toques) */
function bubBurst(bub) {
  if (reduceMotion() || !bub) return;
  const b = document.createElement('span'); b.className = 'bburst'; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = '<svg width="64" height="64" viewBox="0 0 24 24"><path d="M13 3v7h6l-8 11v-7H5z" fill="#f5b301" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  bub.appendChild(b);
  let fin = false; const end = () => { if (fin) return; fin = true; b.remove(); };
  b.addEventListener('animationend', end); setTimeout(end, 800);
}
/* para onde o emoji voa: embaixo da bolha (lado de quem enviou) */
function rxTargetRect(m) {
  const box = document.getElementById('chmsgs');
  const bub = box && box.querySelector(`[data-action="chat-bub"][data-id="${CSS.escape(m.id)}"]`); if (!bub) return null;
  const r = bub.getBoundingClientRect(), x = m.mine ? r.right - 22 : r.left + 14;
  return { left: x - 13, top: r.bottom + 2, width: 26, height: 26 };
}
function chatComposerHtml() {
  const c = chatState(), t = c.cur;
  if (t.msgs && !t.canSend) return `<div class="chlock">${ic('lock', 16)}<span>${esc(t.why)}</span>${t.blockedByMe ? '<button class="btn out" data-action="chat-unblock">Desbloquear</button>' : ''}</div>`;
  return `${c.reply && !c.editing ? `<div class="chedit"><span>${ic('send', 15)} Respondendo a ${c.reply.mine ? 'você' : esc(fname(t.other.name))}: <em class="rqt">${esc(c.reply.text)}</em></span><button class="ghost" data-action="chat-reply-cancel" aria-label="Cancelar resposta">${ic('x', 18)}</button></div>` : ''}${c.editing ? `<div class="chedit"><span>${ic('edit', 15)} Editando mensagem</span><button class="ghost" data-action="chat-edit-cancel" aria-label="Cancelar edição">${ic('x', 18)}</button></div>` : ''}${c.figOpen && !c.editing ? figTray('chat') : ''}<div class="chcomp">${c.editing ? '' : `<button class="chatt" data-action="chat-attach" aria-label="Enviar foto">${ic('camera', 22)}</button><input type="file" id="chfile" accept="image/*" hidden><button class="chatt" data-action="chat-fig" aria-label="Figurinhas" aria-expanded="${!!c.figOpen}">${ic('smile', 22)}</button>`}<textarea id="chin" rows="1" maxlength="1000" placeholder="Escreva uma mensagem…" aria-label="Mensagem"></textarea><button class="chsend" data-action="chat-send" aria-label="${c.editing ? 'Salvar edição' : 'Enviar'}">${ic(c.editing ? 'check' : 'send', 20)}</button></div>`;
}
function modalChat() {
  const t = chatState().cur;
  return `<div class="chatfs chat" role="dialog" aria-label="Conversa com ${esc(t.other.name)}"><header class="chh"><button class="ghost" data-action="chat-back" aria-label="Voltar">${ic('back', 24)}</button>
    <button class="chwho" data-action="chat-profile" data-id="${t.other.id}">${presAv(chatAv(t.other, 'sm'), t.other.presence)}<span class="chwt"><b>${nomeSelo(t.other.name, t.other)}</b><small id="chpres" class="${t.other.presence && t.other.presence.on ? 'pron' : ''}">${presTxt(t.other.presence)}</small></span></button>
    ${wide() ? `<button class="btn out sm chvp" data-action="chat-profile" data-id="${t.other.id}">Ver perfil</button>` : ''}<button class="ghost" data-action="chat-conv-menu" aria-label="Mais opções">${ic('dots', 22)}</button></header>
    <div class="chbody chmsgs" id="chmsgs">${chatMsgsHtml()}</div><div class="chfoot" id="chfoot">${chatComposerHtml()}</div></div>`;
}
function rowMenuSheet() {
  const r = chatState().rowMenu; if (!r) return '';
  const it = (act, icon, label, cls = '') => `<button class="lrow ${cls}" data-action="${act}"><span>${ic(icon, 18)} ${label}</span></button>`;
  return sheet(esc(r.name), `<div class="list">${it('chatrow-profile', 'user', 'Ver perfil')}${it('chatrow-mute', 'bell', r.muted ? 'Reativar avisos' : 'Silenciar avisos')}${it('chatrow-clear', 'trash', 'Excluir conversa', 'danger')}</div><p class="muted small" style="margin:8px 4px 0">Excluir some só para você. A outra pessoa continua vendo a conversa.</p>`);
}
function cmenuSheet() {
  const c = chatState(), mn = c.menu; if (!mn) return '';
  const it = (act, icon, label, cls = '') => `<button class="lrow ${cls}" data-action="${act}"><span>${ic(icon, 18)} ${label}</span></button>`;
  if (mn.kind === 'conv') {
    const t = c.cur;
    return sheet('Conversa', `<div class="list">${it('chat-profile', 'user', 'Ver perfil')}${it('chat-mute', 'bell', t.muted ? 'Reativar avisos' : 'Silenciar avisos')}${it('chat-clear', 'trash', 'Excluir conversa', 'danger')}${t.other.official || t.asOfc ? '' : `${it('chat-report', 'flag', 'Denunciar conversa')}${t.blockedByMe ? it('chat-unblock', 'ban', 'Desbloquear') : it('chat-block', 'ban', `Bloquear ${esc(fname(t.other.name))}`, 'danger')}`}</div>`);
  }
  const m = c.cur.msgs.find((x) => x.id === mn.id); if (!m) return '';
  const canEdit = m.mine && Date.now() - m.t <= (c.cur.editMin || 15) * 60000 && c.cur.canSend;
  if (mn.more && c.cur.canSend) return sheet('Reagir', emojiPickerHtml('cm-react'));
  const bar = c.cur.canSend ? `<div class="rbar">${rxQuick().map((e) => `<button class="${m.myReaction === e ? 'on' : ''}" data-action="cm-react" data-e="${e}" aria-label="Reagir ${e}">${emo(e)}</button>`).join('')}<button class="rmore" data-action="cm-more" aria-label="Mais reações">${ic('plus', 22)}</button></div>` : '';
  return sheet('Mensagem', `${bar}<div class="list">${m.image ? `<button class="lrow" data-action="chat-zoom" data-src="${imgUrl(m.image)}"><span>${ic('camera', 18)} Ver foto</span></button>` : ''}${c.cur.canSend ? it('cm-reply', 'send', 'Responder') : ''}${m.text ? it('cm-copy', 'copy', 'Copiar') : ''}${m.mine ? (canEdit && m.text && !m.card ? it('cm-edit', 'edit', 'Editar') : '') + it('cm-delete', 'trash', 'Apagar', 'danger') : c.cur.other.official ? '' : it('cm-report', 'flag', 'Denunciar', 'danger')}</div>${m.mine && !canEdit && m.text ? `<p class="muted small" style="margin:8px 2px 0">Só dá para editar até ${c.cur.editMin || 15} minutos depois de enviar.</p>` : ''}`);
}
function chatScrollEnd() { const e = document.getElementById('chmsgs'); if (e) e.scrollTop = e.scrollHeight; }
function chatAfterRender() {
  if (ui.modal !== 'chat' && ui.modal !== 'cmenu') return;
  const c = chatState(), inp = document.getElementById('chin');
  if (inp) { inp.value = c.draft || ''; chatGrow(inp); if (wide()) inp.placeholder = 'Escreva uma mensagem… (Enter envia)'; }
  chatScrollEnd();
}
function chatGrow(inp) { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 120) + 'px'; }
function chatPaint({ keepBottom = true } = {}) {
  const box = document.getElementById('chmsgs'); if (!box || !ui.chat || !ui.chat.cur) return;
  const near = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
  box.innerHTML = chatMsgsHtml();
  if (keepBottom && near) box.scrollTop = box.scrollHeight;
}
const chatSig = (r) => `${r.otherRead}|${r.canSend}|${r.messages.map((m) => `${m.id}${m.edited ? 'e' : ''}${m.deleted ? 'd' : ''}${(m.reactions || []).map((x) => x.e + x.n).join('')}${m.myReaction || ''}`).join(',')}`;
/* reage na hora na tela; se o servidor recusar, volta como estava */
async function reactNow(cid, m, e, opt = {}) {
  const same = m.myReaction === e;
  const before = { reactions: m.reactions, myReaction: m.myReaction };
  const rs = (m.reactions || []).map((r) => ({ ...r }));
  const mine = rs.find((r) => r.e === m.myReaction); if (mine) mine.n -= 1;
  if (!same) { const r = rs.find((x) => x.e === e); if (r) r.n += 1; else rs.push({ e, n: 1 }); }
  m.reactions = rs.filter((r) => r.n > 0); m.myReaction = same ? '' : e;
  let failed = false;
  const anim = !same && !reduceMotion();
  const to = anim && opt.from ? rxTargetRect(m) : null;
  if (to) flyEmoji(opt.from, emo(e), { querySelector: () => null, getBoundingClientRect: () => to }, () => patchMsgRx(m, failed ? '' : (m.myReaction === e ? e : '')));
  else if (anim && opt.burst) setTimeout(() => patchMsgRx(m, failed ? '' : e), 160);
  else patchMsgRx(m, anim ? e : '');
  try {
    await Store.chatReact(cid, m.id, same ? '' : e);
    const t = chatState().cur; if (t && t.id === cid) t.sig = chatSig({ otherRead: t.otherRead, canSend: t.canSend, messages: t.msgs });
  } catch (er) { failed = true; m.reactions = before.reactions; m.myReaction = before.myReaction; patchMsgRx(m, ''); toast(er.message); }
}
async function openChat(id, other) {
  const c = chatState();
  c.cur = { id, other: other || { id: '', name: 'Conversa', avatar: '', verified: false }, msgs: null, canSend: true, why: '', blockedByMe: false, otherRead: 0, editMin: 15 };
  c.draft = ''; c.saved = ''; c.editing = null; c.menu = null; c.reply = null;
  if (wide() && ui.modal === 'chat') render(); else openOver('chat');
  try {
    const r = await Store.chatOpen(id);
    if (!ui.chat.cur || ui.chat.cur.id !== id) return;
    c.cur = { id, other: r.other, asOfc: !!r.asOfc, muted: r.muted, msgs: r.messages, canSend: r.canSend, why: r.why, blockedByMe: r.blockedByMe, otherRead: r.otherRead, editMin: r.editMin, sig: chatSig({ ...r }), v: r.v || '', more: !!r.more, old: [], polls: 0 };
    refreshDmCount();
    if (ui.modal === 'chat') { render(); }
  } catch (e) { toast(e.message); closeModal(); }
}
const setDms = (n) => { if (ui.user) ui.user[atuOn() ? 'ofcDms' : 'dms'] = n; };
async function refreshDmCount() { try { const r = await Store.chats(); if (ui.user) { setDms(r.unread); updateDmBadge(); } return r; } catch { return null; } }
async function loadInbox() {
  const c = chatState();
  try { const r = await Store.chats(); c.list = r.chats; setDms(r.unread); } catch (e) {
    /* a confirmação de 24 h do modo UniRad venceu: volta à conta pessoal (igual ao resto do app), sem mostrar lista vazia */
    if (atuOn() && /Confirme a sua senha/.test(e.message || '')) { atuSet(false); ui.modal = null; ui.stk = []; render(); toast('A confirmação para atuar como UniRad venceu. Você voltou à sua conta pessoal.'); return; }
    c.list = c.list || []; toast(e.message);
  }
  if ((ui.modal === 'inbox' || (wide() && ui.modal === 'chat')) && c.view === 'list') { const b = document.getElementById('chlist'); if (b) b.innerHTML = chatRowsHtml(); }
  updateDmBadge();
}
/* cada leitura da conversa ganha um número; só a mais recente atualiza a tela (resposta antiga atrasada é ignorada) */
let chatSeq = 0, chatOkAt = 0;
const CHAT_TIMEOUT = 8000;
/* junta a lista do servidor com mensagens minhas ainda enviando (sem duplicar as que o servidor já tem) */
function chatMergePending(t, list) {
  const pend = (t.msgs || []).filter((m) => m.pending);
  if (!pend.length) return list;
  /* uma mensagem nova minha no servidor (que eu ainda não tinha) "consome" uma pendente de mesmo texto */
  const known = new Set(t.msgs.filter((m) => !m.pending).map((m) => m.id));
  const fresh = list.filter((m) => m.mine && !m.deleted && !known.has(m.id));
  const keep = pend.filter((p) => { const i = fresh.findIndex((m) => m.text === p.text); if (i < 0) return true; fresh.splice(i, 1); return false; });
  return keep.length ? list.concat(keep) : list;
}
async function pollChat(force) {
  const c = chatState(), t = c.cur; if (!t || !t.msgs) return;
  const my = ++chatSeq;
  try {
    let r;
    /* pergunta só "mudou algo?" (carimbo); a cada ~1 min busca tudo, para atualizar cartões (status que expirou, votos) */
    const full = force || !t.v || (t.polls = (t.polls || 0) + 1) % 15 === 0;
    const opt = full ? {} : { v: t.v };
    try { r = await Store.chatOpen(t.id, false, CHAT_TIMEOUT, opt); }
    catch (e) { if (!force || my !== chatSeq) throw e; r = await Store.chatOpen(t.id, false, CHAT_TIMEOUT, opt); } /* volta ao app: tenta de novo na hora */
    if (my !== chatSeq) return;
    if (!ui.chat.cur || ui.chat.cur.id !== t.id) return;
    chatOkAt = Date.now();
    t.v = r.v || '';
    if (r.same) r.messages = (t.msgs || []).filter((m) => !m.pending);
    else {
      /* mensagens antigas já carregadas (rolando para cima) continuam na tela */
      const first = r.messages[0], have = new Set(r.messages.map((m) => m.id));
      const keep = first && r.more ? (t.old || []).filter((m) => !have.has(m.id) && m.t <= first.t) : [];
      if (!r.more || !first) t.old = [];
      t.more = keep.length ? t.more : !!r.more;
      r.messages = keep.concat(r.messages);
    }
    r.messages = chatMergePending(t, r.messages);
    if (r.other && JSON.stringify(r.other.presence || null) !== JSON.stringify(t.other.presence || null)) {
      t.other.presence = r.other.presence || null;
      const wh = document.querySelector('.chat .chwho');
      if (wh && ui.modal === 'chat') wh.innerHTML = `${presAv(chatAv(t.other, 'sm'), t.other.presence)}<span class="chwt"><b>${nomeSelo(t.other.name, t.other)}</b><small id="chpres" class="${t.other.presence && t.other.presence.on ? 'pron' : ''}">${presTxt(t.other.presence)}</small></span>`;
    }
    const sig = chatSig(r);
    if (force || sig !== t.sig || (r.canSend !== t.canSend)) {
      const wasLocked = !t.canSend;
      Object.assign(t, { msgs: r.messages, canSend: r.canSend, why: r.why, blockedByMe: r.blockedByMe, otherRead: r.otherRead, sig });
      chatPaint();
      if (wasLocked !== !t.canSend) { const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const inp = document.getElementById('chin'); if (inp) inp.value = c.draft || ''; } }
    }
    if (ui.user && ui.user.dms) { ui.user.dms = Math.max(0, ui.user.dms - 0); }
  } catch { /* sem conexão: tenta de novo no próximo ciclo */ }
}
async function chatSendImage(file) {
  const c = chatState(), t = c.cur; if (!t || !t.canSend) return;
  const replyTo = c.reply ? c.reply.id : '';
  toast('Enviando foto…');
  try {
    const blob = await processImage(file, 1280, 0.8);
    const key = await Store.upload(blob);
    await Store.chatSend(t.id, { image: key, replyTo });
    c.reply = null;
    const my = ++chatSeq;
    const r = await Store.chatOpen(t.id, true);
    if (my === chatSeq && ui.chat.cur && ui.chat.cur.id === t.id) { Object.assign(t, { msgs: r.messages, canSend: r.canSend, why: r.why, blockedByMe: r.blockedByMe, otherRead: r.otherRead, sig: chatSig(r) }); chatPaint(); chatScrollEnd(); const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const i = document.getElementById('chin'); if (i) i.value = c.draft || ''; } }
  } catch (e) { toast(e.message); }
}
/* Quiz "Que exame é esse?": cartão no Início (logo abaixo dos status), tela cheia que sobe de baixo (deslizar fecha,
   voltar volta um passo), atalho no Perfil. Grátis para todos. A resposta certa só chega depois de responder (servidor).
   Sem perguntas cadastradas, nada aparece. A conta do UniRad não joga. */
const qzOn = () => Store.mode === 'api' && ui.user && !atuOn() && ui.qz && ui.qz.d && ui.qz.d.on;
async function loadQuiz(forca) {
  if (Store.mode !== 'api' || !ui.user || atuOn()) return;
  const q = ui.qz || (ui.qz = {});
  if (!forca && q.d && Date.now() - q.at < 600000) return;
  try { q.d = await Store.quiz(); q.at = Date.now(); if (q.d.on && !q.rank) qzRank(false); if (!ui.modal && (ui.tab === 'inicio' || ui.tab === 'perfil')) render(); } catch { /* o quiz é opcional */ }
}
const qzFeitas = () => (ui.qz.d.perguntas || []).filter((x) => x.resp);
const qzPts = () => qzFeitas().filter((x) => x.resp.certo).length * 10;
function quizCard() {
  if (!qzOn()) return '';
  const pl = ui.qz.d.placar, n = qzFeitas().length, fim = n >= 3, me = ui.qz.rank && ui.qz.rank.br && ui.qz.rank.br.eu;
  const sub = fim ? `🔥 ${pl.seq} ${pl.seq === 1 ? 'dia' : 'dias'} · ${qzPts()} pts hoje${me ? `<br>${me.pos}º no Brasil esta semana` : ''}`
    : `${pl.seq ? `🔥 ${pl.seq} ${pl.seq === 1 ? 'dia seguido' : 'dias seguidos'}` : 'Comece a sua sequência 🔥'}<br>${3 - n} ${3 - n === 1 ? 'pergunta nova' : 'perguntas novas'} hoje`;
  if (qzRecolhido()) return `<button type="button" class="qzselo${fim ? '' : ' pend'}${ui.qzAnim === 'fecha' ? ' entra' : ''}" data-action="qz-expandir" aria-label="Abrir o cartão do quiz. Sequência de ${pl.seq} ${pl.seq === 1 ? 'dia' : 'dias'}${fim ? '' : '. Você ainda não jogou hoje'}"><span aria-hidden="true">🩻</span><span aria-hidden="true">🔥 ${pl.seq}</span>${fim ? '' : '<i class="qzdot" aria-hidden="true"></i>'}</button>`;
  return `<section class="qzcard qzfun${ui.qzAnim === 'abre' ? ' qzabre' : ''}" id="qzCard" aria-label="Que exame é esse?"><span class="qzic" aria-hidden="true">🩻</span><span class="qztx"><b>Que exame é esse?</b><small>${sub}</small></span><button type="button" class="qzbtn${fim ? ' out' : ''}" data-action="qz-abrir">${fim ? 'Volte amanhã' : 'Jogar agora'}</button><button type="button" class="qzrecolhe" data-action="qz-recolher" aria-label="Recolher o cartão do quiz">${ic('chev', 16)}</button></section>`;
}
/* cartão do quiz no Início: pode ser recolhido num selinho (à direita, acima das abas). A escolha vale pelo dia
   (horário de Brasília) e fica só no aparelho. Sem escolha: aberto enquanto não jogou; recolhido depois de jogar. */
const QZ_REC_K = 'unirad-quiz-recolhe';
function qzRecolhido() {
  const dia = ui.qz && ui.qz.d && ui.qz.d.dia, fim = qzFeitas().length >= 3;
  let v = null; try { v = JSON.parse(localStorage.getItem(QZ_REC_K) || 'null'); } catch { v = null; }
  if (v && v.dia === dia && typeof v.rec === 'boolean') return v.rec;
  return fim;
}
function qzRecolhe(rec) { try { localStorage.setItem(QZ_REC_K, JSON.stringify({ dia: ui.qz.d.dia, rec })); } catch { /* sem espaço: vale só agora */ } }
function qzRecolheAcao(a) {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (a === 'qz-expandir') { qzRecolhe(false); ui.qzAnim = calmo ? null : 'abre'; render(); ui.qzAnim = null; return; }
  const el = document.getElementById('qzCard');
  const fecha = () => { qzRecolhe(true); ui.qzAnim = calmo ? null : 'fecha'; render(); ui.qzAnim = null; };
  if (!el || calmo) return fecha();
  /* sobe e encolhe suave (altura até zero), sem o Início pular */
  el.style.height = el.offsetHeight + 'px'; el.classList.add('qzsobe'); void el.offsetHeight;
  el.style.height = '0px';
  setTimeout(fecha, 280);
}
function quizPerfil() {
  if (!qzOn()) return '';
  const pl = ui.qz.d.placar;
  return `<button type="button" class="qzperfil" data-action="qz-abrir"><span class="qzrow"><span class="qzic" aria-hidden="true">🩻</span><span class="qztx"><b>Que exame é esse?</b><small>🔥 ${pl.seq} ${pl.seq === 1 ? 'dia' : 'dias'} agora · recorde ${pl.recorde} · ${pl.acertos} acertos</small></span>${ic('chev', 18)}</span>${qzMedalhas(pl)}</button>`;
}
const QZ_MED = { seq7: '🥉', seq30: '🥈', seq100: '🥇', ac50: '🎯' };
const qzMedalhas = (pl) => `<span class="qzmed" role="list" aria-label="Medalhas">${pl.medalhas.map((m) => `<span role="listitem" class="${m.ok ? '' : 'off'}" aria-label="${esc(m.t)}${m.ok ? '' : ' (ainda não)'}"><i aria-hidden="true">${QZ_MED[m.k] || '🏅'}</i>${esc(m.t)}</span>`).join('')}</span>`;
async function quizAbrir() {
  if (Store.mode !== 'api' || atuOn()) return;
  await loadQuiz(true);
  if (!qzOn()) return toast('O quiz ainda não começou. Volte mais tarde.');
  const n = qzFeitas().length; ui.qz.tela = n >= 3 ? 'fim' : 'jogo'; ui.qz.i = Math.min(n, 2); ui.qz.visto = null;
  openOver('quiz'); qzCrono();
}
/* sons do quiz: gerados no aparelho (Web Audio), sem arquivos nem músicas. DESLIGADOS por padrão; a escolha fica
   salva no aparelho. Só tocam depois de um toque (o navegador exige) e nunca fora do quiz. */
const QZ_SOM_K = 'unirad-quiz-som', QZ_VIB_K = 'unirad-quiz-vib';
const qzSomOn = () => { try { return localStorage.getItem(QZ_SOM_K) === '1'; } catch { return false; } };
const qzVibPode = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && !/iPhone|iPad|iPod/i.test(navigator.userAgent || '');
const qzVibOn = () => { try { return qzVibPode() && localStorage.getItem(QZ_VIB_K) === '1'; } catch { return false; } };
let qzAc = null;
function qzSom(tipo) {
  if (!qzSomOn() || (ui.modal !== 'quiz' && ui.modal !== 'qdesafio')) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    if (!qzAc) qzAc = new AC(); if (qzAc.state === 'suspended') qzAc.resume();
    const t0 = qzAc.currentTime, nota = (f, ini, dur, forma = 'sine', vol = 0.18) => {
      const o = qzAc.createOscillator(), g = qzAc.createGain(); o.type = forma; o.frequency.setValueAtTime(f, t0 + ini);
      g.gain.setValueAtTime(0.0001, t0 + ini); g.gain.exponentialRampToValueAtTime(vol, t0 + ini + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
      o.connect(g).connect(qzAc.destination); o.start(t0 + ini); o.stop(t0 + ini + dur + 0.02);
    };
    if (tipo === 'toque') nota(660, 0, 0.06, 'triangle', 0.12);
    else if (tipo === 'certo') { nota(988, 0, 0.18); nota(1319, 0.09, 0.35); }
    else if (tipo === 'erro') { nota(220, 0, 0.28, 'triangle', 0.14); nota(185, 0.12, 0.32, 'triangle', 0.12); }
    else if (tipo === 'fanfarra') [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.09, i === 3 ? 0.45 : 0.14, 'triangle', 0.16));
    else if (tipo === 'tique') nota(1200, 0, 0.03, 'square', 0.05);
  } catch { /* sem som: segue o jogo */ }
}
const qzVibra = (p) => { if (qzVibOn()) try { navigator.vibrate(p); } catch { /* ok */ } };
/* cronômetro por pergunta: PRONTO, mas DESLIGADO (0). Com segundos > 0: barra de tempo e tique-taque nos últimos 5 s;
   ao zerar, a pergunta continua respondível (sem perder pontos). */
const QZ_CRONO_S = 0;
/* cor da pergunta pelo tema */
const QZ_COR = { 'Anatomia': 'anat', 'Posicionamento e incidências': 'pos', 'Física e técnica': 'fis', 'Proteção radiológica': 'prot', 'Direitos e legislação': 'dir' };
function quizSheet(titulo, inner, cls = '') {
  const pl = ui.qz.d.placar, som = qzSomOn();
  const vib = qzVibPode() ? `<button type="button" class="qzsom" data-action="qz-vib" aria-pressed="${qzVibOn()}" aria-label="Vibração do quiz: ${qzVibOn() ? 'ligada' : 'desligada'}">📳</button>` : '';
  return `<div class="overlay" data-action="close-modal"><div class="sheet qzfull ${cls}" role="dialog" aria-label="${esc(titulo)}" data-stop="1" id="gsheet">
    <div class="grab" id="grab"><i></i></div><div class="row between qztop"><h3>${esc(titulo)}</h3><span class="qzpill" aria-label="Sequência de ${pl.seq} dias">🔥 ${pl.seq}</span><button type="button" class="qzsom${som ? ' on' : ''}" data-action="qz-som" aria-pressed="${som}" aria-label="Som do quiz: ${som ? 'ligado' : 'desligado'}">${som ? '🔊' : '🔇'}</button>${vib}<button class="ghost" data-action="close-modal" aria-label="Fechar">${ic('x')}</button></div>${inner}</div></div>`;
}
function modalQuiz() {
  const q = ui.qz; if (!qzOn()) return '';
  if (q.tela === 'rank') return quizSheet('Ranking da semana', qzRankHtml());
  if (q.tela === 'fim') return quizSheet('Que exame é esse?', qzFimHtml(), 'qzt-fim');
  const p = q.d.perguntas[q.i], r = p.resp;
  const prog = `<div class="qzprog" aria-label="Pergunta ${p.ordem} de 3">${[1, 2, 3].map((i) => `<i class="${i < p.ordem || (i === p.ordem && r) ? 'on' : i === p.ordem ? 'cur' : ''}"></i>`).join('')}</div>`;
  const ops = p.ops.map((t, i) => { const c = r ? (i === r.certa ? ' ok' : i === r.escolha ? ' no' : ' apaga') : ''; return `<button type="button" class="qzop qzc${i}${c}" data-action="qz-op" data-i="${i}"${r ? ' disabled aria-disabled="true"' : ''}><i aria-hidden="true">${'ABCD'[i]}</i><span>${esc(t)}</span>${r && i === r.certa ? '<b aria-hidden="true">✓</b>' : ''}</button>`; }).join('');
  const pl = q.d.placar;
  const ex = r ? `<div class="qzbanner ${r.certo ? 'ok' : 'no'}" role="status">${r.certo ? `<span class="qzconf" aria-hidden="true">${'<i></i>'.repeat(14)}</span><b class="qzbig">Acertou! <span class="qzmais">+10 pontos</span></b><span class="qzchama" aria-label="Sequência de ${pl.seq} dias">🔥 ${pl.seq} ${pl.seq === 1 ? 'dia seguido' : 'dias seguidos'}</span>` : `<b class="qzbig">Quase!</b><span>A certa é <b>${'ABCD'[r.certa]}: ${esc(p.ops[r.certa])}</b></span>`}</div>
    <div class="qzex"><b>${r.certo ? 'Por quê' : 'Para a próxima'}</b>${esc(r.explica)}</div><div class="qzacts"><button type="button" class="qzbtn grande" data-action="qz-prox">${p.ordem < 3 ? 'Próxima pergunta' : 'Ver resultado'}</button></div>` : '';
  const crono = QZ_CRONO_S > 0 && !r ? `<div class="qzcrono" id="qzCrono" style="--s:${QZ_CRONO_S}s" aria-hidden="true"><i></i></div>` : '';
  const tema = p.tema ? `<span class="qztag">${esc(p.tema)}</span>` : '';
  const cor = `qzt-${QZ_COR[p.tema] || (p.tipo === 'texto' ? 'outro' : 'img')}${r ? (r.certo ? ' qzr-ok' : ' qzr-no') : ''}`;
  /* pergunta só de texto: a pergunta grande no cartão branco, no lugar da radiografia (sem crédito de imagem) */
  if (p.tipo === 'texto') return quizSheet('Que exame é esse?', `<div class="qzbody">${prog}${crono}${tema}<div class="qztxt"><p class="qzq grande">${esc(p.enunciado)}</p></div><div class="qzops">${ops}</div>${ex}</div>`, cor);
  const cred = `<p class="qzcred">Imagem: ${esc(p.credito)} · ${esc(p.licenca)} · <button type="button" class="qzlink" data-action="open-link" data-url="${esc(p.fonte)}">ver fonte</button></p>`;
  return quizSheet('Que exame é esse?', `<div class="qzbody">${prog}${crono}${tema}<div class="qzcq"><div class="qzimg"><img src="${imgUrl(p.img)}" alt="Radiografia da pergunta ${p.ordem}"></div><p class="qzq">${esc(p.enunciado || 'Qual é a incidência?')}</p></div>${cred}<div class="qzops">${ops}</div>${ex}</div>`, cor);
}
function qzFimHtml() {
  const pl = ui.qz.d.placar, ac = qzFeitas().filter((x) => x.resp.certo).length, me = ui.qz.rank && ui.qz.rank.br && ui.qz.rank.br.eu;
  const med = ['🎖️', '🥉', '🥈', '🥇'][ac], frase = ['Amanhã tem mais!', 'Bom começo!', 'Mandou bem!', 'Perfeito!'][ac];
  return `<div class="qzbody qzfim"><div class="qzfimtop"><span class="qzmedg" aria-hidden="true">${med}</span><b class="qzbig">${frase}</b><p class="qzres"><b>${ac} de 3</b> · +${ac * 10} pontos hoje</p>
    <div class="qzstats"><span><b>🔥 ${pl.seq}</b><small>${pl.seq === 1 ? 'dia seguido' : 'dias seguidos'}</small></span><span><b>${pl.pontosSemana || 0}</b><small>pontos na semana</small></span><span><b>${me ? `${me.pos}º` : '–'}</b><small>no Brasil</small></span></div></div>
    <div class="qzacts col"><button type="button" class="qzbtn grande" data-action="qz-desafio">⚔️ Desafiar</button><button type="button" class="qzbtn out" data-action="qz-status">Compartilhar no status</button><button type="button" class="qzbtn out" data-action="qz-rank">Ver ranking da semana</button></div>
    <h4 class="sxradh">Medalhas</h4>${qzMedalhas(pl)}<p class="muted small qzvolta">Novas perguntas amanhã. O dia vale pelo horário de Brasília.</p></div>`;
}
async function qzRank(pinta) {
  const q = ui.qz, aba = q.aba || 'br'; q.rank = q.rank || {};
  try { q.rank[aba] = await Store.quizRanking(aba); } catch (e) { if (pinta) toast(e.message); return; }
  if (pinta && ui.modal === 'quiz') render();
}
function qzRankHtml() {
  const q = ui.qz, aba = q.aba || 'br', R = q.rank && q.rank[aba], pl = q.d.placar;
  const av = (x) => x.anon ? `<span class="qzav anon" aria-hidden="true">?</span>` : avatar(x.nome, x.avatar, 'sm');
  const lista = !R ? loadingBox : R.lista.length ? R.lista.map((x) => `<div class="qzrk${x.eu ? ' me' : ''}"><i>${x.pos}</i>${av(x)}<span>${esc(x.nome)}${x.eu ? ' <small>você</small>' : ''}</span><b class="p">${x.pts} pts</b></div>`).join('')
    : emptyState('medal', 'Ninguém pontuou ainda', 'Jogue as 3 perguntas de hoje e apareça aqui.');
  const eu = R && R.eu && !R.lista.some((x) => x.eu) ? `<div class="qzrk me"><i>${R.eu.pos}</i><span>Você</span><b class="p">${R.eu.pts} pts</b></div>` : '';
  return `<div class="qzbody"><div class="segtabs qztabs" role="tablist" aria-label="Ranking"><button role="tab" aria-selected="${aba === 'br'}" class="${aba === 'br' ? 'on' : ''}" data-action="qz-aba" data-v="br">Brasil todo</button><button role="tab" aria-selected="${aba === 'reg'}" class="${aba === 'reg' ? 'on' : ''}" data-action="qz-aba" data-v="reg">Minha região</button></div>
    <p class="muted small">Recomeça toda segunda-feira.</p>${lista}${eu}
    <button type="button" class="qzhide" role="switch" aria-checked="${pl.esconder}" data-action="qz-esconder"><span><b>Esconder meu nome</b><small class="muted">Aparece “Colega anônimo”</small></span><span class="qzsw${pl.esconder ? ' on' : ''}" aria-hidden="true"></span></button>${q.d.desafio ? `
    <button type="button" class="qzhide" role="switch" aria-checked="${!!pl.semDesafio}" data-action="qz-semdesafio"><span><b>Não aceitar desafios</b><small class="muted">Ninguém consegue te desafiar; links de desafio mostram que você não participa</small></span><span class="qzsw${pl.semDesafio ? ' on' : ''}" aria-hidden="true"></span></button>` : ''}</div>`;
}
/* cronômetro (só quando QZ_CRONO_S > 0): a barra anda pelo CSS; o tique-taque toca nos últimos 5 segundos */
let qzCronoT = 0;
function qzCrono() {
  clearInterval(qzCronoT); qzCronoT = 0;
  const q = ui.qz; if (QZ_CRONO_S <= 0 || !q || q.tela !== 'jogo') return;
  const p = q.d.perguntas[q.i]; if (!p || p.resp) return;
  const fim = Date.now() + QZ_CRONO_S * 1000;
  qzCronoT = setInterval(() => {
    const falta = Math.ceil((fim - Date.now()) / 1000), c = document.getElementById('qzCrono');
    if (ui.modal !== 'quiz' || !c || p.resp) { clearInterval(qzCronoT); return; }
    if (falta <= 5 && falta > 0) { c.classList.add('fim'); qzSom('tique'); }
    if (falta <= 0) { c.classList.add('zero'); clearInterval(qzCronoT); }
  }, 1000);
}
async function quizAcao(a, el) {
  const q = ui.qz; if (!q || !q.d) return;
  if (a === 'qz-som') { try { localStorage.setItem(QZ_SOM_K, qzSomOn() ? '0' : '1'); } catch { /* ok */ } if (qzSomOn()) qzSom('toque'); return render(); }
  if (a === 'qz-vib') { try { localStorage.setItem(QZ_VIB_K, qzVibOn() ? '0' : '1'); } catch { /* ok */ } qzVibra(30); return render(); }
  if (a === 'qz-op') {
    const p = q.d.perguntas[q.i]; if (!p || p.resp || q.envia) return;
    q.envia = true; qzSom('toque'); el.classList.add('aperta');
    const seq0 = q.d.placar.seq;
    try {
      const r = await Store.quizResponder(p.ordem, Number(el.dataset.i)); p.resp = r.resp; q.d.placar = r.placar; q.rank = null;
      if (r.resp && r.resp.certo) { qzSom('certo'); qzVibra(40); } else { qzSom('erro'); qzVibra([60, 40, 60]); }
      if (r.placar && r.placar.seq > seq0) setTimeout(() => qzSom('fanfarra'), 450);
    } catch (e) { toast(e.message); }
    q.envia = false; render(); const sh = document.getElementById('gsheet'); if (sh) sh.scrollTop = 0; return qzCrono();
  }
  if (a === 'qz-prox') { if (q.i < 2) q.i++; else { q.tela = 'fim'; qzRank(false); } render(); const sh = document.getElementById('gsheet'); if (sh) sh.scrollTop = 0; return qzCrono(); }
  if (a === 'qz-rank') { q.tela = 'rank'; pushH(); render(); return qzRank(true); }
  if (a === 'qz-aba') { q.aba = el.dataset.v === 'reg' ? 'reg' : 'br'; render(); return qzRank(true); }
  if (a === 'qz-esconder') {
    const v = !q.d.placar.esconder;
    try { await Store.quizEsconder(v); q.d.placar.esconder = v; toast(v ? 'Seu nome fica escondido no ranking.' : 'Seu nome volta a aparecer no ranking.'); } catch (e) { toast(e.message); }
    return render();
  }
  if (a === 'qz-status') return qzcAbrir();
  if (a === 'qz-desafio') { if (q.d.desafio) { ui.qd = { tela: 'escolha', tipo: '1x1', max: 5 }; return openOver('qdesafio'); } return openShareTo({ kind: 'quiz', id: '', name: '', pts: qzPts() }); }
  if (a === 'qz-semdesafio') {
    const v = !q.d.placar.semDesafio;
    try { await Store.qdSem(v); q.d.placar.semDesafio = v; toast(v ? 'Ninguém consegue te desafiar agora.' : 'Você volta a aceitar desafios.'); } catch (e) { toast(e.message); }
    return render();
  }
}
/* ===== Desafio por link (quiz) =====
   Telas no mesmo visual colorido do quiz: escolher (1 contra 1 ou grupo), link criado, convite, jogo das 5 perguntas,
   esperando os outros, resultado e respostas. O código do link vem do servidor (20 letras e números sorteados). */
const QD_RE = /^[A-Za-z0-9]{20}$/;
const qdSt = () => ui.qd || (ui.qd = {});
/* ícones do WhatsApp e do Instagram (só nos botões que abrem cada um) */
const QD_WA_SVG = '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="#fff" d="M16 3.2A12.7 12.7 0 0 0 5.1 22.4L3.3 28.8l6.6-1.7A12.7 12.7 0 1 0 16 3.2zm0 23.2a10.5 10.5 0 0 1-5.4-1.5l-.4-.2-3.9 1 1-3.8-.3-.4A10.5 10.5 0 1 1 16 26.4z"/><path fill="#fff" d="M21.8 18.6c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.6 8.6 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.3 14.3 0 0 0 5.5 4.8c2 .9 2.8.9 3.8.8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.7-.4z"/></svg>';
const QD_IG_SVG = '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect x="5" y="5" width="22" height="22" rx="6.5" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="16" cy="16" r="5.2" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="22.3" cy="9.7" r="1.6" fill="#fff"/></svg>';
const qdFalta = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? `${Math.max(1, m)} min` : `${Math.ceil(m / 60)} h`; };
const qdAte = (t) => { const d = new Date(t), h = new Date(); const amanha = new Date(h.getFullYear(), h.getMonth(), h.getDate() + 1).toDateString() === d.toDateString(); return `${d.toDateString() === h.toDateString() ? 'hoje' : amanha ? 'amanhã' : d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };
const qdTipoTxt = (d) => (d.tipo === '1x1' ? '1 contra 1' : `Grupo de ${d.max}`);
const qdAv = (x, cls = '') => (x.anon ? `<span class="qzav anon ${cls}" aria-hidden="true">?</span>` : avatar(x.ini || x.nome, x.avatar, cls));
const qdMsg = (url) => `⚔️ Te desafio no “Que exame é esse?” do UniRad! 5 perguntas, vale por 24 horas: ${url}`;
function qdSheet(titulo, inner, cls = 'qzt-fim', pill = '') {
  return `<div class="overlay" data-action="close-modal"><div class="sheet qzfull ${cls} qdsheet" role="dialog" aria-label="${esc(titulo)}" data-stop="1" id="gsheet">
    <div class="grab" id="grab"><i></i></div><div class="row between qztop"><h3>${esc(titulo)}</h3>${pill}<button class="ghost" data-action="close-modal" aria-label="Fechar">${ic('x')}</button></div><div class="qzbody qdbody">${inner}</div></div></div>`;
}
async function qdAbrir(code) {
  if (!QD_RE.test(code || '') || Store.mode !== 'api') return;
  ui.qd = { code, tela: 'carrega' }; openOver('qdesafio');
  await qdCarrega(true);
}
async function qdCarrega(decide) {
  const Q = qdSt();
  try { Q.d = await Store.qdVer(Q.code); } catch (e) { Q.tela = 'erro'; Q.err = e.message; if (ui.modal === 'qdesafio') render(); return; }
  if (!Q.d.on) { Q.tela = 'erro'; Q.err = 'O desafio ainda não está disponível.'; }
  else if (decide) {
    const d = Q.d;
    if (d.resultado && (d.entrou || d.placar)) Q.tela = 'res';
    else if (d.entrou && !d.terminou) { Q.tela = 'jogo'; Q.i = Math.max(0, d.perguntas.findIndex((p) => !p || !p.resp)); }
    else if (d.terminou) Q.tela = 'espera';
    else Q.tela = 'convite';
  }
  if (ui.modal === 'qdesafio') render();
}
function modalQd() {
  const Q = qdSt(), d = Q.d;
  if (Q.tela === 'escolha') return qdSheet('Desafiar', qdEscolhaHtml());
  if (Q.tela === 'link') return qdSheet('Desafio criado', qdLinkHtml());
  if (Q.tela === 'carrega' || !d) return qdSheet('Desafio', Q.tela === 'erro' ? `<p class="qdlead">${esc(Q.err || 'Não foi possível abrir o desafio.')}</p>` : loadingBox);
  if (Q.tela === 'erro') return qdSheet('Desafio', `<p class="qdlead">${esc(Q.err)}</p>`);
  if (Q.tela === 'convite') return qdSheet('Desafio', qdConviteHtml());
  if (Q.tela === 'jogo') return qdJogo();
  if (Q.tela === 'espera') return qdSheet('Desafio', qdEsperaHtml());
  if (Q.tela === 'resp') return qdSheet('Respostas do desafio', qdRespHtml());
  return qdSheet('Resultado do desafio', qdResHtml());
}
function qdEscolhaHtml() {
  const Q = qdSt(), t = Q.tipo || '1x1', mx = Q.max || 5;
  const op = (v, ico, tit, sub) => `<button type="button" role="radio" aria-checked="${t === v}" class="qdtipo${t === v ? ' on' : ''}" data-action="qd-tipo" data-v="${v}"><span aria-hidden="true">${ico}</span><b>${tit}</b><small>${sub}</small></button>`;
  return `<p class="qdlead">5 perguntas iguais para todos. Quem acertar mais vence. Vale por 24 horas.</p>
    <div class="qdtipos" role="radiogroup" aria-label="Tipo de desafio">${op('1x1', '🤺', '1 contra 1', 'você e mais 1 colega')}${op('grupo', '👥', 'Grupo', 'até 5 pessoas')}</div>
    ${t === 'grupo' ? `<p class="qdlead small">Quantas pessoas, contando com você?</p><div class="qdmax" role="radiogroup" aria-label="Quantas pessoas, contando com você">${[3, 4, 5].map((n) => `<button type="button" role="radio" aria-checked="${mx === n}" class="${mx === n ? 'on' : ''}" data-action="qd-max" data-v="${n}">${n}</button>`).join('')}</div>` : ''}
    <div class="qzacts col"><button type="button" class="qzbtn grande" data-action="qd-criar"${Q.busy ? ' disabled' : ''}>${Q.busy ? 'Criando…' : 'Criar o link do desafio'}</button></div>
    <p class="qdnota">Limite de 5 desafios por dia. Quem marcou “Não aceitar desafios” não pode ser desafiado.</p>`;
}
function qdLinkHtml() {
  const d = qdSt().d;
  const b = (a, cls, ico, t) => `<button type="button" class="qdsh" data-action="${a}"><span class="qdshi ${cls}" aria-hidden="true">${ico}</span>${t}</button>`;
  return `<p class="qdlead">${qdTipoTxt(d)} · o link vale até ${qdAte(d.expira)} (24 horas).</p>
    <div class="qdlink"><code>${esc(d.url)}</code><button type="button" class="qdcopy" data-action="qd-copiar">Copiar</button></div>
    <div class="qdshare">${b('qd-wa', 'wa', QD_WA_SVG, 'WhatsApp')}${b('qd-ig', 'ig', QD_IG_SVG, 'Instagram')}${b('qd-chat', 'ch', ic('send', 22), 'Chat UniRad')}${b('qd-mais', 'ma', '•••', 'Mais')}</div>
    <div class="qzacts col"><button type="button" class="qzbtn grande" data-action="qd-jogar">${d.terminou ? 'Ver como está o placar' : 'Jogar a minha parte agora'}</button></div>
    <p class="qdnota">O código do link é sorteado (difícil de adivinhar) e para de funcionar quando o prazo acaba.</p>`;
}
function qdConviteHtml() {
  const d = qdSt().d;
  const topo = `<div class="qdconv">${qdAv(d.dono, 'qdbig')}<b class="qdtit">${esc(d.dono.nome)} te desafiou</b><p>“Que exame é esse?” · ${qdTipoTxt(d)}</p>
    <div class="qdchips"><span>${d.n} perguntas</span><span>⏱ ${d.vencido ? 'acabou' : 'falta ' + qdFalta(d.falta)}</span><span>🩻 radiologia</span></div></div>`;
  if (d.vencido) return topo + `<p class="qdaviso">Este desafio já acabou.</p>${d.placar ? '<div class="qzacts col"><button type="button" class="qzbtn grande" data-action="qd-ver-res">Ver o resultado</button></div>' : ''}`;
  if (d.cheio) return topo + '<p class="qdaviso">Este desafio já está cheio.</p>';
  if (d.semDesafio) return topo + `<p class="qdaviso">Você marcou “Não aceitar desafios”, então não participa.</p><div class="qzacts col"><button type="button" class="qzbtn out" data-action="qd-sem-off">Voltar a aceitar desafios</button></div>`;
  return topo + `<div class="qzacts col"><button type="button" class="qzbtn grande" data-action="qd-aceitar"${qdSt().busy ? ' disabled' : ''}>Aceitar e jogar</button><button type="button" class="qzbtn out" data-action="close-modal">Agora não</button></div>
    <p class="qdnota center">Se não jogar em ${qdFalta(d.falta)}, o desafio acaba sem você.</p>`;
}
function qdJogo() {
  const Q = qdSt(), d = Q.d, p = d.perguntas[Q.i];
  if (!p) return qdSheet('Desafio', '<p class="qdlead">Esta pergunta não está mais disponível.</p>');
  const r = p.resp;
  const pill = `<span class="qzpill">${Q.i + 1} de ${d.n}</span>`;
  const vs = `<div class="qdvs"><span>⚔️ ${d.souDono ? 'Seu desafio' : 'vs ' + esc(d.dono.nome)}</span><span class="qdtempo">⏱ ${qdFalta(d.falta)}</span></div>`;
  const prog = `<div class="qzprog qdprog" aria-label="Pergunta ${Q.i + 1} de ${d.n}">${d.perguntas.map((x, i) => `<i class="${x && x.resp ? 'on' : i === Q.i ? 'cur' : ''}"></i>`).join('')}</div>`;
  const ops = p.ops.map((t, i) => { const c = r ? (i === r.certa ? ' ok' : i === r.escolha ? ' no' : ' apaga') : ''; return `<button type="button" class="qzop qzc${i}${c}" data-action="qd-op" data-i="${i}"${r ? ' disabled aria-disabled="true"' : ''}><i aria-hidden="true">${'ABCD'[i]}</i><span>${esc(t)}</span>${r && i === r.certa ? '<b aria-hidden="true">✓</b>' : ''}</button>`; }).join('');
  const ultima = Q.i >= d.n - 1;
  const ex = r ? `<div class="qzbanner ${r.certo ? 'ok' : 'no'}" role="status">${r.certo ? `<span class="qzconf" aria-hidden="true">${'<i></i>'.repeat(14)}</span><b class="qzbig">Acertou! <span class="qzmais">+10 pontos</span></b>` : `<b class="qzbig">Quase!</b><span>A certa é <b>${'ABCD'[r.certa]}: ${esc(p.ops[r.certa])}</b></span>`}</div>
    <div class="qzex"><b>${r.certo ? 'Por quê' : 'Para a próxima'}</b>${esc(r.explica)}</div><div class="qzacts"><button type="button" class="qzbtn grande" data-action="qd-prox">${ultima ? 'Ver resultado' : 'Próxima pergunta'}</button></div>` : '';
  const tema = p.tema ? `<span class="qztag">${esc(p.tema)}</span>` : '';
  const cor = `qzt-${QZ_COR[p.tema] || (p.tipo === 'texto' ? 'outro' : 'img')}${r ? (r.certo ? ' qzr-ok' : ' qzr-no') : ''}`;
  const corpo = p.tipo === 'texto' ? `<div class="qztxt"><p class="qzq grande">${esc(p.enunciado)}</p></div>`
    : `<div class="qzcq"><div class="qzimg"><img src="${imgUrl(p.img)}" alt="Radiografia da pergunta ${Q.i + 1}"></div><p class="qzq">${esc(p.enunciado || 'Qual é a incidência?')}</p></div><p class="qzcred">Imagem: ${esc(p.credito)} · ${esc(p.licenca)} · <button type="button" class="qzlink" data-action="open-link" data-url="${esc(p.fonte)}">ver fonte</button></p>`;
  return qdSheet('Desafio', `${vs}${prog}${tema}${corpo}<div class="qzops">${ops}</div>${ex}`, cor, pill);
}
function qdEsperaHtml() {
  const d = qdSt().d, ac = d.perguntas.filter((p) => p && p.resp && p.resp.certo).length;
  return `<div class="qzfim"><div class="qzfimtop"><span class="qzmedg" aria-hidden="true">⏳</span><b class="qzbig">Você fez ${ac * 10} pontos</b>
    <p class="qzres"><b>${ac} de ${d.n}</b> · ${d.espera || 1} de ${d.max} já jogaram. O placar sai quando todos jogarem ou quando o prazo acabar (falta ${qdFalta(d.falta)}).</p></div>
    <div class="qzacts col">${d.cheio ? '' : '<button type="button" class="qzbtn grande" data-action="qd-link">Chamar colegas</button>'}<button type="button" class="qzbtn out" data-action="qd-resp">Ver as respostas</button></div></div>`;
}
function qdResHtml() {
  const d = qdSt().d, P = d.placar || [];
  const linha = (x) => `<div class="qzrk qdrk${x.eu ? ' me' : ''}${x.jogou ? '' : ' off'}"><i>${x.pos || '–'}</i>${qdAv(x, 'sm')}<span>${esc(x.nome)}<small>${x.jogou ? `${x.acertos} de ${d.n}${x.min ? ` · ${x.min} min` : ''}` : 'não jogou a tempo'}${x.anon && !x.eu ? ' · nome escondido' : ''}</small></span><b class="p">${x.jogou ? `${x.pontos} pts` : '–'}</b></div>`;
  const btnResp = d.perguntas ? '<button type="button" class="qzbtn out" data-action="qd-resp">Ver as respostas</button>' : '';
  if (d.tipo === '1x1') {
    const me = P.find((x) => x.eu), ou = P.find((x) => !x.eu);
    let fr = '';
    if (!ou) fr = 'Ninguém aceitou a tempo.';
    else if (me && !ou.jogou) fr = '🏆 Seu colega não jogou a tempo.';
    else if (me && !me.jogou) fr = 'Você não jogou a tempo.';
    else if (me && ou && me.pontos === ou.pontos) fr = '🤝 Empate!';
    else if (me && me.pos === 1) fr = '🏆 Você venceu!';
    else if (me) fr = `${esc(ou.nome)} venceu!`;
    else { const v = P[0]; fr = v ? `🏆 ${esc(v.nome)} venceu!` : ''; }
    const lado = (x) => x ? `<span class="qdlado">${qdAv(x, 'qdbig')}<b>${x.jogou ? x.acertos : '–'}</b><small>${esc(x.nome)}</small></span>` : `<span class="qdlado"><span class="qzav anon qdbig" aria-hidden="true">?</span><b>–</b><small>ninguém</small></span>`;
    const [a, b] = me ? [me, ou] : [P[0], P[1]];
    return `<div class="qdduelo">${lado(a)}<span class="qdx" aria-hidden="true">✕</span>${lado(b)}</div><p class="qdvenc">${fr}</p>${P.map(linha).join('')}
      <div class="qzacts col">${me ? '<button type="button" class="qzbtn grande" data-action="qd-revanche">Revanche</button>' : ''}${btnResp}</div>`;
  }
  return `<p class="qdlead">Grupo · ${d.max} pessoas · ${d.vencido ? 'terminou ' + qdAte(d.expira) : 'todos jogaram'}</p>${P.map(linha).join('')}
    <p class="qdnota">Só aparece o nome de quem tem perfil público e não escondeu o nome. Publicações anônimas nunca revelam quem é.</p><div class="qzacts col">${btnResp}</div>`;
}
function qdRespHtml() {
  const d = qdSt().d;
  return (d.perguntas || []).map((p, i) => {
    if (!p) return '';
    const r = p.resp, sua = r && r.escolha >= 0 ? `${'ABCD'[r.escolha]}: ${esc(p.ops[r.escolha])}` : 'não respondeu';
    return `<div class="qdresp"><small>${i + 1} de ${d.n}${p.tema ? ' · ' + esc(p.tema) : ''}</small><b>${esc(p.enunciado || 'Qual é a incidência?')}</b>${p.tipo === 'texto' ? '' : `<img src="${imgUrl(p.img)}" alt="Radiografia da pergunta ${i + 1}">`}
      <p class="${r && r.certo ? 'ok' : 'no'}">${r && r.certo ? '✓' : '✗'} Sua resposta: ${sua}</p>${r && r.certa >= 0 && !r.certo ? `<p class="ok">✓ Certa: ${'ABCD'[r.certa]}: ${esc(p.ops[r.certa])}</p>` : ''}${r && r.explica ? `<p class="qdex">${esc(r.explica)}</p>` : ''}</div>`;
  }).join('') || '<p class="qdlead">As respostas aparecem depois que você joga.</p>';
}
async function qdCompartilha(modo) {
  const d = qdSt().d; if (!d) return;
  const url = d.url, msg = qdMsg(url);
  if (modo === 'wa') { window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener'); return; }
  if (modo === 'mais' && navigator.share) { try { await navigator.share({ title: 'Desafio no UniRad', text: msg, url }); } catch { /* cancelado */ } return; }
  try { await navigator.clipboard.writeText(modo === 'copiar' ? url : msg); } catch { /* sem área de transferência */ }
  if (modo === 'ig') { toast('Convite copiado. Cole na conversa do Instagram.'); window.open('https://www.instagram.com/direct/inbox/', '_blank', 'noopener'); return; }
  toast(modo === 'copiar' ? 'Link copiado.' : 'Convite copiado.');
}
async function qdCriar(tipo, max, revanche) {
  const r = await Store.qdCriar(tipo, max, revanche);
  ui.qd = { code: r.id, tela: 'link', d: { ...r, on: true, souDono: true, entrou: true, terminou: false, n: 5 } };
  return r;
}
async function qdAcao(a, el) {
  const Q = qdSt();
  if (a === 'qd-tipo') { Q.tipo = el.dataset.v === 'grupo' ? 'grupo' : '1x1'; return render(); }
  if (a === 'qd-max') { Q.max = Number(el.dataset.v) || 5; return render(); }
  if (a === 'qd-criar') {
    if (Q.busy) return; Q.busy = true; render();
    try { await qdCriar(Q.tipo || '1x1', Q.max || 5); } catch (e) { toast(e.message); }
    qdSt().busy = false; return render();
  }
  if (a === 'qd-porlink') { closeModal(); if (ui.qd && ui.qd.d) { ui.qd.tela = 'link'; render(); } return; }
  if (a === 'qd-copiar') return qdCompartilha('copiar');
  if (a === 'qd-wa') return qdCompartilha('wa');
  if (a === 'qd-ig') return qdCompartilha('ig');
  if (a === 'qd-mais') return qdCompartilha('mais');
  if (a === 'qd-chat') return openShareTo({ kind: 'quiz', desafio: Q.d.id, url: Q.d.url, id: '', name: '' });
  if (a === 'qd-link') { if (!Q.d.url) Q.d.url = `${SITE}/desafio/${Q.d.id}`; Q.tela = 'link'; return render(); }
  if (a === 'qd-jogar' || a === 'qd-ver-res') { Q.tela = 'carrega'; render(); return qdCarrega(true); }
  if (a === 'qd-aceitar') {
    if (Q.busy) return; Q.busy = true; render();
    try { await Store.qdAceitar(Q.code); } catch (e) { toast(e.message); }
    Q.busy = false; return qdCarrega(true);
  }
  if (a === 'qd-sem-off') { try { await Store.qdSem(false); if (ui.qz && ui.qz.d) ui.qz.d.placar.semDesafio = false; } catch (e) { toast(e.message); } return qdCarrega(true); }
  if (a === 'qd-op') {
    const p = Q.d.perguntas[Q.i]; if (!p || p.resp || Q.envia) return;
    Q.envia = true; qzSom('toque'); el.classList.add('aperta');
    try { const r = await Store.qdResponder(Q.code, Q.i + 1, Number(el.dataset.i)); p.resp = r.resp; if (r.resp && r.resp.certo) { qzSom('certo'); qzVibra(40); } else { qzSom('erro'); qzVibra([60, 40, 60]); } }
    catch (e) { toast(e.message); }
    Q.envia = false; render(); const sh = document.getElementById('gsheet'); if (sh) sh.scrollTop = 0; return;
  }
  if (a === 'qd-prox') {
    if (Q.i < Q.d.n - 1) { Q.i++; render(); const sh = document.getElementById('gsheet'); if (sh) sh.scrollTop = 0; return; }
    Q.tela = 'carrega'; render(); return qdCarrega(true);
  }
  if (a === 'qd-resp') { Q.volta = Q.tela; Q.tela = 'resp'; pushH(); return render(); }
  if (a === 'qd-revanche') {
    const ou = (Q.d.placar || []).find((x) => !x.eu);
    try { await qdCriar('1x1', 2, Q.d.id); if (ou && ou.id) await Store.qdConvidar(ui.qd.code, ou.id).then(() => toast(`Revanche enviada para ${ou.nome}.`)).catch(() => {}); } catch (e) { toast(e.message); }
    return render();
  }
}
/* lista "Desafiar um colega": busca enquanto digita (na lista já carregada e, com 2 letras ou mais, no servidor) */
let qdBuscaT = 0;
document.addEventListener('input', (ev) => {
  const t = ev.target; if (!t || t.id !== 'qdBusca') return;
  const sh = ui.shareTo; if (!sh) return;
  sh.q = t.value; const b = document.getElementById('sharelist'); if (b) b.innerHTML = shareToList();
  clearTimeout(qdBuscaT);
  const q = sh.q.trim(); if (q.length < 2) return;
  qdBuscaT = setTimeout(async () => {
    let r; try { r = await Store.qdColegas(q); } catch { return; }
    if (ui.shareTo !== sh || sh.q.trim() !== q) return;
    const tem = new Set((sh.people || []).map((x) => x.id));
    sh.people = (sh.people || []).concat(r.people.filter((x) => !tem.has(x.id)));
    const b2 = document.getElementById('sharelist'); if (b2) b2.innerHTML = shareToList();
  }, 350);
});
const qdDobra = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/* ===== Cartão do quiz no status =====
   Tela com o cartão em miniatura e 4 chaves (a escolha fica salva no aparelho). O cartão é desenhado num canvas 9:16
   (1080 × 1920) e entra no status como foto. Mostra só números: nunca nome, foto ou região. */
const QZC_K = 'unirad-quiz-cartao';
const QZC_ITENS = [['seq', '🔥', 'Sequência de dias'], ['pts', '⭐', 'Pontos da semana'], ['rank', '🏆', 'Minha posição no ranking'], ['ac', '🎯', 'Total de acertos']];
function qzcEscolha() { let v = null; try { v = JSON.parse(localStorage.getItem(QZC_K) || 'null'); } catch { v = null; } return v && typeof v === 'object' ? v : { seq: true, pts: true, rank: false, ac: false }; }
function qzcValores() {
  const pl = ui.qz.d.placar, me = ui.qz.rank && ui.qz.rank.br && ui.qz.rank.br.eu;
  return { seq: { n: pl.seq, t: pl.seq === 1 ? 'dia seguido' : 'dias seguidos', sub: `${pl.seq} ${pl.seq === 1 ? 'dia seguido' : 'dias seguidos'}` },
    pts: { n: pl.pontosSemana || 0, t: 'pontos da semana', sub: `${pl.pontosSemana || 0} pontos` },
    rank: me ? { n: `#${me.pos}`, t: 'no ranking da semana', sub: `#${me.pos} no Brasil` } : null,
    ac: { n: pl.acertos || 0, t: 'acertos', sub: `${pl.acertos || 0} acertos` } };
}
async function qzcAbrir() {
  const C = ui.qzc = { k: qzcEscolha(), img: null, busy: false };
  openOver('qzcartao');
  if (!ui.qz.rank || !ui.qz.rank.br) await qzRank(false);
  if (ui.qzc === C) qzcDesenha();
}
async function qzcDesenha() {
  const C = ui.qzc; if (!C) return;
  const cv = await qzcCanvas(C.k); C.cv = cv; C.img = cv.toDataURL('image/jpeg', 0.82);
  const im = document.getElementById('qzcImg'); if (im && ui.modal === 'qzcartao') im.src = C.img; else if (ui.modal === 'qzcartao') render();
}
function modalQzCartao() {
  const C = ui.qzc, V = qzcValores(), algum = QZC_ITENS.some(([k]) => C.k[k] && V[k]);
  const linha = ([k, ico, tit]) => { const v = V[k], on = !!(C.k[k] && v); return `<button type="button" class="qzcrow" role="switch" aria-checked="${on}" data-action="qzc-chave" data-k="${k}"${v ? '' : ' disabled aria-disabled="true"'}><span class="qzcico" aria-hidden="true">${ico}</span><span class="qzctx"><b>${tit}</b><small>${v ? v.sub : 'ainda sem posição esta semana'}</small></span><span class="qzsw${on ? ' on' : ''}" aria-hidden="true"></span></button>`; };
  return sheet('Compartilhar no status', `<div class="qzcprev">${C.img ? `<img id="qzcImg" src="${C.img}" alt="Prévia do cartão do quiz">` : `<div class="qzcph">${loadingBox}</div>`}</div>
    <h4 class="qzch">O que mostrar no seu cartão</h4>${QZC_ITENS.map(linha).join('')}
    <p class="muted small qzcnota">O cartão mostra só números: nunca seu nome, foto ou região.</p>
    <button type="button" class="btn full qzcpost" data-action="qzc-postar"${!algum || C.busy || !C.img ? ' disabled' : ''}>${C.busy ? 'Postando…' : algum ? 'Postar no status' : 'Escolha pelo menos um'}</button>`);
}
async function qzcCanvas(k) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), V = qzcValores();
  const itens = QZC_ITENS.filter(([key]) => k[key] && V[key]).map(([key, ico]) => ({ ico, ...V[key] }));
  const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Color Emoji", sans-serif';
  try { await document.fonts.load('800 80px UniBrand'); } catch { /* usa a reserva */ }
  const em = await loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 400, text: false })));
  /* fundo roxo com raios */
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7b3ff2'); g.addColorStop(0.55, '#4b1fb0'); g.addColorStop(1, '#1d0e4a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const cx = W / 2, cy = 620;
  x.save(); x.fillStyle = 'rgba(255,255,255,0.07)';
  for (let i = 0; i < 24; i += 2) { const a0 = (i / 24) * Math.PI * 2, a1 = ((i + 1) / 24) * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a0) * 2600, cy + Math.sin(a0) * 2600); x.lineTo(cx + Math.cos(a1) * 2600, cy + Math.sin(a1) * 2600); x.closePath(); x.fill(); }
  x.restore();
  const fade = x.createLinearGradient(0, H * 0.45, 0, H); fade.addColorStop(0, 'rgba(29,14,74,0)'); fade.addColorStop(1, 'rgba(29,14,74,0.85)'); x.fillStyle = fade; x.fillRect(0, 0, W, H);
  /* medidas do bloco do meio, para centralizar na vertical acima do botão */
  const umSo = itens.length === 1, linhas = umSo ? 1 : Math.ceil(itens.length / 2);
  const BH = umSo ? 460 : 330, GAP = 34;
  const alturaBlocos = linhas * BH + (linhas - 1) * GAP;
  const total = 110 + 50 + 270 + 50 + 250 + 60 + alturaBlocos;
  const BTN_Y = H - 250;
  let y = Math.max(120, Math.round((BTN_Y - 60 - total) / 2));
  /* logo + UniRad */
  x.font = '800 78px UniBrand, Georgia, serif'; const tw = x.measureText('UniRad').width, lx = cx - (110 + 26 + tw) / 2;
  x.fillStyle = '#ffd43b'; x.beginPath(); x.arc(lx + 55, y + 55, 55, 0, Math.PI * 2); x.fill();
  if (em) x.drawImage(em, lx + 8, y + 8, 94, 94);
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('UniRad', lx + 136, y + 60);
  y += 110 + 50;
  /* título */
  x.textBaseline = 'alphabetic'; x.font = `900 128px ${SANS}`; x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowOffsetY = 8;
  const a = 'Que ', b = 'exame', wa = x.measureText(a).width, wb = x.measureText(b).width, sx = cx - (wa + wb) / 2;
  x.fillStyle = '#fff'; x.fillText(a, sx, y + 115); x.fillStyle = '#ffd43b'; x.fillText(b, sx + wa, y + 115);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('é esse?', cx, y + 250); x.shadowColor = 'transparent'; x.shadowOffsetY = 0;
  y += 270 + 50;
  /* ícone de raio-X */
  x.save(); const ix = cx - 125, iy = y; rrect(x, ix, iy, 250, 250, 34); const gi = x.createLinearGradient(0, iy, 0, iy + 250); gi.addColorStop(0, '#d8f0ff'); gi.addColorStop(1, '#6fb6ea'); x.fillStyle = gi; x.fill();
  rrect(x, ix + 22, iy + 22, 206, 206, 22); x.fillStyle = '#123a63'; x.fill();
  x.strokeStyle = '#eaf6ff'; x.lineCap = 'round'; x.lineWidth = 10; x.beginPath(); x.moveTo(cx, iy + 48); x.lineTo(cx, iy + 206); x.stroke();
  x.lineWidth = 9; for (let i = 0; i < 5; i++) { const ry = iy + 72 + i * 28, rw = 62 + i * 6; x.beginPath(); x.moveTo(cx - 8, ry); x.quadraticCurveTo(cx - rw, ry - 4, cx - rw + 6, ry + 26); x.stroke(); x.beginPath(); x.moveTo(cx + 8, ry); x.quadraticCurveTo(cx + rw, ry - 4, cx + rw - 6, ry + 26); x.stroke(); }
  x.restore();
  y += 250 + 60;
  /* blocos */
  const M = 80, BW = umSo ? W - 2 * M : (W - 2 * M - GAP) / 2;
  itens.forEach((it, i) => {
    const col = umSo ? 0 : i % 2, row = umSo ? 0 : Math.floor(i / 2);
    const solo = !umSo && itens.length === 3 && i === 2; /* 3 blocos: o último fica no meio */
    const bx = solo ? cx - BW / 2 : M + col * (BW + GAP), by = y + row * (BH + GAP);
    rrect(x, bx, by, BW, BH, 40); x.fillStyle = 'rgba(255,255,255,0.13)'; x.fill(); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,0.28)'; x.stroke();
    const nf = umSo ? 230 : 150, ef = umSo ? 190 : 104;
    x.font = `900 ${nf}px ${SANS}`; const nw = x.measureText(String(it.n)).width;
    x.font = `${ef}px ${SANS}`; const emoji = it.ico === '🔥' ? '🔥' : ''; const ew = emoji ? x.measureText(emoji).width + 18 : 0;
    const startX = bx + BW / 2 - (nw + ew) / 2, baseY = by + (umSo ? 290 : 190);
    x.textAlign = 'left'; x.fillStyle = '#fff'; if (emoji) x.fillText(emoji, startX, baseY - (umSo ? 10 : 6));
    x.font = `900 ${nf}px ${SANS}`; x.fillStyle = '#ffd43b'; x.fillText(String(it.n), startX + ew, baseY);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `800 ${umSo ? 64 : 44}px ${SANS}`; x.fillText(it.t, bx + BW / 2, by + BH - (umSo ? 70 : 52));
  });
  /* botão */
  x.font = `900 56px ${SANS}`; const bt = 'Jogue também no UniRad', bw = x.measureText(bt).width + 120;
  x.save(); x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowOffsetY = 10; rrect(x, cx - bw / 2, BTN_Y, bw, 120, 60); x.fillStyle = '#ffd43b'; x.fill(); x.restore();
  x.fillStyle = '#1d0e4a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(bt, cx, BTN_Y + 62);
  return c;
}
async function qzcAcao(a, el) {
  const C = ui.qzc; if (!C) return;
  if (a === 'qzc-chave') { const k = el.dataset.k; C.k[k] = !C.k[k]; try { localStorage.setItem(QZC_K, JSON.stringify(C.k)); } catch { /* ok */ } render(); return qzcDesenha(); }
  if (a === 'qzc-postar') {
    if (C.busy || !C.cv) return; C.busy = true; render();
    try {
      const blob = await new Promise((r) => C.cv.toBlob(r, 'image/jpeg', 0.9));
      const key = await Store.upload(blob, { w: 1080, h: 1920 });
      await Store.createStory({ image: key, text: '', bg: 0 });
      C.busy = false; closeModal(); toast('Publicado no seu status.'); loadStories(); return;
    } catch (e) { C.busy = false; toast(e.message || 'Não foi possível postar. Tente de novo.'); return render(); }
  }
}

/* Painel do fundador: "Perguntas do quiz". A imagem sobe pelo mesmo caminho seguro das fotos (re-gravada no aparelho,
   sem dados escondidos do arquivo); fonte, licença livre e crédito são obrigatórios (o servidor confere tudo de novo). */
async function qzAdmCarrega() { const A = ui.qza || (ui.qza = {}); try { const r = await Store.quizAdmin(); A.itens = r.itens; A.lic = r.licencas; A.temas = r.temas; A.texto = !!r.texto; A.off = false; } catch (e) { A.itens = []; A.off = e.message; } if (ui.modal === 'qzadm') render(); }
const QZ_TEMAS = ['Anatomia', 'Posicionamento e incidências', 'Física e técnica', 'Proteção radiológica', 'Direitos e legislação', 'Outro'];
const QZ_AVISO = 'Só radiografias de domínio público, CC0 ou CC-BY, sem nenhum dado de paciente.';
const QZ_MODELO = 'TEMA: Proteção radiológica\nPERGUNTA: Qual é o princípio que manda manter a dose tão baixa quanto razoavelmente exequível?\nA: ALARA\nB: Heel\nC: Bucky\nD: Grid\nCERTA: A\nEXPLICA: ALARA significa tão baixo quanto razoavelmente exequível.\n---\n(com radiografia, acrescente: IMAGEM, FONTE, LICENCA e CREDITO)';
function modalQzAdm() {
  const A = ui.qza || (ui.qza = {});
  if (A.tela === 'imp') return sheet('Importar várias', qzImpHtml());
  const F = A.f || (A.f = { tipo: 'img', tema: '', enunciado: '', ops: ['', '', '', ''], certa: -1, explica: '', fonte: '', licenca: '', credito: '' });
  const lic = A.lic || ['Domínio público', 'CC0', 'CC-BY'], temas = A.temas || QZ_TEMAS, tx = F.tipo === 'texto';
  const lista = !A.itens ? loadingBox : A.off ? `<p class="muted small">${esc(A.off)}</p>` : A.itens.length ? A.itens.map((q) => `<div class="qzarow${q.ativo ? '' : ' off'}">${q.tipo === 'texto' ? '<span class="qzatx" aria-hidden="true">Aa</span>' : `<img src="${imgUrl(q.img)}" alt="" loading="lazy">`}<span><b>${esc(q.tipo === 'texto' ? q.enunciado : q.ops[q.certa])}</b><small class="muted">${q.tipo === 'texto' ? `Certa: ${esc(q.ops[q.certa])}` : q.ops.map(esc).join(' · ')}${q.tema ? ` · ${esc(q.tema)}` : ''}${q.tipo === 'texto' ? '' : `<br>${esc(q.credito)} · ${esc(q.licenca)}`}</small></span><button type="button" class="btn out small" data-action="qz-adm-ativo" data-id="${q.id}" data-v="${q.ativo ? 0 : 1}">${q.ativo ? 'Desligar' : 'Religar'}</button></div>`).join('')
    : '<p class="muted small">Nenhuma pergunta ainda. O cartão do quiz só aparece para as pessoas quando houver pelo menos 3 perguntas ligadas.</p>';
  const n = (A.itens || []).filter((q) => q.ativo).length;
  const seg = A.texto ? `<div class="segtabs qzatipo" role="tablist" aria-label="Tipo de pergunta"><button type="button" role="tab" aria-selected="${!tx}" class="${tx ? '' : 'on'}" data-action="qz-adm-tipo" data-v="img">Com radiografia</button><button type="button" role="tab" aria-selected="${tx}" class="${tx ? 'on' : ''}" data-action="qz-adm-tipo" data-v="texto">Só texto</button></div>` : '';
  const temaSel = A.texto ? `<label class="small"><b>Tema</b><select id="qzaTema"><option value="">Escolha</option>${temas.map((t) => `<option${F.tema === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : '';
  return sheet('Perguntas do quiz', `<p class="muted small" style="margin:0 2px 10px">${n} ${n === 1 ? 'pergunta ligada' : 'perguntas ligadas'} · 3 por dia, em rodízio. ${QZ_AVISO}</p>
    ${A.texto ? '<button type="button" class="btn out full qzaimpb" data-action="qz-imp-abrir">Importar várias</button>' : ''}
    <div class="qzaform">${seg}${temaSel}
      ${tx ? `<label class="small"><b>Pergunta</b><textarea id="qzaEn" maxlength="300" rows="3" placeholder="Escreva a pergunta">${esc(F.enunciado)}</textarea></label>`
    : `<label class="qzafoto">${A.url ? `<img src="${A.url}" alt="Imagem escolhida">` : `<span>${ic('camera', 22)} Escolher a radiografia</span>`}<input type="file" id="qzaFile" accept="image/*" hidden></label>`}
      <b class="small">As 4 opções (marque a certa)</b>
      ${F.ops.map((o, i) => `<div class="qzaop"><input type="radio" name="qzaC" value="${i}" aria-label="Opção ${i + 1} é a certa"${F.certa === i ? ' checked' : ''}><input id="qzaO${i}" maxlength="60" placeholder="Opção ${i + 1}" value="${esc(o)}" autocomplete="off"></div>`).join('')}
      <label class="small"><b>Explicação (${tx ? 'por que essa é a certa' : 'como reconhecer'})</b><textarea id="qzaEx" maxlength="400" rows="3">${esc(F.explica)}</textarea></label>
      ${tx ? '' : `<label class="small"><b>Fonte (endereço da imagem)</b><input id="qzaFonte" maxlength="300" placeholder="https://" value="${esc(F.fonte)}" inputmode="url" autocomplete="off"></label>
      <label class="small"><b>Licença</b><select id="qzaLic"><option value="">Escolha</option>${lic.map((l) => `<option${F.licenca === l ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label class="small"><b>Crédito (autor)</b><input id="qzaCred" maxlength="120" value="${esc(F.credito)}" autocomplete="off"></label>`}
      <button type="button" class="btn full" data-action="qz-adm-salvar"${A.busy ? ' disabled' : ''}>${A.busy ? 'Salvando…' : 'Cadastrar pergunta'}</button>
    </div>
    <h4 class="usec">Cadastradas</h4>${lista}`);
}
/* "Importar várias": colar → Conferir (nada é gravado) → Importar (de 5 em 5, para o servidor baixar poucas imagens por vez) */
function qzImpHtml() {
  const I = ui.qza.imp || (ui.qza.imp = { texto: '' }), r = I.res, fim = I.fim;
  const item = (q) => `<div class="qzimrow${q.erros.length ? ' erro' : q.repetida ? ' rep' : ' ok'}"><span class="qzimn">${q.n}</span><span><b>${esc(q.enunciado || '(com radiografia, sem enunciado)')}</b><small class="muted">linha ${q.linha} · ${q.tipo === 'texto' ? 'Só texto' : 'Com radiografia'}${q.tema ? ` · ${esc(q.tema)}` : ''}${q.certa ? ` · certa ${esc(q.certa)}` : ''}</small>${q.erros.length ? `<ul class="qzimerr">${q.erros.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : q.repetida ? `<small class="qzimrep">Repetida (${esc(q.repetida)}): será ignorada</small>` : q.importada ? '<small class="qzimok">Importada</small>' : ''}</span></div>`;
  const resumo = fim ? `<div class="qzimres" role="status"><b>Importadas ${fim.importadas}, ignoradas ${fim.repetidas} (repetidas), com erro ${fim.comErro}</b></div>`
    : r ? `<div class="qzimres" role="status"><b>${r.total} ${r.total === 1 ? 'pergunta lida' : 'perguntas lidas'}: ${r.certas} ${r.certas === 1 ? 'certa' : 'certas'}${r.repetidas ? `, ${r.repetidas} ${r.repetidas === 1 ? 'repetida' : 'repetidas'}` : ''}${r.comErro ? `, ${r.comErro} com erro` : ''}</b><small class="muted">Nada foi gravado ainda.</small></div>` : '';
  const lista = (fim || r) ? (fim || r).itens.map(item).join('') : '';
  const pode = r && !fim && r.certas > 0;
  return `<p class="qzaviso" role="note">${QZ_AVISO}</p>
    <label class="small"><b>Cole aqui as perguntas</b> <span class="muted">(até 100 por vez, separadas por uma linha com ---)</span><textarea id="qzImpT" class="qzimt" rows="10" maxlength="200000" spellcheck="false" placeholder="${esc(QZ_MODELO)}"${I.busy ? ' disabled' : ''}>${esc(I.texto)}</textarea></label>
    <div class="qzacts"><button type="button" class="btn out" data-action="qz-imp-conferir"${I.busy ? ' disabled' : ''}>${I.busy === 'conf' ? 'Conferindo…' : 'Conferir'}</button>${pode ? `<button type="button" class="btn" data-action="qz-imp-gravar"${I.busy ? ' disabled' : ''}>${I.busy === 'grav' ? `Importando… ${I.feitas || 0} de ${r.total}` : `Importar ${r.certas}`}</button>` : ''}</div>
    ${resumo}<div class="qzimlista">${lista}</div>`;
}
function qzAdmLe() {
  const A = ui.qza, F = A.f, v = (id) => (document.getElementById(id) || {}).value || '';
  if (!F) return;
  F.ops = [0, 1, 2, 3].map((i) => v('qzaO' + i)); const c = document.querySelector('input[name="qzaC"]:checked'); F.certa = c ? Number(c.value) : -1;
  F.explica = v('qzaEx'); F.fonte = v('qzaFonte'); F.licenca = v('qzaLic'); F.credito = v('qzaCred');
  if (document.getElementById('qzaTema')) F.tema = v('qzaTema');
  if (document.getElementById('qzaEn')) F.enunciado = v('qzaEn');
}
async function qzAdmAcao(a, el) {
  const A = ui.qza || (ui.qza = {});
  if (a === 'qz-adm-abrir') { A.itens = null; A.tela = null; openOver('qzadm'); return qzAdmCarrega(); }
  if (a === 'qz-adm-ativo') { try { await Store.quizAdminAtivo(el.dataset.id, el.dataset.v === '1'); } catch (e) { toast(e.message); } return qzAdmCarrega(); }
  if (a === 'qz-adm-tipo') { qzAdmLe(); A.f.tipo = el.dataset.v === 'texto' ? 'texto' : 'img'; return render(); }
  if (a === 'qz-imp-abrir') { qzAdmLe(); A.tela = 'imp'; A.imp = { texto: '' }; pushH(); return render(); }
  if (a === 'qz-imp-conferir') {
    const I = A.imp; I.texto = (document.getElementById('qzImpT') || {}).value || '';
    if (!I.texto.trim()) return toast('Cole o texto das perguntas.');
    I.busy = 'conf'; I.res = null; I.fim = null; render();
    try { I.res = await Store.quizAdminImporta(I.texto, false); } catch (e) { toast(e.message); }
    I.busy = false; return render();
  }
  if (a === 'qz-imp-gravar') {
    const I = A.imp; if (!I.res) return;
    I.busy = 'grav'; I.feitas = 0; render();
    const tot = { importadas: 0, repetidas: 0, comErro: 0, itens: [] };
    try {
      for (let de = 1; de <= I.res.total; de += 5) {
        const r = await Store.quizAdminImporta(I.texto, true, de, de + 4);
        tot.importadas += r.importadas; tot.repetidas += r.repetidas; tot.comErro += r.comErro; tot.itens.push(...r.itens);
        I.feitas = Math.min(I.res.total, de + 4); render();
      }
      I.fim = tot; toast(`Importadas ${tot.importadas}.`);
    } catch (e) { toast(e.message); if (tot.itens.length) I.fim = tot; }
    I.busy = false; render(); return qzAdmCarrega();
  }
  if (a === 'qz-adm-salvar') {
    qzAdmLe(); const F = A.f, tx = F.tipo === 'texto';
    if (tx && F.enunciado.trim().length < 10) return toast('Escreva a pergunta (pelo menos 10 letras).');
    if (!tx && !A.blob) return toast('Escolha a radiografia.');
    if (A.texto && !F.tema) return toast('Escolha o tema.');
    if (F.ops.some((o) => !o.trim())) return toast('Escreva as 4 opções.');
    if (F.certa < 0) return toast('Marque qual opção é a certa.');
    if (!tx && (!F.fonte.trim() || !F.licenca || !F.credito.trim())) return toast('Fonte, licença e crédito são obrigatórios.');
    A.busy = true; render();
    try {
      if (tx) await Store.quizAdminNova({ tipo: 'texto', tema: F.tema, enunciado: F.enunciado, ops: F.ops, certa: F.certa, explica: F.explica });
      else { const img = await Store.upload(A.blob); await Store.quizAdminNova({ img, tema: F.tema, ops: F.ops, certa: F.certa, explica: F.explica, fonte: F.fonte, licenca: F.licenca, credito: F.credito }); }
      A.f = null; A.blob = null; A.url = null; toast('Pergunta cadastrada.');
    } catch (e) { toast(e.message); }
    A.busy = false; return qzAdmCarrega();
  }
}
document.addEventListener('change', async (e) => {
  const t = e.target; if (!t || t.id !== 'qzaFile' || !t.files || !t.files[0] || !ui.qza) return;
  qzAdmLe();
  try { const b = await processImage(t.files[0], 1280, 0.85); ui.qza.blob = b; ui.qza.url = URL.createObjectURL(b); } catch { toast('Não deu para abrir essa imagem.'); }
  render();
});
/* figurinhas: a bandeja abre acima do campo (chat ou comentário); a com cadeado leva à tela do plano */
function chatFootPaint() {
  const c = chatState(), f = document.getElementById('chfoot'); if (!f) return;
  f.innerHTML = chatComposerHtml(); const i = document.getElementById('chin'); if (i) { i.value = c.draft || ''; chatGrow(i); }
}
function figCmtPaint() {
  const f = document.querySelector('form.cform'); if (!f) return render();
  const old = document.querySelector('.figtray'); if (old) old.remove();
  const b = f.querySelector('.cfigb'); if (b) b.setAttribute('aria-expanded', String(!!ui.cFigOpen));
  if (ui.cFigOpen) f.insertAdjacentHTML('beforebegin', figTray('cmt'));
}
async function figPick(k, ctx) {
  if (!radNome(k)) return;
  if (!figLivre(k)) { chatState().figOpen = false; ui.cFigOpen = null; return abrePagar(RAD_FIGS.some((x) => x[0] === k) ? 'basico' : 'plus'); }
  if (ctx === 'cmt') { ui.cFigOpen = null; figCmtPaint(); const f = document.querySelector('form.cform'); if (f) comentaAgora(f, `[fig:${k}]`, false); return; }
  const c = chatState(), t = c.cur; c.figOpen = false; chatFootPaint();
  if (!t || !t.canSend || !t.msgs) return;
  const tmp = { id: 'tmp' + Date.now(), mine: true, fig: k, text: '', t: Date.now(), edited: false, deleted: false, pending: true, reactions: [] };
  t.msgs.push(tmp); chatPaint(); chatScrollEnd();
  try { await Store.chatSend(t.id, { kind: 'fig', ref: k }); } catch (e) { t.msgs = t.msgs.filter((x) => x.id !== tmp.id); chatPaint(); toast(e.message); return; }
  tmp.pending = false;
  try {
    const my = ++chatSeq, r = await Store.chatOpen(t.id, true, CHAT_TIMEOUT);
    if (my === chatSeq && ui.chat.cur && ui.chat.cur.id === t.id) { r.messages = chatMergePending(t, r.messages); Object.assign(t, { msgs: r.messages, canSend: r.canSend, why: r.why, blockedByMe: r.blockedByMe, otherRead: r.otherRead, sig: chatSig(r) }); }
  } catch { /* o próximo ciclo traz a lista do servidor */ }
  chatPaint();
}
/* envia um comentário (do campo ou uma figurinha): aparece na hora e o servidor confirma */
function comentaAgora(f, t, doCampo) {
  const inp = document.getElementById('cin');
  const p = findPost((x) => x.id === f.dataset.id); if (!p) return;
  const parent = ui.replyTo ? ui.replyTo.id : null;
  /* aparece na hora (clarinho) e fica normal quando o servidor confirma; o id do aparelho evita duplicar */
  const ofc = atuOn(), an = !ofc && ui.cAnon;
  const c = { local: true, id: newId(), authorId: ofc ? 'unirad' : an ? null : ui.user.id, author: ofc ? 'UniRad' : an ? (ui.user.student ? 'Estudante anônimo' : 'Profissional anônimo') : ui.user.name, official: ofc, text: t, t: Date.now(), mine: true, parent, avatar: an || ofc ? null : ui.user.avatar || null, likes: 0, liked: false, anon: an, pending: true };
  p.comments = [...p.comments, c];
  if (doCampo) { inp.value = ''; cConta(); } if (parent) ui.rep[parent] = true; ui.replyTo = null; document.getElementById('replybar').hidden = true;
  updateComments();
  const l = document.getElementById('clist'); if (l) l.scrollTop = l.scrollHeight;
  sendComment(p, c);
}
async function chatSendNow() {
  const c = chatState(), t = c.cur; if (!t || !t.canSend) return;
  const inp = document.getElementById('chin'); const text = (inp ? inp.value : c.draft).trim();
  if (!text) return;
  if (c.editing) {
    const mid = c.editing;
    try { await Store.chatEdit(t.id, mid, text); } catch (e) { toast(e.message); return; }
    const m = t.msgs.find((x) => x.id === mid); if (m) { m.text = text; m.edited = true; }
    c.editing = null; c.draft = c.saved || ''; c.saved = '';
    document.getElementById('chfoot').innerHTML = chatComposerHtml();
    const i2 = document.getElementById('chin'); if (i2) { i2.value = c.draft; chatGrow(i2); }
    chatPaint(); return;
  }
  const replyTo = c.reply ? c.reply.id : '';
  const tmp = { id: 'tmp' + Date.now(), mine: true, text, t: Date.now(), edited: false, deleted: false, pending: true, reply: c.reply ? { ...c.reply } : null };
  c.reply = null; const ft = document.getElementById('chfoot'); if (ft) ft.innerHTML = chatComposerHtml();
  t.msgs.push(tmp); c.draft = ''; if (inp) { inp.value = ''; chatGrow(inp); inp.focus(); }
  chatPaint(); chatScrollEnd();
  try { await Store.chatSend(t.id, { text, replyTo }); }
  catch (e) {
    t.msgs = t.msgs.filter((x) => x.id !== tmp.id); c.draft = text; c.reply = tmp.reply; { const f2 = document.getElementById('chfoot'); if (f2) f2.innerHTML = chatComposerHtml(); } const inp2 = document.getElementById('chin'); if (inp2) { inp2.value = text; chatGrow(inp2); } if (false && inp) { inp.value = text; chatGrow(inp); }
    chatPaint(); toast(e.message); return;
  }
  /* enviada: deixa de ser "enviando"; se a leitura seguinte falhar, NÃO devolve o texto (evita mandar de novo) */
  tmp.pending = false;
  try {
    const my = ++chatSeq;
    const r = await Store.chatOpen(t.id, true, CHAT_TIMEOUT);
    if (my === chatSeq && ui.chat.cur && ui.chat.cur.id === t.id) { r.messages = chatMergePending(t, r.messages); Object.assign(t, { msgs: r.messages, canSend: r.canSend, why: r.why, blockedByMe: r.blockedByMe, otherRead: r.otherRead, sig: chatSig(r) }); chatPaint(); chatScrollEnd(); }
  } catch { chatPaint(); /* o próximo ciclo traz a lista do servidor */ }
}

const shareBtn = (u) => `<button class="btn out" data-action="share-profile" data-id="${u.id}" data-name="${esc(u.name)}">${ic('share', 16)}<span class="lbl"> Compartilhar</span></button>`;
const msgBtn = (u) => (Store.mode === 'api' && !u.me ? `<button class="btn out" data-action="chat-with" data-id="${u.id}">${ic('send', 16)} Mensagem</button>` : '');
function followBtn(u) {
  if (u.me) return `<div class="prow">${shareBtn(u)}</div>`;
  const label = u.state === 'ok' ? 'Seguindo' : u.state === 'pending' ? 'Pedido enviado' : u.private ? 'Pedir para seguir' : 'Seguir';
  return `<div class="prow"><button class="btn ${u.state === 'none' ? 'navy' : 'out'}" id="ufollow" data-action="follow" data-id="${u.id}">${label}</button>${msgBtn(u)}${shareBtn(u)}</div>`;
}
function askReason() {
  return new Promise((res) => {
    const d = document.createElement('div'); d.className = 'reasonov';
    d.innerHTML = `<div class="reasonbox"><b>Qual o motivo?</b>${['Ofensa ou assédio', 'Perfil falso', 'Dados de paciente', 'Outro'].map((x) => `<button type="button" class="lrow" data-why="${x}">${x}</button>`).join('')}<button type="button" class="lnk" data-why="">Cancelar</button></div>`;
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-why]'); if (!b && e.target !== d) return; d.remove(); res(b ? b.dataset.why : ''); });
    document.body.appendChild(d);
  });
}
function modalUser() {
  const u = ui.viewUser;
  if (u.loading) return sheet('Perfil', `<div class="skhero" role="status" aria-label="Carregando perfil"><i></i><b class="w50"></b><b class="w70"></b><b class="w90"></b></div>${loadingBox}`);
  const rep = Store.mode === 'api' && !u.me ? `<div class="urep">${u.ring && u.avatar ? `<button class="lnk" data-action="zoom" data-src="${esc(imgUrl(u.avatar))}">${ic('search', 15)} Ampliar foto</button>` : ''}<button class="lnk danger" data-action="report-user" data-id="${u.id}">${ic('flag', 15)} Denunciar perfil</button><button class="lnk danger" data-action="block-user" data-id="${u.id}">${ic('lock', 15)} Bloquear</button></div>` : '';
  const blk = (t, v) => (v ? `<div class="ublk"><b>${t}</b><p>${esc(v).replace(/\n/g, '<br>')}</p></div>` : '');
  if (u.me && Store.mode === 'api') u.ring = myRing() || u.ring;
  if (ui.ringG && ui.ringG.uid === u.id && u.ring && ui.ringG.g.stories.every((x) => x.seen)) u.ring = 'seen'; /* voltou do status: anel fica cinza */
  const big = bigAv(u, 'huge');
  const uname = `<div class="uname">${nomeSelo(u.name, u)}</div>`;
  const who = `${uname}<div class="muted small">${u.student ? `<span class="estchip">${ic('cap', 13)} Estudante</span> ` : u.verified ? vbadge(1, u.verde, true) + ' ' : ''}${esc(u.role)} · ${esc(regionLabel(u.region).split(' · ')[0])}</div>`;
  if (u.blockedByMe) {
    return sheet(u.name, `<div class="uhero">${avatar(u.name, u.avatar, 'huge')}${who}
      <div class="ulock">${ic('lock', 18)} Você bloqueou esta pessoa. Vocês não veem as publicações, comentários e mensagens um do outro.</div>
      <div class="prow"><button class="btn out" data-action="unblock-user" data-id="${u.id}">Desbloquear</button></div></div>`, u);
  }
  if (u.restricted) {
    return sheet(u.name, `<div class="uhero">${big}${who}
      <div class="ulock">${ic('lock', 18)} Este perfil é privado. ${u.state === 'pending' ? 'Seu pedido está esperando resposta.' : 'Peça para seguir para ver as publicações.'}</div>
      ${followBtn(u)}</div>${rep}`, u);
  }
  const uf = ui.uTab === 'fotos';
  if (u.official) {
    /* conta oficial do UniRad: perfil como os outros (contadores, bio, links, status e foto ampliável); sem conversa nem bloqueio */
    if (ui.ringG && ui.ringG.uid === 'unirad' && u.ring && ui.ringG.g.stories.every((x) => x.seen)) u.ring = 'seen';
    const pic = `<span class="avofc huge">${logo(96, 'perfil')}</span>`;
    const oav = u.ring ? `<button class="pav avring ${u.ring === 'seen' ? 'seen' : ''}" data-action="ring-open" data-id="unirad" data-src="${ofcPic()}" aria-label="Ver status do UniRad (toque longo amplia a foto)">${pic}</button>`
      : `<button class="pav" data-action="zoom" data-src="${ofcPic()}" aria-label="Ampliar foto">${pic}</button>`;
    const ol = ui.userPosts === null ? loadingBox : uf ? photoGrid(ui.userPosts, 'Quando o UniRad publicar fotos, aparecem aqui.') : ui.userPosts.length
      ? celular() ? `<div class="uplist">${ui.userPosts.map(postCard).join('')}</div>` : ui.userPosts.map((p) => `<button class="upost${p.cat === 'aviso' ? ' avbox' : ''}" data-action="st-post" data-id="${p.id}"><div class="muted small">${esc(CAT_NAME[p.cat] || 'Publicação')} · ${agoA(p)}</div><div>${esc(p.text).slice(0, 220)}${p.text.length > 220 ? '…' : ''}</div></button>`).join('')
      : emptyState('msg', 'Nada por aqui ainda', 'Quando o UniRad publicar, aparece aqui.');
    return sheet('UniRad', `<div class="uhero ig ofcp"><div class="pcover cv0"></div><div class="pig">${oav}${ustatsHtml(u)}</div>
      <h2 class="pname">UniRad${obadgeS()}</h2><div class="muted small">Conta oficial</div>
      ${u.bio ? `<div class="ubio">${bioHtml(u.bio, u.bioMents)}</div>` : ''}${linksLine(u.links, 'user', u)}
      <div class="prow">${u.canEdit ? '<button class="btn out" data-action="ofc-edit">Editar perfil</button>' : `<button class="btn ${u.state === 'ok' ? 'out' : ''}" id="ufollow" data-action="follow" data-id="unirad">${u.state === 'ok' ? 'Seguindo' : 'Seguir'}</button><button class="btn out" data-action="open-fb">${ic('msg', 16)} Fale com o UniRad</button>`}${shareBtn({ id: 'unirad', name: 'UniRad' })}</div>
      <p class="muted small ofchint">${u.canEdit ? 'Você administra esta conta pelo painel do fundador.' : u.state === 'ok' ? 'Você recebe um aviso quando o UniRad publicar algo novo.' : 'Siga para receber um aviso quando o UniRad publicar algo novo.'}</p>
    </div>${u.ring ? `<div class="urep"><button class="lnk" data-action="zoom" data-src="${ofcPic()}">${ic('search', 15)} Ampliar foto</button></div>` : ''}
    <h4 class="usec" id="upostsec">Publicações</h4>${ptabs(uf ? 'fotos' : 'posts', 'utab')}<div id="uposts">${ol}</div>`, { official: true });
  }
  const has = u.bio || u.trainings || u.experience;
  const list = ui.userPosts === null ? loadingBox : uf ? photoGrid(ui.userPosts, 'Quando essa pessoa publicar fotos, aparecem aqui.') : ui.userPosts.length
    ? celular() ? `<div class="uplist">${ui.userPosts.map(postCard).join('')}</div>` : ui.userPosts.map((p) => `<div class="upost${p.cat === 'aviso' ? ' avbox' : ''}"><div class="muted small">${p.pinned ? '📌 Fixado · ' : ''}${esc(CAT_NAME[p.cat] || 'Publicação')} · ${agoA(p)}</div><div>${esc(p.text).slice(0, 220)}${p.text.length > 220 ? '…' : ''}</div></div>`).join('')
    : ui.user && u.id === ui.user.id ? emptyState('msg', 'Você ainda não publicou', 'Conte como foi o plantão, divulgue uma vaga ou faça uma pergunta aos colegas.', 'new-post', 'Fazer a primeira publicação')
    : emptyState('msg', 'Nada por aqui ainda', 'Quando essa pessoa publicar abertamente, aparece aqui.');
  const pres = u.presence ? `<div class="upres ${u.presence.on ? 'pron' : ''}"><i class="prdot ${u.presence.on ? 'on' : ''}" aria-hidden="true"></i>${presTxt(u.presence)}</div>` : '';
  const gg = Store.mode === 'api' && u.gostos ? u.gostos : null;
  return sheet(u.name, `<div class="uhero ig"><div class="pcover cv${(u.cover | 0)}"></div><div class="pig">${big}${ustatsHtml(u)}</div>${who}${pres}
    ${u.bio ? gBio(u, bioHtml(u.bio, u.bioMents), 'ubio') : ''}${gg ? gBolinhas(gg.itens, gg.comum, u.id) + gFaixa(gg.comum) : ''}${linksLine(u.links, 'user', u)}${u.workplace ? `<div class="pchips"><span class="pchip">${ic('pin', 14)} ${esc(u.workplace)}</span></div>` : ''}
    ${followBtn(u)}
  </div>
  ${Store.mode === 'api' && !u.me ? gAtalhos(u, false) : u.trainings || u.experience ? `<details class="udet"><summary>Ver capacitações e experiências</summary>${blk('Capacitações', u.trainings)}${blk('Experiências', u.experience)}</details>` : ''}
  ${has ? '' : '<p class="muted small center">Esse profissional ainda não preencheu o perfil.</p>'}
  <h4 class="usec" id="upostsec">Publicações</h4>${ptabs(uf ? 'fotos' : 'posts', 'utab')}<div id="uposts">${list}</div>${rep}`, u);
}

const nlead = (n) => (['welcome', 'notice', 'announce', 'official', 'novidade', 'quiz', 'corr', 'corrlemb', 'corrlim', 'corrok'].includes(n.type) || n.actorId === 'unirad' ? `<span class="nic nlogo">${logo(34, n.id)}</span>` : n.actorId && n.actorName ? `<button class="nic nfoto" data-action="view-user" data-id="${n.actorId}" aria-label="Ver perfil de ${esc(n.actorName)}">${avatar(n.actorName, n.actorAvatar, 'sm')}</button>` : `<span class="nic">${ic(NIC[n.type] || 'bell', 18)}</span>`);
const NIC = { quiz: 'medal', dmfig: 'msg', cvint: 'msg', cvlib: 'msg', stcontagem: 'clock', stmention: 'users', stcomment: 'msg', stpergunta: 'msg', zapstory: 'bolt', repost: 'repeat', like: 'bolt', clike: 'bolt', comment: 'msg', reply: 'msg', mention: 'msg', follow: 'users', followback: 'users', request: 'users', approved: 'users', vaga: 'briefcase', notice: 'flag', msgreact: 'msg', welcome: 'bolt' };
async function loadNotifs() {
  const box = ui.nbox === 'unirad' ? 'unirad' : 'eu';
  try { const d = await Store.notifs(box, true); if ((ui.nbox === 'unirad' ? 'unirad' : 'eu') !== box) return; ui.notifs = d; } catch (e) { toast(e.message); return; }
  if (ui.modal === 'notifs') render();
  if (box === 'unirad' ? ui.user.ofcUnread : ui.user.unread) { if (box === 'unirad') ui.user.ofcUnread = 0; else ui.user.unread = 0; updateBell(); Store.readNotifs(box).catch(() => {}); }
}
/* Lote 3: junta os "seguiu você de volta" do mesmo período (Hoje, Esta semana, Anteriores) numa linha só.
   Só junta quem tem nome (anônimo nunca aparece aqui) e só quando são 2 ou mais. Não muda nada no servidor. */
function agrupaVolta(items, grp) {
  const out = [], por = new Map();
  for (const n of items) {
    if (n.type !== 'followback' || !n.who || n.who.id === 'unirad') { out.push(n); continue; }
    const g = grp(n.t), x = por.get(g);
    if (!x) { const c = { ...n, n: 1 }; por.set(g, c); out.push(c); continue; }
    x.n += 1; x.fbGrupo = true; if (!x.who2) x.who2 = n.who; if (!n.read) x.read = false;
  }
  return out;
}
function modalNotifs() {
  const d = ui.notifs;
  const banner = pushSupported() && !ui.pushOn && (standalone() || !isIOS()) ? `<button class="btn out" data-action="enable-push" style="margin-bottom:8px">Ativar avisos no celular</button>` : '';
  const ntitle = (inner) => `<div class="overlay" data-action="close-modal"><div class="sheet" role="dialog" aria-label="Avisos" data-stop="1" id="gsheet"><div class="grab" id="grab"><i></i></div><div class="row between"><h3 class="ntitle">Avisos <button class="ghost nsino" data-action="notif-bell" aria-label="Ajustes dos avisos no celular">${ic('bell', 17)}</button></h3><button class="ghost" data-action="close-modal" aria-label="Fechar">${ic('x')}</button></div>${inner}</div></div>`;
  if (!d) return ntitle(loadingBox);
  const POSTREF = ['mention', 'like', 'haha', 'repost', 'official', 'novidade'], CMTREF = ['clike', 'chaha', 'comment', 'reply'], OFCN = ['announce', 'official', 'novidade'];
  const uni = ui.nbox === 'unirad';
  const t2 = (x) => agoA(x).replace(/^há /, '');
  const nm = (w) => (w ? `<b${w.id ? tapU(w.id, w.name) : ''}>${esc(w.name || 'Alguém')}</b>${selo(w)}` : '');
  /* esquerda: a foto (2 sobrepostas quando são várias pessoas), com o raio amarelo no canto nos avisos de raio */
  const pic = (w, k) => (w.id === 'unirad' ? `<span class="avofc avsm">${logo(k ? 30 : 40, 'n' + k)}</span>` : avatar(w.name || '?', w.avatar, k ? 'sm' : ''));
  const lead = (n) => {
    const w = n.who, raio = ['like', 'clike', 'zapstory'].includes(n.type), haha = HAHA_N.includes(n.type);
    const badge = raio ? `<i class="nbadge" aria-hidden="true">${ic('bolt', 11)}</i>` : haha ? `<i class="nbadge nhaha" aria-hidden="true">${HAHA}</i>` : '';
    if (['welcome', 'notice', 'announce', 'official', 'novidade', 'quiz', 'corr', 'corrlemb', 'corrlim', 'corrok'].includes(n.type) || SELON.includes(n.type) || n.actorId === 'unirad') return `<span class="nav2 nlogo">${logo(40, n.id)}${badge}</span>`;
    if (n.type === 'vaga') return '<span class="nav2 nanon nvaga" aria-hidden="true">💼</span>'; /* alerta de vaga: igual à prévia */
    if (!w) return haha ? `<span class="nav2 nanon nhah">${HAHA}</span>` : `<span class="nav2 nanon">${ic(NIC[n.type] || 'bell', 20)}${badge}</span>`;
    if (n.who2) return `<button class="nav2 ndup" data-action="view-user" data-id="${w.id}" aria-label="Ver perfil de ${esc(w.name)}"><span class="nb2">${pic(n.who2, 1)}</span><span class="nb1">${pic(w, 1)}</span>${badge}</button>`;
    return `<button class="nav2" data-action="view-user" data-id="${w.id}" aria-label="Ver perfil de ${esc(w.name)}">${pic(w, 0)}${badge}</button>`;
  };
  /* texto agrupado, em português, com o nome em negrito e a hora no fim */
  const says = (n) => {
    const w = n.who, k = n.n || 1, s = n.snippet ? `: “${esc(n.snippet)}”` : '';
    const quem = !w ? '' : n.who2 && k > 2 ? `${nm(w)}, ${nm(n.who2)} e outras pessoas` : n.who2 ? `${nm(w)} e ${nm(n.who2)}` : k > 1 ? `${nm(w)} e mais ${k - 1} ${k > 2 ? 'pessoas' : 'pessoa'}` : nm(w);
    const pl = !!w && k > 1;
    const post = uni ? 'no post do UniRad' : 'no seu post';
    switch (n.type) {
      case 'like': return w ? `${quem} ${pl ? 'curtiram' : 'curtiu'} ${uni ? 'o post do UniRad' : 'seu post'}` : esc(n.text);
      case 'clike': return w ? `${quem} ${pl ? 'curtiram' : 'curtiu'} ${uni ? 'o comentário do UniRad' : 'seu comentário'}${s}` : esc(n.text);
      case 'haha': return w ? `${quem} ${pl ? 'reagiram' : 'reagiu'} com ${HAHA} ${uni ? 'ao post do UniRad' : 'ao seu post'}` : esc(n.text).replace('😂', HAHA);
      case 'chaha': return w ? `${quem} ${pl ? 'reagiram' : 'reagiu'} com ${HAHA} ${uni ? 'ao comentário do UniRad' : 'ao seu comentário'}${s}` : esc(n.text).replace('😂', HAHA);
      case 'hahastory': return esc(n.text).replace('😂', HAHA);
      case 'stcomment': case 'stpergunta': return `<b>${esc(n.text)}</b>`;
      case 'comment': return w ? `${quem} ${pl ? 'comentaram' : 'comentou'}${s || ' ' + post}` : esc(n.text) + s;
      case 'reply': return w ? `${quem} respondeu ${uni ? 'o comentário do UniRad' : 'seu comentário'}${s}` : esc(n.text) + s;
      case 'mention': return w ? `${quem} mencionou você ${n.post && String(n.snippet || '').replace(/\s+/g, ' ').slice(0, 60) === n.post ? 'em uma publicação' : 'em um comentário'}${s}` : esc(n.text) + s;
      case 'follow': return w ? `${quem} começou a seguir você` : esc(n.text);
      case 'followback': return w ? `${quem} ${pl ? 'seguiram' : 'seguiu'} você de volta` : esc(n.text);
      /* pedido aprovado (aqui ou em outra tela) vira "começou a seguir você"; recusado mostra só o resultado */
      case 'request': return !w ? esc(n.text) : n.req === 'ok' ? `${quem} começou a seguir você` : `${quem} pediu para seguir você${n.req === 'none' ? ' <span class="nres">· Recusado</span>' : ''}`;
      case 'approved': return w ? `${quem} aceitou seu pedido para seguir` : esc(n.text);
      case 'stmention': return w ? `${nm(w)} marcou você num status` : esc(n.text);
      case 'stcontagem': return `${esc(n.text)}: <b>${esc(n.snippet || '')}</b>`;
      case 'vaga': return `<b>${esc(n.text)}</b>${n.snippet ? `<span class="ntext">${esc(n.snippet)}</span>` : ''}`;
      case 'cvint': return `${w ? `${quem} tem interesse no seu currículo` : `<b>${esc(n.text)}</b>`}${n.snippet ? `<span class="ntext">${esc(n.snippet)}</span>` : ''}`;
      case 'cvlib': return `${w ? quem : 'Uma pessoa'} liberou o contato para você: <b>${esc(n.snippet || '')}</b>`;
      case 'msgreact': return w ? `${quem} reagiu à sua mensagem` : esc(n.text);
      case 'dmfig': return w ? `${quem} enviou uma figurinha` : esc(n.text);
      case 'quiz': return `<b>Sua sequência de 🔥 ${esc(n.snippet || '')} dias vai acabar hoje.</b> Jogue as 3 perguntas de “Que exame é esse?”`;
      case 'ofcdm': return w ? `${quem} respondeu à mensagem do UniRad${s}` : esc(n.text) + s;
      default: return OFCN.includes(n.type) ? `<b class="nofc">UniRad${obadgeS()}</b> ${esc(n.text)}${s}` : SELON.includes(n.type) ? `<b>${esc(n.snippet || n.text)}</b>` : n.type === 'notice' || n.type === 'welcome' || /^corr(?!feita)/.test(n.type) ? `<b>${esc(n.text)}</b>${n.snippet ? `<span class="ntext">${esc(n.snippet)}</span>` : ''}` : `<b>${esc(n.text)}</b>${s}`;
    }
  };
  /* direita: miniatura do post (foto, começo do texto ou a logo) ou "Seguir de volta" */
  const right = (n, act) => {
    if (SELO_RENOVA.includes(n.type)) return '<button class="nfol" data-action="selo-renovar">Renovar</button>';
    if (DEST_RENOVA.includes(n.type)) return '<button class="nfol" data-action="cu-meus">Renovar</button>'; /* abre Meus cursos, onde fica o pedido de Destaque por Pix */
    /* pedido para seguir em aberto: Aprovar (como o "Seguir de volta") e Recusar (contorno), à direita da linha */
    if (n.type === 'quiz') return '<span class="nthumb nqz" aria-hidden="true">🩻</span>';
    if (/^qd(desafio|vez|res)$/.test(n.type)) return `<span class="nthumb nqz" ${act} aria-hidden="true">${n.type === 'qdres' ? '🏆' : '⚔️'}</span>`;
    if (n.type === 'dmfig' && radNome(n.snippet)) return `<span class="nthumb nfig" aria-hidden="true"><img src="/fig/rad/${n.snippet}.svg" alt=""></span>`;
    if (n.type === 'request' && n.req === 'pending' && n.who) return `<div class="nreqb" role="group" aria-label="Pedido de ${esc(n.who.name)}"><button class="nfol" data-action="n-req" data-v="approve" data-nid="${n.id}">Aprovar</button><button class="nfol nout" data-action="n-req" data-v="decline" data-nid="${n.id}">Recusar</button></div>`;
    if (n.type === 'cvint' && n.ref) return `<button class="nfol" data-action="cv-ped-abrir" data-id="${esc(n.ref)}">Decidir</button>`;
    if (n.fbGrupo) return ''; /* linha agrupada: cada perfil tem o seu botão na lista de seguidores */
    if ((['follow', 'followback', 'approved'].includes(n.type) || (n.type === 'request' && n.req === 'ok')) && n.who && n.who.id !== 'unirad') return `<button class="nfol ${n.following ? 'on' : ''}" data-action="n-follow" data-id="${n.who.id}" data-nid="${n.id}">${n.following === 'pending' ? 'Solicitado' : n.following ? 'Seguindo' : 'Seguir de volta'}</button>`;
    if (!n.ref || !['like', 'clike', 'haha', 'chaha', 'repost', 'comment', 'reply', 'mention', 'official', 'novidade'].includes(n.type)) return '';
    return thumbBox(n.thumb, n.pt, !n.pt && OFCN.includes(n.type), 't' + n.id, act);
  };
  /* miniatura do post, igual nas duas listas: foto do post, logo do UniRad (post do UniRad sem foto) ou o começo do texto */
  const thumbBox = (thumb, pt, ofc, key, act) => {
    const inner = thumb && thumb !== 'unirad' ? `<img src="${esc(thumbUrl(thumb))}" alt="" loading="lazy">` : thumb === 'unirad' || ofc ? logo(28, key) : `<span>${esc((pt || '').slice(0, 40))}</span>`;
    return `<span class="nthumb${thumb && thumb !== 'unirad' ? ' nimg' : ''}" ${act} aria-hidden="true">${inner}</span>`;
  };
  const row = (n) => {
    const act = n.type === 'quiz' ? 'data-action="qz-abrir"' : /^qd(desafio|vez|res)$/.test(n.type) && n.ref ? `data-action="qd-abrir" data-id="${esc(n.ref)}"` : n.type === 'cortesia' ? (ui.user.selo && ui.user.selo.convite ? 'data-action="cortesia-open"' : '') : SELO_RENOVA.includes(n.type) ? 'data-action="selo-renovar"' : DEST_RENOVA.includes(n.type) ? 'data-action="cu-meus"' : n.type === 'announce' ? 'data-action="notif-aviso"' : n.type === 'vaga' ? 'data-action="notif-vaga"' : n.type === 'welcome' ? 'data-action="open-guide"' : (n.type === 'stmention' || n.type === 'stcomment' || n.type === 'stpergunta') && n.ref ? `data-action="notif-story" data-id="${n.ref}"` : (n.type === 'msgreact' || n.type === 'dmfig') && n.ref ? `data-action="chat-open" data-id="${n.ref}"` : (CMTREF.includes(n.type) || n.type === 'mention') && n.ref ? `data-action="notif-cmt" data-id="${n.ref}" data-nid="${n.id}"` : POSTREF.includes(n.type) && n.ref ? `data-action="st-post" data-id="${n.ref}"` : n.actorId ? `data-action="view-user" data-id="${n.actorId}"` : '';
    const tag = act ? 'button' : 'div';
    const resp = ['comment', 'reply', 'mention'].includes(n.type) && n.ref && n.who && !(n.type === 'mention' && n.post && String(n.snippet || '').replace(/\s+/g, ' ').slice(0, 60) === n.post) ? `<button class="nresp" data-action="notif-cmt" data-id="${n.ref}" data-nid="${n.id}">Responder</button>` : '';
    return `<div class="nrow ni ${n.read ? '' : 'new'}">${lead(n)}<div class="nmid"><${tag} class="nbody" ${act}><span class="ntxt2">${says(n)} <span class="ntime">${t2(n)}</span></span></${tag}>${resp}</div><span class="ntime ntr">${t2(n)}</span>${right(n, act)}</div>`;
  };
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); const t0 = d0.getTime(), D = 86400000;
  const grp = (t) => (t >= t0 ? 'Hoje' : t >= t0 - 6 * D ? 'Esta semana' : 'Anteriores');
  let last = '', body = '';
  for (const n of agrupaVolta(d.items, grp)) { const g = grp(n.t); if (g !== last) { body += `<h4 class="ngrp">${g}</h4>`; last = g; } body += row(n); }
  const adm = ui.user.admin && Store.mode === 'api', box = ui.nbox === 'unirad' && adm ? 'unirad' : 'eu';
  const nb = (n) => (n ? `<b class="ntb">${n > 9 ? '9+' : n}</b>` : '');
  const tabs = adm ? `<div class="segtabs ntabs" role="tablist" aria-label="Caixa de notificações"><button role="tab" aria-selected="${box === 'eu'}" class="${box === 'eu' ? 'on' : ''}" data-action="nbox" data-v="eu">Você${nb(box === 'eu' ? 0 : ui.user.unread)}</button><button role="tab" aria-selected="${box === 'unirad'}" class="${box === 'unirad' ? 'on' : ''}" data-action="nbox" data-v="unirad">UniRad${obadgeS()}${nb(box === 'unirad' ? 0 : ui.user.ofcUnread)}</button></div>` : '';
  let old = '';
  if (box === 'unirad' && d.older && d.older.length) old = `<h4 class="ngrp">Últimos comentários nos posts do UniRad</h4>` + d.older.map((c) => { const w = c.authorId ? { id: c.authorId, name: c.author, avatar: c.avatar } : null; const act = `data-action="notif-cmt" data-id="${c.postId}" data-cid="${esc(c.id)}"`; return `<div class="nrow ni">${w ? `<button class="nav2" data-action="view-user" data-id="${w.id}" aria-label="Ver perfil de ${esc(w.name)}">${pic(w, 0)}</button>` : `<span class="nav2 nanon">${ic('msg', 20)}</span>`}<div class="nmid"><button class="nbody" ${act}><span class="ntxt2"><b>${esc(c.author)}</b> comentou: “${esc(c.text.slice(0, 100))}” <span class="ntime">${t2(c)}</span></span></button><button class="nresp" ${act}>Responder</button></div>${thumbBox(c.thumb, c.post, false, 'o' + c.id, act)}</div>`; }).join('');
  const empty = box === 'unirad' ? emptyState('bolt', 'Nada na caixa do UniRad', 'Comentários nos posts do UniRad e respostas aos comentários do UniRad aparecem aqui.') : emptyState('bolt', 'Nenhuma notificação ainda', 'Quando alguém curtir, comentar ou seguir você, aparece aqui.');
  return ntitle(`${tabs}${banner}${body}${old}${body || old ? '' : empty}`);
}
function updateBell() {
  const n = bellN();
  for (const id of ['bbadge', 'bbadge2']) { const b = document.getElementById(id); if (b) { b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n || ''); } }
  const k = atrN(), b3 = document.getElementById('bbadge3'); if (b3) { b3.hidden = !k; b3.textContent = k > 9 ? '9+' : String(k || ''); }
}
/* Número vermelho de Atrasos (barra de baixo do celular): relatos e avaliações de local NOVOS na região da pessoa desde a
   última vez que ela abriu Atrasos. O "visto" fica guardado NO APARELHO, por pessoa (a conta não guarda isso; sem banco).
   Ao abrir Atrasos o número some; as etiquetas "Novo" ficam até sair da aba e voltar. */
const ATR_KEY = () => 'unirad-atr-visto-' + ((ui.user && ui.user.id) || '');
const atrVisto = () => { try { return JSON.parse(localStorage.getItem(ATR_KEY()) || 'null'); } catch { return null; } };
const atrGuarda = (v) => { try { localStorage.setItem(ATR_KEY(), JSON.stringify(v)); } catch { /* sem espaço: só não marca */ } };
let atrAgora = null, atrT = 0;
function atrN() {
  const v = atrVisto();
  if (!v || !atrAgora || !ui.user || atuOn()) return 0;
  return Math.max(0, atrAgora.r - v.r) + Math.max(0, atrAgora.a - v.a);
}
/* busca as contagens (no máximo a cada 5 min; ao abrir o app e ao voltar para ele) */
async function atrResumo(force) {
  if (!ui.user || Store.mode !== 'api' || document.hidden) return;
  if (!force && Date.now() - atrT < 300000) return;
  atrT = Date.now();
  try {
    const r = await Store.atrNovidades(); if (!ui.user) return;
    atrAgora = { r: r.r | 0, a: r.a | 0 };
    if (!atrVisto()) { /* primeira vez neste aparelho: guarda o que já existe, nada é "novo" (lista de locais só desta vez) */
      let p = null; try { const l = await Store.places(scopeOf('mine')); p = Object.fromEntries((l.places || []).map((e) => [e.id, e.raters || 0])); } catch { /* sem a lista: locais não ganham etiqueta */ }
      atrGuarda({ r: atrAgora.r, a: atrAgora.a, p });
    }
    if (ui.tab === 'atrasos' && ui.atrVis) atrVer();
    updateBell();
  } catch { /* o número é opcional */ }
}
/* abriu Atrasos e a lista chegou: guarda o que é novo para esta visita e marca tudo como visto */
function atrAbrir(agora) {
  if (agora) { atrAgora = { r: agora.r | 0, a: agora.a | 0 }; atrT = Date.now(); }
  if (ui.atrVis || !atrAgora) { if (atrAgora) atrVer(); return; }
  const v = atrVisto(), minha = ui.view === 'mine';
  const nr = v ? Math.max(0, atrAgora.r - v.r) : 0, na = v ? Math.max(0, atrAgora.a - v.a) : 0;
  const places = new Set();
  if (v && v.p && minha && na) for (const e of ui.places || []) if ((e.raters || 0) > (v.p[e.id] || 0)) places.add(e.id);
  ui.atrVis = { nr: minha ? nr : 0, n: nr + na, places, dot: { mural: nr > 0, aval: na > 0 } };
  atrVer();
}
function atrVer() {
  const v = atrVisto() || {}, p = ui.view === 'mine' && ui.places ? Object.fromEntries(ui.places.map((e) => [e.id, e.raters || 0])) : v.p || null;
  atrGuarda({ r: atrAgora.r, a: atrAgora.a, p });
  updateBell();
}
/* o que a própria pessoa relatou ou avaliou não conta como novidade para ela */
async function atrProprio(placeId) {
  if (Store.mode !== 'api') return;
  const v = atrVisto(); if (!v) return;
  if (placeId && v.p) { v.p[placeId] = (v.p[placeId] || 0) + 1; atrGuarda(v); }
  atrT = 0; await atrResumo(true);
  const w = atrVisto(); if (w && atrAgora) { w.r = Math.max(w.r, atrAgora.r); w.a = Math.max(w.a, atrAgora.a); atrGuarda(w); updateBell(); }
}
/* caixinha obrigatória do cadastro (idade mínima num lugar só: IDADE_MIN em limites.js) */
const caixaIdade = () => `<label class="check"><input type="checkbox" name="terms" required><span>Tenho ${IDADE_MIN} anos ou mais e li a <a href="privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a> e os <a href="termos.html" target="_blank" rel="noopener">Termos</a> <i class="req">*</i></span></label>`;
const atrNovo = () => (celular() ? '<i class="tnovo">Novo</i>' : '');
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushSupported = () => Store.mode === 'api' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const keyBytes = (k) => { const p = '='.repeat((4 - (k.length % 4)) % 4); const r = atob((k + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
const isBrave = async () => { try { return !!(navigator.brave && (await navigator.brave.isBrave())); } catch { return false; } };
async function showPushHelp(subFail) { ui.pushHelp = { brave: await isBrave(), subFail: !!subFail }; if (ui.modal) openOver('pushhelp'); else openModal('pushhelp'); }
function modalPushHelp() {
  const h = ui.pushHelp || {};
  const li = (n, t) => `<li><span>${n}</span><div>${t}</div></li>`;
  const steps = h.brave
    ? (h.subFail ? [li(1, '<b>Ligue o push do Brave.</b> Menu ⋮ › Configurações › Privacidade e segurança › <i>Usar serviços do Google para mensagens push</i>.'), li(2, '<b>Volte aqui</b> e toque em tentar de novo.')]
      : [li(1, '<b>Permita no site.</b> Menu ⋮ › Configurações › Configurações do site › Notificações › UniRad › Permitir.'), li(2, '<b>Ligue o push do Brave.</b> Menu ⋮ › Configurações › Privacidade e segurança › <i>Usar serviços do Google para mensagens push</i>.'), li(3, '<b>Volte aqui</b> e toque em tentar de novo.')])
    : [li(1, '<b>Permita no site.</b> Toque no ícone ao lado do endereço › Configurações do site › Notificações › Permitir.'), li(2, 'Se não achar: Menu ⋮ › Configurações › Configurações do site › Notificações › UniRad.'), li(3, '<b>Volte aqui</b> e toque em tentar de novo.')];
  return sheet('Ativar avisos no celular', `<p class="muted small">${h.subFail ? 'O navegador não conseguiu registrar os avisos.' : 'O navegador bloqueou os avisos.'} Faça isto uma vez só${h.brave ? ' (no Brave)' : ''}:</p>
    <ol class="steps4">${steps.join('')}</ol>
    <button class="btn" data-action="push-retry">Já fiz, tentar de novo</button>`);
}
async function enablePush() {
  if (!pushSupported()) { toast('Este aparelho não aceita avisos.'); return false; }
  if (isIOS() && !standalone()) { toast('No iPhone, instale o app na tela inicial para receber avisos.'); return false; }
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm === 'denied') { await showPushHelp(false); return false; }
  if (perm !== 'granted') { toast('Toque em Permitir para receber avisos.'); return false; }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes((await Store.pushKey()).key) });
    await Store.pushSub(sub.toJSON());
    ui.pushOn = true; toast('Avisos no celular ligados.'); return true;
  } catch { if (await isBrave()) await showPushHelp(true); else toast('Não foi possível ativar os avisos agora.'); return false; }
}
/* convite no momento certo: depois que a pessoa curte, comenta ou segue */
function maybeAskPush() {
  try {
    if (ui.paShown || ui.pushOn || !pushSupported() || Notification.permission !== 'default' || (isIOS() && !standalone())) return;
    const last = Number(localStorage.getItem('unirad-push-ask') || 0);
    if (Date.now() - last < 14 * 86400000) return;
    ui.paShown = true;
    const d = document.createElement('div'); d.className = 'pushask'; d.setAttribute('role', 'dialog');
    d.innerHTML = `<div class="pa-ic">${ic('bell', 22)}</div><div class="pa-tx"><b>Quer ser avisado quando responderem?</b><span>Você recebe um aviso no celular, mesmo com o app fechado.</span></div><div class="pa-bt"><button class="btn small" data-action="pa-yes">Ativar</button><button class="btn out small" data-action="pa-no">Agora não</button></div>`;
    setTimeout(() => document.body.appendChild(d), 900);
    setTimeout(() => d.remove(), 20000);
  } catch { /* sem convite */ }
}
async function disablePush() {
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) { await Store.pushUnsub(sub.endpoint); await sub.unsubscribe(); } } catch { /* ignorado */ }
  ui.pushOn = false; toast('Avisos no celular desligados.');
}
async function initPush() {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) { await Store.pushSub(sub.toJSON()); ui.pushOn = true; } } catch { /* ignorado */ }
}
async function pollUnread() {
  if (!ui.user || document.hidden || Store.mode !== 'api') return;
  try { const r = await Store.unread(); if (ui.user) { ui.user.unread = r.unread; if (r.ofcUnread !== undefined) ui.user.ofcUnread = r.ofcUnread; if (r.dms !== undefined) ui.user.dms = r.dms; if (r.ofcDms !== undefined) ui.user.ofcDms = r.ofcDms; updateBell(); updateDmBadge(); } } catch { /* ignorado */ }
}
setInterval(pollUnread, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pollUnread(); atrResumo(); } });

function modalNews() {
  /* dois tipos: Notícia (com fonte, como sempre) e Novidade do UniRad (do próprio app: sem fonte, imagem opcional) */
  const av = ui.newsKind === 'novidade';
  return sheet(av ? 'Novidade do UniRad' : 'Notícia do dia', `<form data-form="news" data-kind="${av ? 'novidade' : 'news'}" novalidate>
    <div class="chips" role="group" aria-label="Tipo de post oficial">${[['news', 'Notícia'], ['novidade', 'Novidade do UniRad']].map(([v, l]) => `<button type="button" class="chip2 ${(av ? 'novidade' : 'news') === v ? 'on' : ''}" data-action="news-kind" data-v="${v}" aria-pressed="${(av ? 'novidade' : 'news') === v}">${l}</button>`).join('')}</div>
    <p class="muted small">${av ? 'Novidade ou aviso do próprio app (não é o aviso fixo do Início). Posta como UniRad oficial, com o selo verde. Não precisa de fonte; a imagem é opcional.' : 'Escolha o print ou a foto da notícia, escreva a descrição e a fonte. Posta como UniRad oficial. Só publique o que conferiu.'}</p>
    <input type="file" id="newsIn" accept="image/*" hidden>
    <button type="button" class="btn out" data-action="news-pick" style="width:100%">${ic('camera', 18)} ${av ? 'Adicionar imagem (opcional)' : 'Escolher imagem da notícia'}</button>
    <img id="newsPrev" class="newsprev" alt="Prévia da imagem" ${ui.newsUrl && ui.newsBlob ? `src="${ui.newsUrl}"` : 'hidden'}>
    <label>${av ? 'Texto da novidade' : 'Descrição'}<textarea name="cap" rows="4" maxlength="600" required placeholder="${av ? 'Ex.: Agora dá para mandar foto nas conversas. Toque na câmera ao lado da mensagem.' : 'Ex.: Conselho informou novo valor. Confira o que muda para a categoria.'}">${esc(ui.newsCap || '')}</textarea></label>
    ${av ? '' : '<label>Fonte<input name="src" maxlength="100" required placeholder="Ex.: Instagram do COFFITO, 02/12/2026"></label>'}
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Publicar no UniRad</button></div></form>`);
}
function modalSaved() {
  const l = ui.bookmarks;
  if (!l) return sheet('Posts salvos', loadingBox);
  return sheet('Posts salvos', l.length ? l.map((p) => `<div class="svrow"><button class="srpost" data-action="saved-open" data-id="${p.id}"><div class="muted small">${esc(CAT_NAME[p.cat] || 'Post')} · ${esc(p.author)}${seloPost(p)} · ${agoA(p)}</div><div>${esc(p.text.length > 140 ? p.text.slice(0, 140) + '…' : p.text)}</div></button><button class="svx" data-action="saved-remove" data-id="${p.id}" aria-label="Remover dos salvos">${ic('x', 16)}</button></div>`).join('') : emptyState('bookmark', 'Nenhum post salvo', 'Toque na bandeirinha de um post para guardar e ler depois.'));
}
function modalPeople() {
  const d = ui.ppl;
  if (!d) return sheet('Pessoas no UniRad', loadingBox);
  const btn = (p) => p.state === 'ok' ? `<button class="btn out sm" data-action="ppl-follow" data-id="${p.id}">Seguindo</button>` : p.state === 'pending' ? `<button class="btn out sm" data-action="ppl-follow" data-id="${p.id}">Pedido enviado</button>` : `<button class="btn sm" data-action="ppl-follow" data-id="${p.id}">Seguir</button>`;
  return sheet('Pessoas no UniRad', `<button type="button" class="btn out sm pplinv" data-action="ppl-invite">${ic('share', 16)} Convidar colegas</button><p class="muted small" style="margin:0 0 8px">Os mais novos primeiro. Toque para ver o perfil.</p>${d.list.map((p) => `<div class="frow">${ringSm(avTap(avatar(p.name, p.avatar, 'sm'), p.id, p.name), p.ring)}<button class="fname" data-action="view-user" data-id="${p.id}"><b>${esc(p.name)}</b>${xbadge(p)}${p.isNew ? ' <span class="newtag">Novo</span>' : ''}<small class="muted" style="display:block">${esc(p.role)} · ${esc(p.region)}ª Região</small></button>${btn(p)}</div>`).join('') || emptyState('users', 'Ninguém por aqui ainda', 'Convide colegas para entrar.')}${d.more ? '<button class="btn out" style="width:100%;margin-top:10px" data-action="ppl-more">Ver mais</button>' : ''}`);
}
/* contadores do perfil: "posts" rola até as publicações; seguidores/seguindo abrem a lista */
const ustatsHtml = (u) => `<div class="ustats"><button type="button" data-action="u-posts"><b>${nAbr(u.posts)}</b><span>${rotPub(u.posts, 'posts')}</span></button><button type="button" data-action="u-list" data-id="${u.id}" data-t="followers"><b id="ufollowers">${nAbr(u.followers)}</b><span>seguidores</span></button><button type="button" data-action="u-list" data-id="${u.id}" data-t="following"><b>${nAbr(u.following)}</b><span>seguindo</span></button></div>`;
/* ---- Quem deu raio: só carrega quando abre, de 30 em 30; anônimo nunca tem nome, foto, perfil nem mensagem ---- */
const rxWord = (n, rx) => { const only = !Object.keys(rx || {}).some((k) => k !== 'raio' && rx[k] > 0); return `${n} ${only ? (n === 1 ? 'raio' : 'raios') : (n === 1 ? 'reação' : 'reações')}`; };
const lkRxs = (rx) => { const ks = Object.keys(rx || {}).filter((k) => rx[k] > 0); return ks.some((k) => k !== 'raio') ? ks.map((k) => `<span class="qrrx">${rxEmoji(k)}</span>`).join('') : ''; };
function likersRows() {
  const d = ui.lk; if (!d || !d.people) return loadingBox;
  if (!d.people.length) return `<p class="muted small center pad8">${d.q ? 'Ninguém com esse nome.' : 'Ninguém deu raio ainda.'}</p>`;
  const em = (x) => (x.rx && x.rx !== 'raio' ? `<span class="qrrx" aria-label="${(RX.find((r) => r[0] === x.rx) || RX[0])[2]}">${rxEmoji(x.rx)}</span>` : '');
  const sub = (x) => `${esc(x.role || '')}${x.region ? ' · ' + esc(regionLabel(x.region).split(' · ')[0]) : ''}`;
  return d.people.map((x, i) => x.anon
    ? `<div class="frow ulrow qrrow"><div class="avatar sm">${ic('user', 18)}</div><span class="fname"><b>${esc(x.name)}</b><small class="muted">Perfil anônimo</small></span>${em(x)}</div>`
    : x.official
      ? `<div class="frow ulrow qrrow"><span class="avofc avsm"${tapU('unirad')}>${logo(28, 'lk' + i)}</span><span class="fname"${tapU('unirad')}><b>UniRad${obadgeS()}</b><small class="muted">Conta oficial</small></span>${em(x)}</div>`
      : `<div class="frow ulrow qrrow">${avTap(avatar(x.name, x.avatar, 'sm'), x.id, x.name)}<span class="fname"${tapU(x.id, x.name)}><b>${nomeSelo(x.name, x)}</b><small class="muted">${x.me ? 'Você' : sub(x)}</small></span>${em(x)}${x.me ? '' : `<button class="btn out sm qrmsg" data-action="lk-msg" data-id="${esc(x.id)}">Mensagem</button>`}</div>`).join('');
}
function modalLikers() {
  const d = ui.lk || {};
  const top = d.total ? `<p class="qrtop"><b>${rxWord(d.total, d.rx)}</b>${lkRxs(d.rx)}</p>` : '';
  return sheet('Quem deu raio', `<div id="qrtop">${top}</div><div class="searchbar">${ic('search', 18)}<input id="qrq" type="search" placeholder="Pesquisar" value="${esc(d.q || '')}" autocomplete="off" enterkeyhint="search" aria-label="Pesquisar quem deu raio"></div>
    <div class="ulist" id="qrlist">${likersRows()}</div><div id="qrmore">${d.more ? loadingBox : ''}</div>`);
}
let lkObs = null, lkT = null;
function lkPaint() {
  if (ui.modal !== 'likers') return;
  const l = document.getElementById('qrlist'); if (!l) return render();
  l.innerHTML = likersRows();
  const d = ui.lk, t = document.getElementById('qrtop');
  if (t && d.total) t.innerHTML = `<p class="qrtop"><b>${rxWord(d.total, d.rx)}</b>${lkRxs(d.rx)}</p>`;
  const m = document.getElementById('qrmore'); if (m) m.innerHTML = d.more ? loadingBox : '';
  lkWatch();
}
function lkWatch() {
  if (lkObs) { lkObs.disconnect(); lkObs = null; }
  const m = document.getElementById('qrmore'), d = ui.lk;
  if (!m || !d || !d.more || !('IntersectionObserver' in window)) return;
  lkObs = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) loadLikers(true); }, { rootMargin: '0px 0px 300px 0px' });
  lkObs.observe(m);
}
async function loadLikers(more) {
  const d = ui.lk; if (!d || d.busy || (more && !d.more)) return;
  d.busy = true; const key = d.id + '|' + d.q;
  try {
    const r = await Store.likers(d.id, d.q, more ? d.next : null);
    if (ui.lk !== d || key !== d.id + '|' + d.q) { d.busy = false; return; }
    d.people = more ? (d.people || []).concat(r.people) : r.people; d.more = !!r.more; d.next = r.next; d.total = r.total; d.rx = r.rx;
  } catch (e) { if (!d.people) d.people = []; d.more = false; toast(e.message); }
  d.busy = false; lkPaint();
}
function modalUList() {
  const d = ui.ulist || {};
  const title = (d.t === 'followers' ? 'Seguidores' : 'Seguindo') + (d.name ? ' · ' + d.name : '');
  if (d.err) return sheet(title, `<p class="muted center pad8">${esc(d.err)}</p>`);
  if (!d.people) return sheet(title, loadingBox);
  const row = (r) => `<button class="frow ulrow" data-action="view-user" data-id="${r.id}">${ringSm(avatar(r.name, r.avatar, 'sm'), r.ring)}<span class="fname"><b>${nomeSelo(r.name, r)}</b><small class="muted">${r.me ? 'Você' : esc(r.role || '')}</small></span></button>`;
  return sheet(title, `<div class="ulist">${d.people.map(row).join('') || emptyState('users', d.t === 'followers' ? 'Nenhum seguidor ainda' : 'Não segue ninguém ainda', '')}</div>`);
}
function modalFollowers() {
  const d = ui.fol;
  const nm = (r) => `<button class="fname" data-action="view-user" data-id="${r.id}">${nomeSelo(r.name, r)}</button>`;
  const row = (r, btns) => `<div class="frow">${ringSm(avTap(presAvId(avatar(r.name, r.avatar, 'sm'), r.id), r.id, r.name), r.ring)}${presOn() && r.id !== 'unirad' ? `<span class="pv-wrap">${nm(r)}${presLn(r.id)}</span>` : nm(r)}${btns}</div>`;
  if (!d) return sheet('Seguidores e pedidos', loadingBox);
  return sheet('Seguidores e seguindo', `<h4 class="usec">Pedidos (${d.requests.length})</h4>
    ${d.requests.map((r) => row(r, `<button class="btn sm" data-action="req" data-act="approve" data-id="${r.id}">Aprovar</button><button class="btn out sm" data-action="req" data-act="decline" data-id="${r.id}">Recusar</button>`)).join('') || '<p class="muted small">Nenhum pedido no momento.</p>'}
    <h4 class="usec">Seguidores (${d.followers.length})</h4>
    ${d.followers.map((r) => row(r, `<button class="btn out sm" data-action="req" data-act="remove" data-id="${r.id}">Remover</button>`)).join('') || emptyState('users', 'Ninguém segue você ainda', 'Publique e comente para os colegas encontrarem você.')}
    <h4 class="usec" id="folFollowing">Seguindo (${(d.following || []).length})</h4>
    ${(d.following || []).map((r) => row(r, `<button class="btn out sm" data-action="fol-unfollow" data-id="${r.id}">Deixar de seguir</button>`)).join('') || '<p class="muted small">Você ainda não segue ninguém. Toque em "Pessoas no UniRad" para encontrar colegas.</p>'}`);
}

function modalBlocked() {
  const d = ui.blk;
  if (!d) return sheet('Pessoas bloqueadas', loadingBox);
  return sheet('Pessoas bloqueadas', `<p class="muted small">Quem você bloqueou não vê suas publicações, comentários e mensagens, e você não vê as dessa pessoa. Ela não é avisada.</p>
    ${d.map((r) => `<div class="frow">${avTap(avatar(r.name, r.avatar, 'sm'), r.id, r.name)}<button class="fname" data-action="view-user" data-id="${r.id}">${nomeSelo(r.name, r)}</button><button class="btn out sm" data-action="blk-unblock" data-id="${r.id}">Desbloquear</button></div>`).join('') || emptyState('lock', 'Ninguém bloqueado', 'Para bloquear alguém, abra o perfil da pessoa e toque em Bloquear.')}`);
}

const MESES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
function delayCalHtml() {
  const now = new Date(), cy = now.getFullYear(), cm = now.getMonth();
  const y = ui.dy;
  const grid = MESES_CURTO.map((l, i) => {
    const key = `${y}-${String(i + 1).padStart(2, '0')}`;
    const future = y > cy || (y === cy && i > cm);
    const on = key in ui.dsel;
    return `<button type="button" class="mcell ${on ? 'on' : ''}" data-action="toggle-month" data-m="${key}" ${future ? 'disabled' : ''} aria-pressed="${on}">${l}</button>`;
  }).join('');
  const keys = Object.keys(ui.dsel).sort().reverse();
  const rows = keys.map((k) => { const [yy, mm] = k.split('-'); const lbl = `${MESES_CURTO[Number(mm) - 1]}/${yy}`; return `<div class="drow" data-m="${k}"><span>${lbl}</span><input type="number" min="0" max="31" inputmode="numeric" placeholder="dias de atraso" value="${ui.dsel[k] || ''}" aria-label="Dias de atraso em ${lbl}"></div>`; }).join('');
  return { grid, rows, y, canNext: y < cy };
}
function modalDelay() {
  const c = delayCalHtml();
  return sheet('Relatar atraso', `<form data-form="delay" novalidate>
    ${ui.mo && !ui.mo.off ? `<div id="mopick">${moPickHtml()}</div>` : '<label>Hospital ou clínica <i class="req">*</i><input name="hospital" required maxlength="80" placeholder="Nome do local"></label>'}
    <label>O que aconteceu <i class="req">*</i><select name="type">${DELAY_TYPES.map((t) => `<option${ui.mo && ui.mo.type === t ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <div class="field">Meses em atraso <i class="req">*</i> <span class="muted small">(toque nos meses e depois informe os dias)</span>
      <div class="yearbar"><button type="button" data-action="dyear" data-d="-1" aria-label="Ano anterior">${ic('chev', 20)}</button><b id="dyear">${c.y}</b><button type="button" data-action="dyear" data-d="1" id="dnext" aria-label="Próximo ano" ${c.canNext ? '' : 'disabled'}>${ic('chev', 20)}</button></div>
      <div class="mgrid" id="mgrid">${c.grid}</div></div>
    <div id="drows">${c.rows}</div>
    <p class="muted small">${ui.mo && !ui.mo.off ? 'Seu relato nunca mostra seu nome. O local só aparece quando 2 pessoas diferentes relatarem. Relate só fatos e nada de dados de pacientes.' : 'Seu relato aparece só somado aos outros, sem seu nome. Relate só fatos e nada de dados de pacientes.'}</p>
    ${ui.mo && !ui.mo.off ? `<p class="muted small maviso">${MURAL_AVISO}</p>` : ''}
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Enviar relato</button></div></form>`);
}
/* escolher o local (e a empresa, se quiser) só da lista; o que falta vira pedido de inclusão para o Painel */
function moLista(k) {
  const mo = ui.mo, src = k === 'pl' ? mo.places : mo.companies, q = normQ(k === 'pl' ? mo.q || '' : mo.cq || '');
  const it = (q ? src.filter((x) => normQ(x.name).includes(q)) : src).slice(0, 6);
  return it.map((x) => `<button type="button" class="lrow" data-action="mo-pick" data-k="${k}" data-id="${x.id}"><span><b>${esc(x.name)}</b>${x.kind ? `<br><span class="muted small">${KIND_NAME[x.kind] || ''}</span>` : ''}</span>${ic('chev', 18)}</button>`).join('')
    || `<p class="muted small">${src.length ? 'Nenhum nome encontrado.' : k === 'pl' ? 'Ainda não há locais da sua região na lista.' : 'Ainda não há empresas na lista.'}</p>`;
}
function moPickHtml() {
  const mo = ui.mo; if (!mo.places) return '<p class="muted small" role="status">Carregando locais…</p>';
  const fixo = (lbl, v, k) => `<div class="field">${lbl}<div class="mpick"><b>${esc(v.name)}</b><button type="button" class="linkbtn" data-action="mo-clear" data-k="${k}">Trocar</button></div></div>`;
  return `${mo.pl ? fixo('Local <i class="req">*</i>', mo.pl, 'pl') : `<label>Local <i class="req">*</i><input id="moQ" type="search" placeholder="Procure o hospital ou a clínica" value="${esc(mo.q || '')}" autocomplete="off"></label><div class="molist" id="moPl">${moLista('pl')}</div>`}
    ${mo.co ? fixo('Empresa terceirizada <span class="muted small">(opcional)</span>', mo.co, 'co') : `<label>Empresa terceirizada <span class="muted small">(opcional)</span><input id="moC" type="search" placeholder="Se você é de empresa terceirizada" value="${esc(mo.cq || '')}" autocomplete="off"></label>${mo.cq ? `<div class="molist" id="moCo">${moLista('co')}</div>` : '<div class="molist" id="moCo"></div>'}`}
    <button type="button" class="linkbtn mopedir" data-action="mo-pedir">Não achou o local ou a empresa? Peça para incluir</button>`;
}
MODAIS_EXTRA.mopedido = () => modalMoPedido(); VOLTA_UM.add('mopedido');
const moRefresh = () => { const b = document.getElementById('mopick'); if (b) b.innerHTML = moPickHtml(); };
function modalMoPedido() {
  const k = ui.moPed || 'hospital';
  return sheet('Pedir inclusão', `<form data-form="mopedido" novalidate>
    <p class="muted small">A equipe do UniRad confere o nome e inclui na lista. Depois é só relatar.</p>
    <div class="chips" role="group" aria-label="O que falta">${[...['hospital', 'upa', 'clinica', 'outro'].map((v) => [v, KIND_NAME[v]]), ['empresa', 'Empresa terceirizada']].map(([v, l]) => `<button type="button" class="chip2 ${k === v ? 'on' : ''}" data-action="mo-pedk" data-v="${v}">${l}</button>`).join('')}</div>
    <label>Nome <i class="req">*</i><input name="name" maxlength="80" required placeholder="${k === 'empresa' ? 'Nome da empresa' : 'Nome do local'}" autocomplete="off"></label>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Enviar pedido</button></div></form>`);
}
function updateDelayCal() {
  const c = delayCalHtml();
  const g = document.getElementById('mgrid'); if (!g) return;
  g.innerHTML = c.grid; document.getElementById('dyear').textContent = c.y; document.getElementById('dnext').disabled = !c.canNext;
  const r = document.getElementById('drows'), keep = r.querySelector('input:focus');
  r.innerHTML = c.rows;
  if (keep) { /* mantém o foco no campo ativo quando possível */ }
}

/* Posts agendados (benefício dos planos; estudante não agenda). Horário sempre de Manaus (UTC-4, sem horário de verão). */
const MANAUS_MS = 4 * 3600000;
const agdMarcou = () => { try { return localStorage.getItem('unirad-agd') === '1'; } catch { return false; } };
const podeAgendar = () => !!(Store.mode === 'api' && ui.user && !ui.user.student && ui.user.selo && ui.user.selo.plano);
const manausPartes = (t) => { const s = new Date(t - MANAUS_MS).toISOString(); return { dia: s.slice(0, 10), hora: s.slice(11, 16) }; };
const deManaus = (dia, hora) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dia || '')), h = /^(\d{1,2}):(\d{2})$/.exec(String(hora || '')); return m && h ? Date.UTC(+m[1], +m[2] - 1, +m[3], +h[1], +h[2]) + MANAUS_MS : NaN; };
const fmtManaus = (t) => { const p = manausPartes(t), [, mo, d] = p.dia.split('-'); return `${d}/${mo} às ${p.hora}`; };
const agdLimites = () => ({ min: manausPartes(Date.now()).dia, max: manausPartes(Date.now() + 30 * 86400000).dia });
const agdPadrao = () => manausPartes(Math.ceil((Date.now() + 3600000) / 600000) * 600000); /* daqui a 1 hora, em minutos redondos */
function agdConfere(q) {
  if (!Number.isFinite(q)) return 'Escolha o dia e a hora.';
  if (q < Date.now() + 5 * 60000) return 'Escolha um horário a partir de 5 minutos daqui.';
  if (q > Date.now() + 30 * 86400000) return 'Dá para agendar até 30 dias para a frente.';
  return '';
}
const agdCampos = (dia, hora) => { const l = agdLimites(); return `<div class="row gap8 agdcampos"><label>Dia<input type="date" name="agdDia" value="${esc(dia)}" min="${l.min}" max="${l.max}"></label><label>Hora<input type="time" name="agdHora" value="${esc(hora)}"></label></div>`; };

function modalAgd() {
  const L = ui.agd;
  const lista = !L ? loadingBox : L.itens.length ? L.itens.map((it) => `<div class="agdrow"><div class="agdq">${ic('clock', 16)}<b>${fmtManaus(it.quando)}</b>${it.image ? `<span class="muted small">· com foto</span>` : ''}${it.poll ? `<span class="muted small">· enquete</span>` : ''}</div>${it.cat === 'aviso' ? '<div class="avbox">' : ''}<p class="agdt">${esc(it.text)}</p>${it.cat === 'aviso' ? '</div>' : ''}<div class="row gap8"><button class="btn out sm" data-action="agd-edit" data-id="${esc(it.id)}">Editar</button><button class="btn out sm" data-action="agd-cancel" data-id="${esc(it.id)}">Cancelar</button></div></div>`).join('')
    : emptyState('clock', 'Nenhum post agendado', L.pode ? 'No botão + (Nova publicação), ligue "Agendar" e escolha o dia e a hora.' : 'Agendar posts é um benefício dos planos do UniRad.');
  const topo = L && L.itens.length ? `<p class="muted small">Horário de Manaus. ${L.max >= 100 ? `${L.itens.length} agendados` : `${L.itens.length} de ${L.max} agendados`}.${L.pode ? '' : ' Seu plano não está ativo: estes posts saem normalmente, mas não dá para agendar novos.'}</p>` : '';
  return sheet('Posts agendados', topo + `<div class="agdlist">${lista}</div>`);
}
function modalAgdEdit() {
  const it = (ui.agd && ui.agd.itens || []).find((x) => x.id === ui.agdEd);
  if (!it) return '';
  const p = manausPartes(it.quando);
  return sheet('Editar post agendado', `<form data-form="agdedit" data-id="${esc(it.id)}" novalidate><label>Texto<textarea name="text" rows="6" maxlength="800" required>${esc(it.text)}</textarea></label>${agdCampos(p.dia, p.hora)}<p class="muted small">Horário de Manaus. De 5 minutos a 30 dias a partir de agora. Só o texto e o horário podem ser editados.</p><div class="error" id="formError" role="alert"></div><div class="row gap8"><button type="button" class="btn out" data-action="close-modal">Voltar</button><button class="btn" type="submit">Salvar</button></div></form>`);
}
function modalPost() {
  const est = !!(ui.user && ui.user.student);
  if (est && (ui.postCat === 'vagas' || ui.postCat === 'concursos')) ui.postCat = 'geral';
  const c = ui.postCat;
  const inC = !!ui.postComm;
  return sheet(inC ? 'Publicar em ' + ui.comm.name : c === 'enquete' ? 'Nova enquete' : 'Nova publicação', `<form data-form="post" novalidate>
    <div class="chips" role="group" aria-label="Tipo" ${inC ? 'hidden' : ''}>${[['geral', 'Geral'], ['vagas', 'Vaga'], ['concursos', '🏛️ Concurso'], ['cursos', 'Curso'], ['enquete', 'Enquete'], ['aviso', 'Aviso']].filter(([v]) => v !== 'concursos' || Store.mode === 'api').map(([v, l]) => est && (v === 'vagas' || v === 'concursos') ? `<button type="button" class="chip2 estoff" disabled aria-disabled="true" title="${CRTR_ONLY}">${l}</button>` : `<button type="button" class="chip2 ${c === v ? 'on' : ''}" data-action="chip" data-for="catSel" data-v="${v}">${l}</button>`).join('')}</div>${est && !inC ? `<p class="muted small estnote">${ic('cap', 14)} Vaga, concurso e salário: ${CRTR_ONLY}.</p>` : ''}
    <select name="cat" id="catSel" hidden><option value="geral" ${c === 'geral' ? 'selected' : ''}>Geral</option>${est ? '' : `<option value="vagas" ${c === 'vagas' ? 'selected' : ''}>Vaga</option>${Store.mode === 'api' ? `<option value="concursos" ${c === 'concursos' ? 'selected' : ''}>Concurso</option>` : ''}`}<option value="cursos" ${c === 'cursos' ? 'selected' : ''}>Curso / capacitação</option>${Store.mode === 'api' ? `<option value="enquete" ${c === 'enquete' ? 'selected' : ''}>Enquete</option><option value="aviso" ${c === 'aviso' ? 'selected' : ''}>Aviso</option>` : ''}</select>
    <label><span id="textLabel">${c === 'enquete' ? 'Pergunta' : 'Texto'}</span> <i class="req">*</i><textarea name="text" required maxlength="800" rows="4" placeholder="Escreva aqui. Use # para hashtag e @ para marcar alguém">${esc(ui.postText || '')}</textarea></label>
    <div id="pmlist" class="mlist pml" hidden></div>
    <div class="ccsug" id="ccSug" role="status" hidden><span class="ccmic" aria-hidden="true">🏛️</span><span><b>Parece um concurso. Publicar em Concursos?</b><span class="muted small">Assim ele não se mistura com as vagas.</span><span class="ccsugbt"><button type="button" class="btn sm" data-action="cc-sug-sim">Sim, Concursos</button><button type="button" class="btn out sm" data-action="cc-sug-nao">Manter em Vagas</button></span></span></div>
    ${ccCampos(c === 'concursos')}
    <div id="vagaExtra" ${c === 'vagas' ? '' : 'hidden'}>
      <label>Local<input name="place" maxlength="80" placeholder="Hospital ou clínica"></label>
      <label>Salário<input name="salary" maxlength="30" placeholder="Ex.: R$ 3.500"></label>
    </div>
    <div id="pollExtra" ${c === 'enquete' ? '' : 'hidden'}>
      ${[1, 2, 3, 4].map((n) => `<label>Opção ${n}${n < 3 ? ' <i class="req">*</i>' : ' <span class="muted small">(opcional)</span>'}<input name="poll${n}" maxlength="40" placeholder="Resposta ${n}"></label>`).join('')}
    </div>
    ${Store.mode === 'api' ? `<div class="photobox"><input type="file" id="photoIn" accept="image/*" hidden>
      <button type="button" class="photobtn" data-action="pick-photo" id="photoBtn">${ic('camera', 20)} Adicionar foto ou print</button>
      <div id="photoPrev" class="photoprev" hidden><img id="photoImg" alt="Prévia da foto"><button type="button" class="prevx" data-action="rm-photo" aria-label="Remover foto">${ic('x', 18)}</button></div></div>` : ''}
    <div class="chips" role="group" aria-label="Onde aparece" ${inC ? 'hidden' : ''}><button type="button" class="chip2 ${ui.postOfc ? '' : 'on'}" data-action="chip" data-for="scopeSel" data-v="regiao">Minha região</button><button type="button" class="chip2 ${ui.postOfc ? 'on' : ''}" data-action="chip" data-for="scopeSel" data-v="brasil">Brasil todo</button></div>
    <select name="scope" id="scopeSel" hidden><option value="regiao">Só na minha região</option><option value="brasil" ${ui.postOfc ? 'selected' : ''}>Brasil todo</option></select>
    ${ui.user.admin && !inC ? `<label class="anonbox ofcbox"><span class="anontxt"><b>Publicar como UniRad (oficial)</b><span class="muted small">Aparece com a marca do app, não com o seu nome.</span></span><input type="checkbox" class="sw" name="official" id="ofcChk" ${ui.postOfc ? 'checked' : ''}></label>` : ''}<label class="anonbox" id="anonBox" ${inC ? 'hidden' : ''}><span class="anontxt"><b>Publicar como anônimo</b><span class="muted small" id="anonHint"></span></span><input type="checkbox" class="sw" name="anon" id="anonChk" ${ui.user.anon ? 'checked' : ''}></label>
    ${podeAgendar() && !inC && !ui.postOfc ? (() => { const pd = agdPadrao(); return `<label class="anonbox" id="agdBox"><span class="anontxt"><b>Agendar</b><span class="muted small">O post sai sozinho no dia e hora que você escolher.</span></span><input type="checkbox" class="sw" name="agendar" id="agdChk"></label>
    <div id="agdExtra" hidden>${agdCampos(pd.dia, pd.hora)}<p class="muted small">Horário de Manaus. De 5 minutos a 30 dias a partir de agora (pode levar até 10 minutos para aparecer).</p></div>`; })() : ''}
    <p class="muted small">Não publique dados de pacientes ou exames. Em prints, cubra nomes, CPF e dados pessoais antes de enviar.</p>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit" id="postGo">Publicar</button></div></form>`);
}

const CCOL = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#16a34a', '#0891b2', '#ca8a04', '#475569'];
const cbadge = (c, big) => `<div class="cbadge ${big ? 'big' : ''}" style="background:${CCOL[c.color % 8]}">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</div>`;
/* 😂 desenhado aqui (e não pela fonte do aparelho): fica igual no Android e no iPhone */
const HAHA = '<svg class="emj" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" fill="#ffcc4d"/><path d="M8.6 14.2q3.2-4.2 6.4 0M21 14.2q3.2-4.2 6.4 0" fill="none" stroke="#664500" stroke-width="2.3" stroke-linecap="round"/><path d="M8.4 19.4h19.2q-.4 9.4-9.6 9.4t-9.6-9.4z" fill="#664500"/><path d="M10.6 20.8h14.8q-.6 2.6-7.4 2.6t-7.4-2.6z" fill="#fff"/><path d="M12 26q6 3.4 12 0q-2.4 2.8-6 2.8T12 26z" fill="#ff7892"/><path d="M4.2 13.6q-3 5.4-.6 8.2q2.8 2 4.6-.8q1.2-3.4-4-7.4zM31.8 13.6q3 5.4.6 8.2q-2.8 2-4.6-.8q-1.2-3.4 4-7.4z" fill="#5dadec"/></svg>';
/* emoji de reação para pôr na tela: o 😂 vira o desenho; os outros ficam como texto */
/* quem assiste toca na figurinha da radiologia e ela "explode" em miniaturas dela mesma */
function radBoom(lay) {
  const img = lay.querySelector('.radfig'); if (!img) return;
  const r = img.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, n = calmo ? 0 : 16;
  img.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  for (let i = 0; i < n; i++) {
    const m = document.createElement('img'); m.src = img.src; m.alt = ''; m.className = 'radmini';
    const ang = (Math.PI * 2 * i) / n + Math.random() * 0.5, d = 90 + Math.random() * 110, sz = 26 + Math.random() * 22;
    m.style.cssText = `left:${cx - sz / 2}px;top:${cy - sz / 2}px;width:${sz}px;height:${sz}px`;
    (lay.closest('#stv') || document.body).appendChild(m);
    const dx = Math.cos(ang) * d, dy = Math.sin(ang) * d, rot = (Math.random() - 0.5) * 540;
    m.animate([{ transform: 'translate(0,0) scale(.3) rotate(0)', opacity: 1, easing: 'cubic-bezier(.15,.75,.3,1)' }, { transform: `translate(${dx * 0.85}px,${dy * 0.85 - 30}px) scale(1.15) rotate(${rot * 0.7}deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: `translate(${dx}px,${dy + 50}px) scale(.8) rotate(${rot}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 300, easing: 'linear' }).onfinish = () => m.remove();
  }
}
['pointerdown', 'pointerup', 'click'].forEach((t) => document.addEventListener(t, (ev) => {
  const lay = ev.target.closest && ev.target.closest('#stv .stad-emo');
  if (!lay || !lay.querySelector('.radfig')) return;
  ev.stopPropagation(); if (t === 'click') radBoom(lay);
}, true));
const emo = (e) => (e === '😂' ? HAHA : /^rad:[a-z]{2,12}$/.test(e) ? `<img class="radfig" src="/fig/rad/${e.slice(4)}.svg" alt="${esc(radNome(e.slice(4)))}" draggable="false">` : esc(e));
const RX = [['raio', '⚡', 'Raio'], ['haha', HAHA, 'Haha'], ['apoio', '🤝', 'Apoio'], ['util', '💡', 'Útil'], ['revolta', '😠', 'Revoltante']];
const rxEmoji = (k) => (RX.find((r) => r[0] === k) || RX[0])[1];
/* leitor de tela: diz se está marcado e a contagem (o número na tela não é lido sozinho) */
const nLabel = (n, um, varios) => (n ? `${n} ${n === 1 ? um : varios}` : `nenhum${um === 'reação' ? 'a' : ''} ${um}`);
function likeLabel(p) { const r = p.liked ? (RX.find((x) => x[0] === p.myRx) || RX[0])[2] : ''; return `${r ? `Sua reação: ${r}` : 'Reagir'}, ${nLabel(p.likes || 0, 'reação', 'reações')}`; }
function cmLabel(p) { return `Comentários, ${nLabel(cTotal(p), 'comentário', 'comentários')}`; }
function shLabel(p) { return `${p.reposted ? 'Compartilhado por você' : 'Compartilhar'}, ${nLabel(p.reposts || 0, 'compartilhamento', 'compartilhamentos')}`; }
const rxIcon = (p) => (p.liked && p.myRx && p.myRx !== 'raio') ? `<span class="rxem">${rxEmoji(p.myRx)}</span>` : ic('bolt', 21);
/* tocar no número de raios abre "Quem deu raio" (o botão continua dando raio; segurar continua abrindo as reações) */
const likeNum = (p) => (p.likes && Store.mode === 'api' && !String(p.id).startsWith('tmp') ? `<span class="qrn" data-action="likers" data-id="${esc(p.id)}" role="button" aria-label="Ver quem reagiu">${p.likes}</span>` : `<span>${p.likes || ''}</span>`);
const rxSummary = (p) => { const k = Object.keys(p.rx || {}).filter((x) => p.rx[x] > 0 && x !== 'raio' && !(p.liked && x === p.myRx)); return k.length ? `<span class="rxs" data-action="likers" data-id="${esc(p.id)}" role="button" aria-label="Ver quem reagiu">${k.map(rxEmoji).join('')}</span>` : ''; };
let rxHold = null, rxBlock = 0, rxBtn = null;
function closeRx() { const o = document.getElementById('rxpick'); if (o) o.remove(); }
/* ---- curtir sem redesenhar a tela + animações curtas ---- */
const reduceMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const likeBtns = (id) => document.querySelectorAll(`.act[data-action="like"][data-id="${CSS.escape(id)}"]`);
/* troca só o(s) botão(ões) de raio do post; anima só ao curtir */
function patchLike(p, anim) {
  const bs = likeBtns(p.id);
  if (!bs.length) return render();
  const go = anim && !reduceMotion();
  bs.forEach((b) => {
    b.classList.toggle('liked', !!p.liked);
    b.setAttribute('aria-pressed', String(!!p.liked)); b.setAttribute('aria-label', likeLabel(p));
    b.innerHTML = `${rxIcon(p)}${likeNum(p)}${rxSummary(p)}`;
    b.classList.remove('rxpop');
    if (go) { void b.offsetWidth; b.classList.add('rxpop'); }
  });
}
/* o emoji escolhido voa do menu até o botão */
function flyEmoji(from, emoji, to, done) {
  const t = (to.querySelector('svg, .rxem') || to).getBoundingClientRect();
  const f = document.createElement('span'); f.className = 'rxfly'; f.innerHTML = emoji; f.setAttribute('aria-hidden', 'true');
  const fx = from.left + from.width / 2, fy = from.top + from.height / 2 - 6;
  f.style.left = (fx - 13) + 'px'; f.style.top = (fy - 13) + 'px';
  f.style.setProperty('--dx', (t.left + t.width / 2 - fx) + 'px'); f.style.setProperty('--dy', (t.top + t.height / 2 - fy) + 'px');
  document.body.appendChild(f);
  let fin = false; const end = () => { if (fin) return; fin = true; f.remove(); done(); };
  f.addEventListener('animationend', end); setTimeout(end, 650);
}
/* raio grande no centro da foto (dois toques) */
function bigBolt(wrap) {
  if (reduceMotion()) return;
  const old = wrap.querySelector('.bigbolt'); if (old) old.remove();
  const b = document.createElement('span'); b.className = 'bigbolt'; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = '<svg width="110" height="110" viewBox="0 0 24 24"><path d="M13 3v7h6l-8 11v-7H5z" fill="#f5b301" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  wrap.appendChild(b);
  let fin = false; const end = () => { if (fin) return; fin = true; b.remove(); };
  b.addEventListener('animationend', end); setTimeout(end, 900);
}
/* reage a um post: atualiza na hora, anima só ao curtir, desfaz sem animação se o servidor falhar */
/* raios: cada post tem a sua fila. O botão muda na hora; os pedidos do mesmo post vão em ordem e os de posts
   diferentes não esperam uns pelos outros. Se o servidor recusar, o post volta ao último estado confirmado. */
const rxQ = new Map();
async function reactPost(p, r, fly) {
  let q = rxQ.get(p.id);
  if (!q) { q = { chain: Promise.resolve(), n: 0, base: null, dead: false }; rxQ.set(p.id, q); }
  if (!q.n) { q.base = { liked: p.liked, likes: p.likes, myRx: p.myRx, rx: { ...(p.rx || {}) } }; q.dead = false; }
  q.n++;
  p.rx = p.rx || {};
  if (p.liked && p.myRx) p.rx[p.myRx] = Math.max(0, (p.rx[p.myRx] || 1) - 1);
  if (p.liked && p.myRx === r) { p.liked = false; p.myRx = null; p.likes = Math.max(0, p.likes - 1); }
  else { if (!p.liked) p.likes += 1; p.liked = true; p.myRx = r; p.rx[r] = (p.rx[r] || 0) + 1; }
  let failed = false;
  const to = fly && p.liked && !reduceMotion() ? ((rxBtn && rxBtn.isConnected && rxBtn.dataset.id === p.id) ? rxBtn : likeBtns(p.id)[0]) : null;
  if (to) flyEmoji(fly.rect, fly.emoji, to, () => patchLike(p, p.liked && !failed));
  else patchLike(p, p.liked);
  const after = { liked: p.liked, likes: p.likes, myRx: p.myRx, rx: { ...p.rx } };
  const back = () => { Object.assign(p, q.base, { rx: { ...q.base.rx } }); patchLike(p, false); };
  q.chain = q.chain.then(async () => {
    if (q.dead) { failed = true; return back(); } /* um pedido anterior deste post foi recusado: este não vai */
    try { await Store.toggleLike(p.id, r); q.base = after; if (p.liked) maybeAskPush(); }
    catch (e) { q.dead = true; failed = true; back(); toast(e.message); }
  }).finally(() => { if (--q.n === 0) rxQ.delete(p.id); });
  return q.chain;
}
let dblT = 0, dblId = null;
function openRx(btn) {
  closeRx(); rxBtn = btn; const r = btn.getBoundingClientRect();
  const d = document.createElement('div'); d.id = 'rxpick'; d.className = 'rxpick'; d.setAttribute('role', 'menu');
  const cm = btn.classList.contains('clike'); /* comentário: só raio e 😂 */
  d.innerHTML = (cm ? RX.slice(0, 2) : RX).map((x) => `<button type="button" data-action="${cm ? 'crx-pick' : 'rx-pick'}" data-r="${x[0]}" data-id="${btn.dataset.id}" aria-label="${x[2]}"><span>${x[1]}</span><small>${x[2]}</small></button>`).join('');
  document.body.appendChild(d);
  d.style.left = Math.max(8, Math.min(window.innerWidth - d.offsetWidth - 8, r.left)) + 'px'; d.style.top = Math.max(8, r.top - d.offsetHeight - 8) + 'px';
  rxBlock = Date.now() + 600;
}
function modalGuide() {
  if (isEst()) return modalGuideEst();
  const it = (i, t, d) => `<div class="gitem"><span class="nic">${ic(i, 20)}</span><span><b>${t}</b><small class="muted">${d}</small></span></div>`;
  return sheet('Como usar o UniRad', `<p class="onbp gl">O UniRad é a rede da nossa categoria. Veja o que cada parte faz:</p>
    ${it('home', 'Início', 'O feed com as publicações dos colegas. Filtre por Vagas, Cursos e Enquetes e escolha entre Minha região e Brasil todo.')}
    ${it('plus', 'Publicar', 'O botão amarelo (+) cria um post, vaga, curso, enquete ou aviso. Você pode publicar como anônimo.')}
    ${it('alert', 'Atrasos', 'Relate atraso de pagamento ou condições ruins de trabalho. Quanto mais relatos, mais força a categoria tem.')}
    ${it('shield', 'Direitos', 'A calculadora do piso, as cobranças ao conselho e as avaliações dos conselhos regionais.')}
    ${it('users', 'Comunidades e Pessoas', 'Entre em grupos por assunto e siga colegas da sua região.')}
    ${it('book', 'Agenda', 'Eventos, cursos e reuniões da categoria.')}
    ${it('msg', 'Mensagens', 'O avião de papel, no alto, abre o chat privado. Toque duas vezes numa mensagem para reagir com raio.')}
    ${it('bolt', 'Raio e avisos', 'O raio, no alto, mostra suas notificações. Ative os avisos no celular em Perfil.')}
    ${it('flag', 'Segurança', 'Nunca publique dados de paciente. Use Denunciar em qualquer conteúdo que fira as regras.')}
    <button class="btn" style="width:100%;margin-top:12px" data-action="close-modal">Entendi</button>`);
}
/* guia do estudante: só o que ele pode usar */
function modalGuideEst() {
  const it = (i, t, d) => `<div class="gitem"><span class="nic">${ic(i, 20)}</span><span><b>${t}</b><small class="muted">${d}</small></span></div>`;
  return sheet('Como usar o UniRad', `<p class="onbp gl">O UniRad é a rede da radiologia, e você já faz parte dela. Veja o que cada parte faz:</p>
    ${it('home', 'Início', 'O feed com as publicações dos colegas. Filtre por Vagas, Cursos e Enquetes e escolha entre Minha região e Brasil todo.')}
    ${it('plus', 'Publicar', 'O botão amarelo (+) cria um post, um curso ou uma enquete. Você pode publicar como “Estudante anônimo”.')}
    ${it('cap', 'Seu selo amarelo', 'Aparece ao lado do seu nome e mostra para todo mundo que você é estudante de radiologia.')}
    ${it('briefcase', 'Vagas', 'No Início, toque em Vagas para ver as oportunidades que os colegas divulgam.')}
    ${it('alert', 'Atrasos e Avaliações', 'Acompanhe o mural de atrasos e as avaliações dos locais de trabalho. Vale ouro para escolher onde trabalhar.')}
    ${it('shield', 'Direitos', 'Seus direitos explicados de um jeito simples, para você chegar ao mercado já sabendo.')}
    ${it('users', 'Comunidades e Pessoas', 'Entre em grupos por assunto e siga colegas da sua região.')}
    ${it('book', 'Agenda e Cursos', 'Eventos, cursos e encontros para você aprender e crescer.')}
    ${it('msg', 'Mensagens', 'O avião de papel, no alto, abre o chat privado. Toque duas vezes numa mensagem para reagir com raio.')}
    ${it('bolt', 'Raio e avisos', 'O raio, no alto, mostra suas notificações. Ative os avisos no celular em Perfil.')}
    ${it('flag', 'Segurança', 'Nunca publique dados de paciente, nem os do estágio. Use Denunciar em qualquer conteúdo que fira as regras.')}
    ${EST_RESERVA}
    <button class="btn" style="width:100%;margin-top:12px" data-action="close-modal">Entendi</button>`);
}
/* passo a passo do início: quem tem CRTR vê 4 telas; o estudante vê 5 (boas-vindas dele + "o que você pode fazer" + as mesmas 3 últimas) */
const onbLast = () => (isEst() ? 4 : 3);
/* quem da lista de sugestões é da minha região e ainda não sigo (a lista já vem limitada a 10 pelo servidor) */
const ONB_TODOS_MAX = 10;
const onbRegiao = (o) => (o.people || []).filter((p) => ui.user && p.region === ui.user.region && !o.fol.includes(p.id)).slice(0, ONB_TODOS_MAX);
function modalOnb() {
  const o = ui.onb || { step: 0 }, est = isEst(), s0 = o.step;
  /* o estudante tem uma tela a mais (a 1); dali em diante as telas são as mesmas de quem tem CRTR */
  const s = est && s0 >= 2 ? s0 - 1 : s0;
  const dots = `<div class="onbdots">${(est ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]).map((i) => `<i class="${i === s0 ? 'on' : ''}"></i>`).join('')}</div>`;
  let body = '', btn = '';
  if (est && s0 === 0) {
    body = `<div class="onbhero"><span class="schk big onbcap">${ic('cap', 26)}</span></div><h3 class="onbt">Que bom ter você aqui!</h3>
      <p class="onbp">Você já faz parte da rede da radiologia: técnicos, tecnólogos e estudantes, todos no mesmo lugar.</p>
      <ul class="onbl"><li><b>Seu selo amarelo</b> ${sbadge(1)} mostra que você é estudante. Ele aparece ao lado do seu nome.</li><li><b>Quer perguntar sem se expor?</b> Publique como “Estudante anônimo”.</li><li><b>Nunca publique dados de paciente,</b> nem os do estágio. Posts assim são denunciados e apagados.</li></ul>`;
    btn = 'Começar';
  } else if (est && s0 === 1) {
    const it = (i, t, d) => `<div class="gitem"><span class="nic">${ic(i, 20)}</span><span><b>${t}</b><small class="muted">${d}</small></span></div>`;
    body = `<h3 class="onbt">O que você pode fazer</h3><p class="onbp">Tudo isto já está liberado para você:</p>
      ${it('home', 'Ler e acompanhar', 'Veja o que a categoria está falando, na sua região e no Brasil todo.')}
      ${it('plus', 'Publicar, comentar e reagir', 'Tire dúvidas, conte do estágio e troque ideias com quem já trabalha.')}
      ${it('msg', 'Conversar no chat', 'O avião de papel, no alto, abre suas mensagens.')}
      ${it('briefcase', 'Ver vagas', 'No Início, toque em Vagas para ver as oportunidades.')}
      ${it('shield', 'Direitos e Cursos', 'Aprenda seus direitos desde já e encontre cursos para crescer.')}
      ${EST_RESERVA}`;
    btn = 'Continuar';
  } else if (s === 0) {
    body = `<div class="onbhero">${ic('shield', 40)}</div>${o.novo ? `<h3 class="onbt">Agora você tem CRTR!</h3>
      <p class="onbp">Sua conta já é de ${o.novo.startsWith('Tecnólogo') ? 'tecnólogo' : 'técnico'}. Posts, seguidores e conversas continuam com você, e as funções de quem tem CRTR já estão liberadas.</p>` : `<h3 class="onbt">Bem-vindo ao UniRad</h3>
      <p class="onbp">A rede dos técnicos e tecnólogos em radiologia, feita para a nossa categoria se organizar.</p>`}
      <ul class="onbl"><li><b>Você é anônimo por padrão.</b> Só aparece seu nome se você escolher.</li><li><b>Nunca publique dados de paciente.</b> Posts assim são denunciados e apagados.</li><li><b>Fale de salário, atraso e condições.</b> Aqui ninguém vai te expor.</li></ul>`;
    btn = 'Começar';
  } else if (s === 1) {
    const l = o.people;
    const reg = onbRegiao(o);
    body = `<h3 class="onbt">Siga alguns colegas</h3><p class="onbp">Seu feed fica mais vivo quando você segue pessoas da sua região.</p>${reg.length >= 2 && !o.todos ? `<button type="button" class="btn out sm onbtodos" data-action="onb-follow-all">${ic('users', 16)} Seguir todos da minha região (${reg.length})</button>` : ''}${!l ? loadingBox : l.length ? l.slice(0, 6).map((p) => `<div class="frow">${avTap(avatar(p.name, p.avatar, 'sm'), p.id, p.name)}<span class="fname"${tapU(p.id, p.name)}>${esc(p.name)}${selo(p)}<small class="muted"> ${esc(p.role || '')}</small></span><button class="btn ${o.fol.includes(p.id) ? 'out' : ''} sm" data-action="onb-follow" data-id="${p.id}">${o.fol.includes(p.id) ? 'Seguindo' : 'Seguir'}</button></div>`).join('') : '<p class="muted small">Ainda não há outros colegas na sua região. Você está chegando cedo, e isso é bom.</p>'}`;
    btn = 'Continuar';
  } else if (s === 2) {
    const l = o.comms;
    body = `<h3 class="onbt">Entre em comunidades</h3><p class="onbp">Grupos por assunto, para conversar com quem pensa igual.</p>${!l ? loadingBox : l.length ? l.slice(0, 6).map((c) => `<div class="crow">${cbadge(c)}<span class="cinfo"><b>${esc(c.name)}</b><span class="muted small">${c.members} ${c.members === 1 ? 'membro' : 'membros'}</span></span><button class="btn ${o.joined.includes(c.id) ? 'out' : ''} sm" data-action="onb-join" data-id="${c.id}">${o.joined.includes(c.id) ? 'Dentro' : 'Entrar'}</button></div>`).join('') : '<p class="muted small">Ainda não existem comunidades. Você pode criar a primeira no atalho Comunidades.</p>'}`;
    btn = 'Continuar';
  } else {
    const can = pushSupported() && !ui.pushOn && Notification.permission !== 'denied' && !(isIOS() && !standalone());
    body = `<div class="onbhero">${ic('bell', 40)}</div><h3 class="onbt">Fique por dentro de tudo</h3>
      <p class="onbp">Receba um aviso no celular, mesmo com o app fechado, quando:</p>
      <ul class="onbl"><li>alguém <b>marcar você</b> em um post ou comentário;</li><li>responderem ou <b>comentarem</b> nas suas publicações;</li><li>alguém <b>seguir você</b> ou mandar <b>mensagem</b>;</li><li>sair uma <b>vaga</b> na sua região.</li></ul>
      <p class="muted small">${ui.pushOn ? 'Seus avisos já estão ligados.' : isIOS() && !standalone() ? 'No iPhone, instale o app na tela inicial para ligar os avisos.' : 'Você pode desligar quando quiser, no Perfil.'}</p><button type="button" class="linkbtn small gapres" data-action="post-apresento">Ou comece se apresentando: “Me apresento…”</button>`;
    btn = can ? 'Ativar avisos' : 'Entrar no UniRad';
  }
  return `<div class="overlay"><div class="sheet onb" role="dialog" aria-label="Primeiros passos" data-stop="1" id="gsheet"><div class="grab"><i></i></div>${dots}${body}
    <button class="btn" style="width:100%;margin-top:14px" data-action="onb-next">${btn}</button>${s0 === 0 ? '<button class="linkbtn small" style="margin-top:6px" data-action="onb-skip">Pular</button>' : s === 3 && btn === 'Ativar avisos' ? '<button class="linkbtn small" style="margin-top:6px" data-action="onb-finish">Agora não</button>' : ''}</div></div>`;
}
async function startOnb(novo) {
  if (Store.mode !== 'api' || !ui.user) return;
  ui.onb = { step: 0, people: null, comms: null, fol: [], joined: [], novo: novo || null };
  if (novo && ui.modal) { ui.modal = 'onb'; render(); } else openModal('onb'); /* depois da troca de CRTR: a folha vira o passo a passo, no mesmo lugar do "voltar" */
  Store.suggestions().then((r) => { ui.onb.people = r.people || []; if (ui.modal === 'onb') render(); }).catch(() => { ui.onb.people = []; });
  Store.communities('').then((r) => { ui.onb.comms = [...(r.mine || []), ...(r.others || [])]; if (ui.modal === 'onb') render(); }).catch(() => { ui.onb.comms = []; });
}
function modalComms() {
  const d = ui.comms;
  const row = (c) => `<button class="crow" data-action="comm-open" data-id="${c.id}">${cbadge(c)}<span class="cinfo"><b>${esc(c.name)}</b><span class="muted small">${c.members} ${c.members === 1 ? 'membro' : 'membros'}${c.role === 'admin' ? ' · você administra' : ''}</span>${c.description ? `<span class="muted small cdesc">${esc(c.description)}</span>` : ''}</span>${ic('chev', 18)}</button>`;
  return sheet('Comunidades', `<div class="shact"><button class="btn sm" data-action="comm-new">${ic('plus', 16)} Criar comunidade</button></div>
    <input class="csearch" id="commQ" type="search" maxlength="40" placeholder="Buscar comunidade" value="${esc(ui.commQ || '')}" autocomplete="off">
    ${!d ? loadingBox : `${d.mine.length ? `<h4 class="usec">Minhas</h4>${d.mine.map(row).join('')}` : ''}
    <h4 class="usec">${ui.commQ ? 'Resultado' : 'Descobrir'}</h4>${d.others.map(row).join('') || '<p class="muted small">Nenhuma comunidade encontrada. Que tal criar a primeira?</p>'}
    ${d.more ? `<button class="btn out" data-action="comm-more"${ui.commBusy ? ' disabled' : ''}>${ui.commBusy ? 'Carregando…' : 'Ver mais comunidades'}</button>` : ''}`}`);
}
function modalCommNew() {
  const col = ui.commColor || 0;
  return sheet('Nova comunidade', `<form data-form="commnew" novalidate>
    <label>Nome <i class="req">*</i><input name="name" maxlength="40" required placeholder="Ex.: Plantão da Tomografia"></label>
    <label>Sobre <span class="muted small">(opcional)</span><textarea name="description" maxlength="200" rows="3" placeholder="Para que serve esta comunidade?"></textarea></label>
    <div class="muted small" style="margin:4px 0">Cor</div>
    <div class="ccols">${CCOL.map((c, i) => `<button type="button" class="ccol ${i === col ? 'on' : ''}" style="background:${c}" data-action="comm-color" data-i="${i}" aria-label="Cor ${i + 1}"></button>`).join('')}</div>
    <p class="muted small">Qualquer pessoa poderá entrar. Você será o administrador: pode apagar posts, remover membros e apagar a comunidade. Vale as regras do UniRad: nada de dados de pacientes nem ofensas.</p>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Criar</button></div></form>`);
}
function modalComm() {
  const c = ui.comm;
  if (!c) return sheet('Comunidade', loadingBox);
  const mem = !!c.role;
  const posts = ui.commPosts;
  return sheet(c.name, `<div class="chead">${cbadge(c, 1)}<div><div class="muted small">${c.members} ${c.members === 1 ? 'membro' : 'membros'} · criada por ${esc(c.owner || 'alguém')}</div>${c.description ? `<p class="cabout">${esc(c.description)}</p>` : ''}</div></div>
    <div class="row gap8" style="margin:10px 0">${mem ? `<button class="btn" style="flex:2" data-action="comm-post">${ic('plus', 18)} Publicar</button>${c.role === 'admin' ? `<button class="btn out" data-action="comm-members">Membros</button>` : ''}<button class="btn out" data-action="comm-leave">Sair</button>${c.role === 'admin' ? `<button class="btn out cmore" data-action="comm-menu" aria-label="Mais opções da comunidade" aria-expanded="${!!ui.commMenu}">${ic('dots', 20)}</button>` : ''}` : c.banned ? '' : `<button class="btn" style="flex:1" data-action="comm-join">Entrar na comunidade</button>`}</div>
    ${c.role === 'admin' && ui.commMenu ? `<div class="cmenu2"><button class="shrow danger" data-action="comm-delete"><span class="shic">${ic('trash', 20)}</span><span><b>Apagar comunidade</b><small class="muted">Apaga a comunidade e as publicações dela</small></span></button></div>` : ''}
    ${c.banned ? '<p class="muted small">Os administradores tiraram você desta comunidade.</p>' : !mem ? '<p class="muted small">Entre para ver e publicar. Qualquer pessoa pode entrar.</p>' : !posts ? loadingBox : posts.length ? posts.map(postCard).join('') : emptyState('users', 'Nada por aqui ainda', 'Seja o primeiro a publicar.')}`);
}
function modalCommMembers() {
  const m = ui.commMem;
  if (!m) return sheet('Membros', loadingBox);
  const me = ui.user && ui.user.id, on = m.filter((x) => x.role !== 'banned'), ban = m.filter((x) => x.role === 'banned');
  const row = (x) => `<div class="frow">${avTap(avatar(x.name, x.avatar, 'sm'), x.id, x.name)}<button class="fname" data-action="view-user" data-id="${x.id}">${nomeSelo(x.name, x)}</button>${x.role === 'admin' ? '<span class="tag">admin</span>' : x.role === 'banned' ? `<button class="btn out sm" data-action="comm-unban" data-id="${x.id}">Desbanir</button>` : x.id === me ? '' : `<button class="btn out sm" data-action="comm-manage" data-id="${x.id}">Gerenciar</button>`}</div>`;
  return sheet('Membros', on.map(row).join('') + (ban.length ? `<h4 class="usec">Banidos</h4><p class="muted small">Não conseguem entrar de novo até você desbanir.</p>${ban.map(row).join('')}` : ''));
}
/* opções para um membro: promover, remover (pode voltar) ou banir (não volta) */
function modalCommManage() {
  const x = (ui.commMem || []).find((y) => y.id === ui.commManage);
  if (!x) return sheet('Gerenciar', '<p class="muted small">Membro não encontrado.</p>');
  return sheet(x.name, `<div class="mgopts">
    <button class="shrow" data-action="comm-promote" data-id="${x.id}"><span class="shic">${ic('shield', 20)}</span><span><b>Tornar administrador</b><small class="muted">Pode apagar posts, gerenciar membros e apagar a comunidade.</small></span></button>
    <button class="shrow" data-action="comm-kick" data-id="${x.id}"><span class="shic">${ic('x', 20)}</span><span><b>Remover da comunidade</b><small class="muted">Sai agora, mas pode entrar de novo.</small></span></button>
    <button class="shrow danger" data-action="comm-ban" data-id="${x.id}"><span class="shic">${ic('eyeoff', 20)}</span><span><b>Banir</b><small class="muted">Sai agora e não consegue entrar de novo.</small></span></button></div>`);
}
async function loadComms() { ui.commBusy = false; try { ui.comms = await Store.communities(ui.commQ || ''); } catch (e) { toast(e.message); ui.comms = { mine: [], others: [] }; } if (ui.modal === 'comms') { const q = document.getElementById('commQ'); const had = q && document.activeElement === q; render(); if (had) { const n = document.getElementById('commQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); } } }
async function loadComm(quiet) {
  const id = ui.commId;
  try {
    const r = await Store.community(id); ui.comm = r.community;
    if (ui.comm.role) { ui.commPosts = (await Store.communityPosts(id)).posts; } else ui.commPosts = [];
  } catch (e) { toast(e.message); }
  if (ui.modal === 'comm') render();
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
function evDate(d) { const [y, m, dd] = d.split('-').map(Number); return { dia: dd, mes: MESES[m - 1], sem: DSEM[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()] }; }
function modalAgenda() {
  const l = ui.agenda, sc = ui.agScope || 'regiao';
  const card = (e) => { const d = evDate(e.date); return `<div class="evcard"><div class="evdate"><b>${d.dia}</b><span>${d.mes}</span><small>${d.sem}</small></div><div class="evbody">
    <span class="chip c-cursos evk">${esc(e.kind)}</span><div class="evt">${esc(e.title)}</div>
    <div class="muted small">${e.time ? esc(e.time) + ' · ' : ''}${esc(e.place || 'Local a combinar')}</div>
    ${e.place ? (/^https?:\/\//i.test(e.place) ? `<a class="evmap" href="${esc(e.place)}" target="_blank" rel="noopener noreferrer">${ic('link', 15)} Abrir link</a>` : `<a class="evmap" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.place)}" target="_blank" rel="noopener noreferrer" aria-label="Ver ${esc(e.place)} no mapa">${ic('pin', 15)} Ver no mapa</a>`) : ''}
    ${e.description ? `<div class="small evdesc">${esc(e.description)}</div>` : ''}
    <div class="muted small">por ${esc(e.author)}${selo(e.sel)}${e.scope === 'brasil' ? ' · Brasil todo' : ''}</div>
    <div class="row gap8 evact"><button class="btn sm ${e.iam ? 'out' : ''}" data-action="ev-going" data-id="${e.id}" aria-pressed="${!!e.iam}">${e.iam ? '✓ Eu vou' : 'Eu vou'}${e.going ? ` · ${e.going}` : ''}</button>${e.mine ? `<button class="btn out sm" data-action="ev-del" data-id="${e.id}">Apagar</button>` : ''}</div></div></div>`; };
  return sheet('Agenda', `<div class="shact"><button class="btn sm" data-action="ev-new">${ic('plus', 16)} Divulgar evento ou curso</button></div>
    <div class="segtabs" role="group" aria-label="Onde">${[['regiao', 'Minha região'], ['brasil', 'Brasil todo']].map(([v, t]) => `<button class="${sc === v ? 'on' : ''}" data-action="ag-scope" data-v="${v}">${t}</button>`).join('')}</div>
    ${!l ? loadingBox : l.length ? l.map(card).join('') : emptyState('book', 'Nenhum evento à vista', 'Divulgue um curso, congresso ou palestra para os colegas.')}
    ${l && ui.agMore ? `<button class="btn out" data-action="ag-more"${ui.agBusy ? ' disabled' : ''}>${ui.agBusy ? 'Carregando…' : 'Ver mais eventos'}</button>` : ''}`);
}
function modalFeedback() {
  return sheet('Reportar problema ou sugestão', `<form data-form="fb" novalidate>
    <div class="chips" role="group" aria-label="Tipo"><button type="button" class="chip2 on" data-action="chip" data-for="fbKind" data-v="bug">Problema</button><button type="button" class="chip2" data-action="chip" data-for="fbKind" data-v="sugestao">Sugestão</button></div>
    <select name="kind" id="fbKind" hidden><option value="bug">Problema</option><option value="sugestao">Sugestão</option></select>
    <label>O que aconteceu, ou o que você quer ver no app?<textarea name="text" maxlength="500" rows="5" required placeholder="Conte em poucas palavras. Não coloque dados de paciente."></textarea></label>
    <p class="muted small">Quem lê é o fundador do UniRad. Seu nome vai junto para ele poder te responder.</p>
    <div class="error" id="formError" role="alert"></div><button class="btn" type="submit" style="width:100%">Enviar</button></form>`);
}
function modalEventNew() {
  return sheet('Divulgar evento', `<form data-form="evnew" novalidate>
    <div class="chips" role="group" aria-label="Tipo">${['Curso', 'Congresso', 'Palestra', 'Evento'].map((k, i) => `<button type="button" class="chip2 ${i === 0 ? 'on' : ''}" data-action="chip" data-for="evKind" data-v="${k}">${k}</button>`).join('')}</div>
    <select name="kind" id="evKind" hidden>${['Curso', 'Congresso', 'Palestra', 'Evento'].map((k) => `<option>${k}</option>`).join('')}</select>
    <label>Título <i class="req">*</i><input name="title" maxlength="80" required placeholder="Ex.: Curso de proteção radiológica"></label>
    <div class="row gap8"><label style="flex:1">Data <i class="req">*</i><input type="date" name="date" required></label><label style="flex:1">Horário<input type="time" name="time"></label></div>
    <label>Local ou link<input name="place" maxlength="120" placeholder="Endereço completo (abre no Google Maps) ou link online"></label>
    <label>Detalhes <span class="muted small">(opcional)</span><textarea name="description" maxlength="300" rows="3" placeholder="Valor, inscrição, quem pode participar…"></textarea></label>
    <div class="chips" role="group" aria-label="Onde aparece"><button type="button" class="chip2 on" data-action="chip" data-for="evScope" data-v="regiao">Minha região</button><button type="button" class="chip2" data-action="chip" data-for="evScope" data-v="brasil">Brasil todo</button></div>
    <select name="scope" id="evScope" hidden><option value="regiao">Só na minha região</option><option value="brasil">Brasil todo</option></select>
    <p class="muted small">Divulgue só eventos reais. Não coloque dados pessoais de terceiros.</p>
    <div class="error" id="formError" role="alert"></div>
    <div class="row gap8 stickybtns"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" style="flex:2" type="submit">Divulgar</button></div></form>`);
}
async function loadAgenda() { ui.agBusy = false; try { const r = await Store.events(ui.agScope || 'regiao'); ui.agenda = r.events; ui.agMore = !!r.more; } catch (e) { toast(e.message); ui.agenda = []; } if (ui.modal === 'agenda') render(); }

function modalInstall() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return sheet('Instalar o UniRad', ios
    ? '<ol class="steps"><li>Toque no botão <b>Compartilhar</b> do Safari (o quadrado com seta).</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>.</li></ol>'
    : '<ol class="steps"><li>Toque nos <b>três pontinhos</b> do navegador.</li><li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li><li>Confirme.</li></ol>');
}

/* Trocar senha com a conta aberta (Perfil › Configurações, só celular): senha atual, nova (8 a 100, como no cadastro) e confirmação.
   O servidor confere a atual com as mesmas travas do login e encerra as OUTRAS sessões; este aparelho continua entrado. */
function modalSenha() {
  const pw = (n, l, ac) => `<label>${l}<span class="pwbox"><input name="${n}" type="password" autocomplete="${ac}" minlength="8" maxlength="100" required><button type="button" class="eye" data-action="toggle-pw" aria-label="Mostrar senha">${ic('eye', 22)}</button></span></label>`;
  return sheet('Trocar senha', `<form data-form="senha" novalidate>
    ${pw('atual', 'Senha atual', 'current-password')}
    ${pw('nova', 'Senha nova', 'new-password')}<p class="muted small" style="margin:-6px 0 10px">De 8 a 100 caracteres.</p>
    ${pw('nova2', 'Repita a senha nova', 'new-password')}
    <p class="muted small">Ao trocar, os outros aparelhos onde você entrou saem da conta. Este continua.</p>
    <div class="error" id="formError" role="alert"></div>
    <button class="btn big" type="submit">Trocar senha</button></form>`);
}
function modalDeleteAccount() {
  return sheet('Apagar minha conta', `<form data-form="delete" novalidate>
    <p>Isso apaga sua conta, suas publicações, comentários e relatos. Não dá para desfazer.</p>
    ${Store.mode === 'api' ? `<label>Digite sua senha<span class="pwbox"><input name="password" type="password" autocomplete="current-password" required><button type="button" class="eye" data-action="toggle-pw" aria-label="Mostrar senha">${ic('eye', 22)}</button></span></label>` : ''}
    <div class="error" id="formError" role="alert"></div>
    <button class="btn big danger" type="submit">Apagar tudo</button></form>`);
}

/* ---------- render ---------- */
function nav() {
  const t = (k, i, l) => `<button class="${ui.tab === k ? 'on' : ''}" data-action="tab" data-t="${k}" aria-label="${l}">${ic(i, 26)}<span>${l}</span></button>`;
  /* itens .dk: só aparecem no computador (1024 px ou mais); no celular ficam escondidos */
  const api = Store.mode === 'api', u = ui.user || {};
  const dk = (a, i, l, extra = '', on = false) => `<button class="dk${on ? ' on' : ''}" data-action="${a}" aria-label="${l}">${ic(i, 26)}<span>${l}</span>${extra}</button>`;
  const badge = (id, n) => `<b class="nbadge" id="${id}" ${n ? '' : 'hidden'}>${n > 9 ? '9+' : n || ''}</b>`;
  const desk = `<button class="dk navbrand" data-action="go-home" aria-label="Ir para o início">${logo(30)}<b class="brand">UniRad</b></button>`
    + (api ? dk('open-search', 'search', 'Buscar', '', ui.modal === 'search') : '')
    + (api ? dk('open-inbox', 'send', 'Mensagens', badge('dmbadge2', atuOn() ? u.ofcDms || 0 : u.dms), ui.modal === 'inbox' || ui.modal === 'chat' || ui.modal === 'ofcmsg') : '')
    + (api ? dk('open-notifs', 'bolt', 'Avisos', badge('bbadge2', bellN()), ui.modal === 'notifs') : '')
    + (api && u.admin ? dk('open-admin', 'chart', 'Painel do fundador', '', ui.modal === 'admin') : '');
  const thName = ({ claro: 'claro', escuro: 'escuro', auto: 'automático' })[getTheme()] || 'automático';
  const me = `<button class="dk navme" data-action="quick-theme" aria-label="Aparência: ${thName}. Toque para trocar">${atuOn() ? `<span class="avofc">${logo(36, 'nvm')}</span>` : avatar(u.name || '', u.avatar)}<span><b>${atuOn() ? 'UniRad' : esc(u.name || '')}</b><small>Tema: ${thName}</small></span></button>`;
  const atu = api && u.admin ? `<button class="dk navatu" data-action="atu-open" aria-haspopup="dialog" aria-label="Atuar como: ${atuOn() ? 'UniRad' : esc(u.name || '')}. Toque para trocar">${atuOn() ? `<span class="avofc">${logo(24, 'nva')}</span>` : avatar(u.name || '', u.avatar, 'sm')}<span><small>Atuando como</small><b>${atuOn() ? 'UniRad' : esc((u.name || '').split(' ')[0])}</b></span>${ic('chevd', 18)}</button>` : '';
  return `<nav class="nav" aria-label="Menu principal">${desk}${t('inicio', 'home', 'Início')}${t('atrasos', 'alert', 'Atrasos').replace('</button>', `<b class="nbadge nbt" id="bbadge3" ${api && atrN() ? '' : 'hidden'}>${api && atrN() ? (atrN() > 9 ? '9+' : atrN()) : ''}</b></button>`)}<button class="navplus" data-action="new-post" aria-label="Nova publicação">${ic('plus', 26)}<span class="dkl">Publicar</span></button>${t('direitos', 'shield', 'Direitos')}${t('perfil', 'user', 'Perfil').replace('</button>', api && u.avatar && !atuOn() ? `<img class="navav" src="${avTrim.get(u.avatar) || imgUrl(u.avatar)}" alt="" decoding="async"></button>` : '</button>')}${atu}${me}</nav>`;
}
function header() {
  const api = Store.mode === 'api';
  return `<header class="top topc"><div class="tl">${api ? `<button class="ghost bell" data-action="open-search" aria-label="Buscar">${ic('search', 24)}</button>` : `<button class="ghost" data-action="invite" aria-label="Convidar colegas">${ic('share', 22)}</button>`}</div><button class="homebtn" data-action="go-home" aria-label="Ir para o início">${logo(28)}<b class="brand">UniRad</b></button><div class="tr">${api ? `<button class="ghost bell" data-action="open-notifs" aria-label="Avisos">${ic('bolt', 25)}<span class="bbadge" id="bbadge" ${bellN() ? '' : 'hidden'}>${bellN() > 9 ? '9+' : bellN() || ''}</span></button><button class="ghost bell" data-action="open-inbox" aria-label="Mensagens">${ic('send', 23)}<span class="bbadge" id="dmbadge" ${ui.user.dms && !atuOn() ? '' : 'hidden'}>${ui.user.dms > 9 ? '9+' : ui.user.dms || ''}</span></button>` : ''}</div></header>`;
}
/* ---- botão voltar do celular: volta uma tela dentro do app ---- */
const pushH = () => { if (!ui.user) ui.pre = (ui.pre || 0) + 1; try { history.pushState({ u: 1 }, ''); } catch { /* ignorado */ } };
const popSilently = () => { ui.skipPop = 1; history.back(); };
function openModal(m) { ui.modal = m; pushH(); render(); }
function openOver(m) { (ui.stk = ui.stk || []).push(ui.modal); openModal(m); }
function backModal() { const de = ui.modal, r = backModal0(); if (de === 'story' && r === 'story' && ui.svVolta && ui.svVolta.length) { const v = ui.svVolta.pop(); ui.sv = v.sv; ui.svOne = v.svOne; ui.ringG = v.ringG; } else if (!r) ui.svVolta = []; return r; }
function backModal0() { if (ui.modal === 'quiz' && ui.qz && ui.qz.tela === 'rank') { ui.qz.tela = 'fim'; return 'quiz'; } if (ui.modal === 'qdesafio' && ui.qd && ui.qd.tela === 'resp') { ui.qd.tela = ui.qd.volta || 'res'; return 'qdesafio'; } if (ui.modal === 'qzadm' && ui.qza && ui.qza.tela === 'imp') { ui.qza.tela = null; return 'qzadm'; } if (ui.modal === 'snew' && ui.snVez && !ui.snEsc) { ui.snVez = false; return (ui.stk || []).pop() || null; } if (VOLTA_UM.has(ui.modal)) return (ui.stk || []).pop() || null; if (ui.modal === 'snew' && ui.snEsc) { ui.snEsc = null; return 'snew'; } if (ui.modal === 'stedit' && ui.stSair) { ui.stSair = false; return 'stedit'; } if (ui.modal === 'stedit' && ui.stPanel) { stSave(); ui.stPanel = ''; return 'stedit'; } if (ui.modal === 'stedit' && ui.stRes) { ui.stRes = null; ui.sn = null; ui.sharePost = null; return (ui.stk || []).pop() || null; } if (ui.modal === 'stedit' && ui.stVezBase) { vezSai(); return (ui.stk || []).pop() || null; } if (ui.modal === 'stedit' && ui.stFoto) { snLimpa(); return 'snew'; } if (ui.modal === 'atupw' || (ui.modal === 'atu' && (ui.stk || []).length)) return (ui.stk || []).pop() || null; if (ui.modal === 'regpick' || ui.modal === 'regconf' || ui.modal === 'linksview' || ui.modal === 'linksedit' || ui.modal === 'linkform' || ui.modal === 'ofcedit' || ui.modal === 'gostos' || ui.modal === 'atalho' || ui.modal === 'gostosedit' || ui.modal === 'selodet') return (ui.stk || []).pop() || null; if (ui.modal === 'quiz' || ui.modal === 'qzadm' || ui.modal === 'agdedit' || ui.modal === 'evnew' || ui.modal === 'fb' || ui.modal === 'guide' || ui.modal === 'news' || ui.modal === 'renovar' || ui.modal === 'cortesia') return (ui.stk || []).pop() || null; if (ui.modal === 'comm' || ui.modal === 'commnew' || ui.modal === 'commmem' || ui.modal === 'commmanage' || ((ui.modal === 'post') && (ui.postComm || ui.postOfc))) return (ui.stk || []).pop() || null; if (ui.modal === 'pview' || (ui.modal === 'story' && ui.svOne) || ui.modal === 'shareto' || ui.modal === 'shareout' || ui.modal === 'chat' || ui.modal === 'cmenu' || ui.modal === 'rowmenu' || ui.modal === 'zoom' || ui.modal === 'srpost' || ui.modal === 'user' || ui.modal === 'ulist' || ui.modal === 'likers' || ui.modal === 'srhall' || ui.modal === 'place' || ui.modal === 'company' || ui.modal === 'pick' || ui.modal === 'rate' || ui.modal === 'link' || ui.modal === 'council' || ui.modal === 'demands' || ui.modal === 'dnew' || (ui.modal === 'comments' && (ui.stk || []).length)) return (ui.stk || []).pop() || null; if ((ui.modal === 'menu' || ui.modal === 'edit') && ui.menu && ui.menu.kind === 'comment' && ui.cpost) return 'comments'; if ((ui.modal === 'menu' || ui.modal === 'edit') && (ui.stk || []).length) return (ui.stk || []).pop() || null; return null; }
function closeModal() { if (ui.modal) { ui.modal = backModal(); if (!ui.modal) ui.stk = []; popSilently(); } render(); }
function openRootModal(html) { document.getElementById('modalRoot').innerHTML = html; ui.rootModal = true; pushH(); }
function closeRootModal() { document.getElementById('modalRoot').innerHTML = ''; if (ui.rootModal) { ui.rootModal = false; popSilently(); } }
window.addEventListener('popstate', () => {
  if (ui.skipPop) { ui.skipPop = 0; return; }
  if (ui.rootModal) { document.getElementById('modalRoot').innerHTML = ''; ui.rootModal = false; return; }
  /* editor de status sem painel e com edição: o voltar do aparelho pergunta antes de sair (repõe o passo do editor e o da caixa) */
  if (ui.modal === 'stedit' && ui.stX) { ui.stX = null; ui.stLinkEd = null; pushH(); return render(); } /* folha de Figurinhas, link, caixinha ou desenho: o voltar fecha só ela */
  if (ui.modal === 'stedit' && filaVolta()) { pushH(); return; } /* várias fotos: volta para a anterior e repõe o passo */
  if (ui.modal === 'stedit' && !ui.stPanel && !ui.stSair && stEditado()) { ui.stSair = true; pushH(); pushH(); return render(); }
  if (ui.cFigOpen || (ui.chat && ui.chat.figOpen)) { const ch = ui.chat && ui.chat.figOpen; if (ch) ui.chat.figOpen = false; ui.cFigOpen = null; pushH(); if (ch) chatFootPaint(); else figCmtPaint(); return; } /* bandeja de figurinhas: o voltar fecha só ela */
  if (ui.modal === 'story' && ui.sv && ui.sv.cjan) { stCJan(false, true); return; } /* janela de comentários: o voltar fecha só ela */
  if (ui.modal) { ui.modal = backModal(); if (!ui.modal) ui.stk = []; return render(); }
  if (!ui.user) {
    ui.pre = Math.max(0, (ui.pre || 0) - 1);
    if (ui.screen === 'signup' && ui.signupStep === 2) ui.signupStep = 1;
    else if (ui.screen === 'forgot') { ui.screen = 'login'; ui.forgotSent = false; }
    else if (ui.screen !== 'welcome') ui.screen = 'welcome';
    else return;
    return render();
  }
  if (ui.tab !== 'inicio') { leaveHome(); backHome(); return; }
  /* já rolou o feed: o 1º "voltar" só leva ao topo, sem aviso */
  if (window.scrollY > 60) { window.scrollTo({ top: 0, behavior: 'smooth' }); ui.guard = 0; clearTimeout(ui.rearm); ui.rearm = setTimeout(armExit, 700); return; }
  /* na tela inicial: o 1º "voltar" só avisa; o 2º sai de verdade (não há mais nada para voltar) */
  ui.guard = 0; toast('Aperte voltar de novo para sair', 1);
  clearTimeout(ui.rearm); ui.rearm = setTimeout(armExit, 2600);
});
/* trava de saída: uma entrada extra no histórico, criada num toque (o Chrome ignora entradas criadas sem toque) */
function armExit() { if (ui.user && !ui.guard && !ui.modal && !ui.rootModal && ui.tab === 'inicio') { ui.guard = 1; pushH(); } }
window.addEventListener('pointerup', armExit, true);
/* arrastar a mensagem para o lado = responder aquela mensagem (como no WhatsApp/Instagram) */
(function chatSwipeReply() {
  let b = null, sx = 0, sy = 0, dx = 0, on = false;
  const reset = () => { if (b) { b.style.transform = ''; b.classList.remove('swp', 'swok'); } b = null; on = false; dx = 0; };
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest('.chmsgs .bub[data-action=chat-bub]');
    if (!el || ui.modal !== 'chat' || e.pointerType === 'mouse') return;
    b = el; sx = e.clientX; sy = e.clientY; dx = 0; on = false;
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!b) return;
    const x = e.clientX - sx, y = e.clientY - sy;
    if (!on) { if (Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) { reset(); return; } if (x > 14 && x > Math.abs(y) * 1.5) on = true; else return; }
    dx = Math.max(0, Math.min(72, x * 0.7)); b.style.transform = `translateX(${dx}px)`; b.classList.add('swp'); b.classList.toggle('swok', dx >= 50);
  }, true);
  const end = () => {
    if (!b) return;
    const ok = on && dx >= 50, id = b.dataset.id;
    if (on) { ui.swAt = Date.now(); chatTipDone(); }
    reset();
    if (!ok) return;
    const c = chatState(), t = c.cur, m = t && t.msgs.find((x) => x.id === id); if (!m || !t.canSend) return;
    try { navigator.vibrate && navigator.vibrate(12); } catch { /* ignorado */ }
    c.reply = { id: m.id, mine: m.mine, text: m.text || (m.image ? '📷 Foto' : m.card ? '👤 Perfil' : m.post ? '📰 Publicação' : m.story ? '⚡ Status' : '') };
    const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const i = document.getElementById('chin'); if (i) { i.value = c.draft || ''; i.focus(); } }
  };
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', reset, true);
  document.addEventListener('click', (e) => { if (Date.now() - (ui.swAt || 0) < 500) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
/* segurar uma mensagem (ou botão direito): abre o menu de reações, sem selecionar o texto */
(function chatBubHold() {
  let tm = 0, sx = 0, sy = 0;
  const stop = () => { clearTimeout(tm); tm = 0; };
  const open = (b) => { clearTimeout(ui.dtT); ui.dtId = null; ui.lpAt = Date.now(); chatTipDone(); try { navigator.vibrate && navigator.vibrate(10); } catch { /* ignorado */ } chatState().menu = { kind: 'msg', id: b.dataset.id }; openOver('cmenu'); };
  const find = (e) => { const b = e.target.closest && e.target.closest('.chmsgs .bub[data-action=chat-bub]'); return b && ui.modal === 'chat' ? b : null; };
  document.addEventListener('pointerdown', (e) => { const b = find(e); if (!b || e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; stop(); tm = setTimeout(() => { tm = 0; open(b); }, 450); }, true);
  document.addEventListener('pointermove', (e) => { if (tm && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) stop(); }, true);
  ['pointerup', 'pointercancel', 'scroll'].forEach((t) => document.addEventListener(t, stop, true));
  document.addEventListener('contextmenu', (e) => { const b = find(e); if (!b) return; e.preventDefault(); stop(); open(b); }, true);
})();
/* segurar uma conversa na lista (ou botão direito): abre excluir / silenciar */
(function chatRowHold() {
  let tm = 0, sx = 0, sy = 0;
  const open = (row) => { const c = chatState(), x = (c.list || []).find((y) => y.id === row.dataset.id); if (!x) return; ui.lpAt = Date.now(); c.rowMenu = { id: x.id, uid: x.other.id, name: x.other.name, muted: !!x.muted }; openOver('rowmenu'); };
  const stop = () => { clearTimeout(tm); tm = 0; };
  document.addEventListener('pointerdown', (e) => { const row = e.target.closest && e.target.closest('.chrow[data-action=chat-open]'); if (!row || ui.modal !== 'inbox') return; sx = e.clientX; sy = e.clientY; stop(); tm = setTimeout(() => { tm = 0; open(row); }, 480); }, true);
  document.addEventListener('pointermove', (e) => { if (tm && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) stop(); }, true);
  ['pointerup', 'pointercancel', 'scroll'].forEach((t) => document.addEventListener(t, stop, true));
  document.addEventListener('click', (e) => { if (Date.now() - (ui.lpAt || 0) < 700) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('contextmenu', (e) => { const row = e.target.closest && e.target.closest('.chrow[data-action=chat-open]'); if (!row || !(ui.modal === 'inbox' || (wide() && ui.modal === 'chat'))) return; e.preventDefault(); stop(); open(row); }, true);
})();

/* Redesenho econômico: compara a tela nova com a que está aparecendo e troca só os pedaços diferentes
   (um post, um contador...). Abrir e fechar comentários ou salvar um post não refaz o feed inteiro:
   os outros posts, as fotos já carregadas e a rolagem ficam como estão. */
const morphKey = (n) => (n.nodeType === 1 ? n.getAttribute('data-pid') || n.id || null : null);
const MORPH_FORM = /^(INPUT|TEXTAREA|SELECT)$/;
function syncAttrs(a, b) {
  for (const at of [...a.attributes]) if (!b.hasAttribute(at.name) && !(at.name === 'data-rtfail' && a.getAttribute('src') === b.getAttribute('src'))) a.removeAttribute(at.name);
  for (const at of b.attributes) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
}
function patchNode(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  /* campos de formulário: se mudou qualquer coisa (até o que foi digitado), troca o campo, como antes */
  if (MORPH_FORM.test(a.nodeName)) { if (!a.isEqualNode(b) || a.value !== b.value || a.checked !== b.checked) a.replaceWith(b); return; }
  if (a.isEqualNode(b)) return;
  if (a.nodeName !== b.nodeName || a.namespaceURI !== b.namespaceURI || a.namespaceURI === 'http://www.w3.org/2000/svg') { a.replaceWith(b); return; }
  syncAttrs(a, b);
  patchKids(a, b);
}
function patchKids(pa, pb) {
  const byKey = new Map();
  for (let n = pa.firstChild; n; n = n.nextSibling) { const k = morphKey(n); if (k && !byKey.has(k)) byKey.set(k, n); }
  let cur = pa.firstChild;
  for (const b of [...pb.childNodes]) {
    /* nó com chave repetida ou já usada não vai servir: sai agora (evita mover todos os seguintes) */
    while (cur && morphKey(cur) && byKey.get(morphKey(cur)) !== cur) { const nx = cur.nextSibling; cur.remove(); cur = nx; }
    const k = morphKey(b);
    let a = null;
    if (k) {
      const m = byKey.get(k);
      if (m && m.nodeName === b.nodeName) {
        a = m; byKey.delete(k);
        /* sobras sem chave antes dele (ex.: um espaço em branco que só existe na tela atual) saem, em vez de mover todos os seguintes */
        while (cur && cur !== m && !morphKey(cur)) { const nx = cur.nextSibling; cur.remove(); cur = nx; }
      }
    }
    else if (cur && !morphKey(cur) && cur.nodeType === b.nodeType && cur.nodeName === b.nodeName) a = cur;
    if (!a) { pa.insertBefore(b, cur); continue; }
    if (a === cur) cur = cur.nextSibling; else pa.insertBefore(a, cur);
    patchNode(a, b);
  }
  while (cur) { const nx = cur.nextSibling; cur.remove(); cur = nx; }
}
/* qualquer mudança feita direto na tela de fundo (fora do render) obriga a comparar de novo no próximo desenho */
let shellHtmlLast = null;
const shellMO = new MutationObserver(() => { shellHtmlLast = null; });
/* ===== Anel e foto viram botão: regra única para toda foto de pessoa =====
   Foto de quem tem status ativo que eu posso ver ganha o anel (colorido = não visto, cinza = visto) e o toque abre o status.
   O nome, e a foto sem anel, abrem o perfil. Anônimo nunca tem id na tela, então nunca abre nada. */
async function abreUser(id) {
  if (!id) return;
  /* abre na hora com o esqueleto do perfil; os dados entram quando chegam */
  ui.viewUser = { id, loading: true }; ui.userPosts = null; ui.uTab = 'posts'; openOver('user');
  let u = null;
  try { u = await Store.getUser(id); } catch (e) { toast(e.message); }
  if (!ui.viewUser || ui.viewUser.id !== id || ui.modal !== 'user') return;
  if (!u) { closeModal(); return; }
  ui.viewUser = u; render(); srhSync(u);
  if (u.restricted) return;
  Store.userPosts(id).then((r) => { if (ui.viewUser && ui.viewUser.id === id) { ui.userPosts = r.posts; if (ui.modal === 'user') render(); } }).catch(() => { ui.userPosts = []; });
}
/* abre o status da pessoa; se ele saiu do ar (ou não posso ver), abre o perfil quando "perfil" for true */
async function abreRing(id, perfil) {
  const st = ui.stories;
  if (id === ui.user.id && st && st.mine && st.mine.stories.length) { ui.svOne = null; ui.sv = { g: 0, i: 0 }; showStory(true); return ui.modal ? openOver('story') : openModal('story'); }
  let g = null; try { g = await Store.userStories(id); } catch (e) { if (!perfil) { toast(e.message); return; } }
  if (!g || !g.stories.length) {
    ringX.delete(id); ui.rgSem = ui.rgSem || new Set(); ui.rgSem.add(id); rgDecora(true);
    if (perfil) return abreUser(id);
    toast('Este status já saiu do ar.'); if (ui.viewUser && ui.viewUser.id === id) { ui.viewUser.ring = null; render(); } return;
  }
  if (ui.modal === 'story' && ui.sv) (ui.svVolta = ui.svVolta || []).push({ sv: ui.sv, svOne: ui.svOne, ringG: ui.ringG }); /* status aberto a partir de outro (comentários): fechar volta para ele */
  ui.svOne = g; ui.ringG = { uid: id, g }; const k = g.stories.findIndex((x) => !x.seen); ui.sv = { g: 0, i: k < 0 ? 0 : k };
  showStory(true); return ui.modal ? openOver('story') : openModal('story');
}
const ringX = new Map(); /* anéis que o servidor mandou nas listas (busca, seguidores) */
function ringOf(uid) {
  if (!uid || !ui.user || (ui.rgSem && ui.rgSem.has(uid))) return null;
  if (ui.ringG && ui.ringG.uid === uid) return ui.ringG.g.stories.every((x) => x.seen) ? 'seen' : 'new';
  const st = ui.stories;
  if (st) {
    if (uid === ui.user.id) return st.mine && st.mine.stories.length ? (st.mine.stories.every((x) => x.seen) ? 'seen' : 'new') : null;
    const g = (st.groups || []).find((x) => x.userId === uid && !x.anon);
    if (g) return g.seen || g.stories.every((x) => x.seen) ? 'seen' : 'new';
  }
  return ringX.get(uid) || null;
}
const RG_DONO = '[data-action="view-user"],[data-action="avatar-tap"],[data-action="chat-profile"],[data-action="chat-start"],[data-action="adm-sel"],[data-uid],[role="link"][data-id]';
const RG_BOTAO = '.avbtn,.bav,.nfoto,.nav2,.avofc[data-action]';
function rgNome(dono, av) {
  const l = (dono.dataset.rgl0 !== undefined ? dono.dataset.rgl0 : dono.getAttribute('aria-label')) || '';
  const n = l.replace(/^(Ver status de|Abrir perfil de|Ver perfil de|Ver perfil do|Ampliar foto de)\s+/i, '').trim();
  if (n && n !== l) return n;
  const b = (dono.closest('.chrow,.frow,.srp,.post,.cmt,.aurow,.nrow,.brow') || dono).querySelector('b,.linkname,.fname');
  return b ? b.textContent.trim() : (av.textContent || '').trim();
}
function rgDecora() {
  if (!ui.user || Store.mode !== 'api') return;
  document.querySelectorAll('.avatar, .avofc, span.avring').forEach((av) => {
    if ((av.closest('#stv') && !av.closest('.stcav')) || av.closest('.stbar, .sed-ov, .stedit, .pav, .nb2, [data-action="ring-open"]') || (av.parentElement && av.parentElement.matches('span.avring') && !av.matches('span.avring'))) return;
    const dono = av.closest(RG_DONO); const uid = dono && (dono.dataset.uid || dono.dataset.id);
    const r = uid ? (av.matches('span.avring') ? (ui.rgSem && ui.rgSem.has(uid) ? null : av.classList.contains('seen') ? 'seen' : 'new') : ringOf(uid)) : null;
    const bt0 = av.closest(RG_BOTAO); const alvo = av.matches('span.avring') ? av : (bt0 && bt0 === av.closest(RG_DONO) ? bt0 : av); /* a marca fica no botão da foto, que recebe o toque */
    const antes = alvo.dataset.rg || '', agora = r ? uid : '';
    if (antes === agora && (alvo.dataset.rgs || '') === (r || '')) return;
    if (r) { alvo.dataset.rg = uid; alvo.dataset.rgs = r; alvo.classList.add('st'); alvo.classList.toggle('seen', r === 'seen'); if (alvo !== av) { av.classList.add('st'); av.classList.toggle('seen', r === 'seen'); } }
    else { delete alvo.dataset.rg; delete alvo.dataset.rgs; if (!alvo.matches('span.avring')) { alvo.classList.remove('st', 'seen'); av.classList.remove('st', 'seen'); } }
    /* leitor de tela: "Ver status de [nome]" / "Abrir perfil de [nome]" */
    const bt = av.closest(RG_BOTAO);
    const quem = dono ? rgNome(dono, av) : '';
    if (bt && dono === bt) { if (bt.dataset.rgl0 === undefined) bt.dataset.rgl0 = bt.getAttribute('aria-label') || ''; bt.setAttribute('aria-label', r ? `Ver status de ${quem}` : quem ? `Abrir perfil de ${quem}` : bt.dataset.rgl0); }
    else if (r) { alvo.setAttribute('role', 'button'); alvo.setAttribute('aria-label', `Ver status de ${quem}`); alvo.tabIndex = 0; }
    else if (alvo.getAttribute('aria-label') && alvo.getAttribute('aria-label').startsWith('Ver status de')) { alvo.removeAttribute('role'); alvo.removeAttribute('aria-label'); alvo.removeAttribute('tabindex'); }
  });
}
let rgVez = 0;
/* legenda cortada (celular): mede cada cartão uma vez quando ele entra na tela (nunca na rolagem); só mostra "mais" se o texto passou do corte */
const LEG_CEL = window.matchMedia('(max-width:1023px)');
/* FOTO CARREGANDO (corrigido em 22/12/2026): a foto NUNCA fica escondida esperando evento. O cinza com brilho é só o fundo atrás dela
   (some sozinho em 3 s pelo CSS). Antes, a marca "carregada" era uma classe que o redesenho da tela (patchNode/syncAttrs) apagava,
   e a foto já carregada não dispara "load" de novo: ficava cinza para sempre. Agora só a falha é marcada (data-rtfail), e o redesenho a preserva. */
const fotoFalhou = (t) => { if (t && t.tagName === 'IMG' && t.getAttribute('src')) t.setAttribute('data-rtfail', '1'); };
document.addEventListener('error', (e) => fotoFalhou(e.target), true);
new MutationObserver((ms) => { for (const m of ms) for (const nd of m.addedNodes) { if (nd.nodeType !== 1) continue; const l = nd.tagName === 'IMG' ? [nd] : nd.getElementsByTagName('img'); for (const im of l) if (im.complete && !im.naturalWidth && im.getAttribute('src') && !im.hasAttribute('data-rtfail')) fotoFalhou(im); } }).observe(document.documentElement, { childList: true, subtree: true });
function legMede() {
  if (!LEG_CEL.matches) return;
  document.querySelectorAll('.post .body.leg:not([data-lm])').forEach((b) => {
    if (!b.offsetParent || b.closest('.pvpost')) return;
    b.dataset.lm = '1';
    if (b.scrollHeight > b.clientHeight + 2) { b.dataset.lg = '1'; b.setAttribute('role', 'button'); b.tabIndex = 0; b.setAttribute('aria-expanded', 'false'); }
  });
}
const rgAgenda = () => { if (rgVez) return; rgVez = requestAnimationFrame(() => { rgVez = 0; rgDecora(); legMede(); }); };
new MutationObserver(rgAgenda).observe(document.documentElement, { childList: true, subtree: true });
function render() {
  if (ui.tab !== 'atrasos' || !ui.user) ui.atrVis = null; /* saiu de Atrasos: na próxima visita as etiquetas "Novo" somem */
  if (ui.svOne && ui.modal !== 'story' && !(ui.stk || []).includes('story')) ui.svOne = null;
  if (!ui.user) ui.guard = 0;
  else if (ui.pre > 0 && !ui.modal) { const n = ui.pre; ui.pre = 0; ui.skipPop = 1; history.go(-n); } /* limpa as telas de entrada/cadastro do histórico */
  document.body.classList.toggle('dark-welcome', !ui.user);
  document.body.classList.toggle('noscroll', ui.modal === 'pview' || ui.modal === 'story' || ui.modal === 'snew' || ui.modal === 'notifs' || ui.modal === 'place' || ui.modal === 'council' || ui.modal === 'company' || ui.modal === 'comments' || ui.modal === 'menu' || ui.modal === 'user' || ui.modal === 'zoom' || ui.modal === 'inbox' || ui.modal === 'chat' || ui.modal === 'cmenu');
  if (!ui.user) {
    $app.innerHTML = ui.bootFail ? screenBootFail() : ui.screen === 'signup' ? screenSignup() : ui.screen === 'login' ? screenLogin() : ui.screen === 'forgot' ? screenForgot() : ui.screen === 'reset' ? screenReset() : ui.pubDq ? screenPubDesafio() : ui.pubCurso ? screenPubCurso() : ui.pubCv ? screenPubCv() : ui.pubView ? screenPubPost() : screenWelcome();
    bindSignup();
    return;
  }
  const body = { inicio: screenHome, atrasos: screenDelays, direitos: screenRights, perfil: screenProfile }[ui.tab]();
  let modal = ui.modal === 'quiz' ? modalQuiz() : ui.modal === 'qdesafio' ? modalQd() : ui.modal === 'qzcartao' ? modalQzCartao() : ui.modal === 'qzadm' ? modalQzAdm() : ui.modal === 'atu' ? modalAtu() : ui.modal === 'atupw' ? modalAtuPw() : ui.modal === 'crtr' ? modalCrtr() : ui.modal === 'crtrfix' ? modalCrtrFix() : ui.modal === 'estfix' ? modalEstFix() : ui.modal === 'cortesia' ? modalCortesia() : ui.modal === 'renovar' ? modalRenovar() : ui.modal === 'regpick' ? modalRegPick() : ui.modal === 'regconf' ? modalRegConf() : ui.modal === 'linksview' ? modalLinksView() : ui.modal === 'linksedit' ? modalLinksEdit() : ui.modal === 'linkform' ? modalLinkForm() : ui.modal === 'ofcedit' ? modalOfcEdit() : ui.modal === 'gostos' ? modalGostos() : ui.modal === 'atalho' ? modalAtalho() : ui.modal === 'gostosedit' ? modalGostosEdit() : ui.modal === 'selodet' ? sheet('Selo verde', seloPerfil(ui.user.selo || {})) : ui.modal === 'presconv' ? modalPresConv() : ui.modal === 'pview' ? modalPview() : ui.modal === 'fb' ? modalFeedback() : ui.modal === 'ofcmsg' ? modalOfcMsg() : ui.modal === 'onb' ? modalOnb() : ui.modal === 'delay' ? modalDelay() : ui.modal === 'post' ? modalPost() : ui.modal === 'agd' ? modalAgd() : ui.modal === 'agdedit' ? modalAgdEdit() : ui.modal === 'comms' ? modalComms() : ui.modal === 'agenda' ? modalAgenda() : ui.modal === 'evnew' ? modalEventNew() : ui.modal === 'commnew' ? modalCommNew() : ui.modal === 'comm' ? modalComm() : ui.modal === 'commmem' ? modalCommMembers() : ui.modal === 'commmanage' ? modalCommManage() : ui.modal === 'guide' ? modalGuide() : ui.modal === 'terms' ? sheet('Regras do UniRad', TERMS) : ui.modal === 'delete' ? modalDeleteAccount() : ui.modal === 'senha' ? modalSenha() : ui.modal === 'install' ? modalInstall() : ui.modal === 'user' && ui.viewUser ? modalUser() : ui.modal === 'saved' ? modalSaved() : ui.modal === 'people' ? modalPeople() : ui.modal === 'followers' ? modalFollowers() : ui.modal === 'ulist' ? modalUList() : ui.modal === 'likers' ? modalLikers() : ui.modal === 'blocked' ? modalBlocked() : ui.modal === 'notifs' ? modalNotifs() : ui.modal === 'place' ? modalPlace() : ui.modal === 'company' ? modalCompany() : ui.modal === 'rate' ? modalRate() : ui.modal === 'pick' ? modalPick() : ui.modal === 'news' ? modalNews() : ui.modal === 'council' ? modalCouncil() : ui.modal === 'demands' ? modalDemands() : ui.modal === 'dnew' ? modalDemandNew() : ui.modal === 'link' ? modalLink() : ui.modal === 'stedit' ? modalStEdit() : ui.modal === 'sharepost' ? modalSharePost() : ui.modal === 'retro' ? modalRetro() : ui.modal === 'shareout' ? modalShareOut() : ui.modal === 'story' ? modalStory() : ui.modal === 'pushhelp' ? modalPushHelp() : ui.modal === 'search' ? modalSearch() : ui.modal === 'srhall' ? modalSrhAll() : ui.modal === 'srpost' ? modalSrPost() : ui.modal === 'invite' ? modalInvite() : ui.modal === 'calc' ? modalCalc() : ui.modal === 'cons' ? modalConselhos() : ui.modal === 'admin' ? modalAdmin() : ui.modal === 'snew' ? modalStoryNew() : ui.modal === 'edit' && ui.editPost ? sheet(ui.editPost.type === 'comment' ? 'Editar comentário' : 'Editar publicação', `<form data-form="edit" data-type="${ui.editPost.type}" data-id="${ui.editPost.id}" novalidate><label>Texto<textarea name="text" rows="${ui.editPost.type === 'comment' ? 3 : 6}" maxlength="${ui.editPost.type === 'comment' ? COMENTARIO_MAX : 800}" required>${esc(ui.editPost.text)}</textarea></label>${ui.editPost.type === 'comment' ? '' : '<p class="muted small">Só o texto pode ser editado. Foto e enquete continuam como estão.</p>'}<div class="error" id="formError" role="alert"></div><div class="row gap8"><button type="button" class="btn out" data-action="close-modal">Cancelar</button><button class="btn" type="submit">Salvar</button></div></form>`) : ui.modal === 'comments' ? (ui.cpin && ui.pview && ui.pview.post && ui.pview.post.id === ui.cpost ? modalPview(true) : '') + modalComments() : ui.modal === 'editprofile' ? modalEditProfile() : ui.modal === 'menu' && ui.menu ? menuSheet() : ui.modal === 'shareto' && ui.shareTo ? modalShareTo() : ui.modal === 'inbox' ? modalInbox() : ui.modal === 'chat' && ui.chat && ui.chat.cur ? modalChat() : ui.modal === 'cmenu' && ui.chat && ui.chat.cur ? modalChat() + cmenuSheet() : ui.modal === 'rowmenu' && ui.chat && ui.chat.rowMenu ? modalInbox() + rowMenuSheet() : ui.modal === 'zoom' ? `<div class="overlay zoom" data-action="close-modal"><img src="${esc(ui.zoomSrc)}" alt="Foto ampliada">${ui.zoomUid ? `<button class="zprof" data-action="zoom-profile" data-id="${ui.zoomUid}">Ver perfil</button>` : ''}<button class="zclose" data-action="close-modal" aria-label="Fechar">${ic('x', 26)}</button></div>` : '';
  if (twoCol()) modal = chat2Html();
  if (ui.modal === 'zoom' && wide()) modal = zoom2Html();
  if (!modal && MODAIS_EXTRA[ui.modal]) modal = MODAIS_EXTRA[ui.modal](); /* janelas novas se registram em MODAIS_EXTRA */
  setAtuar(atuOn()); document.body.classList.toggle('atu', atuOn());
  document.body.classList.toggle('est', !!(ui.user && ui.user.student));
  const bodyA = atuOn() ? body.replace(/^(\s*<main[^>]*>)/, (m) => m + atuBar('d')) : body; /* no computador a faixa fica no topo da coluna central */
  const shellHtml = `<div class="shell">${nav()}<div class="col">${header()}${atuBar('m')}${bodyA}${ui.tab === 'inicio' && wide2() ? rightCol() : ''}</div></div>`;
  const shell = $app.firstElementChild;
  if (shell && shell.classList.contains('shell')) {
    /* a tela de fundo (menu, feed...) só troca o que mudou; as janelas abertas são refeitas como antes.
       Se nada nela mudou desde o último desenho (nem por fora, ex.: um cartão trocado direto), não mexe em nada. */
    if (shellMO.takeRecords().length) shellHtmlLast = null;
    if (shellHtml !== shellHtmlLast) {
      const t = document.createElement('template'); t.innerHTML = shellHtml;
      patchNode(shell, t.content.firstElementChild);
      shellMO.takeRecords();
    }
    while (shell.nextSibling) shell.nextSibling.remove();
    if (modal) shell.insertAdjacentHTML('afterend', modal);
  } else {
    $app.innerHTML = shellHtml + modal;
    shellMO.disconnect(); const sh = $app.firstElementChild; if (sh) shellMO.observe(sh, { childList: true, subtree: true, attributes: true, characterData: true });
  }
  shellHtmlLast = shellHtml;
  if (ui.modal && ui.modal !== ui.prevModal) { const ov = $app.querySelector('.overlay:not(.zoom):not(.stv)'); if (ov) ov.classList.add('enter'); }
  ui.prevModal = ui.modal;
  if (ui.modal !== 'snew') stopCam();
  bindModal();
  gBioMede();
  verPinta();
  presAgenda();
  chatAfterRender();
  setupMore();
  setupArrows();
}

/* Carrega os dados da tela atual no servidor e redesenha. */
async function refresh({ quiet = false } = {}) {
  if (ui.modal === 'comm' && ui.commId) loadComm(true);
  if (!ui.user) return;
  const seq = ++ui.seq;
  if (!quiet) { ui.stats = null; if (ui.tab === 'inicio') { ui.posts = null; hideFresh(); } render(); }
  if (!quiet && ui.tab === 'inicio' && ui.side) loadSide(true);
  const scope = scopeOf(ui.view);
  try {
    if (ui.tab === 'inicio') {
      const posts = await Store.posts({ scope, cat: ui.cat });
      if (seq !== ui.seq) return;
      ui.posts = ui.cat === 'concursos' ? ccOrdem(posts.posts) : posts.posts; ui.more = posts.more; ui.moreFail = false; ui.homeK = homeKey();
      if (!quiet || !ui.stories) loadStories();
      if (!ui.sugg) loadSugg();
      if (ui.trend === undefined) loadTrend();
    } else if (ui.tab === 'atrasos') {
      const [stats, pl, co, nv] = await Promise.all([Store.stats(scope), Store.places(scope).catch(() => ({ places: [] })), Store.companies().catch(() => ({ companies: [] })), Store.mode === 'api' ? Store.atrNovidades().catch(() => null) : null]);
      if (seq !== ui.seq) return;
      ui.stats = stats; ui.muralSim = !!(stats.delays && stats.delays.min); ui.places = pl.places; ui.companies = co.companies;
      if (Store.mode === 'api') atrAbrir(nv);
    } else if (ui.tab === 'perfil') {
      if (Store.mode === 'api') { try { const u = await Store.init(); if (seq !== ui.seq) return; if (u && ui.user) Object.assign(ui.user, u); } catch { /* ignorado */ } }
      ui.myPosts = null; ui.mySaved = null; render(); return;
    } else if (ui.tab === 'direitos') {
      render(); nrLoad();
      if (Store.mode === 'api') { try { const [u, cn, ce] = await Promise.all([Store.union(), Store.councils().catch(() => ({ councils: [] })), Store.crelEstado().catch(() => ({ on: false }))]); ui.union = u; ui.councils = cn.councils; ui.crelOn = !!ce.on; if (ui.tab === 'direitos') render(); } catch { /* ignorado */ } }
      return;
    } else { return render(); }
  } catch (e) {
    if (seq !== ui.seq) return;
    if (/Entre para continuar/.test(e.message)) { ui.user = null; ui.screen = 'login'; return render(); }
    ui.stats = ui.stats || { members: 0, national: 0, delays: { total: 0, avgDays: 0, top: [] } };
    ui.posts = ui.posts || [];
    toast(e.offline ? 'Sem internet. Conecte para ver as publicações.' : e.message);
    render(); openPendingUser(); openPendingPost(); openPendingGo();
    return false; /* puxar para atualizar: não mostra "Atualizado" */
  }
  render();
  openPendingUser();
  openPendingPost();
  openPendingGo();
  return true;
}
/* link de publicação compartilhado (?post=ID): abre a publicação depois de entrar */
function openPendingPost() { const id = ui.pendingPost; if (!id || !ui.user) return; ui.pendingPost = null; openPost(id); }

/* link de perfil compartilhado: abre o perfil depois de entrar */
/* notificação antiga de "aviso fixo" (o texto já está na própria notificação): volta ao topo do Início */
async function goAviso() {
  if (ui.modal) { closeModal(); await new Promise((r) => setTimeout(r, 250)); } /* fechar a lista usa o "voltar" do navegador, que devolve a rolagem antiga: espera e só depois sobe */
  if (ui.tab !== 'inicio') { const t = document.querySelector('[data-action="tab"][data-t="inicio"]'); if (t) t.click(); await new Promise((r) => setTimeout(r, 400)); }
  window.scrollTo(0, 0);
}
/* destino vindo de uma notificação (?go=chat:ID | user:ID | avisos | aviso | post:ID | post:ID:ID_DO_COMENTÁRIO) */
async function openGo(go) {
  if (!go || !ui.user) return;
  const [k, id, cid] = String(go).split(':');
  if (k === 'chat' && /^[0-9a-f-]{8,40}$/.test(id || '')) { await openChat(id); return; }
  if (k === 'conselho' && /^(conter|crtr-\d{1,2})$/.test(id || '')) return openCrel(id);
  if (k === 'user' && /^[0-9a-f-]{36}$/.test(id || '')) { ui.pendingUser = id; return openPendingUser(); }
  if (k === 'quiz') return quizAbrir();
  if (k === 'desafio' && QD_RE.test(id || '')) { ui.pubDq = null; return qdAbrir(id); }
  if (k === 'avisos') { const b = document.querySelector('[data-action=open-notifs]'); if (b) b.click(); }
  if (k === 'aviso') return goAviso();
  if (k === 'cursos') return abreVitrine();
  if (k === 'meuscursos') { ui.cuMeus = null; ui.cuDel = null; openModal('meuscursos'); return cuMeusCarrega(); }
  if (k === 'loja' && /^[a-z0-9-]{1,80}$/.test(id || '')) return abreLoja(id);
  if (k === 'curso' && /^[a-z0-9-]{1,80}$/.test(id || '')) { ui.pubCurso = null; return abreCurso(id); }
  if (k === 'cv' && /^[a-z0-9-]{1,60}$/.test(id || '')) { ui.pubCv = null; return abreCv(id); }
  if (k === 'nota' && /^(conter|crtr-\d{1,2})$/.test(id || '')) {
    /* nota do conselho: o CRTR de outra região não aparece para quem é de outra; mostra a nota do seu */
    if (!ui.councils) { try { ui.councils = (await Store.councils()).councils; } catch { return; } }
    let c = ui.councils.find((x) => x.id === id); if (!c) { c = ui.councils.find((x) => x.id !== 'conter'); if (c) toast('Este link é do CRTR de outra região. Esta é a nota do seu.'); }
    if (!c) return; ui.councilSel = c.id; return openOver('council');
  }
  if (k === 'mural') { ui.asub = 'mural'; if (ui.tab !== 'atrasos') { const b = document.querySelector('[data-action=tab][data-t=atrasos]'); if (b) b.click(); } else render(); return; }
  if (k === 'local' && /^[0-9a-f-]{36}$/.test(id || '')) return openPlace(id, 'atrasos');
  if (k === 'empresa' && /^[0-9a-f-]{36}$/.test(id || '')) { ui.company = null; openOver('company'); ui.company = await Store.company(id, ''); if (ui.modal === 'company') render(); return; }
  if (k === 'post' && /^[0-9a-f-]{36}$/.test(id || '')) { if (/^[0-9a-f-]{36}$/.test(cid || '')) ui.pvGoto = { cid }; return openPost(id); }
}
function openPendingGo() { const g = ui.pendingGo; if (!g || !ui.user) return; ui.pendingGo = null; openGo(g); }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.go) openGo(e.data.go); });
async function openPendingUser() {
  const id = ui.pendingUser; if (!id || !ui.user) return;
  ui.pendingUser = null;
  try {
    const u = await Store.getUser(id); if (!u) return;
    ui.viewUser = u; ui.userPosts = null; ui.uTab = 'posts'; openOver('user');
    if (u.restricted) return;
    Store.userPosts(id).then((r) => { if (ui.viewUser && ui.viewUser.id === id) { ui.userPosts = r.posts; if (ui.modal === 'user') render(); } }).catch(() => { ui.userPosts = []; });
  } catch { toast('Não foi possível abrir esse perfil.'); }
}
const profileLink = (id) => `${SITE}/p/${id}`;
async function shareProfile(id, name, mine) {
  if (Store.mode === 'api') {
    return openShareTo({ kind: 'profile', id, name, mine: !!mine });
  }
  return shareProfileExternal(id, name, mine);
}
async function openShareTo(o) {
  {
    ui.shareTo = { ...o, people: null, q: '' }; openOver('shareto');
    if (o.kind === 'quiz' && o.desafio) { try { ui.shareTo.people = (await Store.qdColegas()).people; } catch { ui.shareTo.people = []; } if (ui.modal === 'shareto') { const b = document.getElementById('sharelist'); if (b) b.innerHTML = shareToList(); } return; }
    try { const r = await Store.chatPeople(); ui.shareTo.people = r.people.filter((p) => p.id !== o.id || o.kind === 'post' || o.kind === 'story'); } catch { ui.shareTo.people = []; }
    if (ui.modal === 'shareto') { const b = document.getElementById('sharelist'); if (b) b.innerHTML = shareToList(); }
  }
}
function shareToList() {
  const p = ui.shareTo && ui.shareTo.people;
  if (!p) return loadingBox;
  if (ui.shareTo.desafio) {
    /* lista do desafio: busca enquanto digita; primeiro quem eu sigo e com quem conversei, depois o resto */
    const nq = qdDobra((ui.shareTo.q || '').trim());
    const f = nq ? p.filter((x) => qdDobra(x.name).includes(nq)) : p;
    if (!f.length) return `<p class="muted small center pad8">${nq ? 'Ninguém com esse nome.' : 'Nenhum colega para desafiar ainda.'}</p>`;
    const row = (x) => `<button class="chrow" data-action="shareto-send" data-id="${x.id}">${avatar(x.name, x.avatar, '')}<span class="chtx"><b>${esc(x.name)}${selo(x)}</b></span><span class="chmeta">${ic('send', 18)}</span></button>`;
    const perto = f.filter((x) => x.perto), resto = f.filter((x) => !x.perto);
    return (perto.length ? `<h4 class="qdgrp">Quem você segue e conversa</h4>${perto.map(row).join('')}` : '') + (resto.length ? `<h4 class="qdgrp">Outros colegas</h4>${resto.map(row).join('')}` : '');
  }
  if (!p.length) return '<p class="muted small center pad8">Você ainda não tem colegas para conversar. Siga alguém e peça que sigam você de volta.</p>';
  return p.map((x) => `<button class="chrow" data-action="shareto-send" data-id="${x.id}">${avatar(x.name, x.avatar, '')}<span class="chtx"><b>${esc(x.name)}${selo(x)}</b></span><span class="chmeta">${ic('send', 18)}</span></button>`).join('');
}
function modalShareTo() {
  const sh = ui.shareTo;
  const post = sh.kind === 'post', story = sh.kind === 'story', curso = sh.kind === 'curso', quiz = sh.kind === 'quiz';
  if (quiz && sh.desafio) return sheet('Desafiar um colega', `<button type="button" class="btn full qdporlink" data-action="qd-porlink">🔗 Mandar por link</button>
    <div class="qdbusca">${ic('search', 18)}<input id="qdBusca" type="search" placeholder="Buscar colega" aria-label="Buscar colega" autocomplete="off" enterkeyhint="search" value="${esc(sh.q || '')}"></div>
    <div class="chlist" id="sharelist">${shareToList()}</div>`);
  return sheet(quiz ? 'Desafiar um colega' : story ? 'Enviar status' : post ? 'Enviar publicação' : curso ? 'Enviar curso' : 'Enviar perfil', `<p class="muted small" style="margin:0 2px 8px">${quiz ? 'Mandar o desafio do quiz no chat para:' : story ? 'Mandar este status no chat para:' : post ? 'Mandar esta publicação no chat para:' : curso ? 'Mandar este curso no chat para:' : `Mandar o perfil de ${esc(sh.name)} no chat para:`}</p><div class="chlist" id="sharelist">${shareToList()}</div>${post || story || curso || quiz ? '' : `<button class="btn out full" data-action="shareto-other" style="margin-top:10px">${ic('share', 16)} Outros apps / copiar link</button>`}`);
}
async function shareProfileExternal(id, name, mine) {
  const url = profileLink(id);
  const data = { title: `${name} no UniRad`, text: mine ? 'Meu perfil no UniRad, a rede da radiologia:' : `${name} no UniRad, a rede da radiologia:`, url };
  if (navigator.share) { try { await navigator.share(data); } catch { /* cancelado */ } return; }
  try { await navigator.clipboard.writeText(url); toast('Link do perfil copiado.'); } catch { toast(url); }
}

function toast(msg, soft, ms, ok) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  if (ok) t.innerHTML = ICK + esc(msg); else t.textContent = msg; t.className = soft ? 'soft' : ''; void t.offsetWidth; t.className = soft ? 'show soft' : 'show';
  clearTimeout(toast.h); toast.h = setTimeout(() => { t.className = soft ? 'soft' : ''; }, ms || (soft ? 2500 : 3500));
}

function bindSignup() {
  const s = document.getElementById('regionSearch');
  if (s) s.addEventListener('input', (e) => { ui.regionQuery = e.target.value; document.getElementById('reglist').innerHTML = regionListHtml(); });
  const c = document.getElementById('crtrIn'), r = document.getElementById('roleSel'), l = document.getElementById('crtrLetter');
  if (c && r && l) {
    const sync = () => { c.value = c.value.replace(/\D/g, '').slice(0, 6); const n = Math.max(5, c.value.length); c.style.width = `calc(${n}ch + ${n * 2}px + 6px)`; l.textContent = r.value.startsWith('Tecnólogo') ? 'N' : 'T'; };
    c.addEventListener('input', sync); r.addEventListener('change', sync); sync();
  }
}
/* fotos: reduz e re-codifica no celular (isso remove dados EXIF) */
const NOT_PHOTO = 'Esse arquivo não é uma foto. Vídeo ainda não é aceito.';
async function processImage(file, max, q) {
  if (file && file.type && !/^image\//.test(file.type)) throw new Error(NOT_PHOTO); /* vídeo, PDF etc.: antes saía um aviso em branco */
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(NOT_PHOTO)); i.src = URL.createObjectURL(file); }); }
  const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight;
  let scale = Math.min(1, max / Math.max(w0, h0));
  for (let round = 0; round < 3; round++) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * scale)); c.height = Math.max(1, Math.round(h0 * scale));
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
    for (let qq = q; qq >= 0.5; qq -= 0.1) {
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', qq));
      if (blob && blob.size <= 1400000) { blob._w = c.width; blob._h = c.height; return blob; }
    }
    scale *= 0.75;
  }
  throw new Error('Não consegui reduzir essa foto. Tente outra.');
}
function showPhotoPrev() {
  const img = document.getElementById('photoImg');
  if (!img || !ui.photoBlob) return;
  img.src = URL.createObjectURL(ui.photoBlob);
  document.getElementById('photoPrev').hidden = false; document.getElementById('photoBtn').hidden = true;
}
/* Deslizar para baixo em qualquer ponto fecha (padrão do app). ignore = seletor de onde não vale. */
function bindSwipeDown(el, onClose, ignore = 'input, select') {
  if (!el || el.dataset.swd) return; el.dataset.swd = '1';
  let y0 = null, x0 = 0, active = false;
  el.addEventListener('touchstart', (e) => { const ta = e.target.closest('textarea'); if (e.touches.length !== 1 || e.target.closest(ignore) || (ta && ta.scrollHeight > ta.clientHeight + 2)) { y0 = null; return; } y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; active = false; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return; const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
    if (!active) { if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) { y0 = null; return; } if (dy > 10) active = true; else return; }
    e.preventDefault(); el.style.transition = 'none'; el.style.transform = `translateY(${Math.max(0, dy)}px)`; el.style.opacity = String(Math.max(0.4, 1 - dy / 500));
  }, { passive: false });
  const end = (e) => {
    if (!active) { y0 = null; return; }
    const dy = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : y0) - y0; y0 = null; active = false;
    el.style.transition = 'transform .2s, opacity .2s';
    if (dy > 100) { el.style.transform = 'translateY(100%)'; el.style.opacity = '0'; setTimeout(onClose, 150); } else { el.style.transform = ''; el.style.opacity = ''; }
  };
  el.addEventListener('touchend', end); el.addEventListener('touchcancel', () => { y0 = null; active = false; el.style.transform = ''; el.style.opacity = ''; });
}
function bindSheetDrag(sid, scrollId, fecha = closeModal) {
  const s = document.getElementById(sid); if (!s) return;
  const sc = scrollId ? document.getElementById(scrollId) : s;
  let y0 = null, dy = 0, active = false;
  s.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || e.target.closest('.cform, .mlist, input, textarea, select')) { y0 = null; return; }
    y0 = e.touches[0].clientY; dy = 0; active = false; s.style.transition = 'none';
  }, { passive: true });
  s.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const d = e.touches[0].clientY - y0;
    if (!active) {
      const scrolled = sc && sc.contains(e.target) && sc.scrollTop > 0;
      if (d > 8 && !scrolled) active = true;
      else if (d < -8 || scrolled) { y0 = null; return; }
      else return;
    }
    dy = d; e.preventDefault(); s.style.transform = `translateY(${Math.max(0, d)}px)`;
  }, { passive: false });
  const end = () => {
    if (!active) { y0 = null; return; }
    const d = dy; y0 = null; active = false; s.style.transition = 'transform .2s';
    if (d > 90) { s.style.transform = 'translateY(100%)'; setTimeout(fecha, 150); } else s.style.transform = '';
  };
  s.addEventListener('touchend', end); s.addEventListener('touchcancel', end);
}
function fitSheet() {
  const ov = document.getElementById('cov'), s = document.getElementById('csheet'), v = window.visualViewport;
  if (!ov || !v) return;
  if (v.height < window.innerHeight - 60) {
    /* navegador que não encolhe a página com o teclado: ajusta na mão */
    ov.style.top = v.offsetTop + 'px'; ov.style.height = v.height + 'px'; ov.style.bottom = 'auto';
    if (s) s.style.height = Math.round(v.height - 6) + 'px';
  } else {
    ov.style.top = ''; ov.style.height = ''; ov.style.bottom = '';
    if (s) s.style.height = window.innerHeight < window.screen.height * 0.7 ? 'calc(100% - 6px)' : '';
  }
}
if (window.visualViewport) { window.visualViewport.addEventListener('resize', fitSheet); window.visualViewport.addEventListener('scroll', fitSheet); }
function bindModal() {
  if (ui.modal === 'crtr' || (ui.modal === 'crtrfix' && ui.crtrFix)) bindSignup(); /* mesma busca de região e mesma letra automática do cadastro */
  if (ui.modal === 'story') bindStory();
  if (ui.modal === 'snew') bindSn();
  if (ui.modal === 'stedit') { bindStEdit(); bindDraw(); bindFig(); stCntTick(); { const pl = document.getElementById('sedPalco'); if (pl) stOrdem(pl); } }
  if (ui.modal === 'cursonew') bindCursoNovo();
  if (ui.modal === 'post' && ui.postForm) setTimeout(() => { const f = ui.postForm, nf = document.querySelector('form[data-form="post"]'); ui.postForm = null; if (!f || !nf || ui.modal !== 'post') return; if (nf !== f) nf.replaceWith(f); if (ui.vendaPub) { ui.vendaPub = false; f.requestSubmit(); } }, 0);
  if (ui.modal === 'zoom') bindSwipeDown($app.querySelector('.overlay.zoom'), closeModal);
  bindSheetDrag('msheet'); bindSheetDrag('csheet', 'clist'); bindSheetDrag('gsheet'); fitSheet();
  const pin = document.getElementById('photoIn');
  if (pin) {
    pin.addEventListener('change', async () => {
      const f = pin.files && pin.files[0]; if (!f) return;
      try { ui.photoBlob = await processImage(f, 1600, 0.85); showPhotoPrev(); } catch (e) { toast(e.message); }
      pin.value = '';
    });
    showPhotoPrev();
  }
  const oc = document.getElementById('ofcChk');
  if (oc) { const sync = () => { const ab = document.getElementById('anonBox'), a2 = document.getElementById('anonChk'); if (ab) ab.hidden = oc.checked; if (oc.checked && a2) a2.checked = false; }; oc.addEventListener('change', sync); if (oc.checked) sync(); }
  const gc = document.getElementById('agdChk');
  if (gc) { const sync = () => { document.getElementById('agdExtra').hidden = !gc.checked; const go = document.getElementById('postGo'); if (go) go.textContent = gc.checked ? 'Agendar' : 'Publicar'; }; gc.addEventListener('change', sync); sync(); }
  if (oc && gc) { const sy = () => { const bx = document.getElementById('agdBox'); if (bx) bx.hidden = oc.checked; if (oc.checked && gc.checked) { gc.checked = false; gc.dispatchEvent(new Event('change')); } }; oc.addEventListener('change', sy); sy(); }
  const ac = document.getElementById('anonChk');
  if (ac) {
    const hint = () => { if (document.getElementById('catSel') && document.getElementById('catSel').value === 'aviso') { ac.checked = false; ac.disabled = true; document.getElementById('anonHint').textContent = 'Avisos sempre mostram seu nome.'; return; } ac.disabled = false; document.getElementById('anonHint').textContent = ac.checked ? `Aparece como "${ui.user.student ? 'Estudante' : 'Profissional'} anônimo". Os colegas não saberão que foi você.` : `Aparece com seu nome: ${ui.user.name}`; };
    ac.addEventListener('change', hint); hint();
  }
  ccContadores(); ccSugestao();
  const c = document.getElementById('catSel');
  if (c) c.addEventListener('change', () => {
    document.getElementById('vagaExtra').hidden = c.value !== 'vagas';
    const ce = document.getElementById('concExtra'); if (ce) ce.hidden = c.value !== 'concursos';
    document.getElementById('pollExtra').hidden = c.value !== 'enquete';
    document.getElementById('textLabel').textContent = c.value === 'enquete' ? 'Pergunta' : 'Texto';
    if (ac) ac.dispatchEvent(new Event('change'));
  });
}
const err = (m) => { const e = document.getElementById('formError'); if (e) e.textContent = m; };
const busy = (f, on) => { const b = f.querySelector('button[type=submit]'); if (b) { b.disabled = on; b.style.opacity = on ? '.6' : ''; } };

/* ---------- eventos ---------- */
document.addEventListener('click', async (ev) => {
  /* foto com anel (status ativo): abre o status; o nome e a foto sem anel seguem abrindo o perfil */
  const rgEl = ui.user && Store.mode === 'api' && ev.target.closest && ev.target.closest('[data-rg]');
  if (rgEl && !ringLong.fired && (!ev.target.closest('#stv') || ev.target.closest('.stcav'))) { ev.preventDefault(); ev.stopPropagation(); return abreRing(rgEl.dataset.rg, true); }
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (el.dataset.fig && ui.stX === 'fig') ui.stX = null; /* opção da folha de Figurinhas: fecha a folha e abre a opção */
  try {
    /* modo UniRad: seguir, repostar e as ações pessoais (Atrasos, Direitos, Comunidades, avaliar, Agenda) pedem para sair do modo; ler continua liberado */
    if (atuOn() && ATU_FOLLOW.has(a)) { toast(a === 'ofc-follow' ? 'Esta é a própria conta UniRad.' : 'Saia do modo UniRad para mexer na sua lista pessoal.'); return; }
    if (atuOn() && ATU_PESSOAL.has(a)) { toast('Saia do modo UniRad para fazer isso.'); return; }
    if (ui.user && ui.user.student && EST_NAO[a]) { toast(`${EST_NAO[a]}: ${CRTR_ONLY}.`); return; }
    if (a.startsWith('pg-') && (await pagAcao(a, el))) return; /* compra por Pix manual */
    if (a.startsWith('cv-') && a !== 'cv-rate' && (await cvAcao(a, el))) return; /* currículo digital (Plus) */
    if (a.startsWith('cc-') && ccAcao(a, el)) return;
    if (a === 'vp-cursos' || a === 'vp-publicar') return vendaPubAcao(a); /* janela de link de venda ao publicar */
    if ((a.startsWith('cu-') || a.startsWith('adm-cu-')) && ((await cursoAcao(a, el)) || (await cursoAcao2(a, el)))) return; /* aba Cursos e Meus cursos; painel: aba Cursos */
    if (a === 'close-modal') {
      if (ev.target.closest('[data-stop]') && !ev.target.closest('button[data-action="close-modal"]')) return;
      if (!ui.user) { closeRootModal(); return; }
      return closeModal();
    }
    if (a === 'zoom-profile') { const id = el.dataset.id; ui.zoomUid = null; ui.stk = ui.stk || []; const u = await Store.getUser(id); if (!u) return; ui.viewUser = u; ui.userPosts = null; ui.uTab = 'posts'; ui.modal = 'user'; render(); if (u.restricted) return; Store.userPosts(id).then((r) => { if (ui.viewUser && ui.viewUser.id === id) { ui.userPosts = r.posts; if (ui.modal === 'user') render(); } }).catch(() => { ui.userPosts = []; }); return; }
    if (a === 'open-guide') { return ui.modal ? openOver('guide') : openModal('guide'); }
    if (a === 'show-terms') { ev.preventDefault(); if (!ui.user) { openRootModal(sheet('Regras do UniRad', TERMS)); return; } return openModal('terms'); }
    if (a === 'ring-open') {
      if (ringLong.fired) { ringLong.fired = false; return; } /* foi toque longo: já ampliou */
      return abreRing(el.dataset.id);
    }
    if (a === 'u-posts') { const h = document.getElementById('upostsec') || document.getElementById('mypostsec'); if (h) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (a === 'likers') { ui.lk = { id: el.dataset.id, q: '', people: null, more: false, next: null, total: 0, rx: {} }; if (ui.modal) openOver('likers'); else openModal('likers'); lkWatch(); return loadLikers(); }
    if (a === 'lk-msg') { const x = ((ui.lk && ui.lk.people) || []).find((y) => y.id === el.dataset.id); if (!x) return; try { const r = await Store.chatWith(x.id); return openChat(r.id, { id: x.id, name: x.name, avatar: x.avatar || '', verified: !!x.verified, verde: x.verde || '' }); } catch (e) { return toast(e.message); } }
    if (a === 'u-list') {
      const id = el.dataset.id, t = el.dataset.t === 'following' ? 'following' : 'followers';
      ui.ulist = { id, t, name: ui.viewUser && ui.viewUser.id === id ? ui.viewUser.name : '', people: null }; openOver('ulist');
      try { const r = await Store.userList(id, t); if (ui.ulist && ui.ulist.id === id && ui.ulist.t === t) ui.ulist.people = r.people || []; } catch (e) { if (ui.ulist) ui.ulist.err = e.message; }
      if (ui.modal === 'ulist') render(); return;
    }
    if (a === 'view-user' && (ui.modal === 'search' || ui.modal === 'srhall') && ui.sr && el.classList.contains('srp')) {
      const u = ((ui.sr.res && ui.sr.res.people) || []).find((x) => x.id === el.dataset.id) || srhList().find((x) => x.k !== 't' && x.id === el.dataset.id);
      if (u) srhAdd({ k: 'p', id: u.id, name: u.name, avatar: u.avatar || '', verified: !!u.verified, ...(u.verde ? { verde: u.verde } : {}), ...(u.official ? { official: true } : {}), role: u.role || '', region: u.region || 0 });
    }
    if (a === 'view-user' || a === 'avatar-tap') return abreUser(el.dataset.id);
    if (a === 'leg-mais') { /* legenda cortada: um toque em qualquer parte do texto (ou em "mais"/"menos") abre ou fecha ali mesmo, sem abrir o post */
      const b = el.closest('.body'), m = b && b.querySelector('.legmais');
      if (!b || !m || b.closest('.pvpost') || !LEG_CEL.matches || !(b.dataset.lg || b.classList.contains('aberta'))) return;
      if (ev.target.closest && ev.target.closest('a')) return; /* link abre o que abre */
      if (el === b && String(window.getSelection ? window.getSelection() : '').trim()) return; /* soltou depois de selecionar texto */
      const ab = !b.classList.contains('aberta');
      b.classList.toggle('aberta', ab); b.setAttribute('aria-expanded', String(ab));
      m.textContent = ab ? 'menos' : 'mais'; m.setAttribute('aria-expanded', String(ab)); m.setAttribute('aria-label', ab ? 'Ver menos' : 'Ver mais'); return;
    }
    if (a === 'avatar-tap') { ui.zoomSrc = el.dataset.src; ui.zoomUid = el.dataset.id; return openOver('zoom'); }
    if (a === 'sg-hide') { const h = sgHidden(); h.push(el.dataset.id); try { localStorage.setItem(SG_KEY, JSON.stringify(h.slice(-200))); } catch { /* ignorado */ } return render(); }
    if (a === 'open-people') { ui.ppl = null; openOver('people'); try { const r = await Store.people(0); ui.ppl = { list: r.people, more: r.more }; } catch (e) { toast(e.message); } if (ui.modal === 'people') render(); return; }
    if (a === 'ppl-more') { const d = ui.ppl; if (!d) return; try { const r = await Store.people(d.list.length); d.list = d.list.concat(r.people); d.more = r.more; } catch (e) { toast(e.message); } return render(); }
    if (a === 'ppl-follow') {
      const p = ((ui.ppl || {}).list || []).find((x) => x.id === el.dataset.id); if (!p) return;
      const prev = p.state; p.state = prev !== 'none' ? 'none' : 'ok'; render();
      try { await Store.follow(p.id); if (p.state === 'ok') maybeAskPush(); } catch (e) { p.state = prev; render(); toast(e.message); }
      return;
    }
    if (a === 'sg-follow') {
      const id = el.dataset.id, p = (ui.sugg || []).find((x) => x.id === id); if (!p) return;
      ui.sugg = ui.sugg.filter((x) => x.id !== id); render();
      try { await Store.follow(id); toast(`Você começou a seguir ${p.name.split(' ')[0]}.`); maybeAskPush(); } catch (e) { ui.sugg.unshift(p); render(); toast(e.message); }
      return;
    }
    /* aprovar ou recusar o pedido direto no aviso; a tela Pedidos (Perfil › Seguidores e seguindo) usa o mesmo pedido ao servidor */
    if (a === 'n-req') {
      const n = ui.notifs && (ui.notifs.items || []).find((x) => x.id === el.dataset.nid); if (!n || !n.who || n.req !== 'pending' || n.reqBusy) return;
      const v = el.dataset.v === 'approve' ? 'approve' : 'decline';
      n.reqBusy = true; el.closest('.nreqb').querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try { await Store.answerRequest(n.who.id, v); n.req = v === 'approve' ? 'ok' : 'none'; if (ui.user.pending) ui.user.pending--; if (ui.fol) ui.fol = null; }
      catch (e) { toast(e.message); }
      n.reqBusy = false; if (ui.modal === 'notifs') render(); return;
    }
    if (a === 'n-follow') {
      const n = ui.notifs && (ui.notifs.items || []).find((x) => x.id === el.dataset.nid); if (!n) return;
      const prev = n.following || null, set = (v) => { for (const x of ui.notifs.items) if (x.who && x.who.id === el.dataset.id) x.following = v; render(); };
      /* "Seguindo" (ou "Solicitado"): pergunta antes de deixar de seguir */
      if (prev && !confirm(prev === 'pending' ? `Cancelar o pedido para seguir ${n.who.name}?` : `Deixar de seguir ${n.who.name}?`)) return;
      set(prev ? null : 'ok');
      try {
        let r = await Store.follow(el.dataset.id);
        /* "Seguir de volta" nunca deixa de seguir: se já seguia (tela antiga), segue de novo */
        if (!prev && r && r.state === 'none') r = await Store.follow(el.dataset.id);
        set(r && r.state ? (r.state === 'none' ? null : r.state) : prev ? null : 'ok');
      } catch (e) { set(prev); toast(e.message); }
      return;
    }
    if (a === 'follow') {
      const u = ui.viewUser; if (!u || u.id !== el.dataset.id) return;
      const prev = { state: u.state, followers: u.followers };
      const next = u.state !== 'none' ? 'none' : u.private ? 'pending' : 'ok';
      if (prev.state === 'ok') u.followers -= 1; if (next === 'ok') u.followers += 1;
      u.state = next; render();
      try { await Store.follow(u.id); maybeAskPush(); } catch (e) { u.state = prev.state; u.followers = prev.followers; render(); toast(e.message); return; }
      srhSync(u);
      if (u.official && ui.user) ui.user.ofc = next === 'ok';
      if (ui.tab === 'inicio' && ui.view === 'seguindo') refresh({ quiet: true });
      return;
    }
    if (a === 'notif-bell') { if (ui.pushOn) { toast('Os avisos no celular já estão ativados.'); return; } await enablePush(); return; }
    if (a === 'quick-theme') { const cur = getTheme(), next = cur === 'claro' ? 'escuro' : cur === 'escuro' ? 'auto' : 'claro'; try { localStorage.setItem(THEME_KEY, next); } catch { /* ignorado */ } applyTheme(); render(); toast('Aparência: ' + ({ claro: 'Claro', escuro: 'Escuro', auto: 'Automático' })[next]); return; }
    if (a === 'theme') { try { localStorage.setItem(THEME_KEY, el.dataset.v); } catch { /* ignorado */ } applyTheme(); return render(); }
    if (a === 'asort') { ui.asort = el.dataset.v; return render(); }
    if (a === 'atab') { ui.atab = el.dataset.v; return render(); }
    if (a === 'asub') { ui.asub = el.dataset.v; return render(); }
    if (a === 'pick-place') { ui.rt = { placeId: null, pname: '', kind: 'hospital', employer: 'company', cname: '', companyId: null, vinculo: null }; openModal('pick'); return; }
    if (a === 'pick-kind') { const inp = document.getElementById('pickName'); if (inp) ui.rt.pname = inp.value; ui.rt.kind = el.dataset.v; return render(); }
    if (a === 'pick-emp') { const i1 = document.getElementById('pickName'), i2 = document.getElementById('pickCo'); if (i1) ui.rt.pname = i1.value; if (i2) ui.rt.cname = i2.value; ui.rt.employer = el.dataset.v; return render(); }
    if (a === 'pick-vinc') { const i1 = document.getElementById('pickName'), i2 = document.getElementById('pickCo'); if (i1) ui.rt.pname = i1.value; if (i2) ui.rt.cname = i2.value; const k = Number(el.dataset.v); ui.rt.vinculo = ui.rt.vinculo === k ? null : k; return render(); }
    if (a === 'pick-existing') { const pl = (ui.places || []).find((x) => x.id === el.dataset.id); if (pl) { ui.rt.placeId = pl.id; ui.rt.pname = pl.name; ui.rt.kind = pl.kind; } return render(); }
    if (a === 'pick-co') { const c = (ui.companies || []).find((x) => x.id === el.dataset.id); if (c) { ui.rt.companyId = c.id; ui.rt.cname = c.name; } return render(); }
    if (a === 'pick-go') {
      const rt = ui.rt, i1 = document.getElementById('pickName'), i2 = document.getElementById('pickCo');
      if (i1) rt.pname = i1.value; if (i2) rt.cname = i2.value;
      const pname = String(rt.pname || '').trim().replace(/\s+/g, ' '), cname = String(rt.cname || '').trim().replace(/\s+/g, ' ');
      if (!rt.placeId && pname.length < 3) return err('Digite o nome do local.');
      if (rt.employer === 'company' && cname.length < 3) return err('Digite o nome da empresa ou escolha "O próprio local".');
      if (!rt.placeId) rt.placeId = await Store.createPlace(pname, rt.kind);
      if (rt.employer === 'company') rt.companyId = await Store.createCompany(cname);
      const [pd, cd] = await Promise.all([Store.place(rt.placeId), rt.employer === 'company' ? Store.company(rt.companyId, rt.placeId) : null]);
      rt.pname = pd.place.name; rt.mineP = pd.mine || {}; rt.mineC = cd ? cd.mine || {} : {};
      if (cd && rt.vinculo) { await Store.rateCompany(rt.companyId, rt.placeId, 'vinculo', rt.vinculo); rt.mineC.vinculo = rt.vinculo; }
      rt.steps = buildSteps(rt); rt.i = 0; ui.modal = 'rate'; return render();
    }
    if (a === 'open-place') { return openPlace(el.dataset.id, el.dataset.pt); }
    if (a === 'open-company') { ui.company = null; openOver('company'); ui.company = await Store.company(el.dataset.id, el.dataset.place || ''); if (ui.modal === 'company') render(); return; }
    if (a === 'ptab') { ui.ptab = el.dataset.v; return render(); }
    if (a === 'watch') {
      const d = el.dataset.kind === 'company' ? ui.company : ui.place;
      const r = await Store.watch(el.dataset.kind, el.dataset.id); d.watching = r.watching; render();
      toast(r.watching ? 'Você vai receber avisos de novas avaliações.' : 'Você deixou de acompanhar.'); return;
    }
    if (a === 'rate-place') {
      const d = ui.place;
      ui.rt = { placeId: d.place.id, pname: d.place.name, kind: d.place.kind, employer: 'company', cname: d.myCompany ? d.myCompany.name : '', companyId: d.myCompany ? d.myCompany.id : null, vinculo: null };
      ui.rt.fromPlace = true; return openOver('pick');
    }
    if (a === 'rstep' || a === 'rskip' || a === 'rback') {
      const rt = ui.rt; if (!rt || rt.lock) return;
      const st = rt.steps[rt.i], mine = st.target === 'company' ? rt.mineC : rt.mineP;
      const go = () => { rt.lock = false; if (rt.i >= rt.steps.length - 1) { finishRate().catch((e) => toast(e.message)); } else { rt.i += 1; render(); } };
      if (a === 'rback') { if (rt.i > 0) { rt.i -= 1; render(); } return; }
      if (a === 'rskip') { return go(); }
      const val = Number(el.dataset.v), same = mine[st.m[0]] === val, prev = mine[st.m[0]];
      if (same) delete mine[st.m[0]]; else mine[st.m[0]] = val;
      render(); rt.lock = true;
      const call = st.target === 'company' ? Store.rateCompany(rt.companyId, rt.placeId, st.m[0], same ? null : val) : st.target === 'council' ? Store.rateCouncil(rt.council, st.m[0], same ? null : val) : Store.ratePlace(rt.placeId, st.m[0], same ? null : val);
      try { await call; } catch (e) { if (prev === undefined) delete mine[st.m[0]]; else mine[st.m[0]] = prev; rt.lock = false; render(); toast(e.message); return; }
      if (same) { rt.lock = false; return; }
      setTimeout(go, 220); return;
    }
    if (a === 'crel-new') { ui.crn = { council: `crtr-${ui.user.region}`, topic: '' }; return openOver('crnew'); }
    if (a === 'crn-c') { ui.crn.council = el.dataset.v; return render(); }
    if (a === 'crn-t') { ui.crn.topic = el.dataset.v; return render(); }
    if (a === 'crel-send') {
      const c = ui.crn; if (!c) return;
      if (!c.topic) return err('Escolha o assunto.');
      el.disabled = true;
      try { const r = await Store.crelRelatar(c); toast('Relato enviado. Ninguém vê quem relatou.'); ui.crel = { id: c.council, d: r.resumo }; ui.modal = 'crel'; render(); }
      catch (e) { el.disabled = false; err(e.message); }
      return;
    }
    if (a === 'crel-open') return openCrel(el.dataset.id);
    if (a === 'crel-share') return openCrelShare(el.dataset.id);
    if (a === 'council-share') return openCouncilShare(el.dataset.id);
    if (a === 'open-council') { ui.councilSel = el.dataset.id; return openOver('council'); }
    if (a === 'rate-council') {
      const c = ui.councils.find((x) => x.id === el.dataset.id);
      ui.rt = { council: c.id, pname: councilName(c), mineP: { ...c.mine }, mineC: {}, steps: COUNCIL_META.map((m) => ({ m, target: 'council' })), i: 0 };
      return openOver('rate');
    }
    if (a === 'open-demands') { ui.demands = null; openOver('demands'); try { ui.demands = (await Store.demands()).demands; } catch (e) { toast(e.message); } if (ui.modal === 'demands') render(); return; }
    if (a === 'new-demand') { ui.dnew = { body: 'crtr', text: '' }; return openOver('dnew'); }
    if (a === 'dbody') { const t = document.getElementById('dtext'); if (t) ui.dnew.text = t.value; ui.dnew.body = el.dataset.v; return render(); }
    if (a === 'send-demand') {
      const t = document.getElementById('dtext'); ui.dnew.text = t ? t.value : '';
      try { await Store.createDemand(ui.dnew.body, ui.dnew.text); } catch (e) { return err(e.message); }
      ui.demands = null; closeModal(); try { ui.demands = (await Store.demands()).demands; } catch { /* ignorado */ } render(); toast('Cobrança publicada.'); return;
    }
    if (a === 'support-demand') {
      const d = ui.demands.find((x) => x.id === el.dataset.id); if (!d) return;
      try { const r = await Store.supportDemand(d.id); d.sup = r.sup; d.n = r.n; render(); } catch (e) { toast(e.message); } return;
    }
    if (a === 'del-demand') { try { await Store.deleteDemand(el.dataset.id); ui.demands = ui.demands.filter((x) => x.id !== el.dataset.id); render(); toast('Cobrança apagada.'); } catch (e) { toast(e.message); } return; }
    if (a === 'new-story') { ui.snVez = false; ui.stFoto = false; ui.sn = { mode: 'foto', bg: recentBgs()[0], anon: atuOn() ? false : !!(ui.user && ui.user.anon), asOfc: atuOn(), text: '', blob: null, url: null, facing: 'environment', camErr: false }; return openModal('snew'); }
    if (a === 'st-bg') { ui.sn.bg = Number(el.dataset.v); snRender(); return; }
    if (a === 'sn-pal') { ui.sn.pal = 1; snRender(); return; }
    if (a === 'sn-palx') { ui.sn.pal = 0; snRender(); return; }
    if (a === 'sn-pick') { ui.sn.bg = Number(el.dataset.v); pushRecentBg(ui.sn.bg); ui.sn.pal = 0; snRender(); return; }
    if (a === 'sn-anon') { ui.sn.anon = !ui.sn.anon; snRender(); return; }
    if (a === 'sn-who') { if (atuOn()) return; ui.sn.asOfc = el.dataset.v === 'ofc' && !!(ui.user && ui.user.admin); if (ui.sn.asOfc) ui.sn.anon = false; snRender(); return; }
    if (a === 'sn-mode') { if (ui.sn.mode === el.dataset.v) return; ui.sn.mode = el.dataset.v; ui.sn.blob = null; stopCam(); snRender(); return; }
    if (a === 'sn-flip') { ui.sn.facing = ui.sn.facing === 'user' ? 'environment' : 'user'; stopCam(); snRender(); return; }
    if (a === 'sn-gallery') { const i = document.getElementById('snFile'); if (i) i.click(); return; }
    if (a === 'sn-native') { const i = document.getElementById('snCap'); if (i) i.click(); return; }
    if (a === 'sn-th') { const n = ui.sn, k = Number(el.dataset.v); if (n.sel == null) { n.sel = k; return snRender(); } if (n.sel !== k) { [n.parts[n.sel], n.parts[k]] = [n.parts[k], n.parts[n.sel]]; } n.sel = null; try { await snRebuild(); } catch (e) { toast(e.message); } return; }
    if (a === 'sn-thx') { const n = ui.sn; n.parts.splice(Number(el.dataset.v), 1); n.sel = null; try { await snRebuild(); } catch (e) { toast(e.message); } return; }
    if (a === 'sn-esc-x') { if (ui.snEsc) history.back(); return; }
    if (a === 'sn-esc') {
      const fs = ui.snEsc; if (!fs) return; ui.snEsc = null; popSilently();
      try {
        if (el.dataset.v === 'uma') await filaComeca(fs);
        else { if (fs.length > COLLAGE_MAX) toast(`A colagem usa as ${COLLAGE_MAX} primeiras fotos.`); await snAddParts(fs.slice(0, COLLAGE_MAX)); }
      } catch (e) { toast(e.message); snRender(); }
      return;
    }
    if (a === 'sn-fila-prox') { const f = ui.sn && ui.sn.fila; if (f && f.i < f.itens.length - 1 && !ui.stEnviando) filaVai(f.i + 1); return; }
    if (a === 'sn-fila-pub') {
      /* publica todas, uma por vez; a que já foi não vai de novo; se uma falhar, só ela é reenviada no próximo toque */
      const n = ui.sn, f = n && n.fila; if (!f || ui.stEnviando) return; filaSalva(); ui.stEnviando = true; render();
      const ofc = atuOn(); let okN = 0;
      for (const it of f.itens) {
        if (it.ok) { okN++; continue; } it.err = '';
        try { it.key = it.key || await Store.upload(it.blob); const cap = String(it.cap || '').trim(); await Store.createStory({ text: cap, caption: cap, stickers: it.pedido, bg: 0, image: it.key, anon: !ofc && !!n.anon, asOfc: ofc, ...(it === f.itens[0] ? vezPedido(n) : {}) }); it.ok = true; okN++; }
        catch (e) { it.err = e.message || 'Não foi possível enviar.'; }
      }
      ui.stEnviando = false; loadStories();
      if (okN === f.itens.length) { f.itens.forEach((x) => URL.revokeObjectURL(x.url)); ui.sn = null; ui.stFoto = false; stopCam(); ui.modal = null; ui.stk = []; ui.skipPop = 1; history.go(-2); render(); toast(okN > 1 ? `${okN} status publicados.` : 'Status publicado.'); return; }
      const k = f.itens.findIndex((x) => !x.ok), falhou = f.itens.length - okN, e1 = f.itens[k].err;
      filaAbre(k); toast(`${okN} de ${f.itens.length} publicados. ${falhou > 1 ? `${falhou} não foram` : '1 não foi'}: ${e1}`, false, 5000);
      return;
    }
    if (a === 'sn-redo') { ui.sn.parts = null; ui.sn.sel = null; if (ui.sn.url) URL.revokeObjectURL(ui.sn.url); ui.sn.blob = null; ui.sn.url = null; ui.sn.text = ''; snRender(); return; }
    if (a === 'sn-shoot') {
      const v = document.getElementById('snvideo');
      if (!v || !snStream || !v.videoWidth) { const i = document.getElementById('snCap'); if (i) i.click(); return; }
      const sc = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)), cv = document.createElement('canvas');
      cv.width = Math.round(v.videoWidth * sc); cv.height = Math.round(v.videoHeight * sc);
      cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
      cv.toBlob((bl) => { if (bl) snSetBlob(bl); else toast('Não consegui tirar a foto.'); }, 'image/jpeg', 0.82);
      return;
    }
    if (a === 'sn-pub') {
      const n = ui.sn; if (n.busy) return;
      const tx = document.getElementById(n.mode === 'texto' ? 'sntext' : 'sncap'); if (tx) n.text = tx.value;
      const text = String(n.text || '').trim();
      if (n.mode === 'texto' && text.length < 2) return toast('Escreva algo no status.');
      if (n.mode === 'foto' && !n.blob) return toast('Tire ou escolha uma foto.');
      n.busy = true; el.disabled = true; el.style.opacity = '.6';
      try {
        const image = n.mode === 'foto' ? await Store.upload(n.blob) : null;
        await Store.createStory({ text, bg: n.mode === 'texto' ? n.bg : 0, image, anon: !n.asOfc && n.anon, asOfc: !!n.asOfc, ...vezPedido(n) });
        if (n.mode === 'texto') pushRecentBg(n.bg);
      } catch (e) { n.busy = false; el.disabled = false; el.style.opacity = ''; return toast(e.message); }
      if (n.url) URL.revokeObjectURL(n.url);
      if (ui.snVez) { ui.snVez = false; ui.stk = []; } /* publicou no "Sua vez": fecha tudo */
      ui.sn = null; stopCam(); closeModal(); toast('Status publicado.'); loadStories(); return;
    }
    if (a === 'st-open') { ui.sv = { g: Number(el.dataset.g), i: 0 }; const g = storyList()[ui.sv.g]; if (!g) { ui.sv = null; return; } if (!g.mine) { const k = g.stories.findIndex((x) => !x.seen); ui.sv.i = k < 0 ? 0 : k; } showStory(true); return openModal('story'); }
    if (a === 'quick-emoji') { const ci=document.getElementById('cin'); if(ci){ci.value=(ci.value?ci.value+' ':'')+el.dataset.e; ci.focus(); cConta();} return; }
    if (a === 'st-quick') { const inp = document.getElementById('strin'), e = el.dataset.e; if (!inp) return; rxUsed(e); inp.blur(); stFlutua(e); return stReply(e); } /* envia, fecha o teclado, o status segue e o emoji sobe flutuando */
    if (a === 'st-reply') return stReply(); /* no modo UniRad a resposta vai pelas mensagens da UniRad (o servidor troca a conta do chat) */
    if (a === 'st-share') { const c = curStory(); if (!c || c.g.anon || c.g.mine) return; return openShareTo({ kind: 'story', id: c.g.userId, storyId: c.s.id, name: c.g.name }); }
    if (a === 'chat-story') { const c = chatState(), m = c.cur.msgs.find((x) => x.id === el.dataset.id); if (m && m.story && !m.story.gone) { await cardGo(el); openStoryCard(m.story); } return; }
    if (a === 'notif-cmt') {
      /* abre o post já no comentário da notificação (como no Instagram); se não achar, abre no topo, como antes */
      const n = el.dataset.nid && ui.notifs ? (ui.notifs.items || []).find((x) => x.id === el.dataset.nid) : null;
      const inPost = n && n.type === 'mention' && n.post && String(n.snippet || '').replace(/\s+/g, ' ').slice(0, 60) === n.post; /* menção no texto do post: abre só o post */
      ui.pvGoto = el.dataset.cid ? { cid: el.dataset.cid } : n && !inPost ? { text: n.snippet || '', actorId: n.actorId || null, t: n.t, mine: n.type === 'clike' || n.type === 'chaha' } : null;
      if (ui.pvGoto && !ui.pvGoto.mine) kbdHold();
      return openPost(el.dataset.id);
    }
    if (a === 'notif-aviso') return goAviso();
    if (a === 'st-card') return stCta(!(ui.sv && ui.sv.cta));
    if (a === 'st-post') { if (ui.sv) { ui.sv.cta = false; clearTimeout(ui.sv.ctaT); } return openPost(el.dataset.id); }
    if (a === 'pv-retry') { if (ui.pview) { ui.pview.err = null; render(); loadPview(); } return; }
    if (a === 'st-zap') {
      const s = storyList()[ui.sv.g].stories[ui.sv.i], r = el.dataset.r || 'raio', foot = el.parentElement;
      const pinta = (anim) => { if (!foot) return; foot.querySelectorAll('[data-action="st-zap"]').forEach((b) => { const on = s.zapped && (s.zrx === 'haha' ? 'haha' : 'raio') === b.dataset.r; b.classList.toggle('on', on); if (!anim) return; b.classList.remove('rxpop'); if (on && !reduceMotion()) { void b.offsetWidth; b.classList.add('rxpop'); } }); };
      const antes = { zapped: s.zapped, zrx: s.zrx };
      const mesma = s.zapped && (s.zrx === 'haha' ? 'haha' : 'raio') === r;
      s.zapped = !mesma; s.zrx = !mesma && r === 'haha' ? 'haha' : null; pinta(true);
      try { const x = await Store.zapStory(s.id, r === 'haha' ? 'haha' : null); s.zapped = x.zapped; s.zrx = x.rx === 'haha' ? 'haha' : null; } catch (e) { Object.assign(s, antes); toast(e.message); }
      pinta();
      /* a reação também aparece na conversa (uma vez por status), só em status com nome e com conversa liberada; anônimo nunca */
      const g = storyList()[ui.sv.g];
      if (s.zapped && g && !g.anon && !g.mine && g.chat && !s.zapMsg) { s.zapMsg = true; Store.chatWith(g.userId).then((c) => Store.chatSend(c.id, { kind: 'stre', ref: s.id, text: s.zrx === 'haha' ? '😂' : '⚡' })).catch(() => { s.zapMsg = false; }); }
      return;
    }
    if (a === 'st-res-share') {
      /* PR 8: abre o editor com a MESMA foto do status e a enquete como adesivo com o resultado (só porcentagens) */
      const c = curStory(); if (!c || !c.s.mine || !c.s.image || !c.s.votes || !c.s.votes.pct) return;
      const s = c.s, enq = (s.stickers.items || []).find((x) => x.k === 'poll'); if (!enq) return;
      const url = imgUrl(s.image); let ar = null; try { const im = await loadImg(url); ar = im.naturalWidth / im.naturalHeight || null; } catch { /* sem a proporção: o editor ajusta */ }
      stZera(); ui.stRes = { q: enq.q, ops: [...enq.ops], pct: [...s.votes.pct] }; ui.stFoto = false;
      ui.sn = { url, key: s.image, ar, anon: !!s.anon }; ui.sharePost = { id: null, foto: true };
      return openOver('stedit');
    }
    if (a === 'st-vote') {
      const c = curStory(); if (!c || c.s.mine) return; const s = c.s, o = +el.dataset.o, antes = s.votes, mv = s.myVote;
      if (antes && antes.my === o) return; /* já é o meu voto */
      const nOps = el.closest('.stenq').querySelectorAll('.stvo').length;
      /* na hora, sem esperar o servidor */
      const seq = (s.voteSeq || 0) + 1; s.voteSeq = seq; s.votePend = (s.votePend || 0) + 1;
      s.votes = stVotoCalc(antes, nOps, antes ? antes.my : null, o); s.myVote = o; stEnqPinta(s);
      try {
        const r = await Store.voteStory(s.id, o);
        if (s.voteSeq === seq) { s.votes = r; s.myVote = r.my; stEnqPinta(s); } /* um voto mais novo já está a caminho: fica o dele */
      } catch (e) {
        if (s.voteSeq === seq) { s.votes = antes; s.myVote = mv; stEnqPinta(s); toast('Voto não enviado. Tente de novo.'); }
      } finally { s.votePend--; }
      return;
    }
    if ((a.startsWith('st-com') || a.startsWith('st-cjan')) && (await stComAcao(a, el))) return;
    if ((a.startsWith('sx-') || a.startsWith('st-ask') || a.startsWith('st-den') || a === 'st-link' || a === 'st-cnt-av' || a === 'st-sld-lista') && (await stFaseAcao(a, el))) return;
    if ((a.startsWith('sn-vez') || a.startsWith('st-vez') || a.startsWith('vez-')) && (await vezAcao(a, el))) return;
    if (a === 'notif-story') {
      /* aviso de marcação: abre o status (se ainda estiver no ar e eu puder ver) */
      const id = el.dataset.id; let d = null; try { d = await Store.stories(true); } catch (e) { return toast(e.message); }
      const g = d && [...(d.mine && d.mine.stories.length ? [d.mine] : []), ...d.groups].find((x) => x.stories.some((y) => y.id === id));
      if (!g) return toast('Este status não está mais disponível.');
      ui.svOne = g; ui.sv = { g: 0, i: g.stories.findIndex((y) => y.id === id) };
      showStory(true); return ui.modal ? openOver('story') : openModal('story');
    }
    if (a === 'st-com-lista') { stCJan(true); return; } /* dono: o balão abre a mesma janela de comentários, com × para apagar */
    if (a === 'st-views') {
      const sv = ui.sv; sv.panel = !sv.panel; sv.viewers = null; const s = storyList()[sv.g].stories[sv.i];
      const ov = document.getElementById('stv'); ov.outerHTML = modalStory(); bindStory();
      if (sv.panel && stTemEnq(s)) stEnqCarrega(s, true);
      if (sv.panel && stItem(s, 'ask')) stAskCarrega(s, true);
      if (sv.panel) { try { const r = await Store.storyViews(s.id); if (ui.sv === sv && sv.panel) { sv.viewers = r.views; const o2 = document.getElementById('stv'); if (o2) { o2.outerHTML = modalStory(); bindStory(); } } } catch (e) { toast(e.message); } }
      return;
    }
    if (a === 'st-del') {
      const sv = ui.sv; if (!sv.del) { sv.del = true; const ov = document.getElementById('stv'); ov.outerHTML = modalStory(); bindStory(); return; }
      const g = storyList()[sv.g], s = g.stories[sv.i];
      try { await Store.deleteStory(s.id); } catch (e) { return toast(e.message); }
      g.stories.splice(sv.i, 1);
      if (!g.stories.length) { closeModal(); loadStories(); return toast('Status apagado.'); }
      if (sv.i >= g.stories.length) sv.i = g.stories.length - 1;
      sv.del = false; showStory(); return toast('Status apagado.');
    }
    if (a === 'open-admin') { ui.adm = { tab: 'vis', f: 'pending', q: '' }; openModal('admin'); admLoad('vis'); admLoad('mod'); return; }
    if (a === 'open-fb') { openOver('fb'); return; }
    if (a === 'ofc-fb') { ui.adm = { tab: 'avi', f: 'pending', q: '' }; openModal('admin'); await admLoad('avi'); const fb = document.getElementById('admfb'); if (fb) fb.scrollIntoView({ block: 'start' }); return; }
    if (a === 'adm-fbdone') { await Store.adminFeedbackDone(el.dataset.id); if (ui.adm && ui.adm.fb) ui.adm.fb = ui.adm.fb.filter((x) => x.id !== el.dataset.id); if (ui.ofcMsg) ui.ofcMsg = ui.ofcMsg.filter((x) => x.id !== el.dataset.id); render(); return; }
    if (a === 'onb-skip') { ui.onb = null; return closeModal(); }
    if (a === 'onb-next') { const o = ui.onb; if (o.step < onbLast()) { o.step++; return render(); } if (!ui.pushOn && !o.pushTried && pushSupported() && Notification.permission !== 'denied' && !(isIOS() && !standalone())) { o.pushTried = 1; try { localStorage.setItem('unirad-push-ask', String(Date.now())); } catch { /* ok */ } await enablePush(); } ui.onb = null; closeModal(); ui.sugg = null; loadSugg(); return refresh(); }
    if (a === 'onb-finish') { ui.onb = null; closeModal(); ui.sugg = null; loadSugg(); return refresh(); }
    if (a === 'onb-follow-all') {
      /* um toque só por cadastro; segue um de cada vez (as mesmas gravações de seguir normal; o servidor já limita 100 por hora) */
      const o = ui.onb; if (!o || o.todos) return; o.todos = true; const l = onbRegiao(o);
      l.forEach((p) => o.fol.push(p.id)); render();
      let falhou = 0;
      for (const p of l) { try { await Store.follow(p.id); } catch (e) { falhou++; o.fol = o.fol.filter((x) => x !== p.id); if (falhou === 1) toast(e.message); } }
      if (ui.modal === 'onb') render(); return;
    }
    if (a === 'onb-follow') { const o = ui.onb, id = el.dataset.id; if (o.fol.includes(id)) return; o.fol.push(id); render(); try { await Store.follow(id); } catch (e) { o.fol = o.fol.filter((x) => x !== id); render(); toast(e.message); } return; }
    if (a === 'onb-join') { const o = ui.onb, id = el.dataset.id; if (o.joined.includes(id)) return; o.joined.push(id); render(); try { await Store.joinCommunity(id); } catch (e) { o.joined = o.joined.filter((x) => x !== id); render(); toast(e.message); } return; }
    if (a === 'adm-days') { ui.adm.days = Number(el.dataset.v); ui.adm.ov = null; render(); admLoad('vis'); return; }
    if (a === 'adm-delc') { if (!confirm('Apagar esta comunidade e todos os posts dela?')) return; await Store.adminDelCommunity(el.dataset.id); ui.adm.ct.communities = ui.adm.ct.communities.filter((x) => x.id !== el.dataset.id); render(); return; }
    if (a === 'adm-dele') { if (!confirm('Apagar este evento?')) return; await Store.adminDelEvent(el.dataset.id); ui.adm.ct.events = ui.adm.ct.events.filter((x) => x.id !== el.dataset.id); render(); return; }
    if (a === 'adm-agd-check') {
      const A = ui.adm, csv = (document.getElementById('admcsv') || {}).value || ''; A.agdCsv = csv;
      if (!csv.trim()) { toast('Cole a lista primeiro.'); return; }
      try { A.agdChk = await Store.adminAgendaCheck(csv); } catch (e) { toast(e.message); return; }
      render();
      const ck = A.agdChk; ck.blobs = []; ck.urls = [];
      for (let i = 0; i < ck.itens.length; i++) { if (!ck.itens[i].imagem || A.agdChk !== ck) continue; try { const b = await agdImagem(ck.itens[i]); ck.blobs[i] = b; ck.urls[i] = URL.createObjectURL(b); } catch { /* sem prévia */ } if (ui.modal === 'admin') render(); }
      return;
    }
    if (a === 'adm-agd-save') {
      const A = ui.adm, ck = A.agdChk; if (!ck || ck.erros.length || A.agdBusy) return;
      A.agdBusy = 'Agendando…'; render();
      try {
        const r = await Store.adminAgendaSave(A.agdCsv);
        let n = 0, falhas = 0; const comImg = r.itens.filter((x) => x.imagem);
        for (const it of r.itens) {
          if (!it.imagem) continue;
          A.agdBusy = `Guardando imagens ${++n} de ${comImg.length}…`; if (ui.modal === 'admin') render();
          const i = r.itens.indexOf(it);
          try { await Store.adminAgendaImg(it.id, (ck.blobs && ck.blobs[i]) || (await agdImagem(it))); } catch { falhas++; }
        }
        A.agdChk = null; A.agdCsv = '';
        toast(`${r.itens.length} ${r.itens.length > 1 ? 'posts agendados' : 'post agendado'}.${falhas ? ` ${falhas} sem imagem: toque em "Gerar imagem".` : ''}`);
      } catch (e) { toast(e.message); }
      A.agdBusy = null; admLoad('agd'); return;
    }
    if (a === 'adm-agd-img') { const it = (ui.adm.agd || []).find((x) => x.id === el.dataset.id); if (!it) return; try { await Store.adminAgendaImg(it.id, await agdImagem(it)); toast('Imagem guardada.'); } catch (e) { toast(e.message); } admLoad('agd'); return; }
    if (a === 'adm-agd-pub') { if (!confirm('Publicar este post agora, como UniRad?')) return; try { const r = await Store.adminAgendaPub(el.dataset.id); toast(r.publicados ? 'Publicado.' : 'Não foi publicado. Tente de novo.'); } catch (e) { toast(e.message); } admLoad('agd'); refresh({ quiet: true }); return; }
    if (a === 'adm-agd-del') { if (!confirm('Apagar este post programado?')) return; try { await Store.adminAgendaDel(el.dataset.id); } catch (e) { toast(e.message); } admLoad('agd'); return; }
    if (a === 'mur-t') { ui.adm.murT = el.dataset.v; ui.adm.murDe = ui.adm.murPara = ''; return render(); }
    if (a === 'mur-ped') { try { await Store.adminMuralPedido(el.dataset.id, el.dataset.ok === '1'); toast(el.dataset.ok === '1' ? 'Incluído na lista.' : 'Pedido recusado.'); } catch (e) { toast(e.message); } return admLoad('mur'); }
    if (a === 'mur-juntar') {
      const A = ui.adm, de = (document.getElementById('murDe') || {}).value, para = (document.getElementById('murPara') || {}).value;
      A.murDe = de; A.murPara = para;
      if (!de || !para || de === para) { toast('Escolha dois nomes diferentes.'); return; }
      if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Toque de novo para juntar'; return; }
      try { await Store.adminMuralJuntar({ tipo: A.murT || 'local', de, para }); A.murDe = A.murPara = ''; toast('Nomes juntados.'); } catch (e) { toast(e.message); } return admLoad('mur');
    }
    if (a === 'adm-tab') { ui.adm.tab = el.dataset.v; render(); admLoad(el.dataset.v); return; }
    if (a === 'adm-pq') { el.disabled = true; try { await Store.adminPerguntaPostar(); toast('Pergunta publicada no feed.'); } catch (e) { toast(e.message); } admLoad('avi'); return; }
    if (a === 'adm-backup') { el.disabled = true; el.textContent = 'Fazendo backup…'; try { await Store.adminBackupNow(); toast('Backup feito.'); } catch (e) { toast(e.message); } admLoad('avi'); return; }
    if (a === 'adm-q') {
      const A = ui.adm, k = el.dataset.v; A.qo = A.qo || {}; A.qd = A.qd || {}; A.qo[k] = !A.qo[k]; render();
      if (A.qo[k] && !A.qd[k]) { try { A.qd[k] = await Store.adminPainel(k); } catch (e) { A.qd[k] = { err: e.message }; } if (ui.modal === 'admin' && ui.adm === A) render(); }
      return;
    }
    if (a === 'adm-qper') { ui.adm.qper = el.dataset.v; render(); return; }
    if (a === 'adm-go') { const A = ui.adm; A.tab = el.dataset.t; if (A.tab === 'usr') { A.f = el.dataset.f; A.q = ''; A.us = null; A.sel = null; } render(); admLoad(A.tab); return; }
    if (a === 'adm-find') { const A = ui.adm; A.tab = 'usr'; A.f = 'all'; A.q = el.dataset.q; A.us = null; A.sel = null; render(); admLoad('usr'); return; }
    if (a === 'adm-f') { ui.adm.f = el.dataset.v; ui.adm.us = null; ui.adm.sel = null; render(); admLoad('usr'); return; }
    if (a === 'adm-sel') { ui.adm.sel = ui.adm.sel === el.dataset.id ? null : el.dataset.id; render(); return; }
    if (a === 'adm-mr') { try { await Store.adminMsgReportDo(el.dataset.id, el.dataset.act); ui.adm.mrep = ui.adm.mrep.filter((x) => x.id !== el.dataset.id); render(); toast(el.dataset.act === 'suspend' ? 'Autor suspenso.' : 'Denúncia descartada.'); } catch (e) { toast(e.message); } return; }
    if (a === 'adm-keep') { try { await Store.adminKeep(el.dataset.id); ui.adm.rep = ui.adm.rep.filter((x) => x.id !== el.dataset.id); if (ui.adm.ov) ui.adm.ov.reports = ui.adm.rep.length; render(); toast('Post mantido.'); } catch (e) { toast(e.message); } return; }
    if (a === 'adm-odel') {
      if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Toque de novo para confirmar'; return; }
      try { await Store.adminDelete(el.dataset.id, false); if (ui.adm.ct) ui.adm.ct.official = (ui.adm.ct.official || []).filter((x) => x.id !== el.dataset.id); render(); toast('Publicação do UniRad apagada.'); dropPost(el.dataset.id); } catch (e) { toast(e.message); }
      return;
    }
    if (a === 'adm-del') {
      if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Toque de novo para confirmar'; return; }
      try { await Store.adminDelete(el.dataset.id, !!el.dataset.suspend); ui.adm.rep = ui.adm.rep.filter((x) => x.id !== el.dataset.id); if (ui.adm.ov) ui.adm.ov.reports = ui.adm.rep.length; render(); toast(el.dataset.suspend ? 'Apagado e autor suspenso.' : 'Post apagado.'); dropPost(el.dataset.id); } catch (e) { toast(e.message); }
      return;
    }
    if (a === 'adm-notice') { ui.adm.notice = ui.adm.notice === el.dataset.id || !el.dataset.id ? null : el.dataset.id; render(); const t = document.getElementById('admnt'); if (t) t.focus(); return; }
    if (a === 'adm-fix') { ui.adm.corrF = { id: el.dataset.id, k: el.dataset.k === 'est' ? 'est' : 'crtr', motivo: el.dataset.k === 'est' ? 'mat' : 'crtr', nota: '' }; return render(); }
    if (a === 'adm-corr-mot') { const n = document.getElementById('corrNota'); if (ui.adm.corrF) { ui.adm.corrF.nota = n ? n.value : ''; ui.adm.corrF.motivo = el.dataset.v; } return render(); }
    if (a === 'adm-corr-canc') { ui.adm.corrF = null; return render(); }
    if (a === 'adm-corr-env') {
      const F = ui.adm.corrF, n = document.getElementById('corrNota'), nota = n ? n.value.trim() : '';
      if (!F) return;
      if (F.motivo === 'outro' && nota.length < 3) { toast('Em "Outro", escreva o que precisa corrigir.'); return; }
      el.disabled = true;
      try { await Store.adminCorrPedir(el.dataset.id, F.motivo, nota); ui.adm.corrF = null; ui.adm.fixed = el.dataset.id; ui.adm.corrL = null; toast('Pedido de correção enviado.'); render(); } catch (e) { el.disabled = false; toast(e.message); }
      return;
    }
    if (a === 'adm-corr-acao') {
      const ac = el.dataset.acao, msg = { ok: 'Fechar o pedido e marcar os dados como conferidos?', denovo: 'Mandar o pedido de novo (com novo prazo de 7 dias)?', mais7: 'Dar mais 7 dias para a pessoa corrigir?', suspender: 'Suspender esta conta? Ela não consegue mais entrar.' }[ac];
      if (!msg || !confirm(msg)) return;
      el.disabled = true;
      try { await Store.adminCorrAcao(el.dataset.id, ac); toast({ ok: 'Pedido fechado.', denovo: 'Pedido enviado de novo.', mais7: 'Mais 7 dias dados.', suspender: 'Conta suspensa.' }[ac]); ui.adm.corrL = await Store.adminCorrecoes(); render(); } catch (e) { el.disabled = false; toast(e.message); }
      return;
    }
    if (a === 'adm-notice-send') {
      const t = document.getElementById('admnt'), text = t ? t.value.trim() : '';
      if (text.length < 3) { toast('Escreva a mensagem.'); return; }
      try { await Store.adminNotice(el.dataset.id, text); ui.adm.notice = null; toast('Aviso enviado.'); render(); } catch (e) { toast(e.message); }
      return;
    }
    if (a === 'adm-reset') {
      try {
        const r = await Store.adminResetLink(el.dataset.id);
        const msg = `Seu link para criar uma senha nova no UniRad (vale ${Math.round(r.minutes / 60)} horas): ${r.link}`;
        try { await navigator.clipboard.writeText(r.link); } catch { /* ignorado */ }
        ui.adm.link = { id: el.dataset.id, link: r.link, msg };
        toast('Link gerado e copiado.'); render();
      } catch (e) { toast(e.message); }
      return;
    }
    if (a === 'adm-review') { try { await Store.adminReview(el.dataset.id, el.dataset.on === '1'); admLoad('usr'); toast(el.dataset.on === '1' ? 'Estudante olhado. Saiu da lista.' : 'Voltou para a lista.'); } catch (e) { toast(e.message); } return; }
    if (a === 'cortesia-open') { ui.cort = { i: 0 }; return ui.modal ? openOver('cortesia') : openModal('cortesia'); }
    if (a === 'cort-next') { ui.cort.i++; return render(); }
    if (a === 'cort-resgatar') {
      const c = ui.cort; if (c.busy) return; c.busy = true; render();
      try { await Store.resgatarCortesia(); ui.user = { ...ui.user, ...(await Store.meNow()) }; ui.posts = null; c.i = 3; } catch (e) { toast(e.message); }
      c.busy = false; render(); return;
    }
    if (a === 'selo-renovar') return abrePagar('basico'); /* Renovar (Perfil e sino): tela do selo Básico, com o Pix */
    if (a === 'adm-selo-recusa') { ui.adm.recusa = el.dataset.id || null; render(); const i = document.getElementById('selRecMot'); if (i) i.focus(); return; }
    if (a === 'adm-selo-ativar' || a === 'adm-selo-recusar') {
      const motivo = a === 'adm-selo-recusar' ? ((document.getElementById('selRecMot') || {}).value || '').trim() : '';
      if (a === 'adm-selo-recusar' && motivo.length < 3) { toast('Escreva o motivo, em poucas palavras.'); return; }
      el.disabled = true;
      try { await Store.adminSelo('pedido', { id: el.dataset.id, acao: a === 'adm-selo-ativar' ? 'ativar' : 'recusar', motivo }); ui.adm.recusa = null; toast(a === 'adm-selo-ativar' ? 'Pagamento confirmado.' : 'Pagamento recusado.'); } catch (e) { el.disabled = false; toast(e.message); return; }
      return admLoad('selo');
    }
    if (a === 'adm-pix') { try { const r = await Store.adminPix(((document.getElementById('pixIn') || {}).value || '').trim()); toast(r.chave ? 'Chave Pix salva.' : 'Chave apagada: a compra mostra "Em breve".'); } catch (e) { toast(e.message); return; } return admLoad('selo'); }
    if (a === 'adm-selo-renovar') { try { const r = await Store.adminSelo('renovar', { id: el.dataset.id }); toast('Renovado até ' + diaMes(r.ate) + '.'); } catch (e) { toast(e.message); } return admLoad('selo'); }
    if (a === 'adm-selo-lembrar') { try { await Store.adminSelo('lembrar', { id: el.dataset.id }); toast('Lembrete enviado no sino.'); } catch (e) { toast(e.message); } return; }
    if (a === 'adm-selo-tirar') {
      if (ui.adm.tirar !== el.dataset.id) { ui.adm.tirar = el.dataset.id; return render(); }
      ui.adm.tirar = null;
      try { await Store.adminSelo('tirar', { id: el.dataset.id }); toast('Selo verde retirado.'); } catch (e) { toast(e.message); }
      return admLoad('selo');
    }
    if (a === 'adm-cortesia') {
      const x = (ui.adm.us || []).find((y) => y.id === el.dataset.id) || (ui.adm.selos ? ui.adm.selos.marcadas.find((y) => y.id === el.dataset.id) && { cortesia: 1 } : null) || {};
      try { await Store.adminSelo('cortesia', { id: el.dataset.id, on: !x.cortesia }); toast(x.cortesia ? 'Cortesia desmarcada.' : 'Cortesia marcada. A pessoa vê o botão de resgatar no Perfil.'); } catch (e) { toast(e.message); }
      return admLoad(ui.adm.tab);
    }
    if (a === 'adm-selo-conv') {
      const S = ui.adm.selos || {}, id = el.dataset.id, x = [...(S.com || []), ...(S.vencidos || []), ...(S.marcadas || [])].find((y) => y.id === id) || (S.pedidos || []).map((y) => ({ id: y.user, name: y.name, avatar: y.avatar, blue: y.blue })).find((y) => y.id === id) || { id, name: 'Conversa' };
      try { const r = await Store.chatWith(id); return openChat(r.id, { id, name: x.name, avatar: x.avatar || '', verified: !!x.blue }); } catch (e) { toast(e.message); } return;
    }
    if (a === 'adm-verify') { try { await Store.adminVerify(el.dataset.id, el.dataset.on === '1'); admLoad('usr'); toast(el.dataset.on === '1' ? 'CRTR verificado.' : 'Selo removido.'); } catch (e) { toast(e.message); } return; }
    if (a === 'adm-susp') {
      if (el.dataset.on === '1' && !el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Toque de novo para suspender'; return; }
      try { await Store.adminSuspend(el.dataset.id, el.dataset.on === '1'); ui.adm.sel = null; admLoad('usr'); toast(el.dataset.on === '1' ? 'Usuário suspenso.' : 'Usuário reativado.'); } catch (e) { toast(e.message); } return;
    }
    if (a === 'share-out') return openShareOut(el.dataset.id, ui.modal === 'sharepost');
    if (a === 'so-share') {
      const s = ui.shareOut; if (!s || !s.file) return;
      if (navigator.clipboard) navigator.clipboard.writeText(s.url).catch(() => {}); /* para colar no sticker "Link" */
      try { await navigator.share({ files: [s.file], text: s.url }); } catch { /* cancelado */ }
      return;
    }
    if (a === 'so-dl') { toast('Imagem salva. O link está em "Copiar link".'); return; }
    if (a === 'mural-geral-share') return openMuralGeralShare();
    if (a === 'so-status') {
      /* publica o cartão como status: envia a imagem e abre o editor de status com ela (como "Compartilhar resultados") */
      const s = ui.shareOut; if (!s || !s.blob || s.stBusy) return;
      s.stBusy = true; render();
      try {
        /* nota do conselho: fundo com o nome do conselho e o adesivo para votar dentro do status */
        const c = s.nota ? (ui.councils || []).find((x) => x.id === s.nota) : null;
        const bl = c ? await councilImage(c, document.documentElement.dataset.theme === 'dark', true) : s.blob;
        const key = await Store.upload(bl, { w: 1080, h: 1920 });
        stZera(); ui.stFoto = false; ui.stRes = null; ui.stNota = c ? { id: c.id } : null;
        ui.sn = { url: imgUrl(key), key, ar: 9 / 16, anon: false }; ui.sharePost = { id: null, foto: true };
        if (s.semAnon) ui.sn.semAnon = true; /* Seu 2026: o cartão tem o nome, então o status nunca é anônimo */
        s.stBusy = false; return openOver('stedit');
      } catch (e) { s.stBusy = false; toast(e.message); return render(); }
    }
    if (a === 'so-feed') {
      /* publicar no feed: abre "Nova publicação" com o texto e o link da nota; o post mostra o quadro para votar */
      const s = ui.shareOut; if (!s || !s.feed) return;
      ui.postComm = null; ui.postOfc = atuOn(); ui.postCat = 'geral'; ui.photoBlob = null; ui.postTry = null; ui.photoKey = null;
      ui.postText = s.feed; ui.postVolta = Math.max(1, (ui.stk || []).length); ui.modal = 'post'; return render();
    }
    if (a === 'cv-rate') {
      /* nota dentro do post ou do status: grava na hora (pode trocar); tocar de novo na mesma nota não muda nada */
      const id = el.dataset.id, t = el.dataset.t, v = +el.dataset.v, e = (ui.cv || {})[id]; if (!e || !e.d || !e.d.pode) return;
      const antes = e.d.mine[t]; if (antes === v) return;
      e.d.mine[t] = v; cvPinta(id);
      try { await Store.rateCouncil(id, t, v); ui.councils = null; } catch (er) { e.d.mine[t] = antes; cvPinta(id); toast(er.message); return; }
      e.busy = false; return cvLoad(id);
    }
    if (a === 'retro-open') return openRetro();
    if (a === 'retro-x') { lsSet(RETRO_X, Date.now()); return render(); }
    if (a === 'retro-share') {
      const s = ui.shareOut; if (!s || !s.file) return;
      if (s.canFiles) { try { await navigator.share({ files: [s.file], text: 'Meu 2026 no UniRad' }); } catch { /* cancelado */ } return; }
      soCopy(s); ui.modal = 'shareout'; return render(); /* sem compartilhar arquivo: a folha "Compartilhar" de sempre (baixar a imagem) */
    }
    if (a === 'mconv-x') { if (ui.user) lsSet(MCONV_X + ':' + ui.user.id, Date.now()); return render(); }
    if (a === 'mconv-relatar') return abreRelato();
    if (a === 'share-post') { const p = findPost((x) => x.id === el.dataset.id); if (!p) return; ui.sharePost = p; return openModal('sharepost'); }
    if (a === 'repost') {
      const p = ui.sharePost; if (!p) return;
      try {
        const r = await Store.repost(p.id);
        for (const arr of [ui.posts, ui.myPosts, ui.mySaved, ui.userPosts]) for (const x of arr || []) if (x.id === p.id) { x.reposted = r.reposted; x.reposts = r.reposts; }
        closeModal(); toast(r.reposted ? 'Compartilhado com quem segue você.' : 'Compartilhamento desfeito.');
      } catch (e) { toast(e.message); }
      return;
    }
    /* ---- Hobbies e gostos ---- */
    if (a === 'adm-onl') { await admOnlTick(true); return; }
    if (a === 'pres-conv-on') { try { await Store.setPresence(true); ui.user.presence = true; presCache.clear(); closeModal(); toast('Pronto: os colegas veem quando você está online.'); } catch (e) { toast(e.message); } return; }
    if (a === 'gostos-ver') {
      const me = el.dataset.id === 'me', u = me ? ui.user : ui.viewUser;
      if (!u) return;
      ui.gview = me ? { me: true, itens: gMeus(), comum: [] } : { nome: gPrimeiro(u.name), itens: (u.gostos && u.gostos.itens) || [], comum: (u.gostos && u.gostos.comum) || [], mostrar: u.gostos ? u.gostos.mostrar : true };
      return openOver('gostos');
    }
    if (a === 'atalho') { ui.atl = { t: el.dataset.t, me: el.dataset.me === '1' }; return openOver('atalho'); }
    if (a === 'selo-det') return openOver('selodet');
    if (a === 'ver-atualizar') { el.disabled = true; el.textContent = 'Atualizando…'; await verAtualizar(); return; }
    if (a === 'ver-fechar') { VER.fechou = true; verPinta(); return; }
    if (a === 'ver-procura') { await btnRoda(el, verProcura, { busy: 'Procurando...' }); return; }
    if (a === 'c-mais') { (ui.cfull || (ui.cfull = new Set())).add(el.dataset.id); const t = el.previousElementSibling; if (t) t.classList.remove('cclamp'); el.remove(); return; }
    if (a === 'bio-mais') {
      if (!celular()) { ui.bioOpen = el.dataset.id; return render(); }
      if (String(getSelection() || '').trim()) return; /* segurar para selecionar texto não abre nem fecha */
      const bx = el.classList.contains('bmore') ? el.previousElementSibling : el;
      if (!ui.bioOpen && bx && bx.scrollHeight <= bx.clientHeight + 2) return; /* bio curta: nada a abrir */
      ui.bioOpen = ui.bioOpen === el.dataset.id ? null : el.dataset.id; return render();
    }
    if (a === 'gostos-edit') {
      if (!gOn()) return;
      if (ui.modal === 'editprofile') { const f = document.querySelector('form[data-form="profile"]'); if (f) ui.pfDraft = Object.fromEntries(new FormData(f)); }
      const g = ui.user.gostos;
      ui.ged = { sel: gMeus(), mostrar: g.mostrar !== false, sugerir: g.sugerir !== false };
      return openOver('gostosedit');
    }
    if (a === 'ged-tog') {
      const e = ui.ged; if (!e) return;
      const id = el.dataset.id, k = GOSTO[id] && GOSTO[id][0]; if (!k) return;
      const on = e.sel.includes(id);
      if (!on && e.sel.filter((i) => GOSTO[i][0] === k).length >= GOSTO_MAX) { toast(`Escolha até ${GOSTO_MAX} em cada grupo.`); return; }
      e.sel = on ? e.sel.filter((i) => i !== id) : [...e.sel, id];
      /* sem redesenhar a folha: a rolagem fica onde está */
      el.classList.toggle('on', !on); el.setAttribute('aria-pressed', String(!on));
      const c = document.getElementById('gcnt-' + k); if (c) c.textContent = `${e.sel.filter((i) => GOSTO[i][0] === k).length}/${GOSTO_MAX}`;
      return;
    }
    if (a === 'ged-sw') { if (ui.ged) ui.ged[el.dataset.k] = el.checked; return; }
    if (a === 'ged-save') {
      const e = ui.ged; if (!e || e.busy) return;
      e.busy = true; el.disabled = true; el.textContent = 'Salvando…';
      try {
        const r = await Store.saveGostos({ itens: e.sel, mostrar: e.mostrar !== false, sugerir: e.sugerir !== false });
        if (r && r.gostos) ui.user.gostos = r.gostos;
        ui.gsug = undefined; ui.ged = null; if (ui.gview && ui.gview.me) ui.gview.itens = gMeus(); toast('Hobbies e gostos salvos.');
        closeModal();
      } catch (err) { e.busy = false; el.disabled = false; el.textContent = 'Salvar'; const fe = document.getElementById('formError'); if (fe) fe.textContent = err.message; else toast(err.message); }
      return;
    }
    if (a === 'gs-follow') {
      const p = ((ui.gsug && ui.gsug.people) || []).find((x) => x.id === el.dataset.id); if (!p) return;
      const prev = p.st; p.st = !prev; render();
      try { await Store.follow(p.id); maybeAskPush(); } catch (err) { p.st = prev; render(); toast(err.message); }
      return;
    }
    if (a === 'links-list') { ui.linksView = el.dataset.k === 'me' ? ui.user.links : (ui.viewUser && ui.viewUser.links) || []; return openOver('linksview'); }
    if (a === 'links-edit') {
      const k = el.dataset.k;
      if (k === 'me') { const f = document.querySelector('form[data-form="profile"]'); if (f) ui.pfDraft = Object.fromEntries(new FormData(f)); }
      if (k === 'ofc') { const f = document.querySelector('form[data-form="ofcp"]'); if (f && ui.ofcEd) ui.ofcEd.bio = String(new FormData(f).get('bio') || ''); }
      ui.lk = { k, links: (k === 'ofc' ? ui.ofcEd.links : ui.user.links || []).map((x) => ({ ...x })) };
      return openOver('linksedit');
    }
    if (a === 'link-open-edit') { const i = Number(el.dataset.i); const x = ui.lk.links[i] || { url: '', title: '' }; ui.lk.cur = { i, url: x.url, title: x.title }; openOver('linkform'); setTimeout(() => { const f = document.getElementById(i < 0 ? 'lkurl' : 'lktitle'); if (f) f.focus(); }, 60); return; }
    if (a === 'link-save' || a === 'link-del') {
      const e = ui.lk, c = e && e.cur; if (!c) return;
      const next = e.links.slice();
      if (a === 'link-del') next.splice(c.i, 1);
      else {
        const url = normUrlC(document.getElementById('lkurl').value), title = document.getElementById('lktitle').value.trim().replace(/\s+/g, ' ').slice(0, 30);
        const fe = document.getElementById('formError');
        if (!url) { if (fe) fe.textContent = 'Link inválido. Use um endereço que comece com http:// ou https://.'; return; }
        if (c.i < 0) { if (next.length >= 3) return toast('No máximo 3 links.'); next.push({ url, title }); } else next[c.i] = { url, title };
      }
      try {
        const r = e.k === 'ofc' ? await Store.saveOfcProfile({ bio: ui.ofcEd.bio, links: next }) : await Store.saveProfile({ links: next });
        e.links = r.links || next; e.cur = null;
        if (e.k === 'ofc') { ui.ofcEd.links = e.links; if (ui.viewUser && ui.viewUser.official) ui.viewUser.links = e.links; if (ui.ofcProf && ui.ofcProf.u) ui.ofcProf.u.links = e.links; } else ui.user.links = e.links;
        toast(a === 'link-del' ? 'Link removido.' : 'Link salvo.'); closeModal(); return;
      } catch (er) { toast(er.message); return; }
    }
    if (a === 'ofc-more') { el.disabled = true; el.textContent = 'Carregando…'; return loadOfcProf(true); }
    if (a === 'ofc-edit') { const v = ui.modal === 'user' && ui.viewUser && ui.viewUser.official ? ui.viewUser : (ui.ofcProf && ui.ofcProf.u) || ui.viewUser; ui.ofcEd = { bio: v.bio || '', links: (v.links || []).map((x) => ({ ...x })) }; return openOver('ofcedit'); }
    if (a === 'open-link') { const u = String(el.dataset.url || ''); if (!/^https?:\/\//i.test(u)) return; ui.linkUrl = u; return openOver('link'); }
    if (a === 'link-opened') { return closeModal(); }
    if (a === 'copy-link') {
      const u = el.dataset.url || SITE;
      try { await navigator.clipboard.writeText(u); } catch { const t = document.createElement('textarea'); t.value = u; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch { /* ignorado */ } t.remove(); }
      const so = ui.modal === 'shareout' && ui.shareOut;
      if (so) { so.copied = true; so.copyFail = false; soNote(SO_TIP); render(); return; }
      toast('Link copiado'); return;
    }
    if (a === 'union') { try { await Store.toggleUnion(); ui.union = await Store.union(); render(); } catch (e) { toast(e.message); } return; }
    if (a === 'open-announce') { ui.postComm = null; ui.postCat = 'aviso'; ui.postOfc = true; ui.photoBlob = null; ui.postTry = null; ui.photoKey = null; return ui.modal ? openOver('post') : openModal('post'); }
    if (a === 'open-news') { ui.newsBlob = null; ui.newsKind = 'news'; ui.newsCap = ''; if (ui.modal) openOver('news'); else openModal('news'); return; }
    if (a === 'news-kind') { const ta = document.querySelector('[data-form="news"] textarea[name="cap"]'); ui.newsCap = ta ? ta.value : ''; ui.newsKind = el.dataset.v === 'novidade' ? 'novidade' : 'news'; render(); return; }
    if (a === 'news-pick') { const fi = document.getElementById('newsIn'); if (fi) fi.click(); return; }
    if (a === 'open-notifs') {
      ui.notifs = null; ui.nbox = atuOn() ? 'unirad' : 'eu'; openModal('notifs');
      return loadNotifs();
    }
    if (a === 'nbox') { ui.nbox = el.dataset.v === 'unirad' ? 'unirad' : 'eu'; ui.notifs = null; render(); return loadNotifs(); }
    if (a === 'atu-open') return ui.modal ? openOver('atu') : openModal('atu');
    if (a === 'atu-off') { atuSet(false); render(); toast('Você voltou à sua conta pessoal.'); return; }
    if (a === 'atu-pick') {
      if (el.dataset.v !== 'ofc') { const was = atuOn(); atuSet(false); closeModal(); if (was) toast('Você voltou à sua conta pessoal.'); return; }
      if (atuOn()) return closeModal();
      try { const st = await Store.ofcStatus(); if (st.unlocked) { atuSet(true); closeModal(); toast('Agora você atua como UniRad.'); return; } } catch (e) { toast(e.message); return; }
      return openOver('atupw');
    }
    if (a === 'pa-yes') { document.querySelector('.pushask')?.remove(); try { localStorage.setItem('unirad-push-ask', String(Date.now())); } catch { /* ok */ } if (await enablePush()) render(); return; }
    if (a === 'pa-no') { document.querySelector('.pushask')?.remove(); try { localStorage.setItem('unirad-push-ask', String(Date.now())); } catch { /* ok */ } return; }
    if (a === 'push-retry') { if (await enablePush()) { closeModal(); render(); } return; }
    if (a === 'enable-push') { if (await enablePush()) render(); return; }
    if (a === 'open-agd') { ui.agd = null; openModal('agd'); try { ui.agd = await Store.agendados(); } catch (e) { toast(e.message); ui.agd = { itens: [], pode: podeAgendar(), max: 10 }; } if (ui.modal === 'agd') render(); return; }
    if (a === 'agd-edit') { ui.agdEd = el.dataset.id; return openOver('agdedit'); }
    if (a === 'agd-cancel') {
      if (!confirm('Cancelar este post agendado? Ele não vai ser publicado.')) return;
      try { await Store.cancelAgendado(el.dataset.id); } catch (e) { if (e.status !== 404) return toast(e.message); }
      if (ui.agd) ui.agd.itens = ui.agd.itens.filter((x) => x.id !== el.dataset.id);
      toast('Post agendado cancelado.'); return render();
    }
    if (a === 'open-saved') { ui.bookmarks = null; openModal('saved'); try { ui.bookmarks = (await Store.saved()).posts; } catch (e) { toast(e.message); } if (ui.modal === 'saved') render(); return; }
    if (a === 'saved-open') return openPost(el.dataset.id);
    if (a === 'saved-remove') { const id = el.dataset.id; const prev = ui.bookmarks; ui.bookmarks = (prev || []).filter((x) => x.id !== id); const fp = findPost((x) => x.id === id); if (fp) fp.saved = false; render(); try { await Store.savePost(id); } catch (e) { ui.bookmarks = prev; render(); toast(e.message); } return; }
    if (a === 'save-post') {
      const id = el.dataset.id, fp = findPost((x) => x.id === id); if (!fp) return;
      /* marca em todas as listas onde o post aparece; o redesenho troca só o botão dele */
      const setSaved = (v) => {
        for (const l of postHolders()) for (const x of l || []) if (x.id === id) x.saved = v;
        const fp2 = !ui.modal && ui.tab === 'inicio' && (ui.posts || []).find((x) => x.id === id);
        if (!(fp2 && patchCard(fp2))) render();
      };
      const was = !!fp.saved; setSaved(!was);
      try { const r = await Store.savePost(id); if (!!r.saved !== !was) setSaved(!!r.saved); toast(r.saved ? 'Post salvo.' : 'Removido dos salvos.'); ui.bookmarks = null; } catch (e) { setSaved(was); toast(e.message); }
      return;
    }
    if (a === 'ofc-sg-hide') { try { localStorage.setItem(OFC_SG_KEY, String(Date.now())); } catch { /* ignorado */ } return render(); }
    if (a === 'ofc-follow') { if (!ui.user) return; ui.user.ofc = true; render(); try { await Store.follow('unirad'); toast('Pronto! Você segue o UniRad.'); maybeAskPush(); } catch (e) { ui.user.ofc = false; render(); toast(e.message); } return; }
    if (a === 'selo-info') { toast(seloTxt(el.dataset.v)); return; }
    if (a === 'ofc-info') { toast('Conta oficial do UniRad: publicações da equipe fundadora.'); return; }
    if (a === 'open-following') { ui.fol = null; openModal('followers'); try { ui.fol = await Store.requests(); } catch (e) { toast(e.message); } if (ui.modal === 'followers') { render(); setTimeout(() => { const s = document.getElementById('folFollowing'); if (s) s.scrollIntoView({ block: 'start' }); }, 60); } return; }
    if (a === 'fol-unfollow') { const id = el.dataset.id; if (!ui.fol) return; const prev = ui.fol.following; ui.fol.following = prev.filter((x) => x.id !== id); if (ui.user && ui.user.following) ui.user.following -= 1; render(); try { await Store.follow(id); } catch (e) { ui.fol.following = prev; render(); toast(e.message); } return; }
    if (a === 'open-blocked') { ui.blk = null; openModal('blocked'); try { ui.blk = (await Store.blocked()).people; } catch (e) { toast(e.message); ui.blk = []; } if (ui.modal === 'blocked') render(); return; }
    if (a === 'blk-unblock') {
      const id = el.dataset.id; el.disabled = true;
      try { await Store.blockUser(id, false); } catch (e) { el.disabled = false; toast(e.message); return; }
      ui.blk = (ui.blk || []).filter((x) => x.id !== id); if (ui.modal === 'blocked') render(); toast('Pessoa desbloqueada.'); refresh({ quiet: true }); return;
    }
    if (a === 'open-followers') { ui.fol = null; openModal('followers'); try { ui.fol = await Store.requests(); } catch (e) { toast(e.message); } if (ui.modal === 'followers') render(); return; }
    if (a === 'req') {
      const id = el.dataset.id, act = el.dataset.act;
      try { await Store.answerRequest(id, act); } catch (e) { return toast(e.message); }
      if (ui.fol) {
        const r = ui.fol.requests.find((x) => x.id === id);
        ui.fol.requests = ui.fol.requests.filter((x) => x.id !== id);
        if (act === 'approve' && r) ui.fol.followers.unshift(r);
        if (act === 'remove') ui.fol.followers = ui.fol.followers.filter((x) => x.id !== id);
        if (act !== 'remove') ui.user.pending = ui.fol.requests.length;
      }
      return render();
    }
    if (a === 'toggle-pw') {
      const inp = el.parentElement.querySelector('input'); const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password'; el.innerHTML = ic(show ? 'eyeoff' : 'eye', 22); el.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha'); return;
    }
    if (a === 'boot-retry') { location.reload(); return; }
    if (a === 'su-kind') { ui.sdEst = el.dataset.v === 'est'; return render(); }
    if (a === 'go-signup') { ui.screen = 'signup'; ui.signupStep = 1; ui.t0 = Date.now(); pushH(); return render(); }
    if (a === 'signup-back') { history.back(); return; }
    if (a === 'inst-hide') { try { localStorage.setItem('unirad_inst_hide', String(Date.now() + 7 * 86400000)); } catch { /* ignorado */ } return render(); }
    if (a === 'install') {
      if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch { /* ignorado */ } installEvt = null; return render(); }
      if (!ui.user) { openRootModal(modalInstall()); return; }
      return openModal('install');
    }
    if (a === 'toggle-month') {
      const k = el.dataset.m;
      if (k in ui.dsel) delete ui.dsel[k]; else ui.dsel[k] = 0;
      updateDelayCal();
      if (k in ui.dsel) { const inp = document.querySelector(`.drow[data-m="${k}"] input`); if (inp) inp.focus(); }
      return;
    }
    if (a === 'dyear') { ui.dy = Math.min(new Date().getFullYear(), ui.dy + Number(el.dataset.d)); if (ui.dy < 2000) ui.dy = 2000; updateDelayCal(); return; }
    if (a === 'vote') {
      const i = Number(el.dataset.i); const fp = findPost((x) => x.id === el.dataset.id); const sp = ui.srPost && ui.srPost.id === el.dataset.id ? ui.srPost : null;
      for (const p of new Set([fp, sp])) if (p && p.poll && p.poll.options) {
        const pl = p.poll;
        if (pl.voted !== null && pl.voted !== undefined) { pl.options[pl.voted].n--; pl.total--; }
        if (pl.voted === i) pl.voted = null; else { pl.options[i].n++; pl.total++; pl.voted = i; }
      }
      render();
      try { await Store.vote(el.dataset.id, i); } catch (e) { toast(e.message); }
      return syncPost(el.dataset.id);
    }
    if (a === 'copy-link') { const u = el.dataset.url || SITE; try { await navigator.clipboard.writeText(u); toast('Link copiado.'); } catch { toast(u); } return; }
    if (a === 'pick-cover') { const f = el.closest('form'); f.elements.cover.value = el.dataset.v; f.querySelectorAll('.cvsw').forEach((b) => b.classList.toggle('on', b === el)); const pv = document.querySelector('.cvprev'); return; }
    if (a === 'open-calc') return openModal('calc');
    /* Suporte direto UniRad (só quem tem plano; o servidor confere): abre a conversa com a conta oficial */
    if (a === 'open-suporte') { try { const r = await Store.suporte(); return openChat(r.id, { id: 'unirad', name: 'UniRad', avatar: '', verified: false, official: true }); } catch (e) { toast(e.message); } return; }
    if (a === 'open-cons') return openModal('cons');
    if (a === 'nr-retry') { ui.nr = null; nrLoad(); return; }
    if (a === 'dr-go') { const t = document.getElementById(el.dataset.v); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (a === 'calc-mode') { ui.calc.mode = el.dataset.v; return render(); }
    if (a === 'calc-esc') {
      const k = el.dataset.v; ui.calc.esc = k;
      if (k !== 'outra') { const [w, r] = k.split('x').map(Number); ui.calc.dur = w; ui.calc.n = String(Math.round(720 / (w + r))); }
      return render();
    }
    if (a === 'calc-dur') { ui.calc.dur = Number(el.dataset.v); document.querySelectorAll('#calcDur .chip2').forEach((b) => b.classList.toggle('on', b.dataset.v === el.dataset.v)); const out = document.getElementById('calcOut'); if (out) out.innerHTML = calcOutHtml(); return; }
    if (a === 'open-tag') { ui.sr = { q: '#' + el.dataset.tag, type: 'tudo', res: null, busy: false }; ui.modal = null; openModal('search'); return runSearch(0); }
    if (a === 'open-search') { ui.sr = { q: '', type: 'tudo', res: null, busy: false }; ui.srhAsk = false; if (!ui.trend && Store.mode === 'api' && ui.user) Store.trending().then((r) => { ui.trend = r.tags || []; const o = document.getElementById('srres'); if (o && ui.modal === 'search' && ui.sr && ui.sr.q.trim().length < 2) o.innerHTML = srResults(); }).catch(() => {}); return openModal('search'); }
    if (a === 'sr-tag') { if (!ui.sr) return; ui.sr.q = '#' + el.dataset.tag; const i = document.getElementById('srq'); if (i) i.value = ui.sr.q; srhAdd({ k: 't', q: ui.sr.q }); return runSearch(0); }
    if (a === 'sr-atalho') {
      /* sai da busca e faz o mesmo que o atalho do Início; o voltar volta para onde estava antes da busca */
      const to = el.dataset.to; closeModal(); await new Promise((r) => setTimeout(r, 0));
      if (to === 'vagas') { if (ui.tab !== 'inicio') { leaveHome(); ui.tab = 'inicio'; } ui.cat = 'vagas'; window.scrollTo(0, 0); return refresh({ quiet: true }); }
      const b = document.createElement('button'); b.dataset.action = to; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); return;
    }
    if (a === 'sr-post') { if (ui.sr) srhAdd({ k: 't', q: ui.sr.q }); return openPost(el.dataset.id); }
    if (a === 'srh-all') { ui.srhAsk = false; return openOver('srhall'); }
    if (a === 'srh-ask' || a === 'srh-no' || a === 'srh-del' || a === 'srh-clear') {
      if (a === 'srh-del' || a === 'srh-clear') { const l = srhList(); if (a === 'srh-del') l.splice(Number(el.dataset.i), 1); srhSave(a === 'srh-del' ? l : []); }
      ui.srhAsk = a === 'srh-ask';
      if (ui.modal === 'srhall') return render();
      const o = document.getElementById('srres'); if (o && ui.modal === 'search') { o.innerHTML = srResults(); presAgenda(); } return;
    }
    if (a === 'srh-q') { const x = srhList()[Number(el.dataset.i)]; if (!x || !ui.sr) return; if (ui.modal === 'srhall') { closeModal(); await new Promise((r) => setTimeout(r, 0)); } ui.sr.q = x.q; srhAdd(x); const i = document.getElementById('srq'); if (i) i.value = x.q; return runSearch(0); }
    if (a === 'sr-type') { ui.sr.type = el.dataset.v; document.querySelectorAll('.srtabs button').forEach((b) => b.classList.toggle('on', b.dataset.v === ui.sr.type)); return runSearch(0); }
    if (a === 'invite') { ev.preventDefault(); return openModal('invite'); }
    if (a === 'ppl-invite') return openOver('invite');
    if (a === 'ofc-fb' && atuOn()) { ui.ofcMsg = null; openOver('ofcmsg'); loadOfcMsg(); return; }
    if (a === 'notif-ofcdm') { if (!atuOn()) { toast('Para responder, troque para UniRad em "Atuar como".'); return; } return openChat(el.dataset.id, { id: 'unirad-x', name: el.dataset.name || 'Conversa', avatar: '', verified: false }); }
    if (a === 'open-inbox') { const c = chatState(); c.view = 'list'; c.q = ''; openModal('inbox'); loadInbox(); return; }
    if (a === 'chat-list') { const c = chatState(); c.view = 'list'; c.q = ''; render(); loadInbox(); return; }
    if (a === 'chat-new') { const c = chatState(); c.view = 'new'; c.q = ''; c.people = null; render(); try { c.people = (await Store.chatPeople()).people; } catch (e) { c.people = []; toast(e.message); } if (ui.modal === 'inbox' && c.view === 'new') { const b = document.getElementById('chlist'); if (b) b.innerHTML = chatPeopleHtml(); } return; }
    if (a === 'chat-open' && Date.now() - (ui.lpAt || 0) < 700) return;
    if (a === 'chat-open' && ev.target.closest && ev.target.closest('.chrow .avatar') && el.dataset.uid) {
      const id = el.dataset.uid, u = await Store.getUser(id); if (!u) return;
      ui.viewUser = u; ui.userPosts = null; ui.uTab = 'posts'; openOver('user');
      if (!u.restricted) Store.userPosts(id).then((r) => { if (ui.viewUser && ui.viewUser.id === id) { ui.userPosts = r.posts; if (ui.modal === 'user') render(); } }).catch(() => { ui.userPosts = []; });
      return;
    }
    if (a === 'chatrow-profile') { const r = chatState().rowMenu; closeModal(); if (!r) return; const u = await Store.getUser(r.uid).catch(() => null); if (!u) return; ui.viewUser = u; ui.userPosts = null; ui.uTab = 'posts'; openOver('user'); if (!u.restricted) Store.userPosts(r.uid).then((q) => { if (ui.viewUser && ui.viewUser.id === r.uid) { ui.userPosts = q.posts; if (ui.modal === 'user') render(); } }).catch(() => { ui.userPosts = []; }); return; }
    if (a === 'chatrow-mute') { const c = chatState(), r = c.rowMenu; closeModal(); if (!r) return; try { await Store.chatMute(r.id, !r.muted); } catch (e) { toast(e.message); return; } const x = (c.list || []).find((y) => y.id === r.id); if (x) x.muted = !r.muted; toast(!r.muted ? 'Avisos silenciados.' : 'Avisos reativados.'); return render(); }
    if (a === 'chatrow-clear') { const c = chatState(), r = c.rowMenu; closeModal(); if (!r) return; if (!confirm(`Excluir a conversa com ${r.name}? Ela some só para você.`)) return; try { await Store.chatClear(r.id); } catch (e) { toast(e.message); return; } c.list = (c.list || []).filter((y) => y.id !== r.id); toast('Conversa excluída.'); loadInbox(); return render(); }
    if (a === 'qd-abrir') return qdAbrir(el.dataset.id);
    if (a.startsWith('qd-')) return qdAcao(a, el);
    if (a.startsWith('qzc-')) return qzcAcao(a, el);
    if (a === 'qz-recolher' || a === 'qz-expandir') return qzRecolheAcao(a);
    if (a.startsWith('qz-')) { if (a === 'qz-abrir') return quizAbrir(); if (a.startsWith('qz-adm') || a.startsWith('qz-imp')) return qzAdmAcao(a, el); return quizAcao(a, el); }
    if (a === 'chat-fig') { const c = chatState(); const i = document.getElementById('chin'); if (i) c.draft = i.value; c.figOpen = !c.figOpen; return chatFootPaint(); }
    if (a === 'cmt-fig') { ui.cFigOpen = ui.cFigOpen === el.dataset.id ? null : el.dataset.id; return figCmtPaint(); }
    if (a === 'fig-close') { if (chatState().figOpen) { chatState().figOpen = false; chatFootPaint(); } if (ui.cFigOpen) { ui.cFigOpen = null; figCmtPaint(); } return; }
    if (a === 'fig-pick') { return figPick(el.dataset.k, el.dataset.ctx); }
    if (a === 'chat-clear') { const c = chatState(), t = c.cur; if (ui.modal === 'cmenu') closeModal(); if (!t || !confirm(`Excluir a conversa com ${t.other.name}? Ela some só para você.`)) return; try { await Store.chatClear(t.id); } catch (e) { toast(e.message); return; } c.list = (c.list || []).filter((y) => y.id !== t.id); toast('Conversa excluída.'); closeModal(); loadInbox(); return render(); }
    if (a === 'chat-open') { const x = (chatState().list || []).find((y) => y.id === el.dataset.id); return openChat(el.dataset.id, x && x.other); }
    if (a === 'chat-start') { const p = (chatState().people || []).find((y) => y.id === el.dataset.id); const r = await Store.chatWith(el.dataset.id); chatState().view = 'list'; return openChat(r.id, p); }
    if (a === 'chat-with') { const u = ui.viewUser; const r = await Store.chatWith(el.dataset.id); return openChat(r.id, u ? { id: u.id, name: u.name, avatar: u.avatar || '', verified: !!u.verified, verde: u.verde || '' } : null); }
    if (a === 'chat-back') { loadInbox(); return closeModal(); }
    if (a === 'chat-send') { return chatSendNow(); }
    if (a === 'chat-attach') { const f = document.getElementById('chfile'); if (f) f.click(); return; }
    if (a === 'chat-zoom') { ui.zoomSrc = el.dataset.src; ui.zoomUid = null; return openOver('zoom'); }
    if (a === 'chat-reply-cancel') { const c = chatState(); c.reply = null; const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const i = document.getElementById('chin'); if (i) { i.value = c.draft || ''; chatGrow(i); } } return; }
    if (a === 'cm-reply') {
      const c = chatState(), m = c.cur.msgs.find((x) => x.id === c.menu.id); closeModal(); if (!m) return;
      c.reply = { id: m.id, mine: m.mine, text: m.text || (m.image ? '📷 Foto' : m.card ? '👤 Perfil' : m.post ? '📰 Publicação' : m.story ? '⚡ Status' : '') };
      const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const i = document.getElementById('chin'); if (i) { i.value = c.draft || ''; i.focus(); } }
      return;
    }
    if (a === 'em-tab') {
      const sc = document.getElementById('emscroll'), q = document.getElementById('emq'); if (!sc) return;
      if (q && q.value) { q.value = ''; sc.innerHTML = emojiGridHtml(sc.dataset.a || 'cm-react'); }
      const i = +el.dataset.i, sec = document.getElementById(i === 0 ? 'emsec-0' : 'emsec-' + i);
      if (sec) sc.scrollTo({ top: sec.offsetTop - 4, behavior: 'smooth' });
      document.querySelectorAll('#emtabs button').forEach((b) => b.classList.toggle('on', b === el));
      return;
    }
    if (a === 'cm-more') { const c = chatState(); if (c.menu) c.menu.more = true; return render(); }
    if (a === 'cm-react') {
      const c = chatState(), mid = c.menu.id, e = el.dataset.e, m = c.cur.msgs.find((x) => x.id === mid);
      const from = el.getBoundingClientRect();
      closeCmenuQuiet(); if (!m) return;
      if (m.myReaction !== e) rxUsed(e);
      return reactNow(c.cur.id, m, e, { from });
    }
    if (a === 'chat-older') {
      const c = chatState(), t = c.cur; if (!t || !t.msgs || t.olderBusy) return;
      const first = t.msgs.find((m) => !m.pending); if (!first) return;
      t.olderBusy = true; chatPaint({ keepBottom: false });
      try {
        const r = await Store.chatOpen(t.id, true, CHAT_TIMEOUT, { before: first.id });
        if (chatState().cur !== t) return;
        /* fica na mesma mensagem que estava lendo: mede onde ela está antes e corrige depois */
        const box = document.getElementById('chmsgs'), sel = `[data-id="${first.id}"]`, a0 = box && box.querySelector(sel), y0 = a0 ? a0.getBoundingClientRect().top : 0;
        const have = new Set(t.msgs.map((m) => m.id)), add = r.messages.filter((m) => !have.has(m.id));
        t.old = add.concat(t.old || []); t.msgs = add.concat(t.msgs); t.more = !!r.more; t.olderBusy = false;
        t.sig = chatSig({ otherRead: t.otherRead, canSend: t.canSend, messages: t.msgs });
        chatPaint({ keepBottom: false });
        const a1 = box && box.querySelector(sel); if (a0 && a1) box.scrollTop += a1.getBoundingClientRect().top - y0;
      } catch (e) { t.olderBusy = false; chatPaint({ keepBottom: false }); toast(e.message); }
      return;
    }
    if (a === 'chat-post') { const c = chatState(), m = c.cur.msgs.find((x) => x.id === el.dataset.id); if (m && m.post && !m.post.gone) { await cardGo(el); openPost(m.post.id); } return; }
    if (a === 'post-send') { const p = findPost((x) => x.id === el.dataset.id); if (!p) return; ui.sharePost = p; return openShareTo({ kind: 'post', id: p.id, name: '' }); }
    if (a === 'post-to-status') {
      const p = ui.sharePost; if (!p) return;
      stZera(); ui.stFoto=false; return openModal('stedit');
      return;
    }
    if (a === 'stedit-desc') {
      /* toque no cartão: mostra ou esconde o cabeçalho e a mini descrição (só muda o cartão, sem redesenhar a tela) */
      const p = ui.sharePost; if (!p || !p.image) return;
      if (Date.now() - (ui.stArrastouEm || 0) < 250) return; /* foi um arrastar, não um toque */
      ui.stDesc = !ui.stDesc; ui.stDicaVista = true;
      el.classList.toggle('desc', ui.stDesc); el.setAttribute('aria-expanded', String(ui.stDesc));
      const d = document.querySelector('#sed .sed-dica'); if (d) d.remove();
      return;
    }
    /* voltar: com painel aberto fecha só o painel; sem painel e com edição, pergunta antes ("Descartar edição?") */
    if (a === 'stedit-back') { if (ui.stX) { ui.stX = null; ui.stLinkEd = null; return render(); } if(ui.stPanel)return stPanelSet(''); if(filaVolta())return; if(stEditado()){ ui.stSair=true; pushH(); return render(); } return closeModal(); }
    if (a === 'stedit-nada') return;
    if (a === 'sed-troca') { const i = document.getElementById('sedTrocaIn'); if (i) i.click(); return; }
    if (a === 'stedit-sair-nao') { if(!ui.stSair)return; ui.stSair=false; popSilently(); return render(); }
    if (a === 'stedit-sair-sim') { ui.stSair=false; ui.skipPop=1; history.go(-2); if(ui.stVezBase){ vezSai(); ui.modal=(ui.stk||[]).pop()||null; if(!ui.modal)ui.stk=[]; return render(); } if(ui.stFoto){ snLimpa(); ui.modal='snew'; return render(); } ui.modal=null; ui.stk=[]; return render(); }
    if (a === 'stedit-anon') { if(!ui.sn||atuOn()||ui.sn.semAnon)return; ui.sn.anon=!ui.sn.anon; return render(); }
    if (a === 'stedit-text') { if(Date.now()-(ui.stArrastouEm||0)<250)return; stPanelSet(ui.stPanel==='text'?'':'text'); setTimeout(()=>{const i=document.getElementById('sttextin'); if(i){i.focus(); const n=i.value.length; i.setSelectionRange(n,n);}},50); return; }
    /* cor e fonte mudam na hora, sem redesenhar (o texto não perde o foco e o teclado continua aberto) */
    if (a === 'stedit-color') { stSave(); ui.stColor=el.dataset.c; el.parentNode.querySelectorAll('button').forEach((b)=>b.classList.toggle('on', b===el)); const t=document.getElementById('sttextin'); if(t){t.style.color=ui.stColor; t.focus({preventScroll:true});} return; }
    if (a === 'stedit-font') { stSave(); ui.stFont=el.dataset.f; el.parentNode.querySelectorAll('button').forEach((b)=>b.classList.toggle('on', b===el)); const t=document.getElementById('sttextin'); if(t){t.style.fontFamily=(ST_FONTS.find((f)=>f[0]===ui.stFont)||ST_FONTS[0])[2]; stTextoAltura(t); t.focus({preventScroll:true});} return; }
    if (a === 'stedit-leg') { if(Date.now()-(ui.stArrastouEm||0)<250)return; ui.stTecVisto=false; stPanelSet('leg'); setTimeout(()=>{const i=document.getElementById('stcapin'); if(i){i.focus(); const n=i.value.length; i.setSelectionRange(n,n);}},50); return; }
    if (a === 'stedit-leg-ok') { stSave(); return stPanelSet(''); }
    if (a === 'stedit-text-ok') { stSave(); return stPanelSet(''); }
    if (a === 'stedit-mention') { if(ui.stPanel!=='mention')ui.stSel=[...(ui.stMentions||[])]; stPanelSet(ui.stPanel==='mention'?'':'mention'); if(ui.stPeople==null){try{const r=await Store.stSugeridos(); ui.stPeople=r.people||[];}catch{ui.stPeople=[];} if(ui.modal==='stedit')render();} setTimeout(()=>{const i=document.getElementById('stmin'); if(i)i.focus();},50); return; }
    if (a === 'stedit-mention-pick') { ui.stSel=ui.stSel||[]; const n=el.dataset.name; if(el.dataset.id){ ui.stMenId=ui.stMenId||{}; ui.stMenId[n]=el.dataset.id; } const tira=ui.stSel.includes(n); ui.stSel=tira?ui.stSel.filter(x=>x!==n):[...ui.stSel,n]; if(tira){ /* desmarcar vale na hora, mesmo sem "Adicionar" (que apaga quando ninguém fica marcado) */ ui.stMentions=(ui.stMentions||[]).filter(x=>x!==n); ui.stMention=ui.stMentions[0]||''; } stMarcaUi(); toast(tira?'Marcação removida':`Você marcou ${n}`, false, 2000); return; }
    if (a === 'stedit-mention-add') { ui.stMentions=[...(ui.stSel||[])]; ui.stMention=ui.stMentions[0]||''; return stPanelSet(''); }
    if (a === 'stedit-poll') { if(Date.now()-(ui.stArrastouEm||0)<250)return; if(ui.stPanel!=='poll') ui.stPollRasc = ui.stPoll ? { q: ui.stPoll.q, ops: [...(ui.stPoll.ops || [ui.stPoll.a, ui.stPoll.b])] } : { q: '', ops: ['Sim', 'Não'] }; stPanelSet(ui.stPanel==='poll'?'':'poll'); setTimeout(()=>{const i=document.getElementById('stpq'); if(i)i.focus();},50); return; }
    if (a === 'stedit-poll-ok') { const r=stEnqLe(); if(!stEnqValida(r))return; ui.stPoll=stEnqLimpa(r); ui.stPollRasc=null; return stPanelSet(''); }
    /* enviar: um envio por vez ("Enviando…"); deu certo, fecha e confirma; falhou, mostra o erro e mantém tudo para tentar de novo.
       PR 7a: legenda e adesivos vão separados (stAdesPedido) e ficam salvos no status. */
    if (a === 'stedit-send') {
      const p=ui.sharePost; if(!p||ui.stEnviando)return; stSave();
      const cap=(document.getElementById('stcapin')||{}).value||ui.stCap||'';
      const caption=cap.trim(), stickers=stAdesPedido(!!p.foto, !p.foto && !!p.image);
      ui.stEnviando=true; render();
      if (p.foto) {
        /* foto minha: o mesmo envio da tela antiga (mesma foto já reduzida, mesmo upload, anônimo e "como UniRad" como antes) */
        const n=ui.sn; if(!n||!(n.blob||n.key)){ ui.stEnviando=false; render(); return toast('Tire ou escolha uma foto.'); }
        try { const image=n.key||await Store.upload(n.blob); /* resultado compartilhado: a mesma foto do status, sem enviar de novo */ const ofc=atuOn();
          let stickers2=stickers; if (ui.stDraw && ui.stDraw.strokes.length) { const R=(document.getElementById('sedPalco')||document.body).getBoundingClientRect(); const key=await drawCamada(R.width,R.height); if (key) { stickers2=stickers2||{w:Math.round(R.width),h:Math.round(R.height),items:[{k:'img',x:0,y:0,s:1,r:0}],men:[]}; stickers2.items.push({k:'draw',x:0,y:0,s:1,r:0,key}); } } /* Fase 4: o desenho vai como camada própria */
          { const fi=stickers2&&stickers2.items.find((x)=>x.k==='foto'); if (fi&&!fi.key) { const f2=ui.stFoto2; fi.key=f2.key=f2.key||await Store.upload(f2.blob,{w:f2.w,h:f2.h}); } } /* Fase 5: a foto por cima vai pelo mesmo envio de fotos */
          await Store.createStory({text:caption,caption,stickers:stickers2,bg:0,image,anon:!ofc&&!!n.anon,asOfc:ofc,...vezPedido(n),...(ui.stVezBase&&n.key?{vezBase:ui.stVezBase}:{})}); } /* oficial só com o modo UniRad ligado; o servidor confere de novo que é o fundador */
        catch(e) { ui.stEnviando=false; if(ui.modal==='stedit') render(); return toast(e.message||'Não foi possível enviar. Tente de novo.'); }
        ui.stEnviando=false; if(n.url&&!n.key)URL.revokeObjectURL(n.url); ui.sn=null; ui.stFoto=false; ui.stRes=null; ui.stNota=null; ui.stVezBase=null; stopCam(); ui.modal=null; ui.stk=[]; ui.skipPop=1; history.go(-2); render(); toast('Status publicado.'); loadStories(); return;
      }
      const ofcP=atuOn(); try { await Store.createStory({fromPost:p.id,bg:Math.floor(Math.random()*6),anon:!ofcP&&!!(ui.user&&ui.user.anon),asOfc:ofcP,caption,stickers}); ui.stEnviando=false; closeModal(); toast(ofcP?'Compartilhado no status do UniRad.':'Compartilhado no seu status.', false, 2500, true); loadStories(); }
      catch(e) { ui.stEnviando=false; if(ui.modal==='stedit') render(); toast(e.message||'Não foi possível enviar. Tente de novo.'); }
      return;
    }
    if (a === 'post-to-chat') { const p = ui.sharePost; if (p) openShareTo({ kind: 'post', id: p.id, name: '' }); return; }
    if (a === 'shareto-send') {
      const sh = ui.shareTo; if (!sh) return;
      if (sh.kind === 'quiz' && sh.desafio) {
        try { await Store.qdConvidar(sh.desafio, el.dataset.id); const r = await Store.chatWith(el.dataset.id); await Store.chatSend(r.id, { text: qdMsg(sh.url) }); toast('Desafio enviado.'); } catch (e) { return toast(e.message); }
        return closeModal();
      }
      try { const r = await Store.chatWith(el.dataset.id); await Store.chatSend(r.id, sh.kind === 'quiz' ? { text: `Te desafio no “Que exame é esse?” do UniRad! Fiz ${sh.pts} pontos hoje. Topa? ${location.origin}/?go=quiz` } : sh.kind === 'curso' ? `${sh.name} · ${sh.preco}\nVeja no UniRad: ${sh.url}` : sh.kind === 'story' ? { kind: 'story', ref: sh.storyId } : { kind: sh.kind || 'profile', ref: sh.id }); toast(sh.kind === 'quiz' ? 'Desafio enviado.' : sh.kind === 'curso' ? 'Curso enviado.' : sh.kind === 'story' ? 'Status enviado.' : sh.kind === 'post' ? 'Publicação enviada.' : 'Perfil enviado.'); } catch (e) { toast(e.message); return; }
      if (sh.kind === 'post') ui.stk = [];
      return closeModal();
    }
    if (a === 'shareto-other') { const sh = ui.shareTo; closeModal(); if (sh) await shareProfileExternal(sh.id, sh.name, sh.mine); return; }
    if (a === 'chat-tip-x') { chatTipDone(); return chatPaint(); }
    if (a === 'chat-bub') {
      /* dois toques = raio ⚡; um toque só abre o menu */
      const id = el.dataset.id, now = Date.now(), c = chatState();
      if (ui.dtId === id && now - ui.dtAt < 320) {
        clearTimeout(ui.dtT); ui.dtId = null; chatTipDone();
        const m = c.cur && c.cur.msgs.find((x) => x.id === id);
        if (m && c.cur.canSend && m.myReaction !== '⚡') { rxUsed('⚡'); bubBurst(el); reactNow(c.cur.id, m, '⚡', { burst: true }); }
        return;
      }
      ui.dtId = id; ui.dtAt = now; clearTimeout(ui.dtT);
      ui.dtT = setTimeout(() => { ui.dtId = null; chatTipDone(); c.menu = { kind: 'msg', id }; openOver('cmenu'); }, 300);
      return;
    }
    if (a === 'chat-conv-menu') { chatState().menu = { kind: 'conv' }; return openOver('cmenu'); }
    if (a === 'chat-profile') {
      const id = el.dataset.id || (chatState().cur && chatState().cur.other.id); if (!id) return;
      if (el.classList.contains('pcard')) await cardGo(el);
      const u = await Store.getUser(id); if (!u) return;
      ui.viewUser = u; ui.userPosts = null; ui.uTab = 'posts'; if (ui.modal === 'cmenu') { ui.modal = 'chat'; if (ui.stk) ui.stk.pop(); }
      openOver('user');
      if (!u.restricted) Store.userPosts(id).then((r) => { if (ui.viewUser && ui.viewUser.id === id) { ui.userPosts = r.posts; if (ui.modal === 'user') render(); } }).catch(() => { ui.userPosts = []; });
      return;
    }
    if (a === 'cm-copy') { const c = chatState(), m = c.cur.msgs.find((x) => x.id === c.menu.id); closeModal(); if (m) { try { await navigator.clipboard.writeText(m.text); toast('Mensagem copiada.'); } catch { toast('Não foi possível copiar.'); } } return; }
    if (a === 'cm-edit') {
      const c = chatState(), m = c.cur.msgs.find((x) => x.id === c.menu.id); closeModal(); if (!m) return;
      c.saved = c.draft; c.editing = m.id; c.draft = m.text;
      const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const inp = document.getElementById('chin'); if (inp) { inp.value = m.text; chatGrow(inp); inp.focus(); } }
      return;
    }
    if (a === 'chat-edit-cancel') { const c = chatState(); c.editing = null; c.draft = c.saved || ''; c.saved = ''; const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const inp = document.getElementById('chin'); if (inp) { inp.value = c.draft; chatGrow(inp); } } return; }
    if (a === 'cm-delete') {
      const c = chatState(), mid = c.menu.id; closeModal();
      if (!confirm('Apagar esta mensagem para os dois?')) return;
      try { await Store.chatDelete(c.cur.id, mid); } catch (e) { toast(e.message); return; }
      const m = c.cur.msgs.find((x) => x.id === mid); if (m) { m.deleted = true; m.text = ''; }
      chatPaint(); return;
    }
    if (a === 'cm-report') {
      const c = chatState(), mid = c.menu.id; closeModal();
      const why = await askReason(); if (!why) return;
      try { await Store.chatReport(c.cur.id, mid, why); toast('Denúncia enviada. Obrigado por avisar.'); } catch (e) { toast(e.message); }
      return;
    }
    if (a === 'block-user' || a === 'unblock-user') {
      const u = ui.viewUser, on = a === 'block-user'; if (!u || u.id !== el.dataset.id) return;
      if (on && !confirm(`Bloquear ${u.name}? Vocês deixam de se seguir e de ver as publicações, comentários e mensagens um do outro.`)) return;
      try { await Store.blockUser(u.id, on); } catch (e) { toast(e.message); return; }
      toast(on ? 'Pessoa bloqueada.' : 'Pessoa desbloqueada.');
      const nu = await Store.getUser(u.id).catch(() => null); if (!nu || !ui.viewUser || ui.viewUser.id !== u.id) return;
      ui.viewUser = nu; ui.userPosts = nu.restricted ? [] : null; if (ui.modal === 'user') render();
      if (!nu.restricted) Store.userPosts(u.id).then((r) => { if (ui.viewUser && ui.viewUser.id === u.id) { ui.userPosts = r.posts; if (ui.modal === 'user') render(); } }).catch(() => { ui.userPosts = []; });
      refresh({ quiet: true }); return;
    }
    if (a === 'report-user') {
      const why = await askReason(); if (!why) return;
      try { await Store.reportUser(el.dataset.id, why); toast('Denúncia enviada. Obrigado por avisar.'); } catch (e) { toast(e.message); }
      return;
    }
    if (a === 'chat-report') {
      const c = chatState(), t = c.cur; closeModal();
      const last = [...t.msgs].reverse().find(x => !x.mine && !x.deleted);
      if (!last) { toast('Não há mensagens dessa pessoa para denunciar.'); return; }
      const why = await askReason(); if (!why) return;
      try { await Store.chatReport(t.id, last.id, why); toast('Denúncia enviada. Obrigado por avisar.'); } catch (e) { toast(e.message); }
      return;
    }
    if (a === 'chat-mute') {
      const c = chatState(), t = c.cur, on = !t.muted; closeModal();
      try { await Store.chatMute(t.id, on); } catch (e) { toast(e.message); return; }
      t.muted = on; toast(on ? 'Avisos silenciados.' : 'Avisos reativados.'); return;
    }
    if (a === 'chat-block' || a === 'chat-unblock') {
      const c = chatState(), t = c.cur, on = a === 'chat-block';
      if (ui.modal === 'cmenu') closeModal();
      if (on && !confirm(`Bloquear ${t.other.name}? Vocês deixam de trocar mensagens.`)) return;
      try { await Store.chatBlock(t.id, on); } catch (e) { toast(e.message); return; }
      toast(on ? 'Pessoa bloqueada.' : 'Pessoa desbloqueada.'); return pollChat();
    }
    if (a === 'share-profile') return shareProfile(el.dataset.id, el.dataset.name, !!el.dataset.mine);
    if (a === 'invite-share') {
      if (navigator.share) { try { await navigator.share({ title: 'UniRad', text: INVITE() }); } catch { /* cancelado */ } return; }
      try { await navigator.clipboard.writeText(INVITE()); toast('Convite copiado. Cole no WhatsApp.'); } catch { toast(SITE); }
      return;
    }
    if (a === 'share') {
      const data = { title: 'UniRad', text: 'UniRad: a força da radiologia unida. Entre com seu CRTR.', url: SITE };
      if (navigator.share) { try { await navigator.share(data); } catch { /* cancelado */ } return; }
      try { await navigator.clipboard.writeText(data.url); toast('Link copiado.'); } catch { toast(data.url); }
      return;
    }
    if (a === 'load-more') { ui.moreFail = false; paintMore(); return loadMore(); }
    if (a === 'c-retry') { const p = findPost((x) => x.id === ui.cpost); const c = p && p.comments.find((x) => x.id === el.dataset.id); if (c) sendComment(p, c); return; }
    if (a === 'go-login') { ui.screen = 'login'; pushH(); return render(); }
    if (a === 'go-forgot') { const em = document.querySelector('form[data-form=login] input[name=email]'); ui.forgotEmail = em ? em.value.trim() : ''; ui.forgotSent = false; ui.screen = 'forgot'; pushH(); return render(); }
    if (a === 'go-welcome') { history.back(); return; }
    if (a === 'pick-region') { ui.regionPick = Number(el.dataset.id); document.getElementById('picked').innerHTML = pickedHtml(); document.getElementById('reglist').innerHTML = regionListHtml(); return; }
    if (a === 'go-home') { if (ui.tab !== 'inicio') { popSilently(); ui.tab = 'inicio'; } window.scrollTo(0, 0); return refresh(); }
    if (a === 'tab') {
      const t = el.dataset.t;
      if (t === ui.tab) { if (t === 'inicio' && (ui.fresh || []).length) return freshShow(); window.scrollTo(0, 0); return; }
      if (ui.tab === 'inicio') pushH(); else if (t === 'inicio') popSilently();
      leaveHome();
      if (t === 'inicio') return backHome();
      if (t === 'atrasos' && ui.view === 'seguindo') { ui.homeView = 'seguindo'; ui.view = 'mine'; }
      ui.tab = t; window.scrollTo(0, 0); return refresh();
    }
    if (a === 'view') { ui.view = el.dataset.v; abaGuarda(); return refresh(); }
    if (a === 'notif-vaga') { closeModal(); ui.tab = 'inicio'; ui.cat = 'vagas'; return refresh({ quiet: true }); }
    if (a === 'cat') { ui.cat = el.dataset.c; return refresh({ quiet: true }); }
    if (a === 'new-delay') return abreRelato();
    if (a === 'mo-pick') { const mo = ui.mo; if (!mo) return; const k = el.dataset.k, x = (k === 'pl' ? mo.places : mo.companies).find((y) => y.id === el.dataset.id); if (x) mo[k] = x; return moRefresh(); }
    if (a === 'mo-clear') { const mo = ui.mo; if (!mo) return; mo[el.dataset.k] = null; if (el.dataset.k === 'pl') mo.q = ''; else mo.cq = ''; return moRefresh(); }
    if (a === 'mo-pedir') { const ts = document.querySelector('[data-form=delay] select[name=type]'); if (ts && ui.mo) ui.mo.type = ts.value; ui.moPed = 'hospital'; return openOver('mopedido'); }
    if (a === 'mo-pedk') { const i = document.querySelector('[data-form=mopedido] input[name=name]'); const v = i ? i.value : ''; ui.moPed = el.dataset.v; render(); const j = document.querySelector('[data-form=mopedido] input[name=name]'); if (j) j.value = v; return; }
    if (a === 'mural-empresa') { ui.company = null; openOver('company'); ui.company = await Store.company(el.dataset.id, ''); if (ui.modal === 'company') render(); return; }
    if (a === 'mural-share') return openMuralShare(el.dataset.k, el.dataset.id);
    if (a === 'open-agenda') { ui.agenda = null; ui.agScope = 'regiao'; openModal('agenda'); loadAgenda(); return; }
    if (a === 'ag-more') {
      if (ui.agBusy || !ui.agenda) return; ui.agBusy = true; render();
      try { const r = await Store.events(ui.agScope || 'regiao', ui.agenda.length); const have = new Set(ui.agenda.map((e) => e.id)); ui.agenda = ui.agenda.concat(r.events.filter((e) => !have.has(e.id))); ui.agMore = !!r.more; } catch (e) { toast(e.message); }
      ui.agBusy = false; if (ui.modal === 'agenda') render(); return;
    }
    if (a === 'comm-more') {
      const d = ui.comms; if (ui.commBusy || !d) return; ui.commBusy = true; render();
      try { const r = await Store.communities(ui.commQ || '', d.others.length); const have = new Set(d.others.map((c) => c.id)); d.others = d.others.concat(r.others.filter((c) => !have.has(c.id))); d.more = !!r.more; } catch (e) { toast(e.message); }
      ui.commBusy = false; if (ui.modal === 'comms') render(); return;
    }
    if (a === 'adm-more') {
      const A = ui.adm; if (!A || A.usBusy || !A.us || !A.us.length) return; A.usBusy = true; render();
      const last = A.us[A.us.length - 1];
      try { const r = await Store.adminUsers(A.q, A.f, `${last.t}~${last.id}`); const have = new Set(A.us.map((u) => u.id)); A.us = A.us.concat(r.users.filter((u) => !have.has(u.id))); A.usMore = !!r.more; A.usTotal = r.total; } catch (e) { toast(e.message); }
      A.usBusy = false; if (ui.modal === 'admin') render(); return;
    }
    if (a === 'comm-manage') { ui.commManage = el.dataset.id; openOver('commmanage'); return; }
    if (a === 'comm-promote') {
      const x = (ui.commMem || []).find((y) => y.id === el.dataset.id); if (!x || !confirm(`Tornar ${x.name} administrador desta comunidade?`)) return;
      try { await Store.promoteMember(ui.commId, x.id); } catch (e) { toast(e.message); return; }
      x.role = 'admin'; toast('Agora é administrador.'); closeModal(); return;
    }
    if (a === 'comm-ban') {
      const x = (ui.commMem || []).find((y) => y.id === el.dataset.id); if (!x || !confirm(`Banir ${x.name}? A pessoa sai e não consegue entrar de novo.`)) return;
      try { await Store.banMember(ui.commId, x.id, true); } catch (e) { toast(e.message); return; }
      x.role = 'banned'; toast('Pessoa banida.'); closeModal(); return;
    }
    if (a === 'comm-unban') {
      const x = (ui.commMem || []).find((y) => y.id === el.dataset.id); if (!x) return;
      try { await Store.banMember(ui.commId, x.id, false); } catch (e) { toast(e.message); return; }
      ui.commMem = ui.commMem.filter((y) => y.id !== x.id); toast('Pessoa desbanida. Ela pode entrar de novo.'); render(); return;
    }
    if (a === 'ag-scope') { ui.agScope = el.dataset.v; ui.agenda = null; render(); loadAgenda(); return; }
    if (a === 'ev-new') return openOver('evnew');
    if (a === 'ev-going') { const r = await Store.goingEvent(el.dataset.id); const e = (ui.agenda || []).find((x) => x.id === el.dataset.id); if (e) { e.iam = r.iam; e.going = r.going; render(); } return; }
    if (a === 'ev-del') { if (!confirm('Apagar este evento?')) return; await Store.deleteEvent(el.dataset.id); loadAgenda(); return; }
    if (a === 'open-comms') { ui.comms = null; ui.commQ = ''; openModal('comms'); loadComms(); return; }
    if (a === 'comm-open') { ui.commId = el.dataset.id; ui.commMenu = false; ui.comm = null; ui.commPosts = null; openOver('comm'); loadComm(); return; }
    if (a === 'comm-new') { ui.commColor = 0; return openOver('commnew'); }
    if (a === 'comm-color') { ui.commColor = Number(el.dataset.i); el.parentElement.querySelectorAll('.ccol').forEach((b) => b.classList.toggle('on', b === el)); return; }
    if (a === 'comm-join') { await Store.joinCommunity(ui.commId); toast('Você entrou na comunidade.'); return loadComm(); }
    if (a === 'comm-leave') { if (!confirm('Sair desta comunidade?')) return; try { await Store.leaveCommunity(ui.commId); } catch (e) { return toast(e.message); } ui.comms = null; closeModal(); loadComms(); return; }
    if (a === 'comm-menu') { ui.commMenu = !ui.commMenu; return render(); }
    if (a === 'comm-delete') { if (!confirm('Apagar a comunidade e todos os posts dela? Isso não pode ser desfeito.')) return; await Store.deleteCommunity(ui.commId); ui.comm = null; ui.commPosts = null; ui.comms = null; closeModal(); loadComms(); toast('Comunidade apagada.'); return; }
    if (a === 'comm-post') { ui.postOfc = false; ui.postCat = 'geral'; ui.photoBlob = null; ui.postTry = null; ui.photoKey = null; ui.postComm = ui.commId; return openOver('post'); }
    if (a === 'comm-members') { ui.commMem = null; openOver('commmem'); try { ui.commMem = (await Store.communityMembers(ui.commId)).members; } catch (e) { toast(e.message); } if (ui.modal === 'commmem') render(); return; }
    if (a === 'comm-kick') { if (!confirm('Remover este membro da comunidade? Ele pode entrar de novo.')) return; await Store.kickMember(ui.commId, el.dataset.id); ui.commMem = ui.commMem.filter((x) => x.id !== el.dataset.id); if (ui.modal === 'commmanage') closeModal(); else render(); return; }
    if (a === 'post-apresento') {
      /* texto de partida, a pessoa edita antes de publicar; nada é publicado sozinho */
      const u = ui.user || {}, oQue = u.student ? 'estudante de radiologia' : /Tecnólogo/.test(u.role || '') ? 'tecnólogo(a) em radiologia' : 'técnico(a) em radiologia';
      const doOnb = ui.modal === 'onb';
      ui.postText = `Me apresento: sou ${oQue}, da ${regionLabel(u.region).split(' · ')[0]}. Trabalho com … e gosto de … Bora trocar ideia!`; ui.postComm = null; ui.postOfc = false; ui.postCat = 'geral'; ui.photoBlob = null; ui.postTry = null; ui.photoKey = null;
      if (doOnb) { ui.onb = null; ui.stk = []; ui.modal = 'post'; return render(); } /* toma o lugar do passo a passo: o voltar fecha e volta ao Início */
      return openModal('post');
    }
    if (a === 'new-post') { ui.postText = ''; ui.postComm = null; ui.postOfc = atuOn(); ui.postCat = 'geral'; ui.photoBlob = null; ui.postTry = null; ui.photoKey = null; { const r = ui.postRasc || (localStorage.getItem(POST_RASC) ? { text: localStorage.getItem(POST_RASC), cat: 'geral' } : null); if (r) { ui.postText = r.text; ui.postCat = r.cat || 'geral'; ui.photoBlob = r.photoBlob || null; ui.photoKey = r.photoKey || null; ui.postRasc = null; try { localStorage.removeItem(POST_RASC); } catch { /* sem armazenamento */ } } } return openModal('post'); }
    if (a === 'new-poll') { ui.postText = ''; ui.postComm = null; ui.postOfc = atuOn(); ui.postCat = 'enquete'; ui.photoBlob = null; ui.postTry = null; ui.photoKey = null; return openModal('post'); }
    if (a === 'estfix-open') {
      if (!isEst()) return;
      ui.estFix = null; openModal('estfix');
      try { const r = await Store.estudante(); if (ui.modal === 'estfix') { ui.estFix = r; render(); } } catch (e) { toast(e.message); closeModal(); }
      return;
    }
    if (a === 'crtrfix-open') {
      if (isEst() || ui.user.admin) return;
      ui.crtrFix = null; ui.regionQuery = ''; openModal('crtrfix');
      try { const r = await Store.crtrFixGet(); if (ui.modal === 'crtrfix') { ui.crtrFix = r; ui.regionPick = Number(r.region) || null; render(); } } catch (e) { toast(e.message); closeModal(); }
      return;
    }
    if (a === 'crtr-open') { if (!isEst()) return; ui.regionPick = Number(ui.user.region) || null; ui.regionQuery = ''; return openModal('crtr'); }
    if (a === 'tr-open') { if (ui.modal === 'editprofile') { const f = document.querySelector('form[data-form="profile"]'); if (f) ui.pfDraft = Object.fromEntries(new FormData(f)); } return ui.modal ? openOver('regpick') : openModal('regpick'); }
    if (a === 'tr-pick') { const v = Number(el.dataset.v); if (v === Number(ui.user.region)) return; ui.trTo = v; return openOver('regconf'); }
    if (a === 'tr-ok') {
      if (el.disabled) return; el.disabled = true;
      const to = ui.trTo;
      try { await Store.setRegion(to); } catch (e) { el.disabled = false; toast(e.message); return; }
      ui.user.region = to; ui.nrPick = 0; ui.sugg = null; ui.trTo = null; ui.posts = null; ui.homeK = null; ui.stats = null; ui.agenda = null; /* nada guardado da região antiga */
      ui.stk = []; ui.modal = null; ui.pfDraft = null; popSilently();
      toast(`Pronto: sua região agora é a ${to}ª.`);
      refresh(); /* "Minha região", sugestões e o bloco "Na sua região" passam a usar a região nova sem sair do app */
      return;
    }
    if (a === 'edit-profile' && atuOn()) { /* no modo UniRad, "Editar perfil" é sempre o da conta oficial (nunca o pessoal) */
      let v = (ui.ofcProf && ui.ofcProf.u) || (ui.viewUser && ui.viewUser.official ? ui.viewUser : null);
      if (!v) { try { v = await Store.getUser('unirad'); } catch (er) { return toast(er.message); } }
      ui.ofcEd = { bio: v.bio || '', links: (v.links || []).map((x) => ({ ...x })) }; return openOver('ofcedit');
    }
    if (a === 'edit-profile') { ui.pfDraft = null; return openModal('editprofile'); }
    if (a === 'chip') { const sel = document.getElementById(el.dataset.for); sel.value = el.dataset.v; sel.dispatchEvent(new Event('change')); el.parentElement.querySelectorAll('.chip2').forEach((b) => b.classList.toggle('on', b === el)); return; }
    if (a === 'menu-post') { const p = findPost((x) => x.id === el.dataset.id); if (p) { ui.menu = { kind: 'post', id: p.id, mine: !!p.mine, pinnable: !!(p.mine && !p.official && !p.community && !isAnon(p.author) && Store.mode === 'api'), pinned: !!p.pinned, text: p.text, admin: !!(p.community && ui.comm && ui.comm.role === 'admin'), mover: Store.mode === 'api' && p.cat === 'vagas' && !p.community && !!(p.mine || (ui.user && ui.user.admin)), turbo: Store.mode === 'api' && p.mine && temPlusC() && !p.official && !p.community && !isAnon(p.author) ? (p.turboAte > Date.now() ? 'on' : 'ok') : '' }; if (ui.modal) openOver('menu'); else openModal('menu'); } return; }
    if (a === 'menu-comment') { const p = findPost((x) => x.id === el.dataset.pid); const c = p && p.comments.find((x) => x.id === el.dataset.id); if (c) { ui.menu = { kind: 'comment', id: c.id, mine: !!c.mine && (!c.official || atuOn()), text: c.text }; openModal('menu'); } return; }
    if (a === 'menu-pin') { const m = ui.menu; closeModal(); try { const r = await Store.pinPost(m.id); toast(r.pinned ? 'Post fixado no seu perfil.' : 'Post desafixado.'); } catch (e) { toast(e.message); } ui.myPosts = null; return ui.tab === 'inicio' ? render() : refresh({ quiet: true }); }
    if (a === 'prof-tab') { ui.profTab = el.dataset.v; return render(); }
    if (a === 'utab') { ui.uTab = el.dataset.v; return render(); }
    if (a === 'menu-turbo') { const m = ui.menu; if (m.turbo === 'on') { const p = findPost((x) => x.id === m.id); ui.turbo = { id: m.id, ate: p && p.turboAte }; } else ui.turbo = { id: m.id }; ui.modal = 'turbo'; return render(); }
    if (a === 'cu-turbo') { const c = ((ui.cuMeus && ui.cuMeus.cursos) || []).find((x) => x.id === el.dataset.id); ui.turbo = { id: el.dataset.id, curso: true, ate: c && c.turboAte > Date.now() ? c.turboAte : null }; return openOver('turbo'); }
    if (a === 'turbo-ok') {
      const t = ui.turbo; if (!t || t.busy) return; t.busy = true; render();
      if (t.curso) { try { const r = await Store.turbinarCurso(t.id); t.ate = r.ate; const c = ((ui.cuMeus && ui.cuMeus.cursos) || []).find((x) => x.id === t.id); if (c) c.turboAte = r.ate; } catch (e) { t.busy = false; render(); return toast(e.message); } t.busy = false; return render(); }
      try { const r = await Store.turbinar(t.id); t.ate = r.ate; const p = findPost((x) => x.id === t.id); if (p) { p.turboAte = r.ate; p.turbo = true; } } catch (e) { t.busy = false; render(); return toast(e.message); }
      t.busy = false; return render();
    }
    if (a === 'menu-edit') { const m = ui.menu; ui.editPost = { type: m.kind, id: m.id, text: m.text }; ui.modal = 'edit'; return render(); }
    if (a === 'menu-report') { const m = ui.menu; closeModal(); if (confirm(m.kind === 'comment' ? 'Denunciar este comentário por ofensa ou dados de paciente?' : 'Denunciar esta publicação por ofensa ou dados de paciente?')) { const cp = m.kind === 'comment' ? postOfComment(m.id) : null; await (m.kind === 'comment' ? Store.reportComment(m.id) : Store.report(m.id)); toast('Denúncia enviada. Obrigado.'); syncPost(cp ? cp.id : m.kind === 'comment' ? null : m.id); } return; }
    if (a === 'menu-delete') {
      const m = ui.menu; closeModal();
      if (confirm(m.kind === 'comment' ? 'Apagar seu comentário?' : m.admin ? 'Apagar esta publicação como administrador?' : 'Apagar sua publicação?')) {
        await (m.kind === 'comment' ? Store.deleteComment(m.id) : Store.deletePost(m.id));
        if (m.kind === 'comment') { const cp = findPost((x) => x.id === ui.cpost); if (cp) { cp.comments = cp.comments.filter((c) => c.id !== m.id); updateComments(cp); } }
        else { if (ui.modal === 'pview' && ui.pview && ui.pview.id === m.id) { closeModal(); toast('Publicação apagada.'); } dropPost(m.id); }
      }
      return;
    }
    if (a === 'new-photo') { ui.postComm = null; ui.postOfc = atuOn(); ui.postCat = 'geral'; ui.photoBlob = null; ui.postTry = null; ui.photoKey = null; openModal('post'); const pi = document.getElementById('photoIn'); if (pi) pi.click(); return; }
    if (a === 'pick-photo') { document.getElementById('photoIn').click(); return; }
    if (a === 'rm-photo') { ui.photoBlob = null; document.getElementById('photoPrev').hidden = true; document.getElementById('photoBtn').hidden = false; return; }
    if (a === 'zoom' && el.dataset.pid) {
      /* foto do post: dois toques curtem (só curtem, nunca descurtem); um toque abre a foto */
      const pid = el.dataset.pid, src = el.dataset.src;
      if (dblT && dblId === pid) {
        clearTimeout(dblT); dblT = 0; dblId = null;
        bigBolt(el);
        const p = findPost((x) => x.id === pid);
        if (p && !p.liked) return reactPost(p, 'raio');
        return;
      }
      clearTimeout(dblT); dblId = pid; ui.zoomSeq = zoomSeq(el);
      const soCurte = LEG_CEL.matches && !!el.closest('.post') && !el.closest('.pvpost'); /* celular: a foto do feed já aparece aberta, como no Instagram; um toque não abre nada (dois toques dão o ⚡) */
      dblT = setTimeout(() => { dblT = 0; dblId = null; if (soCurte) return; ui.zoomSrc = src; ui.zoomUid = null; return ui.modal ? openOver('zoom') : openModal('zoom'); }, 250);
      return;
    }
    if (a === 'zoom') { ui.zoomSeq = zoomSeq(el); ui.zoomSrc = el.dataset.src; ui.zoomUid = null; return ui.modal ? openOver('zoom') : openModal('zoom'); }
    if (a === 'change-avatar') { document.getElementById('avatarIn').click(); return; }
    if (a === 'remove-avatar') { await Store.saveProfile({ avatar: '' }); ui.user.avatar = ''; return render(); }
    if (a === 'ask-delete') return openModal('delete');
    if (a === 'senha-open') return openModal('senha');
    if (a === 'rx-pick' || a === 'like') {
      if (a === 'like' && Date.now() < rxBlock) return;
      const fly = a === 'rx-pick' ? { rect: el.getBoundingClientRect(), emoji: rxEmoji(el.dataset.r) } : null;
      closeRx();
      const p = findPost((x) => x.id === el.dataset.id); if (!p) return;
      return reactPost(p, a === 'rx-pick' ? el.dataset.r : (p.myRx || 'raio'), fly);
    }
    if (a === 'open-comments' && ui.modal === 'pview' && ui.pview && ui.pview.id === el.dataset.id) { const ci = document.getElementById('cin'); if (ci) ci.focus(); return; }
    if (a === 'open-comments' && wide() && Store.mode === 'api') { await openPost(el.dataset.id); const ci = document.getElementById('cin'); if (ci) ci.focus(); return; }
    if (a === 'open-comments') {
      ui.cpost = el.dataset.id; ui.cAnon = !!ui.user.anon; ui.replyTo = null; ui.rep = {}; ui.cpin = null;
      loadAllComments(findPost((x) => x.id === el.dataset.id));
      if (ui.modal) openOver('comments'); else openModal('comments'); const ci = document.getElementById('cin'); if (ci) ci.focus(); return;
    }
    if (a === 'reply') { replyMode(el.dataset.id, el.dataset.name); return; }
    if (a === 'cancel-reply') { cancelReply(); return; }
    if (a === 'toggle-replies') { ui.rep[el.dataset.id] = !ui.rep[el.dataset.id]; return updateComments(); }
    if (a === 'toggle-canon') { ui.cAnon = !ui.cAnon; el.classList.toggle('on', ui.cAnon); const ci = document.getElementById('cin'); if (ci) ci.focus(); return; }
    if (a === 'like-comment' || a === 'crx-pick') {
      if (a === 'like-comment' && Date.now() < rxBlock) return; /* segurar abriu as reações: o toque que solta não conta */
      const p = findPost((x) => x.id === ui.cpost); const c = p && p.comments.find((x) => x.id === el.dataset.id); if (!c) return;
      /* tocar: raio (ou tira a reação que já tem); segurar: raio ou 😂. Uma reação por pessoa */
      const r = a === 'crx-pick' ? el.dataset.r : (c.liked ? c.myRx || 'raio' : 'raio');
      const antes = { liked: c.liked, likes: c.likes, myRx: c.myRx, hahas: c.hahas };
      const era = c.liked ? c.myRx || 'raio' : null;
      if (era === 'haha') c.hahas = Math.max(0, (c.hahas || 1) - 1);
      if (era === r) { c.liked = false; c.myRx = null; c.likes = Math.max(0, (c.likes || 0) - 1); }
      else { if (!era) c.likes = (c.likes || 0) + 1; c.liked = true; c.myRx = r; if (r === 'haha') c.hahas = (c.hahas || 0) + 1; }
      const pop = () => { updateComments(); if (!c.liked || reduceMotion()) return; const b = document.querySelector(`.clike[data-id="${CSS.escape(c.id)}"]`); if (b) { void b.offsetWidth; b.classList.add('rxpop'); } };
      const to = a === 'crx-pick' && c.liked && !reduceMotion() ? document.querySelector(`.clike[data-id="${CSS.escape(c.id)}"]`) : null;
      if (to) flyEmoji(el.getBoundingClientRect(), rxEmoji(r), to, pop); else pop();
      closeRx();
      try { await Store.likeComment(c.id, r); } catch (e) { Object.assign(c, antes); updateComments(); toast(e.message); }
      return;
    }
    if (a === 'pick-at') {
      const c = ui.atcand, p = c && c.list[+el.dataset.i]; if (!p) return;
      const ta = c.lid === 'mlist' ? document.getElementById('cin') : c.lid === 'pmlist' ? document.querySelector('form[data-form=post] textarea[name=text]') : document.querySelector('form[data-form=profile] textarea[name=bio], form[data-form=ofcp] textarea[name=bio]');
      if (!ta) return;
      const pos = ta.selectionStart, before = ta.value.slice(0, pos).replace(/@([^\s@]*)$/, '@' + p.name + ' ');
      const rest = ta.value.slice(pos), max = +ta.getAttribute('maxlength') || 1e9;
      if ([...(before + rest)].length > max) { toast('Não cabe mais texto aqui.'); return; }
      ta.value = before + rest; ta.setSelectionRange(before.length, before.length);
      if (c.lid === 'pmlist' && !p.official) ui.pmen = [...(ui.pmen || []).filter((x) => x.id !== p.id), { id: p.id, name: p.name }];
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById(c.lid).hidden = true; ta.focus(); return;
    }
    if (a === 'report') { if (confirm('Denunciar esta publicação por ofensa ou dados de paciente?')) { await Store.report(el.dataset.id); toast('Denúncia enviada. Obrigado.'); syncPost(el.dataset.id); } return; }
    if (a === 'delete-post') { if (confirm('Apagar sua publicação?')) { await Store.deletePost(el.dataset.id); dropPost(el.dataset.id); } return; }
    if (a === 'logout') { await Store.logout(); await clearLocalData(); resetSession(); return render(); }
  } catch (e) { toast(e.message); }
});

/* ao sair: apaga cópias guardadas no aparelho (cache do navegador e listas ligadas à conta) */
async function clearLocalData() {
  try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.filter((k) => k !== 'unirad-v144').map((k) => caches.delete(k))); const c = await caches.open('unirad-v144'); const rs = await c.keys(); await Promise.all(rs.filter((r) => new URL(r.url).pathname.startsWith('/api/')).map((r) => c.delete(r))); } } catch { /* ignorado */ }
  try { localStorage.removeItem(SG_KEY); localStorage.removeItem(RXH); } catch { /* ignorado */ }
}
function resetSession() {
  atuSet(false); /* sair da conta desliga o modo UniRad */
  ui.user = null; ui.screen = 'welcome'; ui.regionPick = null; ui.regionQuery = ''; ui.modal = null; ui.tab = 'inicio'; ui.view = 'mine'; ui.stats = null; ui.posts = null; ui.side = null;
}

document.addEventListener('change', async (ev) => {
  const el = ev.target;
  if (el.id === 'chfile' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; chatSendImage(f); return; }
  if (el.dataset.action === 'view-select' && el.value) { ui.view = Number(el.value); refresh(); }
  if (el.id === 'avatarIn' && el.files && el.files[0]) {
    try {
      const blob = await avTrimBlob(await processImage(el.files[0], 512, 0.85));
      const key = await Store.upload(blob);
      await Store.saveProfile({ avatar: key }); ui.user.avatar = key; toast('Foto atualizada.'); render();
    } catch (e) { toast(e.message); }
    el.value = ''; return;
  }
  if (el.dataset.action === 'toggle-push') {
    if (el.checked) { if (!(await enablePush())) el.checked = false; } else await disablePush();
  }
  if (el.dataset.action === 'toggle-presence') {
    try { await Store.setPresence(el.checked); ui.user.presence = el.checked; if (ui.chat) { (ui.chat.list || []).forEach((x) => { if (x.other) x.other.presence = null; }); if (ui.chat.cur && ui.chat.cur.other) ui.chat.cur.other.presence = null; } presCache.clear(); ui.user.presencaConvite = false; toast(el.checked ? 'Pronto: os colegas veem quando você está online.' : 'Status de presença desligado. Você também não vê o dos outros.'); } catch (e) { el.checked = !el.checked; toast(e.message); }
  }
  if (el.dataset.action === 'toggle-jobalert') {
    try { await Store.setJobAlert(el.checked); ui.user.jobAlert = el.checked; toast(el.checked ? 'Você vai receber aviso de vagas da sua região.' : 'Aviso de vagas desligado.'); } catch (e) { el.checked = !el.checked; toast(e.message); }
  }
  if (el.dataset.action === 'toggle-private') {
    try { await Store.setPrivate(el.checked); ui.user.private = el.checked; if (!el.checked) ui.user.pending = 0; toast(el.checked ? 'Perfil privado ligado.' : 'Perfil público de novo.'); render(); } catch (e) { el.checked = !el.checked; toast(e.message); }
  }
  if (el.dataset.action === 'toggle-anon') {
    try { await Store.setAnon(el.checked); ui.user.anon = el.checked; } catch (e) { el.checked = !el.checked; toast(e.message); }
  }
});

document.addEventListener('submit', async (ev) => {
  const f = ev.target.closest('form[data-form]');
  if (!f) return;
  ev.preventDefault();
  const kind = f.dataset.form;
  const d = new FormData(f);
  err('');
  try {
    if (kind === 'signup1') {
      const name = String(d.get('name') || '').trim();
      const email = String(d.get('email') || '').trim();
      const password = String(d.get('password') || '');
      if (name.length < 5) return err('Digite seu nome completo.');
      if (/\d/.test(name)) return err('Digite seu nome completo, sem números (não pedimos CPF).');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err('Digite um e-mail válido.');
      if (password.length < 8) return err('A senha precisa ter pelo menos 8 caracteres.');
      if (password !== String(d.get('password2') || '')) return err('As senhas não são iguais. Digite de novo.');
      ui.sd = { name, email, password, website: String(d.get('website') || '') }; ui.signupStep = 2; pushH(); window.scrollTo(0, 0);
      return render();
    }
    if (kind === 'estfix') {
      const mat = matNorm(d.get('mat')), school = String(d.get('school') || '').trim(), course = String(d.get('course') || '');
      const me = ui.estFix && matNorm(ui.estFix.mat) === mat ? '' : matErro(mat); if (me) return err(me); /* travas só quando a matrícula muda */
      if (school.length < 3) return err('Digite o nome da escola ou faculdade.');
      if (!EST_CURSOS.includes(course)) return err('Escolha o seu curso.');
      busy(f, true);
      try { await Store.estudanteSalva({ mat, school, course }); }
      finally { busy(f, false); }
      if (ui.user && ui.user.corr) { try { ui.user = { ...ui.user, corr: null, ...(await Store.meNow()) }; } catch { ui.user = { ...ui.user, corr: null }; } }
      ui.estFix = null; closeModal(); toast('Dados de estudante corrigidos.'); return;
    }
    if (kind === 'crtrfix') {
      const role = String(d.get('role') || ''), num = String(d.get('crtr') || '').replace(/\D/g, '');
      if (!role) return err('Escolha sua função.');
      if (!/^\d{3,6}$/.test(num)) return err('Digite o número do CRTR (só os números).');
      if (!ui.regionPick) return err('Escolha a região do seu CRTR.');
      busy(f, true);
      try { await Store.crtrFix({ crtr: num + (role.startsWith('Tecnólogo') ? 'N' : 'T'), region: ui.regionPick }); }
      finally { busy(f, false); }
      ui.user = { ...ui.user, corr: null, ...(await Store.meNow()) }; ui.crtrFix = null; ui.regionPick = null; ui.posts = null; ui.stats = null;
      closeModal(); toast('CRTR corrigido. A equipe do UniRad vai conferir de novo.'); return;
    }
    if (kind === 'becomecrtr') {
      const role = String(d.get('role') || ''), num = String(d.get('crtr') || '').replace(/\D/g, '');
      if (!role) return err('Escolha sua função.');
      if (!/^\d{3,6}$/.test(num)) return err('Digite o número do CRTR (só os números).');
      if (!ui.regionPick) return err('Escolha a região do seu CRTR.');
      busy(f, true);
      try { await Store.becomeCrtr({ crtr: num + (role.startsWith('Tecnólogo') ? 'N' : 'T'), region: ui.regionPick }); }
      finally { busy(f, false); }
      /* vale na hora: recarrega a conta (sai o selo amarelo, liberam as funções de quem tem CRTR) e mostra o passo a passo do técnico uma vez */
      ui.user = { ...ui.user, ...(await Store.meNow()) }; ui.posts = null; ui.stats = null; ui.sugg = null; ui.homeK = null; ui.regionPick = null;
      ui.stk = []; startOnb(role); refresh({ quiet: true }); return;
    }
    if (kind === 'signup' && d.get('kind') === 'estudante') {
      const { name, email, password } = ui.sd;
      const mat = matNorm(d.get('mat'));
      const me = matErro(mat); if (me) return err(me);
      if (String(d.get('school') || '').trim().length < 3) return err('Digite o nome da escola ou faculdade.');
      if (!EST_CURSOS.includes(String(d.get('course') || ''))) return err('Escolha o seu curso.');
      if (!ui.regionPick) return err('Escolha a região onde você estuda.');
      if (!d.get('decl')) return err('Confirme que as informações são verdadeiras.');
      if (!d.get('terms')) return err(`Marque a caixinha: é preciso ter ${IDADE_MIN} anos ou mais.`);
      busy(f, true);
      try { ui.user = await Store.signup({ kind: 'estudante', name, email, password, course: String(d.get('course') || ''), school: String(d.get('school')).trim(), mat, decl: true, idade: true, region: ui.regionPick, anon: false, website: ui.sd.website || '', fill: ui.t0 ? Date.now() - ui.t0 : Math.round(performance.now()) }); }
      finally { busy(f, false); }
      ui.tab = 'inicio'; ui.view = 'mine'; ui.sd = {}; ui.sdEst = false; window.scrollTo(0, 0);
      await refresh(); startOnb(); return;
    }
    if (kind === 'signup') {
      const { name, email, password } = ui.sd;
      const digits = String(d.get('crtr') || '').replace(/\D/g, '');
      const crtr = digits.padStart(5, '0') + (String(d.get('role')).startsWith('Tecnólogo') ? 'N' : 'T');
      if (digits.length < 3 || digits.length > 6) return err('Digite o número do CRTR (só os números).');
      if (!d.get('role')) return err('Escolha sua função.');
      if (!ui.regionPick) return err('Escolha a região do seu CRTR.');
      if (!d.get('terms')) return err(`Marque a caixinha: é preciso ter ${IDADE_MIN} anos ou mais.`);
      busy(f, true);
      try { ui.user = await Store.signup({ name, email, password, crtr, role: String(d.get('role')), idade: true, region: ui.regionPick, anon: !!d.get('anon'), website: ui.sd.website || '', fill: ui.t0 ? Date.now() - ui.t0 : Math.round(performance.now()) }); }
      finally { busy(f, false); }
      ui.tab = 'inicio'; ui.view = 'mine'; ui.sd = {}; window.scrollTo(0, 0);
      await refresh(); startOnb(); return;
    }
    if (kind === 'forgot') {
      const email = String(d.get('email') || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err('Digite um e-mail válido.');
      busy(f, true);
      try { await Store.requestPassword(email); }
      finally { busy(f, false); }
      ui.forgotSent = true; ui.forgotEmail = email;
      return render();
    }
    if (kind === 'reset') {
      const password = String(d.get('password') || '');
      if (password.length < 8) return err('A senha precisa ter pelo menos 8 caracteres.');
      if (password !== String(d.get('password2') || '')) return err('As senhas não são iguais. Digite de novo.');
      busy(f, true);
      try { ui.user = await Store.resetPassword(ui.resetToken, password); }
      finally { busy(f, false); }
      ui.resetToken = null; ui.tab = 'inicio'; ui.view = 'mine'; abaLembra();
      toast('Senha nova salva. Você já está dentro.');
      return refresh();
    }
    if (kind === 'login') {
      busy(f, true);
      try { ui.user = await Store.login(String(d.get('email') || '').trim(), String(d.get('password') || '')); }
      finally { busy(f, false); }
      ui.tab = 'inicio'; ui.view = 'mine'; abaLembra();
      return refresh();
    }
    if (kind === 'mopedido') {
      const name = String(d.get('name') || '').trim().replace(/\s+/g, ' ');
      if (name.length < 3) return err('Digite o nome.');
      busy(f, true);
      try { await Store.muralPedido({ kind: ui.moPed || 'hospital', name }); } finally { busy(f, false); }
      closeModal(); toast('Pedido enviado. Avisamos na lista quando for incluído.'); return;
    }
    if (kind === 'delay') {
      const mo = ui.mo && !ui.mo.off ? ui.mo : null;
      const hospital = mo ? '' : String(d.get('hospital') || '').trim();
      if (mo && !mo.pl) return err('Escolha o local na lista.');
      if (!mo && !hospital) return err('Informe o hospital ou a clínica.');
      const items = Object.entries(ui.dsel).map(([month, days]) => ({ month, days: Math.max(0, Math.min(31, Number(days) || 0)) }));
      if (!items.length) return err('Marque pelo menos um mês em atraso.');
      busy(f, true);
      try { await Store.addDelay(mo ? { placeId: mo.pl.id, companyId: mo.co ? mo.co.id : '', type: String(d.get('type')), items } : { hospital, type: String(d.get('type')), items }); }
      finally { busy(f, false); }
      lsSet(MCONV_OK, Date.now()); /* já relatou: o convite do Início não aparece mais */
      await atrProprio();
      if (ui.modal === 'delay') { ui.modal = 'delayok'; render(); refresh({ quiet: true }); return; }
      if (ui.modal) { ui.modal = null; popSilently(); } toast('Relato enviado.');
      return refresh();
    }
    if (kind === 'fb') {
      const text = String(d.get('text') || '').trim();
      if (text.length < 5) return err('Conte um pouco mais, em pelo menos uma frase.');
      busy(f, true);
      try { await Store.sendFeedback(String(d.get('kind')), text); } finally { busy(f, false); }
      closeModal(); toast('Enviado. Obrigado por ajudar o UniRad!'); return;
    }
    if (kind === 'cursonew') return await cursoEnviar(f, d);
    if (kind === 'evnew') {
      const title = String(d.get('title') || '').trim();
      if (title.length < 3) return err('Dê um título para o evento.');
      if (!d.get('date')) return err('Informe a data do evento.');
      busy(f, true);
      try { await Store.createEvent({ title, kind: String(d.get('kind')), date: String(d.get('date')), time: String(d.get('time') || ''), place: String(d.get('place') || '').trim(), description: String(d.get('description') || '').trim(), scope: String(d.get('scope')) }); } finally { busy(f, false); }
      closeModal(); toast('Evento divulgado.'); loadAgenda(); return;
    }
    if (kind === 'commnew') {
      const name = String(d.get('name') || '').trim().replace(/\s+/g, ' ');
      if (name.length < 3) return err('Dê um nome de pelo menos 3 letras.');
      busy(f, true);
      let r;
      try { r = await Store.createCommunity({ name, description: String(d.get('description') || '').trim(), color: ui.commColor || 0 }); } finally { busy(f, false); }
      ui.comms = null; ui.commId = r.id; ui.comm = null; ui.commPosts = null;
      ui.modal = 'comm'; ui.stk = (ui.stk || []).slice(0, -1).concat([ui.stk && ui.stk.length ? ui.stk[ui.stk.length - 1] : null]);
      render(); loadComm(); return;
    }
    if (kind === 'agdedit') {
      const text = String(d.get('text') || '').trim();
      if (text.length < 3) return err('Escreva algo na publicação.');
      const it = (ui.agd && ui.agd.itens || []).find((x) => x.id === f.dataset.id);
      if (!it) return closeModal();
      let quando = deManaus(d.get('agdDia'), d.get('agdHora'));
      const p0 = manausPartes(it.quando);
      if (String(d.get('agdDia')) === p0.dia && String(d.get('agdHora')) === p0.hora) quando = it.quando; /* horário igual: fica como estava */
      else { const e1 = agdConfere(quando); if (e1) return err(e1); }
      busy(f, true);
      let r;
      try { r = await Store.editAgendado(it.id, { text, quando }); } finally { busy(f, false); }
      Object.assign(it, r.item); ui.agd.itens.sort((a1, b1) => a1.quando - b1.quando);
      toast('Post agendado salvo.'); return closeModal();
    }
    if (kind === 'post') {
      const text = String(d.get('text') || '').trim();
      if (text.length < 3) return err('Escreva algo na publicação.');
      const cat = String(d.get('cat'));
      const poll = cat === 'enquete' ? [1, 2, 3, 4].map((n) => String(d.get('poll' + n) || '').trim()).filter(Boolean) : null;
      if (cat === 'enquete' && poll.length < 2) return err('A enquete precisa de pelo menos 2 opções.');
      const concurso = cat === 'concursos' && !ui.postComm ? ccDoForm(d) : null;
      if (concurso && concurso.erro) return err(concurso.erro);
      if (Store.mode === 'api' && !d.get('official') && !f.dataset.vendaOk && temLinkVenda(text, cat === 'vagas' || cat === 'concursos')) { ui.postForm = f; return openOver('vendapub'); }
      if (d.get('agendar')) {
        const quando = deManaus(d.get('agdDia'), d.get('agdHora')), e1 = agdConfere(quando);
        if (e1) return err(e1);
        busy(f, true);
        try {
          if (ui.photoBlob && !ui.photoKey) ui.photoKey = await uploadPostPhoto(ui.photoBlob);
          await Store.agendar({ quando, cat, poll, concurso, image: ui.photoBlob ? ui.photoKey : null, scope: String(d.get('scope')), anon: !!d.get('anon'), text, place: cat === 'vagas' ? String(d.get('place') || '').trim() : '', salary: cat === 'vagas' ? String(d.get('salary') || '').trim() : '', mentions: (ui.pmen || []).filter((m) => text.toLowerCase().includes('@' + m.name.toLowerCase())).map((m) => ({ id: m.id })) });
          ui.pmen = []; ui.photoBlob = null; ui.photoKey = null; ui.postTry = null;
        } finally { busy(f, false); }
        try { localStorage.setItem('unirad-agd', '1'); } catch { /* sem armazenamento */ }
        ui.agd = null; closeModal(); toast(`Post agendado para ${fmtManaus(quando)} (horário de Manaus). Veja em Perfil > Posts agendados.`); return;
      }
      busy(f, true);
      let res;
      try {
        /* a foto sobe uma vez só; tentar de novo reaproveita a foto e o id (não duplica) */
        if (ui.photoBlob && !ui.photoKey) ui.photoKey = await uploadPostPhoto(ui.photoBlob);
        const image = ui.photoBlob ? ui.photoKey : null;
        if (!ui.postTry || ui.postTry.text !== text) ui.postTry = { cid: newId(), text };
        if (d.get('official')) ui.ofcProf = null; /* o Perfil do UniRad recarrega com o post novo */
        res = await Store.addPost({ cid: ui.postTry.cid, community: ui.postComm || undefined, cat: ui.postComm ? 'geral' : cat, poll, concurso, image, scope: String(d.get('scope')), anon: !!d.get('anon'), official: !!d.get('official'), text, place: cat === 'vagas' ? String(d.get('place') || '').trim() : '', salary: cat === 'vagas' ? String(d.get('salary') || '').trim() : '', mentions: (ui.pmen || []).filter((m) => text.toLowerCase().includes('@' + m.name.toLowerCase())).map((m) => ({ id: m.id })) });
        ui.pmen = []; ui.photoBlob = null; ui.photoKey = null; ui.postTry = null;
      } finally { busy(f, false); }
      if (ui.postComm) { closeModal(); ui.postComm = null; toast('Publicado na comunidade.'); loadComm(); return; }
      if (ui.postVolta) { const n = ui.postVolta; ui.postVolta = 0; ui.postText = ''; ui.modal = null; ui.stk = []; ui.skipPop = 1; history.go(-n); }
      else if (ui.modal) { ui.modal = null; popSilently(); }
      const k0 = homeKey();
      ui.cat = 'tudo'; ui.view = ui.view === 'brasil' || /^\d+$/.test(String(ui.view)) ? ui.view : 'mine';
      return afterPublish(res && res.id, k0);
    }
    if (kind === 'cvint') {
      const c = ui.cvInt; if (!c || c.busy) return;
      const fe = document.getElementById('formError'), b = { msg: String(d.get('msg') || '').trim() };
      if (c.semConta) { b.nome = String(d.get('nome') || '').trim(); b.contato = String(d.get('contato') || '').trim(); if (b.nome.length < 2 || b.contato.length < 5) { if (fe) fe.textContent = 'Preencha seu nome e um contato.'; return; } }
      if (b.msg.length < 5) { if (fe) fe.textContent = 'Escreva uma mensagem curta.'; return; }
      c.busy = true; render();
      try { await Store.cvInteresse(c.slug, b, c.semConta); c.ok = true; } catch (e) { c.busy = false; render(); const f2 = document.getElementById('formError'); if (f2) f2.textContent = e.message; return; }
      c.busy = false; return render();
    }
    if (kind === 'cvlib') {
      const x = ui.cvPed && ui.cvPed.p; if (!x) return;
      const contato = String(d.get('contato') || '').trim(); const fe = document.getElementById('formError');
      if (contato.length < 5) { if (fe) fe.textContent = 'Escreva o contato que você quer enviar.'; return; }
      busy(f, true);
      try { await Store.cvPedidoAcao(x.id, { acao: 'liberar', contato }); x.situacao = 1; ui.cvPed.lib = false; toast('Contato enviado.'); } catch (e) { if (fe) fe.textContent = e.message; return; } finally { busy(f, false); }
      return render();
    }
    if (kind === 'ofcp') {
      const bio = String(d.get('bio') || '');
      busy(f, true);
      try { const r = await Store.saveOfcProfile({ bio, links: ui.ofcEd.links }); if (ui.viewUser && ui.viewUser.official) { ui.viewUser.bio = r.bio; ui.viewUser.links = r.links; try { ui.viewUser.bioMents = (await Store.getUser('unirad')).bioMents; } catch {} } if (ui.ofcProf && ui.ofcProf.u) { ui.ofcProf.u.bio = r.bio; ui.ofcProf.u.links = r.links; try { ui.ofcProf.u.bioMents = (await Store.getUser('unirad')).bioMents; } catch {} } } finally { busy(f, false); }
      toast('Perfil do UniRad salvo.'); return closeModal();
    }
    if (kind === 'linkf') { const b = document.querySelector('[data-action="link-save"]'); if (b) b.click(); return; }
    if (kind === 'profile') {
      const dn = String(d.get('dname') || '').trim().replace(/\s+/g, ' ');
      if (dn.length < 2) return err('Digite o nome que vai aparecer (mínimo 2 letras).');
      const p = { name: dn, bio: String(d.get('bio') || '').trim(), trainings: String(d.get('trainings') || '').trim(), experience: String(d.get('experience') || '').trim(), workplace: String(d.get('workplace') || '').trim(), cover: Number(d.get('cover')) || 0 };
      busy(f, true);
      try { await Store.saveProfile(p); } finally { busy(f, false); }
      Object.assign(ui.user, p); ui.pfDraft = null; toast('Perfil salvo.'); if (ui.modal === 'editprofile') closeModal();
      Store.getUser(ui.user.id).then((r) => { if (r && ui.user) { ui.user.bioMents = r.bioMents; render(); } }).catch(() => {});
      if (ui.tab !== 'inicio') return refresh({ quiet: true });
      /* no Início: só troca o nome nos meus posts que já estão na tela (o feed fica onde está) */
      for (const l of postHolders()) for (const x of l || []) if (x.authorId && x.authorId === ui.user.id) x.author = p.name;
      return render();
    }
    if (kind === 'news') {
      const cap = String(d.get('cap') || '').trim(), sr = String(d.get('src') || '').trim();
      if (f.dataset.kind === 'novidade') {
        if (cap.length < 10) return err('Escreva o texto da novidade.');
        busy(f, true);
        try { const image = ui.newsBlob ? await uploadPostPhoto(ui.newsBlob) : null; await Store.addPost({ cat: 'novidade', scope: 'brasil', anon: false, official: true, image, text: cap }); } finally { busy(f, false); }
        ui.newsBlob = null; ui.newsCap = ''; closeModal(); toast('Novidade publicada.'); return refresh({ quiet: true });
      }
      if (!ui.newsBlob) return err('Escolha a imagem da notícia.');
      if (cap.length < 10) return err('Escreva a descrição da notícia.');
      if (sr.length < 3) return err('Informe a fonte. Notícia sem fonte não sai.');
      busy(f, true);
      try { const image = await uploadPostPhoto(ui.newsBlob); await Store.addPost({ cat: 'geral', scope: 'brasil', anon: false, official: true, image, text: `📰 ${cap}\n\nFonte: ${sr}` }); } finally { busy(f, false); }
      ui.newsBlob = null; closeModal(); toast('Notícia publicada.'); return refresh({ quiet: true });
    }
    if (kind === 'edit') {
      const t = String(d.get('text') || '').trim();
      if (t.length < 3) return err('Escreva algo na publicação.');
      busy(f, true);
      const cp = f.dataset.type === 'comment' ? postOfComment(f.dataset.id) : null;
      try { await (f.dataset.type === 'comment' ? Store.editComment(f.dataset.id, t) : Store.editPost(f.dataset.id, t)); } finally { busy(f, false); }
      closeModal(); toast('Editado.'); return syncPost(cp ? cp.id : f.dataset.type === 'comment' ? null : f.dataset.id);
    }
    if (kind === 'atupw') {
      busy(f, true);
      try { await Store.ofcUnlock(String(d.get('password') || '')); } finally { busy(f, false); }
      atuSet(true); closeModal(); closeModal(); toast('Agora você atua como UniRad.'); return;
    }
    if (kind === 'comment') {
      const inp = document.getElementById('cin'), t = inp.value.trim(); if (!t) return;
      comentaAgora(f, t, true);

    }
    if (kind === 'senha') {
      const atual = String(d.get('atual') || ''), nova = String(d.get('nova') || ''), nova2 = String(d.get('nova2') || '');
      if (!atual) return err('Digite a sua senha atual.');
      if (nova.length < 8 || nova.length > 100) return err('A senha nova precisa ter de 8 a 100 caracteres.');
      if (nova !== nova2) return err('A senha nova e a repetição não são iguais.');
      if (nova === atual) return err('A senha nova precisa ser diferente da atual.');
      busy(f, true);
      try { await Store.trocarSenha(atual, nova); }
      finally { busy(f, false); }
      closeModal(); toast('Senha trocada. Os outros aparelhos saíram da conta.');
      return;
    }
    if (kind === 'delete') {
      busy(f, true);
      try { await Store.deleteAccount(String(d.get('password') || '')); }
      finally { busy(f, false); }
      await clearLocalData(); resetSession(); toast('Conta apagada.');
      return render();
    }
  } catch (e) { err(e.message); if (!/^(signup1?|login|reset)$/.test(kind)) toast(e.message); } /* telas de entrada: só o texto vermelho, o balão cobria o botão */
});

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (!ui.user) render(); });
window.addEventListener('appinstalled', () => { installEvt = null; render(); });
/* ---------- versão do app ----------
   Como o app descobre a versão nova: o celular confere o sw.js ao abrir o app, ao voltar depois de 2 minutos fora,
   ao puxar para atualizar e no botão "Procurar atualização". Se o sw.js mudou, a versão nova é baixada em segundo plano
   e fica esperando: aparece a faixa "Nova versão do UniRad pronta". "Atualizar" manda a versão nova assumir e recarrega.
   Ignorando a faixa, a versão nova assume na próxima abertura. "UniRad atualizado" aparece 3 s só quando a versão mudou. */
const VER_KEY = 'unirad-versao';
const verNum = (n) => (String(n || '').match(/unirad-v(\d+)/) || [])[1] || '';
/* versão de quem cuida do app agora (pergunta ao sw.js; o sw.js antigo não responde: usa o nome da cópia guardada) */
async function verAtual() {
  if (!('serviceWorker' in navigator)) return '';
  try {
    const reg = await navigator.serviceWorker.getRegistration(); const w = reg && reg.active; if (!w) return '';
    const v = await new Promise((ok) => { const ch = new MessageChannel(); const t = setTimeout(() => ok(''), 1500); ch.port1.onmessage = (e) => { clearTimeout(t); ok(verNum(e.data && e.data.versao)); }; w.postMessage({ tipo: 'versao' }, [ch.port2]); });
    if (v) return v;
    const ks = (await caches.keys()).map(verNum).filter(Boolean).map(Number);
    return ks.length ? String(Math.min(...ks)) : '';
  } catch { return ''; }
}
/* faixa "Nova versão do UniRad pronta": embaixo, acima da barra; não bloqueia nada. Não aparece no login nem na abertura. */
function verPinta() {
  let b = document.getElementById('verbar');
  const on = VER.nova && !VER.fechou && !!ui.user && !document.querySelector('.splash');
  if (!on) { if (b) b.hidden = true; document.body.classList.remove('veron'); return; }
  if (!b) {
    b = document.createElement('div'); b.id = 'verbar'; b.className = 'verbar'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>Nova versão do UniRad pronta</span><button type="button" class="verup" data-action="ver-atualizar">Atualizar</button><button type="button" class="verx" data-action="ver-fechar" aria-label="Fechar aviso">${ic('x', 16)}</button>`;
    document.body.appendChild(b);
  }
  b.hidden = false; document.body.classList.add('veron');
}
function verAvisa() { VER.nova = true; verPinta(); }
function verOlha(reg) {
  if (!reg) return;
  if (reg.waiting && navigator.serviceWorker.controller) verAvisa();
  reg.addEventListener('updatefound', () => {
    const w = reg.installing; if (!w) return;
    w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) verAvisa(); });
  });
}
async function verAtualizar() {
  const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
  if (!reg || !reg.waiting) { location.reload(); return; }
  VER.recarregar = true; reg.waiting.postMessage({ tipo: 'pular' });
  setTimeout(() => location.reload(), 3000); /* garantia, se a troca demorar */
}
/* "Procurar atualização": confere agora e responde na hora */
async function verProcura() {
  if (!('serviceWorker' in navigator) || Store.mode !== 'api') return toast('Você já está na versão mais recente');
  const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
  if (!reg) return toast('Você já está na versão mais recente');
  if (reg.waiting) { VER.fechou = false; return verAvisa(); }
  try { await reg.update(); } catch { toast('Sem internet. Tente de novo quando conectar.'); return false; }
  const w = reg.installing;
  if (w) await new Promise((ok) => { const t = setTimeout(ok, 20000); w.addEventListener('statechange', () => { if (w.state !== 'installing') { clearTimeout(t); ok(); } }); });
  if (reg.waiting) { VER.fechou = false; verAvisa(); } else toast('Você já está na versão mais recente');
}
/* depois da abertura: "UniRad atualizado" por 3 s, só se a versão mudou desde a última vez */
async function verConfere() {
  const v = await verAtual(); if (!v) { if (!verConfere.de) { verConfere.de = 1; setTimeout(verConfere, 4000); } return; } /* 1ª visita: o sw.js ainda está se instalando */
  ui.ver = v; if (ui.tab === 'perfil' && !ui.modal) { const e = document.getElementById('vernum'); if (e) e.textContent = `Versão ${v}`; }
  let antes = null; try { antes = localStorage.getItem(VER_KEY); localStorage.setItem(VER_KEY, v); } catch { /* ignorado */ }
  if (antes && antes !== v) toast('UniRad atualizado', false, 3000);
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(verOlha).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (VER.recarregar) location.reload(); });
}

function showSplash() {
  const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const el = document.createElement('div');
  el.className = 'splash';
  el.innerHTML = emblem({ size: 300, text: true, anim: !reduce }) + '<div class="sname">UniRad</div><div class="stag">' + CONFIG.tagline + '</div>';
  if (reduce) el.querySelectorAll('.sname,.stag').forEach((n) => { n.style.opacity = 1; n.style.animation = 'none'; });
  document.body.appendChild(el);
  const svg = el.querySelector('svg');
  /* Lote 1: a logo anima em toda abertura, mas sai assim que o app estiver pronto: no mínimo ~1,5 s e no máximo ~2,5 s.
     Na primeira abertura do aparelho, a animação inteira (até ~3 s). Não segura o feed: ele carrega por trás. */
  let primeira = false; try { primeira = !localStorage.getItem(SPLASH_KEY); localStorage.setItem(SPLASH_KEY, '1'); } catch { /* sem armazenamento: animação inteira */ primeira = true; }
  const F = reduce || primeira ? 1 : 1.6; /* mais rápida nas outras aberturas: a mesma animação, em ~1,6 s */
  if (!reduce) { startSmil(svg, { snake: 1.26 / F, text: 1.8 / F }); if (F !== 1) requestAnimationFrame(() => { try { el.getAnimations({ subtree: true }).forEach((a) => { a.playbackRate = F; }); } catch { /* navegador antigo: velocidade normal */ } }); }
  const t0 = Date.now(), MIN = reduce ? 700 : primeira ? 2600 : 1500, MAX = reduce ? 1500 : primeira ? 3200 : 2500;
  let done = false, pronto = false;
  const close = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); verPinta(); verConfere(); }, 400); };
  const talvez = () => { if (pronto && Date.now() - t0 >= MIN) close(); };
  el.addEventListener('click', close);
  setTimeout(talvez, MIN); setTimeout(close, MAX);
  return { pronto: () => { pronto = true; talvez(); } };
}

const SPLASH_KEY = 'unirad-abriu';
/* Lote 1: a aba do feed (Minha região, Brasil todo ou Seguindo) fica guardada só neste aparelho, por conta */
const ABA_KEY = 'unirad-aba-feed', ABAS_FEED = ['mine', 'brasil', 'seguindo'];
function abaGuarda() { try { if (ui.user && ABAS_FEED.includes(ui.view)) localStorage.setItem(ABA_KEY, JSON.stringify({ u: ui.user.id, v: ui.view })); } catch { /* sem armazenamento */ } }
function abaLembra() { try { const o = JSON.parse(localStorage.getItem(ABA_KEY) || 'null'); if (o && ui.user && o.u === ui.user.id && ABAS_FEED.includes(o.v)) ui.view = o.v; } catch { /* sem armazenamento */ } }
let SPLASH = null;
(async function start() {
  SPLASH = showSplash();
  Store = await connect();
  try { ui.asOfc = sessionStorage.getItem(ATU_KEY) === '1'; } catch { /* ignorado */ }
  let rt = null;
  try { const pm = location.pathname.match(/^\/p\/([0-9a-f-]{36}|unirad)$/); if (pm) { ui.pendingUser = pm[1]; history.replaceState(null, '', '/'); } } catch { /* ignorado */ }
  try { const vm = location.pathname.match(/^\/cv\/([a-z0-9-]{1,60})\/?$/); if (vm) { ui.pendingGo = 'cv:' + vm[1]; ui.pubCv = { slug: vm[1] }; history.replaceState(null, '', '/'); } } catch { /* ignorado */ }
  try { const dq = location.pathname.match(/^\/desafio\/([A-Za-z0-9]{20})\/?$/) || [0, new URLSearchParams(location.search).get('desafio')]; if (dq[1] && /^[A-Za-z0-9]{20}$/.test(dq[1])) { ui.pendingGo = 'desafio:' + dq[1]; ui.pubDq = { code: dq[1] }; history.replaceState(null, '', '/'); } } catch { /* ignorado */ }
  try { const lm = location.pathname.match(/^\/loja\/([a-z0-9-]{1,80})\/?$/); if (lm) { ui.pendingGo = 'loja:' + lm[1]; history.replaceState(null, '', '/'); } } catch { /* ignorado */ }
  try { const cm = location.pathname.match(/^\/curso\/([a-z0-9-]{1,80})\/?$/); if (cm) { ui.pendingGo = 'curso:' + cm[1]; ui.pubCurso = { slug: cm[1] }; history.replaceState(null, '', '/'); } } catch { /* ignorado */ }
  try { const sm = location.pathname.match(/^\/s\/([0-9a-f-]{36})$/); if (sm) { ui.pendingPost = sm[1]; ui.pubView = { id: sm[1] }; history.replaceState(null, '', '/'); } } catch { /* ignorado */ }
  try { const pp = new URLSearchParams(location.search).get('post'); if (pp) { if (/^[0-9a-f-]{36}$/.test(pp)) ui.pendingPost = pp; history.replaceState(null, '', '/'); } } catch { /* ignorado */ }
  try { const g = new URLSearchParams(location.search).get('go'); if (g) { ui.pendingGo = g; history.replaceState(null, '', location.pathname); } } catch { /* ignorado */ }
  try { rt = new URLSearchParams(location.search).get('reset'); if (rt) history.replaceState(null, '', location.pathname); } catch { /* ignorado */ }
  try { ui.user = await Store.init(); } catch (e) { ui.user = null; if (e && e.kind) ui.bootFail = e.kind; }
  if (ui.bootFail) return render();
  if (rt && /^[0-9a-f]{64}$/.test(rt) && Store.mode === 'api') { ui.user = null; ui.resetToken = rt; ui.screen = 'reset'; return render(); }
  if (ui.user) { ui.pubView = null; ui.pubCurso = null; ui.pubCv = null; ui.pubDq = null; abaLembra(); await refresh(); initPush(); presConvite(); atrResumo(true); return; }
  /* link compartilhado (mural, nota ou relatos do conselho, local, empresa) sem conta: abre direto no cadastro; depois de entrar, cai no destino */
  if (/^(mural|nota:|conselho:|local:|empresa:)/.test(ui.pendingGo || '') && Store.mode === 'api') { ui.screen = 'signup'; ui.signupStep = 1; ui.t0 = Date.now(); pushH(); return render(); }
  if (ui.pubDq && Store.mode === 'api') { const v = ui.pubDq; render(); try { v.d = (await Store.qdPub(v.code)).desafio; } catch { v.err = true; } if (ui.pubDq === v && !ui.user) render(); return; }
  if (ui.pubCv && Store.mode === 'api') { const v = ui.pubCv; render(); try { v.cv = (await Store.pubCv(v.slug)).cv; } catch { v.err = true; } if (ui.pubCv === v && !ui.user) render(); return; }
  if (ui.pubCurso && Store.mode === 'api') { const v = ui.pubCurso; render(); try { v.c = (await Store.pubCurso(v.slug)).curso; } catch { v.err = true; } if (ui.pubCurso === v && !ui.user) render(); return; }
  if (ui.pubView && Store.mode === 'api') { const v = ui.pubView; render(); try { v.post = (await Store.pubPost(v.id)).post; } catch { v.err = true; } if (ui.pubView === v && !ui.user) render(); return; }
  render();
})().finally(() => { if (SPLASH) SPLASH.pronto(); }); /* pronto: o feed (ou a tela de entrada) já está desenhado */

/* menções em posts: digitar @ busca pessoas */
let pmT = null;
document.addEventListener('input', (ev) => {
  const q = ev.target; if (!q || q.id !== 'emq') return;
  const sc = document.getElementById('emscroll'); if (sc) { sc.innerHTML = emojiSearchHtml(q.value, sc.dataset.a || 'cm-react'); sc.scrollTop = 0; }
});
/* @menção ao digitar (comentário, legenda do post e bio): "@" sozinho já mostra quem eu sigo,
   por interação recente e depois A–Z; digitando, filtra quem eu sigo e depois outras contas. */
const atField = (t) => !t || !t.matches ? null
  : t.id === 'cin' ? 'mlist'
  : t.matches('form[data-form=post] textarea[name=text]') ? 'pmlist'
  : t.matches('form[data-form=profile] textarea[name=bio], form[data-form=ofcp] textarea[name=bio]') ? 'bmlist' : null;
const atRx = /(^|\s)@([^\s@]{0,30})$/;
const atCache = new Map();
let atT = null, atSeq = 0;
const atRow = (p, i) => `<button type="button" class="mrow" data-action="pick-at" data-i="${i}">${p.official ? `<span class="avofc avsm">${logo(28, 'at')}</span>` : avatar(p.name, p.avatar || null, 'sm')}<span class="mtx"><b>${esc(p.name)}${selo(p)}</b><small class="muted">@${esc(p.name)}${p.f ? ' · Você segue' : ''}</small></span></button>`;
async function atShow(ta, lid) {
  const ml = document.getElementById(lid); if (!ml) return;
  const m = ta.value.slice(0, ta.selectionStart).match(atRx);
  if (!m || Store.mode !== 'api') { ml.hidden = true; return; }
  const q = m[2], seq = ++atSeq;
  const hit = atCache.get(q); let list = hit && Date.now() - hit.t < 60000 ? hit.list : null;
  if (!list) { try { list = (await Store.mentionSuggest(q)).people || []; atCache.set(q, { t: Date.now(), list }); if (atCache.size > 40) atCache.delete(atCache.keys().next().value); } catch { list = []; } }
  if (seq !== atSeq || document.activeElement !== ta) return;
  if (!list.length) { ml.hidden = true; return; }
  ui.atcand = { list, lid };
  ml.innerHTML = list.map(atRow).join(''); ml.scrollTop = 0; ml.hidden = false;
  if (ml.classList.contains('pml')) ml.scrollIntoView({ block: 'nearest' });
}
document.addEventListener('input', (ev) => {
  const lid = atField(ev.target); if (!lid) return;
  clearTimeout(atT); const ta = ev.target;
  if (!ta.value.slice(0, ta.selectionStart).match(atRx)) { atSeq++; const ml = document.getElementById(lid); if (ml) ml.hidden = true; return; }
  atT = setTimeout(() => atShow(ta, lid), 120);
});
document.addEventListener('focusout', (ev) => { const lid = atField(ev.target); if (!lid) return; setTimeout(() => { if (document.activeElement !== ev.target) { const ml = document.getElementById(lid); if (ml) ml.hidden = true; } }, 200); });
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'cin') cConta();
  if (ev.target.dataset && ev.target.dataset.count) { const o = document.getElementById(ev.target.dataset.count); if (o) o.textContent = [...ev.target.value].length; }
  if (ev.target.id === 'qrq' && ui.lk) { const d = ui.lk; d.q = ev.target.value.trim(); clearTimeout(lkT); lkT = setTimeout(() => { if (ui.lk !== d) return; d.people = null; d.more = false; d.next = null; d.busy = false; lkPaint(); loadLikers(); }, 300); return; }
  if (ev.target.id === 'srq' && ui.sr) { ui.sr.q = ev.target.value; ui.sr.res = null; runSearch(); return; }
  if (['calcSal', 'calcH', 'calcN', 'calcV'].includes(ev.target.id) && ui.calc) {
    const c = ui.calc, t = ev.target;
    if (t.id === 'calcSal' || t.id === 'calcV') { const d = t.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9); c[t.id === 'calcSal' ? 'sal' : 'v'] = d; t.value = d ? 'R$ ' + brMask(d) : ''; }
    else { c[t.id === 'calcH' ? 'h' : 'n'] = t.value.replace(/\D/g, '').slice(0, 2); t.value = c[t.id === 'calcH' ? 'h' : 'n']; }
    const out = document.getElementById('calcOut'); if (out) out.innerHTML = calcOutHtml();
  }
});
document.addEventListener('input', (ev) => {
  if (ev.target.id === 'commQ') { ui.commQ = ev.target.value.trim(); clearTimeout(ui.commT); ui.commT = setTimeout(loadComms, 300); return; }
  if (ev.target.id === 'chin') { chatState().draft = ev.target.value; chatGrow(ev.target); return; }
  if (ev.target.id === 'chq') { const c = chatState(); c.q = ev.target.value; const b = document.getElementById('chlist'); if (b) b.innerHTML = chatPeopleHtml(); }
});
document.addEventListener('keydown', (ev) => {
  if (ev.target.id === 'srq' && ev.key === 'Enter' && ui.sr) { ev.preventDefault(); srhAdd({ k: 't', q: ui.sr.q }); ev.target.blur(); }
  if (ev.target.id === 'chin' && ev.key === 'Enter' && !ev.shiftKey && window.matchMedia('(hover:hover) and (pointer:fine)').matches) { ev.preventDefault(); chatSendNow(); }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('.bub[role=button]')) { ev.preventDefault(); ev.target.click(); }
});
/* vigia: se este ciclo ficou mais de 15 s sem rodar (app congelado), trata como volta ao app */
let chatTick = Date.now(), chatTick2 = 0;
setInterval(() => {
  const now = Date.now(), gap = now - chatTick > 15000; chatTick = now;
  if (!ui.user || document.hidden || Store.mode !== 'api') return;
  if (gap) { chatOnResume(); return; }
  if (ui.modal === 'chat' || ui.modal === 'cmenu') { pollChat(); if (wide() && ui.modal === 'chat' && (chatTick2 = (chatTick2 + 1) % 3) === 0) loadInbox(); }
  else if (ui.modal === 'inbox' && chatState().view === 'list' && (chatTick2 = (chatTick2 + 1) % 3) === 0) loadInbox(); /* lista: a cada 12 s */
}, 4000);
/* ao voltar para o app depois de um tempo, atualiza tudo (feed, avisos, conversa aberta) */
/* conversa aberta: atualiza na hora a cada volta ao app, por qualquer sinal (alguns celulares não avisam todos) */
let resumeAt = 0;
function chatOnResume() {
  if (!ui.user || document.hidden || Store.mode !== 'api') return;
  const now = Date.now(); if (now - resumeAt < 1000) return; resumeAt = now;
  if (ui.modal === 'chat' || ui.modal === 'cmenu') pollChat(true);
  else if (ui.modal === 'inbox' && chatState().view === 'list') loadInbox();
}
window.addEventListener('pageshow', chatOnResume);
window.addEventListener('focus', chatOnResume);
window.addEventListener('online', chatOnResume);
document.addEventListener('resume', chatOnResume);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  chatOnResume();
  if (!hiddenAt || !ui.user || Store.mode !== 'api') return;
  const away = Date.now() - hiddenAt; hiddenAt = 0;
  if (away < 120000) return;
  try { navigator.serviceWorker && navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}); } catch { /* ignorado */ }
  pollUnread();
  atrResumo();
  if (ui.modal === 'chat' || ui.modal === 'cmenu') pollChat(true);
  else if (ui.modal === 'inbox' && chatState().view === 'list') loadInbox();
  else if (!ui.modal) {
    /* no Início com o feed carregado: atualiza os números dos posts do topo e avisa "novas publicações", sem recarregar o feed */
    if (ui.tab === 'inicio' && ui.posts && ui.homeK === homeKey()) checkFresh(); else refresh({ quiet: true });
  }
});
let admT = null;
document.addEventListener('input', (ev) => {
  if (ev.target.id !== 'admq' || !ui.adm) return;
  ui.adm.q = ev.target.value; clearTimeout(admT);
  admT = setTimeout(async () => { try { const ar = await Store.adminUsers(ui.adm.q, ui.adm.f); ui.adm.us = ar.users; ui.adm.usMore = !!ar.more; ui.adm.usTotal = ar.total; const l = document.getElementById('admlist'); if (ui.modal === 'admin' && l) { const keep = ev.target.selectionStart; render(); const i = document.getElementById('admq'); if (i) { i.focus(); i.setSelectionRange(keep, keep); } } } catch (e) { toast(e.message); } }, 350);
});
document.addEventListener('input', (ev) => {
  const id = ev.target.id;
  if (id === 'aq') { ui.aq = ev.target.value; const l = document.getElementById('alist'); if (l) l.innerHTML = entityList(); return; }
  if ((id === 'moQ' || id === 'moC') && ui.mo) { if (id === 'moQ') ui.mo.q = ev.target.value; else ui.mo.cq = ev.target.value; const l = document.getElementById(id === 'moQ' ? 'moPl' : 'moCo'); if (l) l.innerHTML = id === 'moC' && !ui.mo.cq ? '' : moLista(id === 'moQ' ? 'pl' : 'co'); return; }
  if (id !== 'pickName' && id !== 'pickCo') return;
  const rt = ui.rt; if (!rt) return;
  if (id === 'pickName') { rt.pname = ev.target.value; rt.placeId = null; const q = normQ(rt.pname), box = document.getElementById('pickSug'); if (box) box.innerHTML = (q.length >= 2 ? (ui.places || []).filter((p) => normQ(p.name).includes(q)).slice(0, 4) : []).map((p) => `<button type="button" class="lrow" data-action="pick-existing" data-id="${p.id}"><span><b>${esc(p.name)}</b><br><span class="muted small">${KIND_NAME[p.kind] || ''} · já avaliado</span></span>${ic('chev', 18)}</button>`).join(''); }
  else { rt.cname = ev.target.value; rt.companyId = null; const q = normQ(rt.cname), box = document.getElementById('pickCoSug'); if (box) box.innerHTML = (q.length >= 2 ? (ui.companies || []).filter((c) => normQ(c.name).includes(q)).slice(0, 4) : []).map((c) => `<button type="button" class="lrow" data-action="pick-co" data-id="${c.id}"><span><b>${esc(c.name)}</b><br><span class="muted small">Empresa · já avaliada</span></span>${ic('chev', 18)}</button>`).join(''); }
});
document.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.mlist')) ev.preventDefault(); });

/* cabeçalho esconde ao descer e volta ao subir */
let lastY = 0;
window.addEventListener('scroll', () => {
  if (!ui.user || ui.modal) return;
  const y = window.scrollY, d = y - lastY;
  if (Math.abs(d) < 8) return;
  document.body.classList.toggle('hh', d > 0 && y > 120);
  lastY = y;
}, { passive: true });

/* puxar para atualizar */
(() => {
  const ind = document.createElement('div');
  ind.className = 'ptr'; ind.setAttribute('aria-hidden', 'true'); ind.innerHTML = emblem({ size: 40, text: false }).replace('viewBox="154 301 534 534"', 'viewBox="240.9 388.4 360 360"').replace(/width="\d+" height="\d+"/, 'width="40" height="40"');
  document.body.appendChild(ind);
  let y0 = null, pull = 0, busy = false;
  const reset = () => { ind.style.transition = 'transform .2s, opacity .2s'; ind.style.transform = 'translate(-50%,-50px)'; ind.style.opacity = 0; ind.classList.remove('spin'); ind.style.setProperty('--d', 0); y0 = null; pull = 0; };
  document.addEventListener('touchstart', (e) => {
    if (busy || e.touches.length !== 1 || window.scrollY > 0 || !ui.user || ui.modal || !['inicio', 'atrasos', 'direitos', 'perfil'].includes(ui.tab)) { y0 = null; return; }
    y0 = e.touches[0].clientY; ind.style.transition = 'none';
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const d = e.touches[0].clientY - y0;
    if (d <= 0) { y0 = null; reset(); return; }
    pull = Math.min(d * 0.5, 90);
    ind.style.transform = `translate(-50%,${pull - 50}px)`; ind.style.opacity = Math.min(1, pull / 60); ind.style.setProperty('--r', Math.round(pull * 5) + 'deg'); ind.style.setProperty('--d', Math.min(1, pull / 60).toFixed(2));
  }, { passive: true });
  document.addEventListener('touchend', async () => {
    if (y0 === null) return;
    if (pull >= 60) {
      busy = true; ind.classList.add('spin'); ind.style.transform = 'translate(-50%,16px)';
      /* carregando enquanto busca (pelo menos 0,8 s, para dar para ver) e "Atualizado" no fim; aproveita para conferir se há versão nova */
      const t0 = Date.now(); let ok = false;
      try { ok = (await refresh({ quiet: true })) !== false; } catch { /* sem rede */ }
      try { navigator.serviceWorker && navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {}); } catch { /* ignorado */ }
      await new Promise((r) => setTimeout(r, Math.max(0, BTN_MIN - (Date.now() - t0))));
      if (ok) toast('Atualizado', false, BTN_FIM, true); /* mesmo retorno dos botões: check verde por 3 s */
      busy = false;
    }
    reset();
  });
})();

document.addEventListener('input', (ev) => {
  const row = ev.target.closest && ev.target.closest('.drow');
  if (row && ev.target.tagName === 'INPUT') ui.dsel[row.dataset.m] = Math.max(0, Math.min(31, Number(ev.target.value) || 0));
});

/* reações: segurar o botão abre as opções */
(function () {
  let tm = null, sx = 0, sy = 0;
  const cancel = () => { if (tm) { clearTimeout(tm); tm = null; } };
  document.addEventListener('touchstart', (e) => {
    const b = e.target.closest && e.target.closest('.act[data-action="like"], .clike[data-action="like-comment"]');
    if (!b || e.touches.length !== 1) { if (!(e.target.closest && e.target.closest('#rxpick'))) closeRx(); return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; cancel();
    tm = setTimeout(() => { tm = null; openRx(b); }, 450);
  }, { passive: true });
  document.addEventListener('touchmove', (e) => { if (tm && (Math.abs(e.touches[0].clientX - sx) > 8 || Math.abs(e.touches[0].clientY - sy) > 8)) cancel(); }, { passive: true });
  document.addEventListener('touchend', cancel, { passive: true });
  document.addEventListener('touchcancel', cancel, { passive: true });
  document.addEventListener('contextmenu', (e) => { const b = e.target.closest && e.target.closest('.act[data-action="like"], .clike[data-action="like-comment"]'); if (b) { e.preventDefault(); cancel(); openRx(b); } });
  document.addEventListener('click', (e) => { if (Date.now() < rxBlock) return; if (!(e.target.closest && e.target.closest('#rxpick'))) closeRx(); }, true);
  window.addEventListener('scroll', closeRx, { passive: true });
})();

document.addEventListener('change', async (ev) => {
  const t = ev.target; if (!t || t.id !== 'newsIn' || !t.files[0]) return;
  try { ui.newsBlob = await processImage(t.files[0], 1600, 0.88); const im = document.getElementById('newsPrev'); if (ui.newsUrl) URL.revokeObjectURL(ui.newsUrl); ui.newsUrl = URL.createObjectURL(ui.newsBlob); im.src = ui.newsUrl; im.hidden = false; } catch (e) { toast(e.message); }
});

/* Esc fecha o balão "Veja o post ›" do status */
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.modal === 'story' && ui.sv && ui.sv.cta) { e.preventDefault(); stCta(false); } });
/* ---- computador (1024 px ou mais): Esc fecha a janela aberta e o foco volta ao botão que a abriu ---- */
const wide = () => !!(window.matchMedia && window.matchMedia('(min-width:1024px)').matches);
const opener = { sel: null };
document.addEventListener('click', (ev) => {
  if (!wide() || ui.modal || ui.rootModal) return;
  const el = ev.target.closest('[data-action]'); if (!el) return;
  const at = (k) => (el.dataset[k] ? `[data-${k}="${CSS.escape(el.dataset[k])}"]` : '');
  opener.sel = `[data-action="${CSS.escape(el.dataset.action)}"]${at('id')}${at('t')}`;
}, true);
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || ev.defaultPrevented || !wide()) return;
  if (!ui.modal && !ui.rootModal) return;
  /* digitando: o primeiro Esc só sai do campo (não perde o que foi escrito) */
  const t = ev.target;
  if (t && t.matches && t.matches('input,textarea,select,[contenteditable="true"]') && (t.value || t.textContent)) { t.blur(); return; }
  ev.preventDefault();
  const was = ui.modal;
  history.back(); /* o mesmo caminho do botão voltar */
  setTimeout(() => {
    if (ui.modal || ui.rootModal || !opener.sel || was === ui.modal) return;
    const el = document.querySelector(`.nav ${opener.sel}`) || document.querySelector(opener.sel);
    if (el) el.focus({ preventScroll: true });
  }, 60);
});
/* ---- computador (1280 px ou mais): coluna da direita com colegas, avisos recentes e agenda ---- */
const wide2 = () => !!(window.matchMedia && window.matchMedia('(min-width:1280px)').matches);
if (window.matchMedia) window.matchMedia('(min-width:1280px)').addEventListener('change', () => { if (ui.user && ui.tab === 'inicio') render(); });
async function loadSide(force) {
  if (Store.mode !== 'api' || !ui.user || !wide2()) return;
  if (ui.side && !force) return;
  ui.side = ui.side || { notifs: null, events: null };
  const [n, e] = await Promise.allSettled([Store.notifs(atuOn() ? 'unirad' : undefined), Store.events(atuOn() ? 'brasil' : 'regiao')]);
  ui.side = { notifs: n.status === 'fulfilled' ? n.value.items || [] : [], events: e.status === 'fulfilled' ? e.value.events || [] : [] };
  const old = document.querySelector('.rcol'); if (old) old.outerHTML = rightCol();
}
function rightCol() {
  if (Store.mode !== 'api' || !ui.user) return '';
  if (!ui.side) setTimeout(() => loadSide(), 0);
  const sd = ui.side || {}, wait = loadingBox;
  const ppl = (atuOn() ? [] : sgList()).slice(0, 3).map((p) => `<div class="rcp"><button class="rcpu" data-action="view-user" data-id="${p.id}">${avatar(p.name, p.avatar)}<span><b>${esc(p.name)}${selo(p)}</b><small class="muted">${esc(p.why || p.role || '')}</small></span></button><button class="rcf" data-action="sg-follow" data-id="${p.id}">Seguir</button></div>`).join('');
  const nts = !sd.notifs ? wait : sd.notifs.length ? sd.notifs.slice(0, 3).map((n) => `<button class="rcn ${n.read ? '' : 'new'}" data-action="open-notifs"><span>${esc(n.text)}</span><small class="muted"> · ${agoA(n)}</small></button>`).join('') : '<p class="muted small">Nenhum aviso ainda.</p>';
  const evs = !sd.events ? wait : sd.events.length ? sd.events.slice(0, 2).map((e) => { const d = evDate(e.date); return `<button class="rce" data-action="open-agenda"><span class="rced"><b>${d.dia}</b>${d.mes}</span><span><b>${esc(e.title)}</b><small class="muted">${d.sem}${e.time ? ', ' + esc(e.time) : ''}${e.place ? ' · ' + esc(e.place) : ''}</small></span></button>`; }).join('') : `<p class="muted small">${atuOn() ? 'Nenhum evento no Brasil todo.' : 'Nenhum evento na sua região.'}</p>`;
  return `<aside class="rcol" aria-label="Coluna lateral">
    ${ppl ? `<section class="rcard"><h3>Colegas que você pode conhecer</h3>${ppl}<button class="rcmore" data-action="open-people">Ver todos</button></section>` : ''}
    <section class="rcard"><h3>Avisos</h3>${nts}<button class="rcmore" data-action="open-notifs">Ver todos</button></section>
    <section class="rcard"><h3>Agenda</h3>${evs}<button class="rcmore" data-action="open-agenda">Ver agenda</button></section>
    <p class="rcfoot"><button data-action="show-terms">Regras</button> · <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a> · <button data-action="open-fb">Contato</button></p>
  </aside>`;
}
/* ---- computador (1024 px ou mais): setas nos carrosséis de status e de colegas ---- */
function carUpd(sc) {
  const w = sc && sc.parentElement; if (!w || !w.classList.contains('scrw')) return;
  const pv = w.querySelector('.carr.prev'), nx = w.querySelector('.carr.next');
  if (pv) pv.hidden = sc.scrollLeft <= 2;
  if (nx) nx.hidden = sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 2;
}
function setupArrows() {
  if (!wide()) return;
  for (const sc of document.querySelectorAll('.stbar, .sgrow')) {
    if (!sc.parentElement.classList.contains('scrw')) {
      const w = document.createElement('div'); w.className = 'scrw ' + (sc.classList.contains('stbar') ? 'scrst' : 'scrsg');
      sc.replaceWith(w); w.appendChild(sc);
      w.insertAdjacentHTML('beforeend', `<button class="carr prev" aria-label="Ver anteriores" hidden>${ic('chev', 20)}</button><button class="carr next" aria-label="Ver mais" hidden>${ic('chev', 20)}</button>`);
    }
    carUpd(sc);
  }
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('.carr'); if (!b) return;
  const sc = b.parentElement.querySelector('.stbar, .sgrow'); if (!sc) return;
  sc.scrollBy({ left: (b.classList.contains('next') ? 1 : -1) * Math.round(sc.clientWidth * 0.8), behavior: reduceMotion() ? 'auto' : 'smooth' });
});
document.addEventListener('scroll', (ev) => { const t = ev.target; if (t && t.classList && (t.classList.contains('stbar') || t.classList.contains('sgrow'))) carUpd(t); }, true);
window.addEventListener('resize', () => { for (const sc of document.querySelectorAll('.stbar, .sgrow')) carUpd(sc); });
/* ---- computador (1024 px ou mais): mensagens em duas colunas (lista à esquerda, conversa à direita) ---- */
function twoCol() {
  if (!wide() || !ui.user) return false;
  const m = ui.modal, top = (ui.stk || [])[(ui.stk || []).length - 1];
  return m === 'inbox' || m === 'chat' || m === 'cmenu' || (m === 'rowmenu' && (top === 'inbox' || top === 'chat'));
}
function chat2Html() {
  const c = chatState(), m = ui.modal, top = (ui.stk || [])[(ui.stk || []).length - 1];
  if (!c.list) setTimeout(() => loadInbox(), 0);
  const showChat = c.cur && (m === 'chat' || m === 'cmenu' || (m === 'rowmenu' && top === 'chat'));
  const pane = showChat ? modalChat() : `<div class="chatfs chempty" role="note">${ic('send', 40)}<b>Suas mensagens</b><span class="muted">Escolha uma conversa na lista ao lado ou comece uma nova.</span><button class="btn sm" data-action="chat-new">Nova conversa</button></div>`;
  return `<div class="chat2">${modalInbox()}${pane}</div>${m === 'cmenu' ? cmenuSheet() : m === 'rowmenu' ? rowMenuSheet() : ''}`;
}
/* passar o mouse numa mensagem: "Responder" e "⋯" */
function chatReplyTo(id) {
  const c = chatState(), m = c.cur && (c.cur.msgs || []).find((x) => x.id === id); if (!m || !c.cur.canSend) return;
  c.reply = { id: m.id, mine: m.mine, text: m.text || (m.image ? '📷 Foto' : m.card ? '👤 Perfil' : m.post ? '📰 Publicação' : m.story ? '⚡ Status' : '') };
  const f = document.getElementById('chfoot'); if (f) { f.innerHTML = chatComposerHtml(); const i = document.getElementById('chin'); if (i) { i.value = c.draft || ''; chatGrow(i); i.focus(); } }
}
(function bubTools() {
  const mouse = () => wide() && window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  let bar = null, cur = null;
  const hide = () => { if (bar) bar.hidden = true; cur = null; };
  const place = (b) => {
    if (!bar) { bar = document.createElement('div'); bar.className = 'bubtools'; document.body.appendChild(bar); }
    const c = chatState(), can = c.cur && c.cur.canSend;
    bar.innerHTML = `${can ? '<button type="button" data-bt="reply">Responder</button>' : ''}<button type="button" data-bt="menu" aria-label="Mais opções da mensagem">⋯</button>`;
    bar.dataset.id = b.dataset.id; bar.hidden = false; cur = b;
    const r = b.getBoundingClientRect(), w = bar.offsetWidth, me = b.classList.contains('me');
    bar.style.top = Math.max(4, r.top + r.height / 2 - bar.offsetHeight / 2) + 'px';
    bar.style.left = (me ? r.left - w - 8 : r.right + 8) + 'px';
  };
  document.addEventListener('mouseover', (e) => {
    if (!mouse() || ui.modal !== 'chat') return;
    if (bar && bar.contains(e.target)) return;
    const b = e.target.closest && e.target.closest('.chmsgs .bub[data-action=chat-bub]');
    if (b) { if (b !== cur) place(b); return; }
    /* entre a mensagem e os botões: não esconde */
    if (cur && bar && !bar.hidden) {
      const r1 = cur.getBoundingClientRect(), r2 = bar.getBoundingClientRect();
      const L = Math.min(r1.left, r2.left) - 12, R = Math.max(r1.right, r2.right) + 12, T = Math.min(r1.top, r2.top) - 6, B = Math.max(r1.bottom, r2.bottom) + 6;
      if (e.clientX >= L && e.clientX <= R && e.clientY >= T && e.clientY <= B) return;
    }
    hide();
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('.bubtools [data-bt]'); if (!t) return;
    e.stopPropagation(); const id = bar.dataset.id; hide();
    if (t.dataset.bt === 'reply') chatReplyTo(id);
    else { chatState().menu = { kind: 'msg', id }; openOver('cmenu'); }
  }, true);
  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  new MutationObserver(() => { if (cur && !document.body.contains(cur)) hide(); }).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
})();
/* ---- computador (1024 px ou mais): post aberto numa janela (foto à esquerda, comentários à direita) ---- */
const kbdHint = (arrows) => `<div class="kbhint" aria-hidden="true"><span class="kbd">Esc</span> fecha · clique fora fecha${arrows ? ' · <span class="kbd">←</span> <span class="kbd">→</span> próxima foto' : ''}</div>`;
function pvWin(under) {
  const v = ui.pview, p = v.post, pic = !!(p && !v.err && p.image);
  let body;
  if (v.err) body = `<div class="pverr">${ic(v.offline ? 'alert' : 'eyeoff', 30)}<b>${v.offline ? 'Sem internet' : 'Publicação indisponível'}</b><p>${esc(v.err)}</p>${v.offline ? '<button class="btn out" data-action="pv-retry">Tentar de novo</button>' : ''}</div>`;
  else if (!p) body = `<div class="pvload" aria-label="Carregando publicação"><i></i><i></i><i></i></div>`;
  else body = `<div class="pvpost">${postCard(p)}</div>${under ? '' : `<section class="pvcm" aria-label="Comentários"><div class="ctitle">Comentários</div><div class="clist" id="clist">${commentsList(p, true)}</div><div class="mlist" id="mlist" hidden></div></section>`}`;
  const src = pic ? imgUrl(p.image) : '';
  return `<div class="overlay pvov pvwin" data-action="close-modal">${kbdHint(false)}<div class="pvpage${pic ? ' pvpic' : ''}" role="dialog" aria-label="Publicação" data-stop="1">
    ${pic ? `<div class="pvph"><button class="pvimg" data-action="zoom" data-src="${esc(src)}" aria-label="Ampliar foto"><img src="${src}" alt="Foto da publicação"></button></div>` : ''}
    <div class="pvside"><div class="pvhead"><b>Publicação</b><button class="ghost pvx" data-action="close-modal" aria-label="Fechar">${ic('x', 22)}</button></div>${atuBar('in')}
    <div class="pvbody" id="pvbody">${body}</div>${p && !v.err && !under ? commentForm(p) : ''}</div></div></div>`;
}
/* foto ampliada: setas (na tela e no teclado) passam para a foto anterior ou a próxima da mesma lista */
function zoomSeq(el) {
  if (!wide() || !el || !el.matches('.pimgwrap,.pgi')) return null;
  const scope = el.closest('.overlay') || el.closest('.col') || document;
  const l = [...new Set([...scope.querySelectorAll('.pimgwrap[data-src],.pgi[data-src]')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.dataset.src))];
  return l.length > 1 ? l : null;
}
function zoom2Html() {
  const l = ui.zoomSeq && ui.zoomSeq.includes(ui.zoomSrc) ? ui.zoomSeq : null, i = l ? l.indexOf(ui.zoomSrc) : 0;
  const arr = l ? `<button class="zarr prev" data-action="zoom-step" data-d="-1" aria-label="Foto anterior"${i ? '' : ' hidden'}>${ic('back', 26)}</button><button class="zarr next" data-action="zoom-step" data-d="1" aria-label="Próxima foto"${i < l.length - 1 ? '' : ' hidden'}>${ic('back', 26)}</button>` : '';
  return `<div class="overlay zoom zwide" data-action="close-modal">${kbdHint(!!l)}<img src="${esc(ui.zoomSrc)}" alt="Foto ampliada">${arr}${ui.zoomUid ? `<button class="zprof" data-action="zoom-profile" data-id="${ui.zoomUid}">Ver perfil</button>` : ''}<button class="zclose" data-action="close-modal" aria-label="Fechar">${ic('x', 26)}</button></div>`;
}
function zoomStep(d) {
  const l = ui.zoomSeq; if (ui.modal !== 'zoom' || !l) return;
  const j = l.indexOf(ui.zoomSrc) + d; if (j < 0 || j >= l.length) return;
  ui.zoomSrc = l[j];
  const ov = document.querySelector('.overlay.zoom'); if (!ov) return;
  ov.querySelector('img').src = ui.zoomSrc;
  const pv = ov.querySelector('.zarr.prev'), nx = ov.querySelector('.zarr.next');
  if (pv) pv.hidden = j === 0; if (nx) nx.hidden = j === l.length - 1;
}
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-action="zoom-step"]'); if (b && wide()) { ev.stopPropagation(); zoomStep(Number(b.dataset.d)); } }, true);
document.addEventListener('keydown', (ev) => {
  if (ui.modal !== 'zoom' || !wide() || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) return;
  ev.preventDefault(); zoomStep(ev.key === 'ArrowLeft' ? -1 : 1);
});
/* ---- computador (1024 px ou mais): status com teclado (← → passam, espaço pausa, Esc fecha) e setas ao lado ---- */
function stKeys() {
  return `${kbdHint(false).replace(' · clique fora fecha', ' · <span class="kbd">←</span> <span class="kbd">→</span> passa · <span class="kbd">espaço</span> pausa')}<button class="starr prev" data-action="st-step" data-d="-1" aria-label="Status anterior">${ic('back', 26)}</button><button class="starr next" data-action="st-step" data-d="1" aria-label="Próximo status">${ic('back', 26)}</button>`;
}
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-action="st-step"]'); if (!b || !wide() || ui.modal !== 'story') return; ev.stopPropagation(); if (Number(b.dataset.d) < 0) stPrev(); else stNext(); }, true);
document.addEventListener('keydown', (ev) => {
  if (ui.modal !== 'story' || !wide() || !ui.sv || ev.defaultPrevented) return;
  const t = ev.target; if (t && t.matches && t.matches('input,textarea')) return;
  if (ev.key === 'ArrowRight') { ev.preventDefault(); stNext(); }
  else if (ev.key === 'ArrowLeft') { ev.preventDefault(); stPrev(); }
  else if (ev.key === ' ' || ev.code === 'Space') { ev.preventDefault(); const ov = document.getElementById('stv'); if (ov) ov.classList.toggle('paused'); }
});

/* toque longo na foto com anel de status: amplia a foto (o toque curto abre o status) */
const ringLong = { t: 0, fired: false, x: 0, y: 0 };
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest && e.target.closest('[data-action="ring-open"][data-src]'); if (!b) return;
  ringLong.fired = false; ringLong.x = e.clientX; ringLong.y = e.clientY; clearTimeout(ringLong.t);
  ringLong.t = setTimeout(() => { ringLong.fired = true; ui.zoomSeq = null; ui.zoomSrc = b.dataset.src; ui.zoomUid = null; if (ui.modal) openOver('zoom'); else openModal('zoom'); }, 550);
});
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => clearTimeout(ringLong.t));
document.addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - ringLong.x) + Math.abs(e.clientY - ringLong.y) > 12) clearTimeout(ringLong.t); });
document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('[data-action="ring-open"]')) e.preventDefault(); });
document.addEventListener('change', (e) => { const t = e.target; if (t && t.matches && t.matches('[data-action="nr-pick"]')) { ui.nrPick = Number(t.value) || 0; render(); } });
document.addEventListener('change', (e) => { const t = e.target; if (t && t.id === 'murR' && ui.adm) { ui.adm.murR = Number(t.value) || 0; ui.adm.mur = null; render(); admLoad('mur'); } });
