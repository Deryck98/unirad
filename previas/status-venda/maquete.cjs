/* PRÉVIA: desenha o botão de venda por cima do app REAL, só no navegador da captura. O app, o servidor e o banco não mudam.
   Servidor local ligado (npx wrangler dev --port 8787) e depois:
   node previas/status-venda/maquete.cjs <video.mp4> <foto.jpg> <capa-do-curso.jpg>   (vídeo e foto desenhados, sem pessoas) */
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const B = 'http://127.0.0.1:8787', RAIZ = path.join(__dirname, '../..'), [, , VID, FOTO, CAPA] = process.argv, st = Date.now(), DIA = 864e5, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execFileSync('npx', ['wrangler', 'd1', 'execute', 'unirad-db', '--local', '--command', q], { cwd: RAIZ, stdio: 'pipe' });

/* ---- o desenho novo, encaixado no código do app */
const NOVO = `
const SV_TXT = ['Saiba mais', 'Ver oferta', 'Chamar no WhatsApp'];
const svSub = (v) => (v.d === 'curso' ? 'Curso no UniRad' : v.d === 'zap' ? 'WhatsApp' : stHost(v.u));
const svBotao = (v, previa) => '<' + (previa ? 'div' : 'button type="button" data-action="sv-toca"') + ' class="svbot' + (previa ? ' previa' : '') + '"><span><b>' + esc(v.t) + '</b><small>' + esc(svSub(v)) + '</small></span>' + (v.d === 'curso' ? ic('book', 22) : v.d === 'zap' ? ic('msg', 22) : ic('link', 22)) + '</' + (previa ? 'div' : 'button') + '>';
const PAT = 'Patrocinado', svPat = (s) => (s.venda ? ' · <span class="svpat">' + PAT + '</span>' : ''), svGr = (g) => !g.anon && g.stories.some((x) => x.venda);
const svTem = () => !!(ui.cuMeus && ui.cuMeus.vendedor && ui.cuMeus.vendedor.destaque);
function svLinha() {
  if (!ui.cuMeus) { cuMeusCarrega().then(() => { if (ui.stX === 'fig') render(); }); return ''; }
  return svTem() ? '<button type="button" class="svlin on" data-action="sv-abre"><i>' + ic('book', 20) + '</i><span><b>Botão de venda</b><small>Grande e fixo, embaixo do seu status</small></span>' + ic('chev', 18) + '</button>'
    : '<button type="button" class="svlin" data-action="sv-plano">' + ic('lock', 15) + '<span>Botão de venda no status: para quem tem o plano Destaque dos cursos.</span><u>Ver plano</u></button>';
}
/* onde o anúncio aparece: a mesma região do CRTR (1 a 19) que o app já guarda em cada pessoa */
const SV_VAZIAS = [18];
const svPadrao = (mod) => (mod === 'presencial' ? 'meu' : 'br');
const svO = () => ui.svO || (ui.svO = { m: 'br', r: [], q: '' });
const svReg = (r) => r + 'ª Região';
const svOndeNome = () => { const o = svO(); return o.m === 'br' ? 'Brasil todo' : o.m === 'meu' ? 'Minha região' : o.r.length === 1 ? svReg(o.r[0]) : o.r.length + ' regiões'; };
const svOndeSub = () => { const o = svO(); return o.m === 'br' ? 'Sugestão para curso online' : o.m === 'meu' ? TR_NOMES[ui.user.region] : o.r.map((r) => TR_NOMES[r]).join(', '); };
function svListaReg() {
  const o = svO(), q = norm(o.q || ''), cheio = o.r.length >= 5;
  return REGIONS.map((x) => x.id).filter((r) => !q || norm(svReg(r) + ' ' + TR_NOMES[r]).includes(q)).map((r) => { const on = o.r.includes(r); return '<button type="button" class="svrg' + (on ? ' on' : '') + '" role="checkbox" aria-checked="' + on + '"' + (cheio && !on ? ' disabled' : '') + ' data-action="sv-r" data-v="' + r + '"><span><b>' + TR_NOMES[r] + '</b><small>' + svReg(r) + (SV_VAZIAS.includes(r) ? ' · ninguém ainda' : '') + '</small></span><em>' + (on ? '✓' : '') + '</em></button>'; }).join('');
}
function svOnde(mod) {
  const o = svO(), sug = svPadrao(mod), op = (m, i, a, b) => '<button type="button" class="svop' + (o.m === m ? ' on' : '') + '" role="radio" aria-checked="' + (o.m === m) + '" data-action="sv-m" data-v="' + m + '"><i>' + ic(i, 20) + '</i><span><b>' + a + (sug === m ? '<q>Sugerido</q>' : '') + '</b><small>' + b + '</small></span><em></em></button>';
  const vaz = o.m === 'reg' ? o.r.filter((r) => SV_VAZIAS.includes(r)) : [];
  return '<div id="svOnde" data-mod="' + mod + '"><div role="radiogroup" aria-label="Onde aparece">' + op('br', 'home', 'Brasil todo', 'Todo mundo no UniRad pode ver') + op('meu', 'user', 'Minha região', esc(svReg(ui.user.region) + ' · ' + TR_NOMES[ui.user.region])) + op('reg', 'search', 'Escolher regiões', 'Até 5 regiões do CRTR') + '</div>'
    + (o.m !== 'reg' ? '' : '<div class="svrgh"><b>' + o.r.length + ' de 5 regiões</b>' + (o.r.length >= 5 ? '<small role="status">Limite: tire uma para trocar</small>' : '') + '</div>'
      + (o.r.length ? '<div class="svchs">' + o.r.map((r) => '<button type="button" data-action="sv-r" data-v="' + r + '" aria-label="Tirar ' + TR_NOMES[r] + '">' + TR_NOMES[r] + ' ' + ic('x', 13) + '</button>').join('') + '</div>' : '')
      + (vaz.length ? '<p class="svvaz" role="status">' + ic('alert', 16) + '<span>Ainda não há ninguém do UniRad em <b>' + vaz.map((r) => TR_NOMES[r]).join(', ') + '</b>. Seu anúncio só aparece lá quando alguém entrar.</span></p>' : '')
      + '<input class="svin" id="svBusca" value="' + esc(o.q) + '" placeholder="Buscar estado ou região" aria-label="Buscar estado ou região" autocomplete="off"><div class="svlr">' + svListaReg() + '</div>') + '</div>';
}
const svCampo = (m) => (svTem() ? '<fieldset class="svfs"><legend>Onde o Destaque aparece</legend>' + svOnde(m) + '<p class="muted small">Mudar aqui vale na hora, sem nova análise. Fora dessas regiões, o curso continua na vitrine, sem o Destaque.</p></fieldset>' : '');
document.addEventListener('input', (e) => { if (e.target.id === 'svBusca') { svO().q = e.target.value; document.querySelector('.svlr').innerHTML = svListaReg(); } });
function svFolhaOnde() {
  return '<div class="sn-dim" data-action="sx-cancel"></div><div class="svfolha alta" role="dialog" aria-modal="true" aria-label="Onde aparece"><div class="grab"><i></i></div><div class="svcab"><button type="button" data-action="sv-volta" aria-label="Voltar">' + ic('back', 22) + '</button><h3>Onde o anúncio aparece</h3></div><div class="svrola">' + svOnde('online') + '</div><button type="button" class="btn" data-action="sv-volta"' + (svO().m === 'reg' && !svO().r.length ? ' disabled' : '') + '>Pronto</button></div>';
}
function svFolha() {
  const v = ui.svEd || (ui.svEd = { t: SV_TXT[0], d: 'curso', u: '' }), cs = ((ui.cuMeus || {}).cursos || []).filter((c) => c.estado === 'aprovado');
  const op = (d, i, t, s) => '<button type="button" class="svop' + (v.d === d ? ' on' : '') + '" role="radio" aria-checked="' + (v.d === d) + '" data-action="sv-d" data-v="' + d + '"><i>' + ic(i, 20) + '</i><span><b>' + t + '</b><small>' + s + '</small></span><em></em></button>';
  return '<div class="sn-dim" data-action="sx-cancel"></div><div class="svfolha" role="dialog" aria-modal="true" aria-label="Botão de venda"><div class="grab"><i></i></div><h3>Botão de venda</h3><h4>Texto do botão</h4><div class="svtxt" role="group">' + SV_TXT.map((t) => '<button type="button" class="' + (t === v.t ? 'on' : '') + '" aria-pressed="' + (t === v.t) + '" data-action="sv-t" data-v="' + t + '">' + t + '</button>').join('') + '</div><h4>Para onde leva</h4><div role="radiogroup" aria-label="Para onde leva">'
    + (v.t === SV_TXT[2] ? '' : op('curso', 'book', cs[0] ? esc(cs[0].titulo) : 'Meu curso', 'Abre dentro do UniRad') + op('link', 'link', 'Outro site', 'Só endereço https://'))
    + op('zap', 'msg', 'Meu WhatsApp', 'Abre uma conversa com você') + '</div>'
    + (v.d === 'link' ? '<input class="svin" value="' + esc(v.u) + '" aria-label="Endereço" placeholder="https://">' : v.d === 'zap' ? '<input class="svin" value="' + esc(v.u) + '" aria-label="WhatsApp" placeholder="DDD e número">' : '')
    + '<h4>Onde aparece</h4><button type="button" class="svop svir" data-action="sv-onde"><i>' + ic('search', 20) + '</i><span><b>' + svOndeNome() + '</b><small>' + svOndeSub() + '</small></span>' + ic('chev', 18) + '</button>'
    + '<p class="svav">Seu status sai com a etiqueta <b>Patrocinado</b>. Status anônimo não leva botão nem etiqueta.</p><button type="button" class="btn" data-action="sv-ok">Colocar no status</button></div>';
}
const svNumeros = (s) => (!s.venda || !s.mine ? '' : '<div class="svnum"><div><b>' + s.venda.viram + '</b><small>pessoas viram</small></div><div><b>' + s.venda.tocaram + '</b><small>tocaram no botão</small></div></div><p class="svnumx">Cada pessoa conta uma vez. Só você vê estes números.</p>');
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-action^="sv-"]'); if (!b) return; ev.stopPropagation(); ev.preventDefault(); const a = b.dataset.action, v = ui.svEd;
  const o = svO();
  if (a === 'sv-onde') { ui.stX = 'vendaonde'; return render(); }
  if (a === 'sv-volta') { ui.stX = 'venda'; return render(); }
  if (a === 'sv-m' || a === 'sv-r') {
    if (a === 'sv-m') o.m = b.dataset.v; else { const r = Number(b.dataset.v); if (o.r.includes(r)) o.r = o.r.filter((x) => x !== r); else if (o.r.length < 5) o.r = o.r.concat(r); }
    const cx = document.getElementById('svOnde'), rl = cx.closest('.svfolha') ? cx.closest('.svfolha').querySelector('.svrola') : null, y = rl ? rl.scrollTop : 0, ly = (cx.querySelector('.svlr') || {}).scrollTop || 0; cx.outerHTML = svOnde(cx.dataset.mod);
    const l2 = document.querySelector('.svlr'); if (l2) l2.scrollTop = ly; if (rl) { rl.scrollTop = y; rl.parentNode.querySelector(':scope > .btn').disabled = o.m === 'reg' && !o.r.length; } return;
  }
  if (a === 'sv-abre') { ui.stX = 'venda'; return render(); }
  if (a === 'sv-t') { v.t = b.dataset.v; if (v.t === SV_TXT[2]) { v.d = 'zap'; v.u = '(92) 90000-0000'; } else if (v.d === 'zap') v.d = 'curso'; return render(); }
  if (a === 'sv-d') { v.d = b.dataset.v; v.u = v.d === 'zap' ? '(92) 90000-0000' : v.d === 'link' ? 'https://exemplo.com.br/turma' : ''; return render(); }
  if (a === 'sv-ok') { ui.stVenda = { ...v }; ui.stX = null; return render(); }
  if (a === 'sv-toca') { ui.stLinkAbre = linkOk(curStory().s.venda.u); return openOver('stlink'); }
}, true);
`;
const troca = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('trecho não encontrado: ' + a.slice(0, 60)); return s.replace(a, () => b); };
let app = fs.readFileSync(path.join(RAIZ, 'app.js'), 'utf8');
app = troca(app, 'function stFaseDlg() {', NOVO + "function stFaseDlg() {\n  if (ui.stX === 'venda') return svFolha();\n  if (ui.stX === 'vendaonde') return svFolhaOnde();");
app = troca(app, '<div class="sxfigl" id="sxFigL">', '${svLinha()}<div class="sxfigl" id="sxFigL">');
app = troca(app, ": sn ? `<div class=\"sed-legsobre\">", ": sn ? `${ui.stVenda && !sn.anon ? `<div class=\"svsed\">${svBotao(ui.stVenda, true)}</div>` : ''}<div class=\"sed-legsobre${ui.stVenda && !sn.anon ? ' svsobe' : ''}\">");
app = troca(app, "</div>${s.video ? stVidBarra(s) : ''}", "</div>${s.venda ? svBotao(s.venda) : ''}${s.video ? stVidBarra(s) : ''}");
app = troca(app, "ft = document.querySelector('#stv .stvbar') ||", "ft = document.querySelector('#stv .svbot') || document.querySelector('#stv .stvbar') ||");
app = troca(app, '<div class="stpanel"><div class="grab"><i></i></div>', '<div class="stpanel"><div class="grab"><i></i></div>${svNumeros(s)}');
app = troca(app, "<small>${ago(s.t)}${g.mine && s.anon ? ' · anônimo' : ''}</small>", "<small>${ago(s.t)}${g.mine && s.anon ? ' · anônimo' : ''}${svPat(s)}</small>");
/* fileira: anel dourado */
app = troca(app, "const others = (st ? st.groups : []).map((g, i) => `<div class=\"stitem\"><button class=\"stav ring ${g.seen ? 'seen' : ''}\" data-action=\"st-open\" data-g=\"${i + off}\" aria-label=\"Status de ${esc(g.name)}\">", "const others = (st ? st.groups : []).map((g, i) => `<div class=\"stitem${svGr(g) ? ' svgr' : ''}\"><button class=\"stav ring ${g.seen ? 'seen' : ''}\" data-action=\"st-open\" data-g=\"${i + off}\" aria-label=\"Status de ${esc(g.name)}${svGr(g) ? ', patrocinado' : ''}\">");
/* Cursos: "Patrocinado" para o plano Destaque; "Em destaque" continua só no curso turbinado do Plus */
app = troca(app, "  if (c.turbo && !c.destaque) c = { ...c, destaque: true };", "  const pago = !!c.destaque; if (window.SVCOMP) c = { ...c, destaque: false };\n  if (c.turbo && !c.destaque) c = { ...c, destaque: true };");
app = troca(app, '<i class="cutag">Em destaque</i>', '<i class="cutag${pago ? " svtag" : ""}">${pago ? PAT : "Em destaque"}</i>${pago && c.cidade ? `<i class="cutag svtag svcid">${cuOnde(c)}</i>` : ""}');
app = troca(app, '<label>Preço <span class="muted small">(opcional)</span><input name="preco"', '<div id="svCampo">${svCampo(m)}</div><label>Preço <span class="muted small">(opcional)</span><input name="preco"');
app = troca(app, "if (cid) cid.hidden = ui.cuMod !== 'presencial';", "if (cid) cid.hidden = ui.cuMod !== 'presencial'; ui.svO = { m: svPadrao(ui.cuMod), r: [], q: '' }; { const sc = document.getElementById('svCampo'); if (sc) sc.innerHTML = svCampo(ui.cuMod); }");
app = troca(app, "['Cartão maior', 'Com borda amarela e o selo \"Em destaque\".']", "['Cartão maior', 'Com borda amarela e a etiqueta \"Patrocinado\".'], ['Botão de venda no status', 'Leva para o seu curso, site ou WhatsApp.'], ['Você escolhe onde aparece', 'Brasil todo, sua região ou até 5 regiões.']");
app = troca(app, "const pago = !!c.destaque;", "if (window.SVFORA && c.modalidade === 'presencial') c = { ...c, destaque: false };\n  const pago = !!c.destaque;");
/* presencial patrocinado: cidade ao lado da etiqueta, na foto (e não repete embaixo) */
app = troca(app, '<small class="cud">${esc(c.descricao)}</small><span class="cumeta">${cuOnde(c)}</span>', '<small class="cud">${esc(c.descricao)}</small>${pago && c.cidade ? "" : `<span class="cumeta">${cuOnde(c)}</span>`}');
app = troca(app, '<span class="cubody"><b class="cut">${esc(c.titulo)}</b><span class="cumeta">${cuOnde(c)}</span>', '<span class="cubody"><b class="cut">${esc(c.titulo)}</b><span class="cumeta">${cuOnde(c)}${pago ? " · <span class=svpatc>" + PAT + "</span>" : ""}</span>');
app = troca(app, '<span class="cutag in">Em destaque</span>', '<span class="cutag in svtag">Patrocinado</span>');
const css = fs.readFileSync(path.join(RAIZ, 'styles.css'), 'utf8') + `
.svbot{position:absolute;left:14px;right:14px;bottom:calc(66px + env(safe-area-inset-bottom));z-index:4;height:58px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 20px;border:0;border-radius:18px;background:linear-gradient(180deg,#ffc933,#f5b301);color:#0b1f3a;text-align:left;font:inherit;box-shadow:0 8px 24px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.55);transition:opacity .2s}
.svbot b{display:block;font-size:18px;line-height:1.2;font-weight:800}.svbot small{display:block;font-size:13px;font-weight:600;opacity:.78}
.stv.tv .svbot{bottom:calc(106px + env(safe-area-inset-bottom))}.stv.segura .svbot{opacity:0}.stv.digitando .svbot{display:none}.stv .stcoms{bottom:calc(env(safe-area-inset-bottom) + 136px)}
.svsed{position:absolute;left:0;right:0;top:calc(var(--tela) - 4px);height:0;z-index:4}.svsed .svbot{bottom:8px}.sed-legsobre.svsobe{margin-top:-66px}.sed.arrastando .svsed{opacity:0}
.svlin{display:flex;align-items:center;gap:10px;width:100%;margin:0 0 12px;padding:10px 12px;border:0;border-radius:14px;background:none;color:inherit;font:inherit;font-size:14px;line-height:1.35;text-align:left;opacity:.86}.svlin span{flex:1}.svlin svg{flex:none}.svlin u{flex:none;font-weight:700}
.svlin.on{opacity:1;padding:12px 14px;background:linear-gradient(180deg,#ffc933,#f5b301);color:#0b1f3a}.svlin.on i{width:40px;height:40px;border-radius:12px;background:#0b1f3a;color:#f5b301;display:grid;place-items:center}.svlin.on b{display:block;font-size:16px}.svlin.on small{font-size:13px;font-weight:600;opacity:.8}
.svfolha{position:absolute;left:0;right:0;bottom:0;z-index:12;padding:10px 16px calc(18px + env(safe-area-inset-bottom));border-radius:22px 22px 0 0;background:var(--card);color:var(--text)}.svfolha h3{margin:4px 0 0;font-size:20px}.svfolha h4{margin:16px 0 8px;font-size:14px;color:var(--muted);font-weight:600}
.svtxt{display:flex;flex-wrap:wrap;gap:8px}.svtxt button{padding:10px 14px;min-height:44px;border:1.5px solid var(--line);border-radius:999px;background:none;color:var(--text);font:inherit;font-size:14px;font-weight:700}.svtxt .on{background:#f5b301;border-color:#f5b301;color:#0b1f3a}
.svop{display:flex;align-items:center;gap:12px;width:100%;min-height:62px;margin-bottom:8px;padding:9px 14px;border:1.5px solid var(--line);border-radius:16px;background:none;color:var(--text);font:inherit;text-align:left}.svop.on{border-color:#f5b301}.svop span{flex:1;min-width:0}.svop b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.svop small{color:var(--muted);font-size:13px}.svop em{width:20px;height:20px;border-radius:50%;border:2px solid var(--muted)}.svop.on em{border:6px solid #f5b301}
.svin{width:100%;height:48px;box-sizing:border-box;padding:0 14px;border:1.5px solid var(--line);border-radius:14px;background:var(--bg);color:var(--text);font:inherit}.svav{margin:10px 0 14px;font-size:13px;color:var(--muted);line-height:1.4}.svfolha .btn{width:100%}
.sthead small:has(.svpat){display:block;margin-left:0;font-size:12.5px;white-space:nowrap}.svpatc{color:var(--muted)}.cutag.svtag{background:rgba(11,31,58,.82);color:#fff}.cutag.in.svtag{background:var(--soft);color:var(--muted)}
.cutag.svcid{left:112px;max-width:calc(100% - 144px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.svop q{quotes:none;margin-left:8px;padding:2px 8px;border-radius:99px;background:var(--amberbg);color:var(--text);font-size:11px;font-weight:700}.svop.svir>svg{flex:none;color:var(--muted)}.svfolha{max-height:calc(100% - 20px);overflow:auto}.svfolha.alta{display:flex;flex-direction:column;overflow:hidden}.svrola{overflow:auto;min-height:0;margin:10px 0 12px}.svfolha.alta .btn{flex:none}.svcab{display:flex;align-items:center;gap:6px}.svcab button{width:44px;height:44px;margin-left:-10px;border:0;background:none;color:var(--text);display:grid;place-items:center}
.svrgh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:10px 0 8px;font-size:14px}.svrgh>*{white-space:nowrap}.svrgh small{color:var(--muted);font-size:13px}.svchs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.svchs button{display:inline-flex;align-items:center;gap:5px;min-height:36px;padding:0 12px;border:0;border-radius:99px;background:#0b1f3a;color:#fff;font:inherit;font-size:13px;font-weight:600}html[data-theme=dark] .svchs button{background:#f5b301;color:#0b1f3a}
.svvaz{display:flex;gap:9px;margin:0 0 10px;padding:11px 12px;border-radius:14px;background:var(--amberbg);color:var(--text);font-size:13.5px;line-height:1.4}.svvaz svg{flex:none;margin-top:1px}
.svlr{margin-top:8px;border:1px solid var(--line);border-radius:14px;overflow:auto;max-height:230px}.svrg{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:7px 14px;border:0;border-bottom:1px solid var(--line);background:none;color:var(--text);font:inherit;text-align:left}.svrg:disabled{opacity:.42}.svrg span{flex:1}.svrg b{display:block;font-size:14.5px}.svrg small{font-size:12.5px;color:var(--muted)}.svrg em{font-style:normal;font-weight:800;font-size:14px;width:22px;height:22px;border:2px solid var(--muted);border-radius:7px;display:grid;place-items:center}.svrg.on em{background:#f5b301;border-color:#f5b301;color:#0b1f3a}
.svfs{border:0;padding:0;margin:0 0 14px;min-width:0}.svfs legend{padding:0;margin-bottom:8px;font-weight:600}.svfs .svop{background:var(--card)}
html.svanel .svgr .stav.ring:not(.seen){background:#f5b301}
.svnum{display:flex;gap:10px;margin:4px 0 8px}.svnum div{flex:1;padding:14px;border-radius:16px;background:var(--bg);text-align:center}.svnum b{display:block;font-size:30px;line-height:1.1}.svnum small{color:var(--muted);font-size:13px}.svnum div:last-child b{color:#c98f00}html[data-theme=dark] .svnum div:last-child b{color:#f5b301}.svnumx{margin:0 0 14px;font-size:13px;color:var(--muted);text-align:center}
`;

