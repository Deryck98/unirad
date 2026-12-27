/* Prova de conceito: visualizador de TC da UniRad.
   A biblioteca Cornerstone3D desenha as imagens; aqui ficam os dados, os gestos e os botões. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const C = window.Cornerstone, prende = (v, a, b) => Math.min(b, Math.max(a, v));

/* WL = nível, WW = largura, mm = espessura sugerida do corte */
const JANELAS = {
  cerebro:  { ww: 80,   wl: 40,  mm: 3, serie: 'cerebro' },
  subdural: { ww: 200,  wl: 80,  mm: 3, serie: 'cerebro' },
  avc:      { ww: 40,   wl: 40,  mm: 5, serie: 'cerebro' },
  osso:     { ww: 2800, wl: 600, mm: 0.9, serie: 'osso' },
};
const ESPESSURAS = [0.9, 3, 5];
const EIXO = { axial: 2, coronal: 1, sagital: 0 };
const NOMES = { axial: 'Axial', coronal: 'Coronal', sagital: 'Sagital', tresd: '3D' };
const PLANOS = ['axial', 'coronal', 'sagital'];

const est = { jan: 'cerebro', ww: 80, wl: 40, mm: 3, mmManual: false, modo: 'cortes', grande: 'axial', P: [262, 285, 138], serie: 'cerebro' };
let info, motor, volume, dados, tam, grade, plano;
const tela = {}, op3d = { pronto: false, mult: 4 };

/* ---------- montagem das quatro telas ---------- */
for (const n of [...PLANOS, 'tresd']) {
  const v = $('#v-' + n);
  v.innerHTML = '<div class="cs"></div><div class="moldura" hidden></div><div class="sobre"><span class="nome">' + NOMES[n] + '</span>' + (n === 'tresd' ? '' :
    '<div class="lin h"></div><div class="lin w"></div><span class="hu"></span><span class="num"></span><span class="ww"></span><span class="o-e"></span><span class="o-d"></span><span class="o-c"></span><span class="o-b"></span>') + '</div>';
  if (n === 'tresd') v.insertAdjacentHTML('beforeend', '<div class="pede">Reconstrução<br>do osso</div>');
  tela[n] = { cx: v, el: $('.cs', v) };
}
marcaGrande();

function marcaGrande() {
  for (const n in tela) tela[n].cx.classList.toggle('grande', n === est.grande);
  const d3 = est.grande === 'tresd';
  $('#barra-corte').hidden = d3; $('#barra-3d').hidden = !d3;
  $$('.modos button').forEach(b => { if (b.id !== 'restaurar') b.disabled = d3; });
  $$('.janelas button').forEach(b => { b.disabled = d3; b.style.opacity = d3 ? .45 : ''; });
}

/* ---------- carregamento: blocos mais perto do corte na tela vêm primeiro ---------- */
const bruto = new Map(), temBloco = [];
let trabalhadores = [], emCurso = new Map(), seq = 0, baixado = 0, primeiraVez = true, t0 = performance.now();
const marcas = window.__tc = { est, marcas: {} };

