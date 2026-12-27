"use strict";
/* Topograma e marcação. Tudo em milímetros, nos eixos do paciente: x (esquerda), y (atrás), z (cima).
   A caixa marcada tem centro (x, y, z), comprimento L, campo de visão F e ângulo A (graus, frente mais alta que trás). */
window.Marcacao = (info, { aoConfirmar, aoVerTudo, dica }) => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], prende = (v, a, b) => Math.min(b, Math.max(a, v));
const T = info.topo, fundo = T.topo - T.alt, FMAX = Math.floor(T.larg);
const LIM = { L: [30, 205], F: [80, FMAX], A: [-30, 40] }, TEMPO = 3500, PEGA = 26;
// começa reta e solta no meio da imagem: quem decide o lugar é a pessoa
const inicial = () => ({ x: T.x0 + T.larg / 2, y: T.y0 + T.larg / 2, z: T.topo - T.alt / 2, L: 110, F: 200, A: 0 });
let m = inicial(), vista = 'lateral', alvo = 'fim', feito = { lateral: 0, frontal: 0 }, k = 1, ox = 0, oy = 0, W = 0, H = 0;
const palco = $('#palco'), cam = $('#caixa'), rad = () => m.A * Math.PI / 180, vg = (n, d = 1) => n.toFixed(d).replace('.', ',');

/* ---------- contas da caixa na tela ---------- */
const lat = () => vista === 'lateral';
const paraTela = (h, z) => [ox + (h - (lat() ? T.y0 : T.x0)) * k, oy + (T.topo - z) * k];
/* direções na tela: "ao longo" do corte e "para cima" (do início ao fim) */
const eixos = () => { const a = lat() ? rad() : 0; return { u: [Math.cos(a), Math.sin(a)], n: [Math.sin(a), -Math.cos(a)] }; };
const centro = () => paraTela(lat() ? m.y : m.x, m.z);
const altura = () => m.L * k * (lat() ? 1 : Math.cos(rad())); // de frente, a caixa inclinada aparece mais baixa
function linhasDaCaixa() {
  const c = centro(), { u, n } = eixos(), h = altura() / 2, f = m.F * k / 2, p = (a, b) => [c[0] + u[0] * a + n[0] * b, c[1] + u[1] * a + n[1] * b];
  return { inicio: [p(-f, -h), p(f, -h)], fim: [p(-f, h), p(f, h)], esq: [p(-f, -h), p(-f, h)], dir: [p(f, -h), p(f, h)] };
}
/* pedaço da linha que cabe na tela, para a bolinha nunca ficar fora do alcance do dedo */
function visivel([a, b], g = 18) {
  let t0 = 0, t1 = 1; const d = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-d[0], a[0] - g], [d[0], W - g - a[0]], [-d[1], a[1] - g], [d[1], H - g - a[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return null; continue; }
    const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
  }
  return t0 < t1 ? [t0, t1].map(t => [a[0] + d[0] * t, a[1] + d[1] * t]) : null;
}
const meio = ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function botaoGiro() {
  const c = centro(), { u } = eixos(), r = Math.min(m.F * k / 2 - 48, W * .27); return [c[0] + u[0] * r, c[1] + u[1] * r];
}

/* ---------- desenho ---------- */
let quadro = 0; const pede = () => { quadro ||= requestAnimationFrame(() => { quadro = 0; desenha(); }); };
const P = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
function desenha() {
  const pronto = feito[vista] >= 1, l = linhasDaCaixa();
  for (const v of ['lateral', 'frontal']) {
    const i = $('#topo-' + v); i.style.display = v === vista ? '' : 'none';
    i.style.cssText += `;left:${ox}px;top:${oy}px;width:${T.larg * k}px;height:${T.alt * k}px;clip-path:inset(0 0 ${(1 - feito[v]) * 100}% 0)`;
  }
  $('#raio').hidden = pronto || !feito[vista]; $('#raio').style.transform = `translateY(${oy + T.alt * k * feito[vista]}px)`;
  $('#pede-topo').hidden = !!feito[vista];
  cam.style.display = pronto ? '' : 'none';
  $('#area').setAttribute('d', `M${P(l.inicio[0])}L${P(l.inicio[1])}L${P(l.fim[1])}L${P(l.fim[0])}Z`);
  for (const n in l) {
    const v = visivel(l[n]), g = $('#g-' + n), sel = alvo === n || (alvo === 'fov' && (n === 'esq' || n === 'dir'));
    $('#l-' + n).setAttribute('d', `M${P(l[n][0])}L${P(l[n][1])}`); $('#l-' + n).classList.toggle('sel', sel);
    g.style.display = v ? '' : 'none'; if (v) g.setAttribute('transform', `translate(${P(meio(v))})`); g.classList.toggle('sel', sel);
  }
  for (const [n, d] of [['inicio', 17], ['fim', -9]]) {
    const v = visivel(l[n], 8), t = $('#t-' + n); t.style.display = v ? '' : 'none'; if (!v) continue;
    t.setAttribute('x', v[0][0]); t.setAttribute('y', prende(v[0][1] + d, 14, H - 5));
  }
  $('#g-angulo').style.display = lat() ? '' : 'none'; $('#g-angulo').setAttribute('transform', `translate(${P(botaoGiro())})`); $('#g-angulo').classList.toggle('sel', alvo === 'angulo');
  $('#m-L').textContent = vg(m.L / 10) + ' cm'; $('#m-F').textContent = vg(m.F / 10) + ' cm'; $('#m-A').textContent = Math.round(m.A) + '°';
}
function mede() {
  const r = palco.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return;
  $('#caixa').setAttribute('viewBox', `0 0 ${W} ${H}`);
  k = Math.min(W / (T.larg + 4), H / (T.alt + 6)); ox = (W - T.larg * k) / 2; oy = (H - T.alt * k) / 2; pede();
}
new ResizeObserver(mede).observe(palco);