(async () => {
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const conta = async (nome) => { const c = await br.newContext(); let x; for (let i = 0; i < 8; i++) { x = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `sv${st}${nome.replace(/\W/g, '')}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (x.status() < 300) break; }
    const u = (await x.json()).user, s = /unirad_session=([^;]+)/.exec(x.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]); return { id: u.id, r: c.request, ck, nome }; };
  sql('DELETE FROM pw_log; DELETE FROM stories; DELETE FROM cursos; DELETE FROM vendedores; INSERT OR REPLACE INTO config (k, v) VALUES (\'cursos:destaque_preco\', \'2990\');');
  const lia = await conta('Lia Moraes'), rui = await conta('Rui Sala'), beto = await conta('Beto Prado'), outros = []; for (const n of ['Caio Lemos', 'Duda Reis', 'Enzo Alves', 'Mel Costa']) outros.push(await conta(n)); const [caio, duda, enzo, mel] = outros;
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${[lia, rui, beto, ...outros].map((x) => x.id).join("','")}'); UPDATE users SET selo_plano = 'basico', selo_ate = ${st + 20 * DIA} WHERE id IN ('${lia.id}','${duda.id}'); UPDATE users SET selo_plano = 'plus', selo_ate = ${st + 20 * DIA} WHERE id = '${enzo.id}';
    INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${lia.id}', ${st + 20 * DIA}, 1);
    ${[caio, duda].map((x) => `INSERT INTO follows (follower_id, followee_id, created_at, status) VALUES ('${beto.id}','${x.id}',${st},'ok');`).join('')}`);
  const sobe = async (q, b, t, u) => (await (await q.r.post(B + u, { data: b, headers: { 'content-type': t } })).json()).key, foto = fs.readFileSync(FOTO);
  const posta = async (q, d) => { const r = await (await q.r.post(B + '/api/stories', { data: d })).json(); if (!r.id) throw new Error(JSON.stringify(r)); return r.id; };
  const sVid = await posta(lia, { image: await sobe(lia, foto, 'image/jpeg', '/api/upload'), bg: 0, caption: 'Turma nova de tomografia', video: await sobe(lia, fs.readFileSync(VID), 'video/mp4', '/api/status-video?seg=28') });
  const sFoto = await posta(lia, { image: await sobe(lia, foto, 'image/jpeg', '/api/upload'), bg: 0, caption: 'Inscrições abertas' });
  await posta(duda, { text: 'Bom dia!', bg: 2 }); await posta(enzo, { text: 'Plantão tranquilo', bg: 4 }); await posta(mel, { text: 'Estudando hoje', bg: 1 }); await posta(caio, { text: 'Café primeiro', bg: 5 });
  for (const q of [rui, duda, enzo, mel, caio]) await q.r.post(`${B}/api/stories/${sVid}/view`);
  const ck = await sobe(lia, fs.readFileSync(CAPA), 'image/jpeg', '/api/upload'), ck2 = await sobe(rui, fs.readFileSync(CAPA), 'image/jpeg', '/api/upload');
  const curso = (q, k, t, d, m, pr, i, cid) => sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, imagem, modalidade, preco, link, cidade, estado, created_at, updated_at) VALUES ('${crypto.randomUUID()}', 'exemplo-${st}-${i}', '${q.id}', '${t}', '${d}', '${k}', '${m}', ${pr}, 'https://exemplo.com.br/turma', ${cid ? `'${cid}'` : 'NULL'}, 'aprovado', ${st - i}, ${st - i})`);
  curso(lia, ck, 'Tomografia do zero', 'Aulas gravadas, do posicionamento ao protocolo.', 'online', 9700, 1); curso(lia, ck, 'Posicionamento na prática', 'Um sábado inteiro de aula prática, em turma pequena.', 'presencial', 35000, 4, 'Manaus'); curso(rui, ck2, 'Mamografia na prática', 'Curso de exemplo.', 'online', 12000, 2); curso(caio, ck2, 'Revisão de anatomia', 'Curso de exemplo.', 'online', null, 3);
  const venda = { [sVid]: { t: 'Saiba mais', d: 'link', u: 'https://exemplo.com.br/turma', viram: 48, tocaram: 9 }, [sFoto]: { t: 'Chamar no WhatsApp', d: 'zap', u: 'https://wa.me/5592900000000', viram: 31, tocaram: 6 } };

  const abre = async (q, w, tema, ordem, classe = 'svanel', vencido = false) => {
    const c = await br.newContext({ viewport: { width: w, height: w === 360 ? 740 : 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', permissions: ['camera'] }); await c.addCookies([q.ck]);
    await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()) })) localStorage.setItem(k, v); }, tema);
    await c.route(/\/app\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: app })); await c.route(/\/styles\.css/, (r) => r.fulfill({ contentType: 'text/css', body: css }));
    await c.route(/\/api\/stories(\?.*)?$/, async (r) => { if (r.request().method() !== 'GET') return r.continue(); const o = await r.fetch(), j = await o.json(); for (const g of [j.mine, ...j.groups]) for (const s of g.stories) if (venda[s.id] && !vencido) s.venda = venda[s.id];
      /* ordem nova: quem sigo; até 5 patrocinados (giram a cada abertura); minha região. Em cada grupo, não visto e quem tem plano primeiro */
      if (ordem) { const pl = (l) => l.sort((a, b) => (a.seen - b.seen) || (!!b.verde - !!a.verde)), sigo = pl(j.groups.filter((g) => g.chat)), resto = pl(j.groups.filter((g) => !g.chat && !g.stories.some((x) => x.venda))), lg = j.groups.find((g) => g.stories.some((x) => x.venda));
        const ads = [lg, ...['Nina Prates', 'Igor Paz', 'Sara Lins', 'Davi Melo', 'Tina Rocha', 'Hugo Braga', 'Rita Vaz'].map((n, i) => ({ ...lg, userId: crypto.randomUUID(), name: n, stories: [{ ...lg.stories[0], id: crypto.randomUUID() }] }))];
        j.groups = [...sigo, ...(ordem === 1 ? ads.slice(0, 5) : ads.slice(5).concat(ads.slice(0, 2))), ...resto]; }
      await r.fulfill({ json: j }); });
    const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => console.log('ERRO', e.message)); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('.stitem') && !document.querySelector('.splash')); await sleep(700);
    await p.evaluate((c) => document.documentElement.classList.add(c), classe);
    await p.evaluate(() => { const e = document.createElement('div'); e.textContent = 'PRÉVIA'; e.style.cssText = 'position:fixed;left:0;bottom:0;z-index:999;padding:2px 7px;font:700 10px sans-serif;background:#0b1f3a;color:#f5b301;border-radius:0 8px 0 0;pointer-events:none'; document.documentElement.appendChild(e); });
    p.foto = async (n) => { await sleep(450); await p.screenshot({ path: path.join(__dirname, `${n}-${w}-${tema}.png`) }); }; return p;
  };
  const editor = async (p) => { await p.click('[data-action=new-story]:visible'); await p.setInputFiles('#snFile', FOTO); await p.waitForSelector('#sed .sed-minha'); await sleep(500); await p.click('[data-action=sx-fig]'); await p.waitForSelector('.svlin'); };
  const vejo = async (p, nome) => { await p.evaluate((n) => [...document.querySelectorAll('.stitem [data-action=st-open]')].find((e) => (e.getAttribute('aria-label') || '').includes(n)).click(), nome); await p.waitForSelector('#stv'); };
  const lista = []; for (const w of [360, 390]) for (const t of ['claro', 'escuro']) lista.push([w, t]);
  /* primeiro a fileira, com todos ainda "não vistos" */
  const rola = (p, x) => p.evaluate((v) => { document.querySelector('.stbar').scrollLeft = v; }, x);
  await Promise.all(lista.map(async ([w, t]) => { const a = await abre(beto, w, t, 0, 'x'); await a.foto('09-fileira-hoje'); await a.context().close();
    const p = await abre(beto, w, t, 1); await p.foto('10a-fileira-nova'); await rola(p, 235); await p.foto('10b-fileira-abertura-1'); await rola(p, 9999); await p.foto('10d-fileira-fim'); await p.context().close(); const q = await abre(beto, w, t, 2); await rola(q, 235); await q.foto('10c-fileira-abertura-2'); await q.context().close(); }));
  const tela = ([w, t]) => Promise.all([
    (async () => { const p = await abre(rui, w, t); await editor(p); await p.foto('01-editor-sem-plano'); await p.context().close(); })(),
    (async () => { const p = await abre(lia, w, t); await editor(p); await p.foto('02-editor-com-plano'); await p.click('[data-action=sv-abre]'); await p.foto('03-escolher-curso'); await p.click('[data-action=sv-t][data-v="Chamar no WhatsApp"]'); await p.foto('04-escolher-whatsapp'); await p.click('[data-action=sv-onde]'); await p.foto('17-onde-brasil'); await p.click('[data-action=sv-m][data-v=reg]'); for (const r of [19, 14, 5]) await p.click(`.svrg[data-v="${r}"]`); await p.evaluate(() => { document.querySelector('.svrola').scrollTop = 9999; document.querySelector('.svlr').scrollTop = 9999; }); await p.foto('18-onde-escolher-regioes'); await p.click('.svrg[data-v="18"]'); await p.evaluate(() => { document.querySelector('.svrola').scrollTop = 9999; }); await p.foto('19-onde-regiao-vazia'); await p.click('.svrg[data-v="18"]'); for (const r of [4, 8]) await p.click(`.svrg[data-v="${r}"]`); await p.evaluate(() => { document.querySelector('.svrola').scrollTop = 9999; }); await p.foto('20-onde-limite-5'); await p.click('.svcab [data-action=sv-volta]'); await p.click('[data-action=sv-ok]'); await p.foto('05-editor-pronto'); await p.click('.sed-anon'); await p.foto('05b-editor-anonimo'); await p.context().close(); })(),
    (async () => { const p = await abre(beto, w, t); await vejo(p, 'Lia'); if (!(await p.$('.stad-vid'))) { await p.touchscreen.tap(30, 300); } await p.waitForFunction(() => { const v = document.querySelector('.stad-vid video'); return v && v.currentTime > 1; }); await p.foto('06-visto-video'); await p.click('.svbot'); await p.waitForSelector('.stlinku'); await p.foto('07-confirmacao'); await p.goBack(); await sleep(500); await p.waitForSelector('#stv'); await p.touchscreen.tap(w - 20, 300); await p.waitForFunction(() => document.querySelector('#stv') && !document.querySelector('.stad-vid')); await p.foto('08-visto-foto'); await p.context().close(); })(),
    (async () => { const p = await abre(lia, w, t); await p.click('.stitem [data-action=st-open]'); await p.waitForSelector('#stv'); if (!(await p.$('.stad-vid'))) { await p.touchscreen.tap(30, 300); await sleep(300); } await p.click('[data-action=st-views]'); await p.waitForSelector('.svnum'); await sleep(500); await p.foto('11-dono-numeros'); await p.context().close(); })(),
    (async () => { const p = await abre(beto, w, t); await vejo(p, 'Duda'); await p.foto('12-status-normal'); await p.context().close(); const v = await abre(beto, w, t, 0, 'x', true); await vejo(v, 'Lia'); await v.foto('13-status-plano-vencido'); await v.context().close(); })(),
    (async () => { const p = await abre(beto, w, t); const cu = async () => { await p.click('[data-action="cu-vitrine"]:visible'); await p.waitForSelector('.cucard'); await p.waitForFunction(() => [...document.querySelectorAll('.cucard img')].every((i) => i.complete)); }; await cu(); await p.foto('14-cursos-cartao-grande'); await p.click('[data-action=cu-filtro][data-v=presencial]'); await p.waitForFunction(() => document.querySelectorAll('.cucard').length === 1); await sleep(500); await p.foto('14b-cursos-presencial'); await p.click('[data-action=cu-filtro][data-v=todos]'); await p.waitForFunction(() => document.querySelectorAll('.cucard').length > 2); await p.click('.cucard.dest'); await p.waitForSelector('.cudt'); await p.foto('16-curso-aberto'); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('.stitem') && !document.querySelector('.splash')); await p.evaluate(() => { window.SVCOMP = 1; }); await cu(); await p.foto('15-cursos-cartao-compacto'); await p.context().close(); const f = await abre(beto, w, t); await f.evaluate(() => { window.SVFORA = 1; }); await f.click('[data-action="cu-vitrine"]:visible'); await f.waitForSelector('.cucard'); await f.click('[data-action=cu-filtro][data-v=presencial]'); await f.waitForFunction(() => document.querySelectorAll('.cucard').length === 1); await sleep(500); await f.foto('14c-presencial-fora-da-regiao'); await f.context().close(); })(),
    (async () => { const p = await abre(lia, w, t); await p.click('[data-action="cu-vitrine"]:visible'); await p.click('[data-action=cu-meus]'); await p.waitForSelector('.cumeu'); const ed = async (n) => { await p.click(`.cumeu:has-text("${n}") [data-action=cu-editar]`); await p.waitForSelector('#svOnde'); };
      await p.click('[data-action=pg-destaque]'); await p.waitForSelector('.pgben'); await p.foto('23-plano-destaque'); await p.goBack(); await p.waitForSelector('.cumeu');
      await ed('Tomografia'); await p.evaluate(() => document.querySelector('[data-action=cu-mod]').scrollIntoView()); await p.foto('21-cadastro-online'); await p.click('[data-action=cu-mod][data-v=presencial]'); await p.fill('[name=cidade]', 'Manaus'); await p.evaluate(() => { document.activeElement.blur(); document.querySelector('[data-action=cu-mod]').scrollIntoView(); }); await p.foto('22-cadastro-presencial'); await p.context().close(); })(),
  ]);
  await Promise.all([lista.slice(0, 2), lista.slice(2)].map(async (l) => { for (const x of l) await tela(x); }));
  await br.close(); console.log('pronto');
})().catch((e) => { console.error(e.message); process.exit(1); });