function iniciaTrabalhadores() {
  const n = prende((navigator.hardwareConcurrency || 4) - 1, 1, 4);
  for (let i = 0; i < n; i++) {
    const w = new Worker('decodificador.js');
    w.livre = true;
    w.onmessage = (e) => chegou(w, e.data);
    w.onerror = () => falhou('Não consegui abrir as imagens neste navegador.');
    trabalhadores.push(w);
  }
}
function bomba() {
  if (parou) return;
  for (const w of trabalhadores) {
    if (!w.livre) continue;
    const ocup = new Set([...emCurso.values()].map(j => j.b)), cent = corteDoExame() / info.porBloco - .5;
    let b = -1, m = 1e9;
    for (let i = 0; i < temBloco.length; i++) {
      if (temBloco[i] === est.serie || ocup.has(i)) continue;
      const d = Math.abs(i - cent); if (d < m) { m = d; b = i; }
    }
    if (b < 0) break;
    w.livre = false;
    const id = ++seq, job = { b, serie: est.serie }; emCurso.set(id, job);
    pega(job).then(buf => w.postMessage({ id, bloco: buf, desloc: info.desloc, tam }))
      .catch(() => { emCurso.delete(id); w.livre = true; falhou('A internet caiu no meio do carregamento.'); });
  }
}
/* alguns endereços só aceitam arquivos de texto: ali os mesmos blocos vão em base64 (exame.json com "texto": true) */
function deTexto(t) { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
async function pega({ b, serie }) {
  const k = serie + b;
  if (!bruto.has(k)) {
    let r, erro;
    for (let t = 0; t < 3 && !r; t++) {
      try { const x = await fetch('exame/' + serie + '-' + String(b).padStart(2, '0') + (info.texto ? '.json' : '.bin')); if (!x.ok) throw 0; r = info.texto ? deTexto(await x.json()) : await x.arrayBuffer(); }
      catch (e) { erro = e; await new Promise(o => setTimeout(o, 600 * (t + 1))); }
    }
    if (!r) throw erro;
    baixado += r.byteLength; bruto.set(k, r);
  }
  return bruto.get(k);
}
function chegou(w, m) {
  const j = emCurso.get(m.id); emCurso.delete(m.id); w.livre = true;
  if (m.erro) return falhou('Não consegui ler as imagens do exame.');
  // se a pessoa trocou de filtro no meio do caminho, este bloco já não interessa
  if (j.serie === est.serie) {
    const ini = j.b * info.porBloco; dados.set(m.saida, ini * tam); temBloco[j.b] = j.serie;
    for (let i = 0; i < m.saida.length / tam; i++) volume.vtkOpenGLTexture?.setUpdatedFrame(ini + i);
    if (Math.floor(corteDoExame() / info.porBloco) === j.b) { marcas.marcas.primeira ??= performance.now() - t0; pede('axial'); }
    if (Math.abs(ini + info.porBloco / 2 - corteDoExame()) < info.porBloco * 1.5) pede('axial');
    pedeLento();
  }
  progresso(); bomba();
}
let lento = 0;
function pedeLento() { if (!lento) lento = setTimeout(() => { lento = 0; PLANOS.forEach(pede); atualizaHU(); }, 350); }
function progresso() {
  const n = temBloco.filter(s => s === est.serie).length, c = $('#carga'), pc = n / temBloco.length, tot = info.series[est.serie].bytes.reduce((a, b) => a + b, 0) / 1e6;
  $('i', c).style.width = pc * 100 + '%';
  $('span', c).textContent = (est.serie === 'osso' ? 'Filtro ósseo' : 'Carregando o exame') + ': ' + Math.round(pc * 100) + '% de ' + tot.toFixed(0) + ' MB';
  c.classList.toggle('fim', pc === 1);
  if (pc === 1) {
    marcas.marcas['fim_' + est.serie] ??= performance.now() - t0;
    clearTimeout(lento); lento = 0; PLANOS.forEach(pede);
    if (primeiraVez && nosCortes()) { primeiraVez = false; dica('Arraste na imagem para passar os cortes. Dois dedos dão zoom.', 5000); }
    if (est.grande === 'tresd') monta3d();
  }
}
let parou = false;
function falhou(t) { if (parou) return; parou = true; $('#erro p').textContent = t; $('#erro').hidden = false; }
$('#erro button').onclick = () => location.reload();

/* ---------- desenho: no máximo um por quadro, só das telas que mudaram ---------- */
const sujas = new Set(); let quadro = 0;
function pede(n) {
  sujas.add(n);
  if (!quadro) quadro = requestAnimationFrame(() => {
    quadro = 0; const l = [...sujas].filter(x => tela[x].vp); sujas.clear();
    if (l.length) motor.renderViewports(l.map(x => 'vp-' + x));
    marcas.quadros = (marcas.quadros || 0) + 1;
  });
}
/* "grade" é onde os cortes andam: o exame inteiro ou a caixa marcada no topograma (com a inclinação dela).
   D = direção de cada eixo dos cortes no paciente; o = lugar do primeiro ponto. As imagens saem sempre do exame original. */
const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], menos = (a, b) => a.map((x, i) => x - b[i]);
const doExame = (P) => P.map((p, i) => info.origem[i] + p * info.passo[i]);
const noExame = (w) => w.map((x, i) => Math.round((x - info.origem[i]) / info.passo[i]));
const mundo = (P) => grade.o.map((x, i) => x + P.reduce((a, p, e) => a + p * grade.passo[e] * grade.D[e][i], 0));
const indice = (w) => { const d = menos(w, grade.o); return grade.D.map((v, e) => pt(d, v) / grade.passo[e]); };
const corteDoExame = () => prende(noExame(mundo(est.P))[2], 0, info.dim[2] - 1);
const gradeInteira = () => ({ dim: info.dim, passo: info.passo, o: info.origem, D: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
function gradeMarcada(m) {
  const a = m.A * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), D = [[1, 0, 0], [0, c, -s], [0, s, c]], passo = info.passo;
  const n = Math.round(m.F / passo[0]), dim = [n, n, Math.floor(m.L / passo[2] + 1e-6)], cen = [m.x, m.y, m.z];
  return { dim, passo, D, marca: m, o: cen.map((x, i) => x - D.reduce((q, v, e) => q + v[i] * (dim[e] - 1) / 2 * passo[e], 0)) };
}
/* na marcação, o corte grosso inteiro tem de caber dentro da caixa */
function limite(e) { const u = grade.dim[e] - 1, f = grade.marca && est.mm > 1 ? Math.min(Math.ceil(est.mm / 2 / grade.passo[e] - .5), u >> 1) : 0; return [f, u - f]; }

/* põe o plano da tela exatamente no ponto P, sem mexer no zoom nem na posição */
function fatia(n) {
  const t = tela[n], cam = t.vp.getCamera(), v = grade.D[EIXO[n]], d = pt(menos(mundo(est.P), cam.focalPoint), v);
  if (Math.abs(d) > 1e-6) t.vp.setCamera({ focalPoint: cam.focalPoint.map((x, i) => x + v[i] * d), position: cam.position.map((x, i) => x + v[i] * d) });
  pede(n);
}
function linhas() {
  const w = mundo(est.P);
  for (const n of PLANOS) {
    const t = tela[n]; if (!t.vp) continue;
    const c = t.vp.worldToCanvas(w);
    $('.h', t.cx).style.transform = 'translateY(' + c[1].toFixed(1) + 'px)';
    $('.w', t.cx).style.transform = 'translateX(' + c[0].toFixed(1) + 'px)';
    const mol = $('.moldura', t.cx); mol.hidden = !grade.marca;
    if (grade.marca) { // tudo fora da caixa marcada fica preto: não foi varrido
      const a = t.vp.worldToCanvas(mundo([-.5, -.5, -.5])), b = t.vp.worldToCanvas(mundo(grade.dim.map(x => x - .5)));
      mol.style.cssText = `left:${Math.min(a[0], b[0])}px;top:${Math.min(a[1], b[1])}px;width:${Math.abs(a[0] - b[0])}px;height:${Math.abs(a[1] - b[1])}px`;
    }
  }
}
function atualizaHU() {
  if (!info) return;
  const [i, j, k] = noExame(mundo(est.P)), c = [i, j, k].every((x, e) => x >= 0 && x < info.dim[e]) && temBloco[Math.floor(k / info.porBloco)], hu = dados[k * tam + j * info.dim[0] + i];
  for (const n of PLANOS) $('.hu', tela[n].cx).textContent = c ? hu + ' HU' : '';
}
function textos() {
  for (const n of PLANOS) {
    const e = EIXO[n], [a, b] = limite(e);
    $('.num', tela[n].cx).textContent = 'Corte ' + (est.P[e] - a + 1) + '/' + (b - a + 1);
    $('.ww', tela[n].cx).textContent = 'WW ' + Math.round(est.ww) + '  WL ' + Math.round(est.wl);
  }
  if (est.grande !== 'tresd') { const f = $('#faixa'), [a, b] = limite(EIXO[est.grande]); f.min = a; f.max = b; f.value = est.P[EIXO[est.grande]]; }
  atualizaHU();
}
function vaiPara(P) {
  const novo = P.map((p, i) => prende(Math.round(p), ...limite(i))), ant = est.P;
  est.P = novo;
  for (const n of PLANOS) if (novo[EIXO[n]] !== ant[EIXO[n]]) fatia(n);
  linhas(); textos();
}
function passa(q) { const P = [...est.P]; P[EIXO[est.grande]] += q; vaiPara(P); }

/* ---------- janela, espessura e filtro ---------- */
function aplicaJanela() {
  const voiRange = { lower: est.wl - est.ww / 2, upper: est.wl + est.ww / 2 };
  for (const n of PLANOS) if (tela[n].vp) { tela[n].vp.setProperties({ voiRange }); pede(n); }
  textos();
}
function aplicaEspessura() {
  for (const n of PLANOS) if (tela[n].vp) {
    // média dos cortes dentro da espessura, como na estação de trabalho
    const fina = est.mm < 1;
    tela[n].vp.setBlendMode(fina ? C.Enums.BlendModes.COMPOSITE : C.Enums.BlendModes.AVERAGE_INTENSITY_BLEND);
    // a biblioteca conta a espessura para cada lado do corte: por isso a metade
    tela[n].vp.setSlabThickness(fina ? 0.1 : est.mm / 2);
    tela[n].vp.setProperties({ sampleDistanceMultiplier: fina ? 1 : 1.6 }); pede(n);
  }
  if (grade) vaiPara(est.P);
  $('#espessura').textContent = String(est.mm).replace('.', ',') + ' mm';
}
function escolheJanela(j) {
  const d = JANELAS[j]; est.jan = j; est.ww = d.ww; est.wl = d.wl;
  if (!est.mmManual) est.mm = d.mm;
  $$('[data-jan]').forEach(b => { b.classList.toggle('on', b.dataset.jan === j); b.setAttribute('aria-pressed', b.dataset.jan === j); });
  aplicaEspessura(); aplicaJanela();
  if (d.serie !== est.serie) { est.serie = d.serie; progresso(); bomba(); }
}
$$('[data-jan]').forEach(b => b.onclick = () => volume && escolheJanela(b.dataset.jan));
$('#espessura').onclick = () => {
  if (!volume) return;
  est.mm = ESPESSURAS[(ESPESSURAS.indexOf(est.mm) + 1) % 3]; est.mmManual = true; aplicaEspessura();
  dica(est.mm < 1 ? 'Corte fino: mais detalhe e mais granulado.' : 'Corte de ' + est.mm + ' mm: menos granulado, menos detalhe.');
};

/* ---------- modos e botões ---------- */
const DICAS = { cortes: 'Arraste para cima ou para baixo para passar os cortes.', janela: 'Para os lados: contraste. Para cima ou para baixo: brilho.', mover: 'Arraste para mover. Dois dedos dão zoom.' };
function modo(m, aviso) {
  est.modo = m; $$('[data-modo]').forEach(b => { b.classList.toggle('on', b.dataset.modo === m); b.setAttribute('aria-pressed', b.dataset.modo === m); });
  if (aviso) dica(DICAS[m]);
}
$$('[data-modo]').forEach(b => b.onclick = () => modo(b.dataset.modo, true));
modo('cortes');
$('[data-jan=cerebro]').classList.add('on');
$('#cruz').onclick = (e) => { const s = $('#telas').classList.toggle('sem-cruz'); $('#cruz').setAttribute('aria-pressed', !s); };
let tdica;
function dica(t, ms = 2600) { const d = $('#dica'); d.textContent = t; d.classList.add('on'); clearTimeout(tdica); tdica = setTimeout(() => d.classList.remove('on'), ms); }
$('#restaurar').onclick = () => {
  if (!volume) return;
  if (est.grande === 'tresd') { if (op3d.pronto) lado('frente'); return; }
  est.mmManual = false; escolheJanela(est.jan); enquadra();
};
$('#faixa').oninput = (e) => { if (!volume) return; const P = [...est.P]; P[EIXO[est.grande]] = +e.target.value; vaiPara(P); };
for (const [id, q] of [['#menos', -1], ['#mais', 1]]) {
  let t; const b = $(id), para = () => { clearTimeout(t); clearInterval(t); };
  b.onpointerdown = (e) => { if (!volume) return; e.preventDefault(); para(); passa(q); t = setTimeout(() => { t = setInterval(() => passa(q), 70); }, 400); };
  b.onpointerup = b.onpointercancel = b.onpointerleave = para;
  b.onclick = (e) => { if (e.detail === 0 && volume) passa(q); }; // teclado
}
addEventListener('keydown', (e) => {
  if (!volume || !nosCortes() || $('dialog[open]') || est.grande === 'tresd' || e.target.id === 'faixa') return;
  if (e.key === 'ArrowUp' || e.key === 'PageUp') passa(1); else if (e.key === 'ArrowDown' || e.key === 'PageDown') passa(-1);
});

/* ---------- enquadramento e troca de tela ---------- */
const CAMERA = { axial: [[0, 0, -1], [0, -1, 0]], coronal: [[0, -1, 0], [0, 0, 1]], sagital: [[1, 0, 0], [0, 0, 1]] }; // de onde se olha e o que fica em cima
function enquadra(so) {
  for (const n of so || PLANOS) {
    const t = tela[n]; t.vp.resetCamera({ resetOrientation: true });
    // enche a tela com a cabeça (ou com a caixa marcada), e não com o ar em volta
    const cam = t.vp.getCamera(), r = t.el.clientWidth / t.el.clientHeight, m = grade.marca, h = [0, 1, 2].map(e => grade.dim[e] * grade.passo[e]);
    const [larg, alt] = m ? (n === 'axial' ? [h[0], h[1]] : [h[0], Math.max(h[2], h[0] * .75)]) : n === 'axial' ? [186, 206] : n === 'coronal' ? [205, 186] : [214, 186];
    const c = m ? mundo(grade.dim.map(x => (x - 1) / 2)) : doExame([256, n === 'axial' ? 288 : 296, 129]);
    const [olho, cima] = CAMERA[n].map(v => [0, 1, 2].map(i => v.reduce((a, q, e) => a + q * grade.D[e][i], 0))), dist = Math.hypot(...menos(cam.position, cam.focalPoint));
    t.vp.setCamera({ viewPlaneNormal: olho, viewUp: cima, focalPoint: c, position: c.map((x, i) => x + olho[i] * dist), parallelScale: Math.max(alt, larg / r) / 2 * 1.03 });
    fatia(n);
  }
  linhas();
}
function letras() {
  const L = [['E', 'D'], ['P', 'A'], ['S', 'I']]; // eixos do paciente: x+ esquerda, y+ posterior, z+ superior
  for (const n of PLANOS) {
    const vp = tela[n].vp, o = vp.canvasToWorld([0, 0]);
    const letra = (q, s) => { const d = vp.canvasToWorld(q).map((x, i) => (x - o[i]) * s), i = d.reduce((a, x, k) => Math.abs(x) > Math.abs(d[a]) ? k : a, 0); return L[i][d[i] > 0 ? 0 : 1]; };
    $('.o-d', tela[n].cx).textContent = letra([50, 0], 1); $('.o-e', tela[n].cx).textContent = letra([50, 0], -1);
    $('.o-b', tela[n].cx).textContent = letra([0, 50], 1); $('.o-c', tela[n].cx).textContent = letra([0, 50], -1);
  }
}
function aumenta(n) {
  if (n === est.grande || !volume) return;
  est.grande = n; marcaGrande(); ajusta(); textos();
  if (n === 'tresd') { if (op3d.pronto && op3d.novo) abre3d(); else monta3d(); }
}
function ajusta() {
  tamanho3d(); motor.resize(true, true); enquadra(); if (op3d.pronto) pede('tresd');
}
let tr; addEventListener('resize', () => { clearTimeout(tr); tr = setTimeout(() => volume && ajusta(), 150); });

/* ---------- gestos: um dedo segue o modo; dois dedos são sempre zoom ---------- */
function gestos(n) {
  const t = tela[n], cx = t.cx, dedos = new Map(); let g = null, acum = 0;
  const loc = (e) => { const r = cx.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const dois = () => { const [a, b] = [...dedos.values()]; return { d: Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1])), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
  cx.addEventListener('pointerdown', (e) => {
    if (!volume || (e.pointerType === 'mouse' && e.button)) return;
    try { cx.setPointerCapture(e.pointerId); } catch {}
    dedos.set(e.pointerId, loc(e));
    if (dedos.size === 1) { g = { tipo: 'talvez', p0: loc(e), t: performance.now() }; acum = 0; }
    else if (dedos.size === 2 && est.grande === n) g = { tipo: 'pinca', ...dois() };
    else g = { tipo: 'nada' };
  });
  cx.addEventListener('pointermove', (e) => {
    if (!dedos.has(e.pointerId) || !g) return;
    const a = dedos.get(e.pointerId), b = loc(e); dedos.set(e.pointerId, b);
    if (est.grande !== n) { if (g.p0 && Math.hypot(b[0] - g.p0[0], b[1] - g.p0[1]) > 10) g = { tipo: 'nada' }; return; }
    if (g.tipo === 'pinca') {
      const q = dois(); if (n === 'tresd') zoom3d(g.d / q.d); else zoom(n, g.d / q.d, g.m, q.m); g.d = q.d; g.m = q.m; return;
    }
    if (g.tipo === 'talvez') { if (Math.hypot(b[0] - g.p0[0], b[1] - g.p0[1]) < 8) return; g.tipo = 'arrasta'; }
    if (g.tipo !== 'arrasta') return;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (n === 'tresd') return gira(dx, dy);
    if (est.modo === 'cortes') {
      acum += -dy / prende(cx.clientHeight * .9 / grade.dim[EIXO[n]], 1.2, 4);
      const q = Math.trunc(acum); if (q) { acum -= q; passa(q); }
    } else if (est.modo === 'janela') {
      const k = Math.max(est.ww, 40) / 260;
      est.ww = prende(est.ww + dx * k, 2, 4000); est.wl = prende(est.wl + dy * k, -1000, 3000); aplicaJanela();
    } else zoom(n, 1, a, b);
  });
  const fim = (e) => {
    if (!dedos.has(e.pointerId)) return; dedos.delete(e.pointerId);
    if (g && g.tipo === 'talvez' && e.type === 'pointerup' && performance.now() - g.t < 500) {
      if (est.grande !== n) aumenta(n); else if (n !== 'tresd') marca(n, g.p0);
    }
    // depois de uma pinça, o dedo que sobrou não faz nada até sair da tela
    g = dedos.size ? { tipo: 'nada' } : null;
    if (n === 'tresd' && !dedos.size) fino3d();
  };
  cx.addEventListener('pointerup', fim); cx.addEventListener('pointercancel', fim);
  cx.addEventListener('wheel', (e) => {
    if (!volume || est.grande !== n) return; e.preventDefault();
    if (n === 'tresd') { zoom3d(e.deltaY > 0 ? 1.08 : .93); fino3d(); }
    else if (e.ctrlKey) zoom(n, e.deltaY > 0 ? 1.08 : .93, loc(e), loc(e)); else passa(e.deltaY > 0 ? -1 : 1);
  }, { passive: false });
  for (const x of ['gesturestart', 'gesturechange', 'contextmenu']) cx.addEventListener(x, (e) => e.preventDefault());
}
function marca(n, c) {
  const i = indice(tela[n].vp.canvasToWorld(c)); i[EIXO[n]] = est.P[EIXO[n]];
  if (i.some((x, k) => x < -.5 || x > grade.dim[k] - .5)) return;
  vaiPara(i);
}
/* o ponto da imagem que estava em "de" passa a ficar em "para" */
function zoom(n, f, de, para) {
  const vp = tela[n].vp, antes = vp.canvasToWorld(de), cam = vp.getCamera();
  vp.setCamera({ parallelScale: prende(cam.parallelScale * f, 8, 220) });
  const dep = vp.canvasToWorld(para), c2 = vp.getCamera(), v = grade.D[EIXO[n]], q = menos(antes, dep), f0 = pt(q, v), s = (p) => p.map((x, i) => x + q[i] - v[i] * f0);
  vp.setCamera({ focalPoint: s(c2.focalPoint), position: s(c2.position) });
  pede(n); linhas();
}

/* ---------- 3D: usa um volume com metade da matriz, para caber no celular ---------- */
function tamanho3d() {
  // o 3D é calculado numa área menor, fora da tela, e copiado esticado para a tela visível
  const t = tela.tresd, r = devicePixelRatio || 1, f = Math.max(1, r / 1.25), w = t.cx.clientWidth, h = t.cx.clientHeight;
  t.el.style.width = Math.round(w / f) + 'px'; t.el.style.height = Math.round(h / f) + 'px';
  t.tela.width = Math.round(w * r); t.tela.height = Math.round(h * r);
}
{
  const t = tela.tresd; t.tela = document.createElement('canvas'); t.tela.className = 'tela3d'; t.cx.prepend(t.tela);
  t.el.classList.add('fora'); document.body.append(t.el);
  t.el.addEventListener('CORNERSTONE_IMAGE_RENDERED', () => {
    const g = t.tela.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t.vp.getCanvas(), 0, 0, t.tela.width, t.tela.height);
    // aparelho lento: gira com menos amostras; ao soltar, a imagem volta à qualidade cheia
    const agora = performance.now(); if (op3d.rapido && op3d.ult && agora - op3d.ult < 600 && agora - op3d.ult > 70 && op3d.mult < 8) { op3d.mult++; t.vp.setProperties({ sampleDistanceMultiplier: op3d.mult }); }
    op3d.ult = agora;
  });
}
async function monta3d() {
  const p = $('.pede', tela.tresd.cx);
  if (op3d.pronto || op3d.indo) return;
  if (temBloco.some(s => s !== est.serie)) { p.textContent = 'O 3D aparece quando o exame terminar de carregar.'; return; }
  op3d.indo = true; p.textContent = 'Montando o 3D…';
  await new Promise(r => setTimeout(r, 60));
  try {
    const [X, Y, Z] = info.dim, x = X >> 1, y = Y >> 1, r = new Int16Array(x * y * Z);
    for (let k = 0, o = 0; k < Z; k++) for (let j = 0; j < y; j++) {
      let a = k * tam + 2 * j * X;
      for (let i = 0; i < x; i++, a += 2) r[o++] = (dados[a] + dados[a + 1] + dados[a + X] + dados[a + X + 1]) >> 2;
      if (j === y - 1 && k % 25 === 24) await new Promise(s => setTimeout(s));
    }
    const s = info.passo;
    C.volumeLoader.createLocalVolume('tresd', { scalarData: r, dimensions: [x, y, Z], spacing: [s[0] * 2, s[1] * 2, s[2]], origin: [info.origem[0] + s[0] / 2, info.origem[1] + s[1] / 2, info.origem[2]], direction: [1, 0, 0, 0, 1, 0, 0, 0, 1], metadata: meta(y, x) });
    motor.enableElement({ viewportId: 'vp-tresd', type: C.Enums.ViewportType.VOLUME_3D, element: tela.tresd.el, defaultOptions: { background: [0, 0, 0], orientation: C.Enums.OrientationAxis.CORONAL } });
    const vp = tela.tresd.vp = motor.getViewport('vp-tresd');
    await vp.setVolumes([{ volumeId: 'tresd' }]);
    vp.setProperties({ preset: 'CT-Bone' }); vp.setProperties({ sampleDistanceMultiplier: 1.4 });
    const pr = vp.getActors()[0].actor.getProperty(), op = pr.getScalarOpacity(0), cor = pr.getRGBTransferFunction(0);
    op.removeAllPoints(); [[-1024, 0], [170, 0], [330, .75], [900, .95], [3000, 1]].forEach(q => op.addPoint(...q));
    cor.removeAllPoints(); [[170, .62, .47, .36], [450, .87, .78, .64], [1100, .97, .94, .87], [2500, 1, 1, 1]].forEach(q => cor.addRGBPoint(...q));
    pr.setAmbient(.18); pr.setDiffuse(.85); pr.setSpecular(.18); pr.setSpecularPower(12);
    vp.updateClippingPlanesForActors = async () => {}; // aqui os planos de recorte são os da caixa marcada
    corta3d(); op3d.pronto = true; tela.tresd.el.addEventListener('CORNERSTONE_IMAGE_RENDERED', () => { marcas.marcas.tresd = true; }, { once: true }); p.remove(); abre3d();
    dica('Arraste para girar. Dois dedos dão zoom.');
  } catch (e) { console.error(e); p.textContent = 'O 3D não abriu neste aparelho. O resto continua funcionando.'; }
  op3d.indo = false;
}
/* no 3D também só existe o que foi varrido */
function corta3d() {
  const mp = tela.tresd.vp.getActors()[0].actor.getMapper(); mp.removeAllClippingPlanes();
  if (grade.marca) for (let e = 0; e < 3; e++) for (const s of [1, -1]) {
    const P = grade.dim.map(x => (x - 1) / 2); P[e] = s > 0 ? -.5 : grade.dim[e] - .5;
    mp.addClippingPlane(C.Plano.newInstance({ normal: grade.D[e].map(x => x * s), origin: mundo(P) }));
  }
}
const LADOS = { frente: [[0, -1, 0], [0, 0, 1]], tras: [[0, 1, 0], [0, 0, 1]], direita: [[-1, 0, 0], [0, 0, 1]], cima: [[0, 0, 1], [0, -1, 0]], base: [[0, 0, -1], [0, -1, 0]] };
/* depois de uma marcação, o 3D abre meio de cima e de lado: é de onde se vê o que ficou de fora */
function abre3d() { lado('frente'); op3d.novo = false; if (grade.marca) { op3d.volta = .6; op3d.sobe = -.5; olha(); } }
function lado(l) {
  const [d, up] = LADOS[l], r = tela.tresd.el.clientWidth / tela.tresd.el.clientHeight;
  // cada vista começa "em pé" sobre o seu próprio eixo; é em volta dele que o crânio gira
  op3d.eixo = up; op3d.frente = d; op3d.volta = 0; op3d.sobe = 0;
  tela.tresd.vp.setCamera({ parallelScale: Math.max(200, 200 / r) / 2 * 1.08 }); olha();
}
/* câmera sempre em volta do centro do crânio e calculada do zero: não acumula erro nem tomba */
function olha() {
  const c = doExame([256, 280, 129]), e = cruzV(op3d.eixo, op3d.frente);
  const gir = (v) => roda(roda(v, e, op3d.sobe), op3d.eixo, op3d.volta), n = gir(op3d.frente);
  tela.tresd.vp.setCamera({ viewUp: gir(op3d.eixo), viewPlaneNormal: n, position: c.map((x, i) => x + n[i] * 600), focalPoint: c }); pede('tresd');
}
$$('[data-lado]').forEach(b => b.onclick = () => op3d.pronto && lado(b.dataset.lado));
const cruzV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const roda = (v, e, a) => { const c = Math.cos(a), s = Math.sin(a), x = cruzV(e, v), d = (e[0] * v[0] + e[1] * v[1] + e[2] * v[2]) * (1 - c); return v.map((q, i) => q * c + x[i] * s + e[i] * d); };
function rapido3d() { if (!op3d.rapido) { op3d.rapido = true; op3d.ult = 0; tela.tresd.vp.setProperties({ sampleDistanceMultiplier: op3d.mult }); } }
function fino3d() { if (op3d.rapido) { op3d.rapido = false; tela.tresd.vp.setProperties({ sampleDistanceMultiplier: 1.4 }); pede('tresd'); } }
/* o osso debaixo do dedo anda junto com o dedo, em qualquer zoom */
function gira(dx, dy) {
  if (!op3d.pronto) return; rapido3d();
  const k = 2 * tela.tresd.vp.getCamera().parallelScale / tela.tresd.cx.clientHeight / 88; // 88 mm: raio médio do crânio
  op3d.volta -= dx * k; op3d.sobe = prende(op3d.sobe - dy * k, -1.35, 1.35); olha();
}
function zoom3d(f) { if (!op3d.pronto) return; rapido3d(); const vp = tela.tresd.vp; vp.setCamera({ parallelScale: prende(vp.getCamera().parallelScale * f, 25, 260) }); pede('tresd'); }