/* ---------- mudanças, sempre dentro dos limites do exame ---------- */
function anda(b, qual, mm) { // leva a linha "mm" para cima, com a outra parada
  const s = qual === 'fim' ? 1 : -1, L = prende(b.L + s * mm, ...LIM.L), d = (L - b.L) * s / 2, a = b.A * Math.PI / 180;
  m = { ...b, L, y: b.y + Math.sin(a) * d, z: b.z + Math.cos(a) * d }; segura();
}
function segura() { m.x = prende(m.x, T.x0, T.x0 + T.larg); m.y = prende(m.y, T.y0, T.y0 + T.larg); m.z = prende(m.z, fundo, T.topo); pede(); }
function escolhe(a) { alvo = a; $$('[data-alvo]').forEach(b => { const s = b.dataset.alvo === a; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
  const t = a === 'angulo' ? ['↺', '↻', 'Diminuir o ângulo', 'Aumentar o ângulo'] : a === 'fov' ? ['−', '+', 'Diminuir o FOV', 'Aumentar o FOV'] : ['↓', '↑', 'Descer a linha', 'Subir a linha'];
  [$('#a-menos'), $('#a-mais')].forEach((b, i) => { b.textContent = t[i]; b.setAttribute('aria-label', t[i + 2]); }); pede(); }
function ajuste(s) {
  if (alvo === 'fov') { m.F = prende(m.F + 2 * s, ...LIM.F); if (m.F === FMAX && s > 0) dica('24,2 cm é o maior FOV deste exame.'); pede(); }
  else if (alvo === 'angulo') { m.A = prende(Math.round(m.A) + s, ...LIM.A); pede(); }
  else anda(m, alvo, s);
}

/* ---------- arrastar com o dedo ---------- */
function perto(p, [a, b]) { const d = [b[0] - a[0], b[1] - a[1]], t = prende(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2), 0, 1); return Math.hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t); }
function oQue(p) {
  const l = linhasDaCaixa(), g = botaoGiro(); if (lat() && Math.hypot(p[0] - g[0], p[1] - g[1]) < PEGA) return 'angulo';
  // a bolinha ganha da linha vizinha; depois vale a linha mais perto do dedo
  let q = null, melhor = PEGA;
  for (const n in l) { const v = visivel(l[n]); if (!v) continue; const c = meio(v), d = Math.min(perto(p, l[n]), Math.hypot(p[0] - c[0], p[1] - c[1]) - 12); if (d < melhor) { melhor = d; q = n; } }
  if (q) return q;
  const c = centro(), { u, n } = eixos(), d = [p[0] - c[0], p[1] - c[1]];
  return Math.abs(d[0] * u[0] + d[1] * u[1]) < m.F * k / 2 && Math.abs(d[0] * n[0] + d[1] * n[1]) < altura() / 2 ? 'tudo' : null;
}
let g = null; const loc = (e) => { const r = palco.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
palco.addEventListener('pointerdown', (e) => {
  if (g || feito[vista] < 1 || (e.pointerType === 'mouse' && e.button)) return; // um dedo de cada vez
  const p = loc(e), q = oQue(p); if (!q) return; e.preventDefault();
  try { palco.setPointerCapture(e.pointerId); } catch {}
  g = { id: e.pointerId, q, p, b: { ...m }, ...eixos(), c: centro() };
  if (q !== 'tudo') escolhe(q === 'esq' || q === 'dir' ? 'fov' : q); palco.classList.add('pegou');
});
palco.addEventListener('pointermove', (e) => {
  if (!g || e.pointerId !== g.id) return;
  const p = loc(e), d = [p[0] - g.p[0], p[1] - g.p[1]], b = g.b, ao = (v) => (d[0] * v[0] + d[1] * v[1]) / k;
  if (g.q === 'inicio' || g.q === 'fim') anda(b, g.q, ao(g.n) / (lat() ? 1 : Math.cos(b.A * Math.PI / 180)));
  else if (g.q === 'esq' || g.q === 'dir') { m = { ...b, F: prende(b.F + 2 * ao(g.u) * (g.q === 'dir' ? 1 : -1), ...LIM.F) }; pede(); }
  else if (g.q === 'angulo') { const a = (q) => Math.atan2(q[1] - g.c[1], q[0] - g.c[0]); m = { ...b, A: prende(b.A + (a(p) - a(g.p)) * 180 / Math.PI, ...LIM.A) }; pede(); }
  else { m = { ...b, z: b.z - d[1] / k, [lat() ? 'y' : 'x']: b[lat() ? 'y' : 'x'] + d[0] / k }; segura(); }
});
const solta = (e) => { if (g && e.pointerId === g.id) { g = null; m.A = Math.round(m.A); palco.classList.remove('pegou'); pede(); } };
palco.addEventListener('pointerup', solta); palco.addEventListener('pointercancel', solta);
// a página nunca rola nem dá zoom enquanto o dedo está no topograma
for (const x of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'contextmenu']) palco.addEventListener(x, (e) => e.cancelable && e.preventDefault(), { passive: false });

