/* TEMPORADAS (datas especiais): o app se enfeita sozinho e volta ao normal sozinho, sem banco e sem PR a cada data.
   LIGAR OU DESLIGAR NA MÃO: "desligada: true" na temporada desliga para todos. Cada pessoa desliga em Configurações › "Efeitos de datas".
   Ligar e desligar segue o horário de Manaus. A virada do ano segue o relógio do celular de cada pessoa.
     dia    dia principal: '12-31' (todo ano na mesma data)
     dias   quantos dias dura o dia principal (Ano Novo: 31/12 e 1/1)
     de     primeiro dia; ate: último dia inteiro
     meio   quantos dias antes do dia principal começa a contagem
     contagem  contagem regressiva no Início: SÓ no Ano Novo (decisão do dono); as outras datas não têm
     efeito qual enfeite usar. Sem efeito (null), a temporada fica só na lista: nada muda no app */
export const TEMPORADAS = [
  { id: 'ano-novo', dia: '12-31', dias: 2, de: '12-29', ate: '01-02', meio: 1, contagem: true, efeito: 'fogos', topo: 'Feliz {ano}', frase: 'Um ano de paz e conquistas para toda a radiologia.' },
  /* exemplos: entram na lista, mas ainda não têm efeito */
  { id: 'natal', dia: '12-25', dias: 1, de: '12-01', ate: '12-27', meio: 7, efeito: null, topo: 'Feliz Natal', frase: '' },
  { id: 'festa-junina', dia: '06-24', dias: 1, de: '06-01', ate: '06-30', meio: 7, efeito: null, topo: 'Arraiá do UniRad', frase: '' },
];
const DIA = 864e5, MANAUS = 4 * 36e5;
const data = (md, ano) => Date.UTC(ano, +md.slice(0, 2) - 1, +md.slice(3)) + MANAUS; /* meia-noite de Manaus */
/* a temporada de agora, ou null. fase: 1 começo, 2 contagem, 3 dia principal, 4 despedida. ano: o ano que chega (no Ano Novo) */
export function temporadaDe(agora = Date.now(), lista = TEMPORADAS) {
  const hoje = new Date(agora - MANAUS).getUTCFullYear();
  for (const base of [hoje, hoje - 1]) for (const t of lista) {
    if (!t.efeito || t.desligada) continue;
    const dia = data(t.dia, base), fim = data(t.ate, t.ate < t.de ? base + 1 : base) + DIA;
    if (agora < data(t.de, base) || agora >= fim) continue;
    const ano = base + 1, fase = agora >= dia + t.dias * DIA ? 4 : agora >= dia ? 3 : agora >= dia - t.meio * DIA ? 2 : 1;
    return { ...t, topo: t.topo.replace('{ano}', ano), ano, fase, vira: new Date(ano, 0, 1).getTime(), chave: `${t.id}-${ano}` };
  }
  return null;
}
/* quanto falta para a virada, em palavras simples: "1 dia e 14 h", "5 h e 20 min", "8 min" */
export function faltaPara(vira, agora = Date.now()) {
  const m = Math.max(0, Math.ceil((vira - agora) / 6e4)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60;
  const l = d ? [`${d} ${d === 1 ? 'dia' : 'dias'}`, h && `${h} h`] : h ? [`${h} h`, r && `${r} min`] : [`${m} min`];
  return { txt: l.filter(Boolean).join(' e '), horas: d * 24 + h, min: r, seg: Math.max(0, Math.ceil((vira - agora) / 1000)) };
}

/* ---------- desenhos (feitos por código: nenhuma imagem de fora) ---------- */
export const SANS = 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', CORES = ['#f5b301', '#ffffff', '#5aa2ff', '#ff7eb0'];
export const sorte = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
function flor(x, cx, cy, r, cor, n, s, esp = 1) {
  const q = sorte(s), h = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  x.save(); x.globalCompositeOperation = 'lighter'; h.addColorStop(0, cor + '66'); h.addColorStop(1, cor + '00'); x.fillStyle = h; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.2832 + q() * 0.12, l = r * (0.62 + q() * 0.38), ex = cx + Math.cos(a) * l, ey = cy + Math.sin(a) * l + l * 0.1, g = x.createLinearGradient(cx, cy, ex, ey);
    g.addColorStop(0.12, cor + '00'); g.addColorStop(0.55, cor + 'aa'); g.addColorStop(1, '#ffffff');
    x.strokeStyle = g; x.lineWidth = esp * Math.max(1, r / 90); x.lineCap = 'round'; x.beginPath(); x.moveTo(cx + Math.cos(a) * r * 0.16, cy + Math.sin(a) * r * 0.16);
    x.quadraticCurveTo(cx + Math.cos(a) * l * 0.6, cy + Math.sin(a) * l * 0.57, ex, ey); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(ex, ey, esp * Math.max(1, r / 70), 0, 7); x.fill();
  }
  x.restore();
}
function ceu(x, W, H) {
  const g = x.createLinearGradient(0, 0, 0, H), q = sorte(11); g.addColorStop(0, '#060d1f'); g.addColorStop(0.5, '#10295a'); g.addColorStop(0.82, '#5b2a7a'); g.addColorStop(1, '#d9632f');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < W / 10; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + q() * 0.5})`; x.beginPath(); x.arc(q() * W, q() * H * 0.7, 0.6 + q() * W / 600, 0, 7); x.fill(); }
}
function cidade(x, W, H, alt) {
  const q = sorte(23);
  for (let a = -10; a < W;) {
    const w = W * (0.07 + q() * 0.08), h = alt * (0.35 + q() * 0.65); x.fillStyle = '#070d1c'; x.fillRect(a, H - h, w + 1, h);
    for (let b = H - h + w * 0.2; b < H - 6; b += w * 0.24) for (let c = a + w * 0.16; c < a + w * 0.8; c += w * 0.24) if (q() > 0.62) { x.fillStyle = q() > 0.3 ? '#ffd98a' : '#ffb14a'; x.fillRect(c, b, w * 0.1, w * 0.12); }
    a += w;
  }
}
/* o ano em letras grandes, com os zeros feitos de fogos */
function anoGrande(x, ano, cx, y, tam) {
  const d = tam * 0.62, a = cx - d * String(ano).length / 2, g = x.createLinearGradient(0, y - tam * 0.75, 0, y); g.addColorStop(0, '#fff6d8'); g.addColorStop(1, '#f5b301');
  x.font = `900 ${tam}px ${SANS}`; x.textAlign = 'center';
  [...String(ano)].forEach((n, i) => { const c = a + d * (i + 0.5); if (n === '0') return flor(x, c, y - tam * 0.36, d * 0.62, '#f5b301', 34, 5, 1.3); x.fillStyle = g; x.fillText(n, c, y); });
}
function noite(W, H, z = 1) {
  const [c, x] = tela(W, H); ceu(x, W, H);
  flor(x, W * 0.2, H * 0.15, W * 0.26 * z, '#5aa2ff', 32, 3); flor(x, W * 0.8, H * 0.1, W * 0.2 * z, '#ff7eb0', 26, 9); flor(x, W * 0.7, H * 0.27, W * 0.3 * z, '#f5b301', 40, 5); flor(x, W * 0.14, H * 0.36, W * 0.15 * z, '#ffffff', 20, 8);
  cidade(x, W, H, H * 0.13); return [c, x];
}
/* fundo do cartão do Início (grande = no dia principal) */
export function arteFaixa(grande) {
  const W = 760, H = grande ? 380 : 190, [c, x] = tela(W, H); ceu(x, W, H);
  flor(x, W * 0.86, H * 0.36, H * 0.5, '#f5b301', 26, 3); flor(x, W * 0.66, H * 0.2, H * 0.28, '#5aa2ff', 18, 9); flor(x, W * 0.98, H * 0.85, H * 0.32, '#ff7eb0', 18, 4);
  return c;
}
/* fogos discretos no fundo do topo, só no dia principal */
export function arteTopo(largura) {
  const [c, x] = tela(Math.min(1600, largura * 2), 128);
  flor(x, 210, 40, 90, '#f5b301', 24, 3); flor(x, c.width - 250, 84, 80, '#5aa2ff', 22, 5); flor(x, 60, 110, 60, '#ff7eb0', 18, 8);
  return c;
}
export function arteFeliz(ano, W, H) {
  const [c, x] = noite(W, H); x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `800 ${W * 0.115}px ${SANS}`; x.fillText('Feliz', W / 2, H * 0.49);
  anoGrande(x, ano, W / 2, H * 0.49 + W * 0.34, W * 0.385); return c;
}
/* a frase em até 3 linhas: diminui a letra até caber; palavra enorme é cortada em pedaços */
export function linhas(x, frase, max, tam) {
  for (let f = tam; ; f -= 4) {
    x.font = `600 ${f}px ${SANS}`; const l = [''];
    for (let w of frase.split(/\s+/).filter(Boolean)) {
      while (x.measureText(w).width > max) { let k = w.length - 1; while (k > 1 && x.measureText(w.slice(0, k)).width > max) k--; if (l[l.length - 1]) l.push(''); l[l.length - 1] = w.slice(0, k); l.push(''); w = w.slice(k); }
      const t = `${l[l.length - 1]} ${w}`.trim(); if (x.measureText(t).width > max) l.push(w); else l[l.length - 1] = t;
    }
    if (l.length <= 3 || f <= 30) return { l: l.slice(0, 4), f };
  }
}
/* o cartão: 9:16 para o status e 4:5 para o feed (o mais alto que o feed mostra inteiro). Nenhum dado da pessoa: só a frase */
export function arteCartao({ ano, frase, formato, marca }) {
  const fd = formato === 'feed', W = 1080, H = fd ? 1350 : 1920, Y = fd ? [540, 865, 965, 1112] : [850, 1200, 1330, 1540], [c, x] = noite(W, H, fd ? 0.78 : 1), cx = W / 2;
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `800 112px ${SANS}`; x.fillText('Feliz', cx, Y[0]); anoGrande(x, ano, cx, Y[1], 400);
  const { l, f } = linhas(x, frase, 760, fd ? 46 : 54); x.fillStyle = '#fff'; x.textAlign = 'center'; l.forEach((s, i) => x.fillText(s, cx, Y[2] + i * f * 1.32));
  x.font = `700 34px ${SANS}`; const lg = x.measureText('unirad.app.br').width, a = cx - (lg + 72) / 2; if (marca) x.drawImage(marca, a, Y[3], 56, 56);
  x.textAlign = 'left'; x.fillText('unirad.app.br', a + 72, Y[3] + 40); return c;
}

/* ---------- fogos em movimento ----------
   Um desenho só, poucos pontos (até 150) e um quadro por vez. Para sozinho quando acaba o tempo ou quando o desenho sai da tela;
   com o app em segundo plano o próprio navegador para. repete: solta sem parar (status aberto); parado(): congela junto com o status. */
const FOCOS = [[0.5, 0.16, 0], [0.22, 0.3, 260], [0.78, 0.27, 480], [0.5, 0.42, 800]], VIDA = 1500;
export function fogos(cv, { ms = 2600, focos = FOCOS, repete = false, claro = false, parado = null, fim = null } = {}) {
  const W = cv.clientWidth, H = cv.clientHeight, x = cv.getContext('2d'), k = Math.min(2, window.devicePixelRatio || 1); if (!W || !H || !x) return fim && fim();
  cv.width = Math.round(W * k); cv.height = Math.round(H * k); x.scale(k, k); x.lineCap = 'round';
  const cores = claro ? CORES.map((c) => (c === '#ffffff' ? '#ff7a3d' : c)) : CORES, por = repete ? 40 : Math.max(30, Math.floor(150 / focos.length)), v0 = Math.min(1, W / 390); let vivos = [], n = 0, prox = 0, t = 0, antes = 0;
  const solta = (a, b, at) => {
    const pt = []; for (let i = 0; i < por; i++) { const g = i / por * 6.283 + Math.random() * 0.1, v = (i % 3 ? 0.36 : 0.2) * (0.85 + Math.random() * 0.3) * v0; pt.push([Math.cos(g) * v, Math.sin(g) * v, cores[(n + (i % 3 ? 0 : 1)) % cores.length]]); }
    n++; vivos.push({ x: a * W, y: b * H, at, pt });
  };
  if (!repete) focos.forEach((f) => solta(...f));
  const anda = (e) => (1 - Math.exp(-e * 0.0032)) / 0.0032;
  const quadro = (agora) => {
    if (!cv.isConnected) return;
    const dt = antes ? Math.min(60, agora - antes) : 0; antes = agora;
    if (parado && parado()) return requestAnimationFrame(quadro);
    t += dt; if (!repete && t > ms) { x.clearRect(0, 0, W, H); return fim && fim(); }
    if (repete && t >= prox) { solta(0.14 + Math.random() * 0.72, 0.1 + Math.random() * 0.3, t); prox = t + 800; }
    vivos = vivos.filter((f) => t - f.at < VIDA); x.globalAlpha = 1; x.clearRect(0, 0, W, H);
    for (const f of vivos) {
      const e = t - f.at; if (e < 0) continue; const z = 1 - e / (repete ? VIDA : Math.min(VIDA, ms - f.at)); if (z <= 0) continue;
      if (e < 420) { const r = 40 + e * 0.35, h = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, r); h.addColorStop(0, '#fff3c4'); h.addColorStop(1, 'rgba(245,179,1,0)'); x.globalAlpha = 1 - e / 420; x.fillStyle = h; x.fillRect(f.x - r, f.y - r, 2 * r, 2 * r); }
      const s = anda(e), a = Math.max(0, e - 190), s0 = anda(a), g = 0.00004; x.globalAlpha = Math.min(1, z * 1.6); x.lineWidth = 1.5 + 2.5 * z;
      for (const [vx, vy, c] of f.pt) { x.strokeStyle = c; x.beginPath(); x.moveTo(f.x + vx * s0, f.y + vy * s0 + g * a * a); x.lineTo(f.x + vx * s, f.y + vy * s + g * e * e); x.stroke(); }
    }
    requestAnimationFrame(quadro);
  };
  requestAnimationFrame(quadro);
}

/* ---------- foguetes que explodem em logos ----------
   Uma vez só, uns 4 segundos. Até 13 mini-logos por explosão. Só transform e opacity (o celular desenha sem esforço).
   geo: onde está o "Feliz" do cartão, em px; sem geo não aparece texto. parado(): congela junto com o status. */
const OURO = '#f5b500', n1 = (v) => Math.round(v * 10) / 10;
export function fogosLogos(host, { src, focos = [[0.27, 0.27, 0], [0.75, 0.2, 900], [0.5, 0.31, 1800]], geo = null, parado = null, fim = null } = {}) {
  const W = host.clientWidth, H = host.clientHeight, z = Math.max(0.55, Math.min(1, W / 390)), c = document.createElement('div'), A = []; if (!W || !H) return fim && fim();
  c.className = 'tmplg'; c.setAttribute('aria-hidden', 'true');
  const poe = (tag, css, q, o) => { const e = document.createElement(tag); if (tag === 'img') { e.src = src; e.alt = ''; } e.style.cssText = css; c.appendChild(e); A.push(e.animate(q, { fill: 'both', ...o })); return e; };
  const SOBE = 650, L = Math.round(26 * z);
  for (const [fx, fy, at] of focos) {
    const x = fx * W, y = fy * H, cai = 64 * z, em = `left:${n1(x)}px;top:${n1(y)}px;`;
    poe('i', `${em}width:${n1(7 * z)}px;height:${n1(110 * z)}px;margin-left:${n1(-3.5 * z)}px;border-radius:9px;background:linear-gradient(#fff6d0,${OURO} 14%,rgba(245,181,0,0))`, [{ transform: `translateY(${n1(H - y)}px)`, opacity: 1 }, { transform: 'translateY(0)', opacity: 1, offset: 0.94 }, { transform: 'translateY(0)', opacity: 0 }], { duration: SOBE, delay: at, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' }).style.opacity = 0;
    const r = 70 * z; poe('i', `${em}width:${2 * r}px;height:${2 * r}px;margin:${-r}px;border-radius:50%;background:radial-gradient(circle,#fff6d0,rgba(245,181,0,.55) 40%,rgba(245,181,0,0) 70%)`, [{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.25 }, { transform: 'scale(1.25)', opacity: 0 }], { duration: 480, delay: at + SOBE - 40 });
    for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + Math.random() * 0.25, d = (i % 2 ? 62 : 104) * z * (0.9 + Math.random() * 0.2), X = Math.cos(a) * d, Y = Math.sin(a) * d, g = (i % 2 ? -1 : 1) * (200 + Math.random() * 200);
      poe('img', `${em}width:${L}px;height:${L}px;margin:${-L / 2}px`, [{ transform: 'scale(.2)', opacity: 0, easing: 'cubic-bezier(.1,.7,.3,1)' }, { transform: `translate(${n1(X * 0.45)}px,${n1(Y * 0.45)}px) rotate(${n1(g * 0.3)}deg)`, opacity: 1, offset: 0.12, easing: 'cubic-bezier(.1,.7,.3,1)' }, { transform: `translate(${n1(X)}px,${n1(Y)}px) rotate(${n1(g * 0.7)}deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: `translate(${n1(X * 1.1)}px,${n1(Y + cai)}px) rotate(${n1(g)}deg) scale(.8)`, opacity: 0 }], { duration: 1450, delay: at + SOBE }); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + 0.2, d = (i % 2 ? 84 : 128) * z, p = Math.max(3, 5 * z); poe('i', `${em}width:${n1(p)}px;height:${n1(p)}px;margin:${n1(-p / 2)}px;border-radius:50%;background:${OURO}`, [{ transform: 'scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: `translate(${n1(Math.cos(a) * d)}px,${n1(Math.sin(a) * d)}px)`, opacity: 1, offset: 0.6 }, { transform: `translate(${n1(Math.cos(a) * d * 1.1)}px,${n1(Math.sin(a) * d + cai * 0.7)}px) scale(.5)`, opacity: 0 }], { duration: 1150, delay: at + SOBE, easing: 'ease-out' }); }
  }
  if (geo) { /* "Feliz 2027" em amarelo, no lugar exato do texto do cartão */
    const pop = [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.32 }, { transform: 'scale(1)', opacity: 1, offset: 0.86 }, { transform: 'scale(1)', opacity: 0 }];
    const letra = (t, x, y, f, w, e) => { poe('span', `left:${n1(x - w / 2)}px;top:${n1(y - f)}px;width:${n1(w)}px;height:${n1(f * 1.3)}px`, pop, { duration: 1700, delay: 2650 + e, easing: 'ease-out' }).innerHTML = `<svg width="100%" height="100%" overflow="visible" aria-hidden="true"><text x="${n1(w / 2)}" y="${n1(f)}" text-anchor="middle" font-size="${n1(f)}" stroke-width="${n1(f * 0.09)}">${t}</text></svg>`; };
    letra(geo.t1, geo.x, geo.y1, geo.f1, geo.f1 * 5, 0); const d = geo.f2 * 0.62; [...geo.t2].forEach((k, i) => letra(k, geo.x + d * (i - geo.t2.length / 2 + 0.5), geo.y2, geo.f2, d * 1.6, 60 + i * 60));
  }
  host.appendChild(c); let on = true;
  const vigia = parado && setInterval(() => { if (!c.isConnected) { clearInterval(vigia); return A.forEach((a) => a.cancel()); } const p = parado(); if (p === on) { on = !p; A.forEach((a) => (p ? a.pause() : a.playState === 'paused' && a.play())); } }, 100);
  Promise.all(A.map((a) => a.finished)).catch(() => {}).then(() => { clearInterval(vigia); c.remove(); if (fim) fim(); }); return c;
}