/* ---------- janelas que sobem de baixo: fecham no botão, tocando fora ou deslizando ---------- */
for (const [id, abre] of [['#info', '#abre-info'], ['#regra', '#abre-regra']]) {
  const d = $(id), px = $('.puxador', d); let y0 = null;
  $(abre).onclick = () => { d.style.transform = ''; d.showModal(); d.scrollTop = 0; };
  $('.fecha', d).onclick = () => d.close();
  d.onclick = (e) => { if (e.target === d && e.clientY < d.getBoundingClientRect().top) d.close(); };
  const move = (e) => { if (y0 !== null) d.style.transform = 'translateY(' + Math.max(0, e.clientY - y0) + 'px)'; };
  const solta = (e) => { if (y0 === null) return; if (e.clientY - y0 > 80) d.close(); d.style.transform = ''; y0 = null; };
  px.onpointerdown = (e) => { y0 = e.clientY; px.setPointerCapture(e.pointerId); }; px.onpointermove = move; px.onpointerup = solta; px.onpointercancel = solta;
}

/* ---------- da marcação para os cortes, e de volta (botão da página ou do aparelho) ---------- */
const nosCortes = () => document.body.classList.contains('sem-plano');
function mostraPlano(sim) { document.body.classList.toggle('sem-plano', !sim); if (sim) plano.mostra(); }
let pronta = false, naFila; // pedido feito antes de o exame abrir: atende assim que der
function abreCortes(m) {
  if (!pronta) { naFila = m; return dica('Abrindo o exame. As imagens aparecem em instantes.', 6000); }
  grade = m ? gradeMarcada(m) : gradeInteira(); est.grande = 'axial'; marcaGrande();
  est.P = m ? grade.dim.map(x => x >> 1) : [262, 285, 138];
  $('#voltar span').textContent = m ? 'Marcar de novo' : 'Topograma';
  const v = (x) => (x / 10).toFixed(1).replace('.', ',');
  $('#marcado p').textContent = m ? v(m.L) + ' cm · FOV ' + v(m.F) + ' cm · ' + Math.round(m.A) + '°' : 'Exame inteiro';
  op3d.novo = true; if (op3d.pronto) corta3d();
  if (!nosCortes()) try { history.pushState({ tc: 'cortes' }, ''); } catch {}
  mostraPlano(false); est.mmManual = false; escolheJanela('cerebro'); ajusta(); textos(); bomba();
}
$('#voltar').onclick = () => {
  if (history.state?.tc === 'cortes') { history.back(); setTimeout(() => nosCortes() && mostraPlano(true), 300); } else mostraPlano(true);
};
addEventListener('popstate', () => { $$('dialog[open]').forEach(d => d.close()); if (nosCortes()) mostraPlano(true); });