/* ---------- fazer o topograma: a mesa anda só enquanto o botão está apertado ---------- */
let anima = 0, ult = 0;
function emite(t) {
  feito[vista] = Math.min(1, feito[vista] + (t - ult) / TEMPO); ult = t; $('#mesa-anda').style.transform = `translateX(${-90 * feito[vista]}px)`; pede();
  if (feito[vista] < 1) anima = requestAnimationFrame(emite); else { para(); mostra(); dica(lat() ? 'Arraste as linhas para marcar.' : 'De frente, confira os lados da cabeça.', 3500); }
}
const para = () => { cancelAnimationFrame(anima); anima = 0; $('#emitir').classList.remove('on'); };
const aperta = () => { if (anima || feito[vista] >= 1) return; $('#emitir').classList.add('on'); ult = performance.now(); anima = requestAnimationFrame((t) => { ult = Math.min(ult, t); emite(t); }); };
{
  const b = $('#emitir'); let t0 = 0;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} t0 = performance.now(); aperta(); });
  for (const x of ['pointerup', 'pointercancel']) b.addEventListener(x, () => { const foi = anima; para(); if (foi && performance.now() - t0 < 350) dica('Segure o botão: a mesa só anda enquanto ele está apertado.'); });
  b.addEventListener('contextmenu', (e) => e.preventDefault()); b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); aperta(); } }); b.addEventListener('keyup', para); b.addEventListener('blur', para);
}
function mostra() {
  const pronto = feito[vista] >= 1; $('#plano').classList.toggle('pronto', pronto);
  $$('[data-vista]').forEach(b => { const s = b.dataset.vista === vista; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); });
  $$('#passos span').forEach((s, i) => s.classList.toggle('on', i === (pronto ? 1 : 0)));
  $('[data-alvo=angulo]').disabled = !lat(); if (!lat() && alvo === 'angulo') escolhe('fim');
  $('#mesa-anda').style.transform = `translateX(${-90 * feito[vista]}px)`; mede();
}

/* ---------- botões ---------- */
$$('[data-vista]').forEach(b => b.onclick = () => { para(); vista = b.dataset.vista; mostra(); });
$$('[data-alvo]').forEach(b => b.onclick = () => escolhe(b.dataset.alvo));
for (const [id, s] of [['#a-menos', -1], ['#a-mais', 1]]) {
  let t; const b = $(id), fim = () => { clearTimeout(t); clearInterval(t); };
  b.onpointerdown = (e) => { e.preventDefault(); fim(); ajuste(s); t = setTimeout(() => { t = setInterval(() => ajuste(s), 80); }, 400); };
  b.onpointerup = b.onpointercancel = b.onpointerleave = fim; b.onclick = (e) => { if (e.detail === 0) ajuste(s); };
}
$('#refazer').onclick = () => { feito = { lateral: 0, frontal: 0 }; m = inicial(); vista = 'lateral'; escolhe('fim'); mostra(); };
$('#cortar').onclick = () => aoConfirmar({ ...m });
$('#ver-tudo').onclick = () => aoVerTudo();
escolhe('fim'); mostra();
return { le: () => ({ ...m }), poe: (n) => { m = { ...m, ...n }; pede(); }, tela: () => ({ linhas: linhasDaCaixa(), giro: botaoGiro(), centro: centro(), k, W, H }), feito: () => ({ ...feito }), mostra };
};
