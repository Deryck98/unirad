"""PRÉVIA: põe os foguetes de logos numa CÓPIA do app (nunca no app de verdade). Uso: python3 aplica-logos.py <pasta-da-copia>"""
import sys, os
D, A = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
def sub(f, *p):
    t = open(f'{D}/{f}').read()
    for a, b in p:
        assert t.count(a) == 1, (f, a, t.count(a)); t = t.replace(a, b)
    open(f'{D}/{f}', 'w').write(t)
open(f'{D}/temporadas.js', 'a').write('\n' + open(A + '/efeito-logos.js').read())
open(f'{D}/styles.css', 'a').write('''
.tmplg{position:absolute;inset:0;overflow:hidden;z-index:2;pointer-events:none}.tmplg.tela{position:fixed;z-index:90}.tmplg>*{position:absolute;display:block}
.tmplg text{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-weight:900;fill:#f5b500;stroke:#10295a;stroke-linejoin:round;paint-order:stroke}
.tmplgp{position:absolute;z-index:2;pointer-events:none}
''')
sub('temporadas.js', ("por = repete ? 40 : Math.floor(150 / focos.length)", "por = repete ? 40 : Math.max(30, Math.floor(150 / focos.length))"))
sub('app.js',
 ("arteCartao, fogos }", "arteCartao, fogos, fogosLogos }"),
 ("/* fogos por cima da tela:", '''/* mini-logo: o emblema que já existe, desenhado uma vez só */
let tmpLogoP = null; const tmpLogo = () => tmpLogoP || (tmpLogoP = loadImgSoft('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emblem({ size: 200, text: false }))).then((i) => { const c = document.createElement('canvas'); c.width = c.height = 78; c.getContext('2d').drawImage(i, 0, 0, 78, 78); return c.toDataURL('image/png'); }));
/* onde está o "Feliz 2027" dentro da imagem (as medidas são as de arteCartao e arteFeliz) */
function tmpGeo(img, host, ano, tela) {
  const q = img.getBoundingClientRect(), h = host.getBoundingClientRect(), nw = img.naturalWidth, nh = img.naturalHeight, k = (getComputedStyle(img).objectFit === 'contain' ? Math.min : Math.max)(q.width / nw, q.height / nh), W = nw * k, H = nh * k, y0 = q.top - h.top + (q.height - H) / 2, x = q.left - h.left + q.width / 2, fd = nh / nw < 1.5;
  return tela ? { x, t1: 'Feliz', t2: String(ano), y1: y0 + H * 0.49, f1: W * 0.115, y2: y0 + H * 0.49 + W * 0.34, f2: W * 0.385 } : { x, t1: 'Feliz', t2: String(ano), y1: y0 + W * (fd ? 540 : 850) / 1080, f1: W * 112 / 1080, y2: y0 + W * (fd ? 865 : 1200) / 1080, f2: W * 400 / 1080 };
}
function tmpLogoParado(host, g, src) { if (host.querySelector('.tmplgp')) return; const i = document.createElement('img'), l = Math.max(20, g.f1 * 1.15); i.className = 'tmplgp'; i.alt = ''; i.src = src; i.style.cssText = `width:${l}px;height:${l}px;left:${g.x - l / 2}px;top:${g.y1 - g.f1 * 1.15 - l}px`; host.appendChild(i); }
/* a cada 3 toques no logo, um foguete explode em logos (os fogos comuns continuam) */
let tmpToques = 0;
function tmpToque() {
  tmpSolta(); if (reduceMotion() || !tmpDe() || ++tmpToques % 3 || document.querySelector('.tmplg.tela')) return;
  tmpLogo().then((src) => { const c = fogosLogos(document.body, { src, focos: [[0.5, 0.36 * innerHeight / document.body.clientHeight, 0]] }); if (c) c.classList.add('tela'); }).catch(() => {});
}
/* fogos por cima da tela:'''),
 ("if (el.classList.contains('homebtn')) tmpSolta();", "if (el.classList.contains('homebtn')) tmpToque();"),
 ("openModal('tmpfeliz'); tmpSolta([[0.2, 0.18, 0], [0.8, 0.14, 250], [0.55, 0.3, 550], [0.3, 0.4, 900], [0.75, 0.42, 1200]], 3000);",
  "openModal('tmpfeliz'); tmpSolta([[0.2, 0.18, 0], [0.8, 0.14, 250], [0.55, 0.3, 600], [0.25, 0.4, 1100], [0.78, 0.4, 1600], [0.42, 0.13, 2100], [0.85, 0.24, 2500]], 4100); tmpLogo().then(async (src) => { const h = document.querySelector('.tmpfz .sheet'), i = h && h.querySelector('.tmpfzi'); if (!i) return; await i.decode(); const g = tmpGeo(i, h, T.ano, true); if (reduceMotion()) tmpLogoParado(h, g, src); else fogosLogos(h, { src, geo: g }); }).catch(() => {});"),
 ("s.stickers.fx === 'fogos' && tmpLigado() && !reduceMotion() ? '<canvas class=\"tmpst\" aria-hidden=\"true\"></canvas>' : '');", "s.stickers.fx === 'fogos' ? `<canvas class=\"tmpst\"${tmpLigado() && !reduceMotion() ? '' : ' data-p=\"1\"'} aria-hidden=\"true\"></canvas>` : '');"),
 ("""  try { fogos(c, { repete: true, parado: () => raiz.classList.contains('paused') }); } catch { c.remove(); }
""", """  const host = c.parentElement, parado = () => raiz.classList.contains('paused'), T = celular() && temporadaDe(), img = host.querySelector('#stzone img') || host.querySelector('img');
  const segue = () => { if (!c.isConnected) return; if (c.dataset.p) return c.remove(); try { fogos(c, c.dataset.f ? { ms: 4100, focos: [[0.2, 0.2, 0], [0.8, 0.3, 350], [0.5, 0.14, 800], [0.15, 0.4, 1300], [0.85, 0.16, 1800], [0.35, 0.3, 2300], [0.65, 0.2, 2600]], parado, fim: () => c.remove() } : { repete: true, parado }); } catch { c.remove(); } };
  if (!T || !img || (ui.modal === 'tmpcartao' && !c.dataset.p && ui.tmpLgs === img.src)) return c.dataset.f ? c.remove() : segue(); /* no cartão: uma vez por desenho */
  if (!c.dataset.p) segue(); /* tudo misturado: os fogos comuns começam junto com os que explodem em logos */
  tmpLogo().then(async (src) => { await img.decode(); if (!c.isConnected) return; const g = tmpGeo(img, host, T.ano); if (c.dataset.p) { tmpLogoParado(host, g, src); return segue(); } if (ui.modal === 'tmpcartao') ui.tmpLgs = img.src; fogosLogos(host, { src, geo: g, parado }); }).catch(() => c.dataset.p && c.remove());
"""),
 ("${!fd && !reduceMotion() ? '<canvas class=\"tmpst\" aria-hidden=\"true\"></canvas>' : ''}", "<canvas class=\"tmpst\"${fd ? ' data-f=\"1\"' : ''}${reduceMotion() ? ' data-p=\"1\"' : ''} aria-hidden=\"true\"></canvas>"))
print('foguetes de logos na cópia')