/* ---------- partida ---------- */
const meta = (l, c) => ({ BitsAllocated: 16, BitsStored: 16, SamplesPerPixel: 1, HighBit: 15, PhotometricInterpretation: 'MONOCHROME2', PixelRepresentation: 1, Modality: 'CT', ImageOrientationPatient: [1, 0, 0, 0, 1, 0], PixelSpacing: [info.passo[1], info.passo[0]], FrameOfReferenceUID: 'tc-unirad', Columns: c, Rows: l, voiLut: [{ windowCenter: 40, windowWidth: 80 }], VOILUTFunction: 'LINEAR' });
(async () => {
  if (!C || !document.createElement('canvas').getContext('webgl2')) return falhou('Este navegador não mostra imagens 3D. Atualize o navegador ou tente em outro.');
  try {
    info = await (await fetch('exame/exame.json')).json();
    tam = info.dim[0] * info.dim[1]; grade = gradeInteira();
    for (const v of ['lateral', 'frontal']) $('#topo-' + v).src = 'exame/topo-' + v + '.png';
    plano = window.Marcacao(info, { aoConfirmar: abreCortes, aoVerTudo: () => abreCortes(null), dica });
    for (let i = 0; i < info.series.cerebro.bytes.length; i++) temBloco.push(null);
    dados = new Int16Array(tam * info.dim[2]).fill(-1024);
    await C.init({ isMobile: true, rendering: { preferSizeOverAccuracy: true, webGlContextCount: 1, lossyDownsampling: { final: false, interactive: false, interleavedLoading: false } } });
    volume = C.volumeLoader.createLocalVolume('tc', { scalarData: dados, dimensions: info.dim, spacing: info.passo, origin: info.origem, direction: [1, 0, 0, 0, 1, 0, 0, 0, 1], metadata: meta(info.dim[1], info.dim[0]) });
    iniciaTrabalhadores(); progresso(); bomba();
    motor = new C.RenderingEngine('motor'); tamanho3d();
    const O = C.Enums.OrientationAxis, or = { axial: O.AXIAL, coronal: O.CORONAL, sagital: O.SAGITTAL };
    motor.setViewports(PLANOS.map(n => ({ viewportId: 'vp-' + n, type: C.Enums.ViewportType.ORTHOGRAPHIC, element: tela[n].el, defaultOptions: { orientation: or[n], background: [0, 0, 0] } })));
    for (const n of PLANOS) { const vp = motor.getViewport('vp-' + n); await vp.setVolumes([{ volumeId: 'tc' }]); tela[n].vp = vp; }
    enquadra(); letras(); aplicaEspessura(); aplicaJanela();
    Object.keys(tela).forEach(gestos);
    Object.assign(marcas, { motor, tela, dados, info, temBloco, vaiPara, escolheJanela, aumenta, plano, abreCortes, mundo, indice, grade: () => grade, limite, baixado: () => baixado });
    pronta = true; if (naFila !== undefined) abreCortes(naFila);
    document.addEventListener('webglcontextlost', () => falhou('O celular liberou a memória das imagens. Toque para abrir de novo.'), true);
  } catch (e) { console.error(e); falhou('Não consegui abrir o exame. Confira a internet e tente de novo.'); }
})();
})();
