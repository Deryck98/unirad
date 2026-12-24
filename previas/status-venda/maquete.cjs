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
function svFolha() {
  const v = ui.svEd || (ui.svEd = { t: SV_TXT[0], d: 'curso', u: '' }), cs = ((ui.cuMeus || {}).cursos || []).filter((c) => c.estado === 'aprovado');
  const op = (d, i, t, s) => '<button type="button" class="svop' + (v.d === d ? ' on' : '') + '" role="radio" aria-checked="' + (v.d === d) + '" data-action="sv-d" data-v="' + d + '"><i>' + ic(i, 20) + '</i><span><b>' + t + '</b><small>' + s + '</small></span><em></em></button>';
  return '<div class="sn-dim" data-action="sx-cancel"></div><div class="svfolha" role="dialog" aria-modal="true" aria-label="Botão de venda"><div class="grab"><i></i></div><h3>Botão de venda</h3><h4>Texto do botão</h4><div class="svtxt" role="group">' + SV_TXT.map((t) => '<button type="button" class="' + (t === v.t ? 'on' : '') + '" aria-pressed="' + (t === v.t) + '" data-action="sv-t" data-v="' + t + '">' + t + '</button>').join('') + '</div><h4>Para onde leva</h4><div role="radiogroup" aria-label="Para onde leva">'
    + (v.t === SV_TXT[2] ? '' : op('curso', 'book', cs[0] ? esc(cs[0].titulo) : 'Meu curso', 'Abre dentro do UniRad') + op('link', 'link', 'Outro site', 'Só endereço https://'))
    + op('zap', 'msg', 'Meu WhatsApp', 'Abre uma conversa com você') + '</div>'
    + (v.d === 'link' ? '<input class="svin" value="' + esc(v.u) + '" aria-label="Endereço" placeholder="https://">' : v.d === 'zap' ? '<input class="svin" value="' + esc(v.u) + '" aria-label="WhatsApp" placeholder="DDD e número">' : '')
    + '<p class="svav">Seu status sai com a etiqueta <b>Patrocinado</b>. Status anônimo não leva botão nem etiqueta.</p><button type="button" class="btn" data-action="sv-ok">Colocar no status</button></div>';
}
const svNumeros = (s) => (!s.venda || !s.mine ? '' : '<div class="svnum"><div><b>' + s.venda.viram + '</b><small>pessoas viram</small></div><div><b>' + s.venda.tocaram + '</b><small>tocaram no botão</small></div></div><p class="svnumx">Cada pessoa conta uma vez. Só você vê estes números.</p>');
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-action^="sv-"]'); if (!b) return; ev.stopPropagation(); ev.preventDefault(); const a = b.dataset.action, v = ui.svEd;
  if (a === 'sv-abre') { ui.stX = 'venda'; return render(); }
  if (a === 'sv-t') { v.t = b.dataset.v; if (v.t === SV_TXT[2]) { v.d = 'zap'; v.u = '(92) 90000-0000'; } else if (v.d === 'zap') v.d = 'curso'; return render(); }
  if (a === 'sv-d') { v.d = b.dataset.v; v.u = v.d === 'zap' ? '(92) 90000-0000' : v.d === 'link' ? 'https://exemplo.com.br/turma' : ''; return render(); }
  if (a === 'sv-ok') { ui.stVenda = { ...v }; ui.stX = null; return render(); }
  if (a === 'sv-toca') { ui.stLinkAbre = linkOk(curStory().s.venda.u); return openOver('stlink'); }
}, true);
`;
const troca = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('trecho não encontrado: ' + a.slice(0, 60)); return s.replace(a, () => b); };
let app = fs.readFileSync(path.join(RAIZ, 'app.js'), 'utf8');
app = troca(app, 'function stFaseDlg() {', NOVO + "function stFaseDlg() {\n  if (ui.stX === 'venda') return svFolha();");
app = troca(app, '<div class="sxfigl" id="sxFigL">', '${svLinha()}<div class="sxfigl" id="sxFigL">');
app = troca(app, ": sn ? `<div class=\"sed-legsobre\">", ": sn ? `${ui.stVenda && !sn.anon ? `<div class=\"svsed\">${svBotao(ui.stVenda, true)}</div>` : ''}<div class=\"sed-legsobre${ui.stVenda && !sn.anon ? ' svsobe' : ''}\">");
app = troca(app, "</div>${s.video ? stVidBarra(s) : ''}", "</div>${s.venda ? svBotao(s.venda) : ''}${s.video ? stVidBarra(s) : ''}");
app = troca(app, "ft = document.querySelector('#stv .stvbar') ||", "ft = document.querySelector('#stv .svbot') || document.querySelector('#stv .stvbar') ||");
app = troca(app, '<div class="stpanel"><div class="grab"><i></i></div>', '<div class="stpanel"><div class="grab"><i></i></div>${svNumeros(s)}');
app = troca(app, "<small>${ago(s.t)}${g.mine && s.anon ? ' · anônimo' : ''}</small>", "<small>${ago(s.t)}${g.mine && s.anon ? ' · anônimo' : ''}${svPat(s)}</small>");
/* fileira: opção A = anel dourado; opção B = a palavra embaixo do nome */
app = troca(app, "const others = (st ? st.groups : []).map((g, i) => `<div class=\"stitem\"><button class=\"stav ring ${g.seen ? 'seen' : ''}\" data-action=\"st-open\" data-g=\"${i + off}\" aria-label=\"Status de ${esc(g.name)}\">", "const others = (st ? st.groups : []).map((g, i) => `<div class=\"stitem${svGr(g) ? ' svgr' : ''}\"><button class=\"stav ring ${g.seen ? 'seen' : ''}\" data-action=\"st-open\" data-g=\"${i + off}\" aria-label=\"Status de ${esc(g.name)}${svGr(g) ? ', patrocinado' : ''}\">");
/* Cursos: "Patrocinado" para o plano Destaque; "Em destaque" continua só no curso turbinado do Plus */
app = troca(app, "  if (c.turbo && !c.destaque) c = { ...c, destaque: true };", "  const pago = !!c.destaque; if (window.SVCOMP) c = { ...c, destaque: false };\n  if (c.turbo && !c.destaque) c = { ...c, destaque: true };");
app = troca(app, '<i class="cutag">Em destaque</i>', '<i class="cutag${pago ? " svtag" : ""}">${pago ? PAT : "Em destaque"}</i>');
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
html.svanel .svgr .stav.ring:not(.seen){background:#f5b301}html.svtexto .svgr::after{content:'Patrocinado';display:block;margin:1px -4px 0;font-size:11px;line-height:1.2;color:var(--muted)}
.svnum{display:flex;gap:10px;margin:4px 0 8px}.svnum div{flex:1;padding:14px;border-radius:16px;background:var(--bg);text-align:center}.svnum b{display:block;font-size:30px;line-height:1.1}.svnum small{color:var(--muted);font-size:13px}.svnum div:last-child b{color:#c98f00}html[data-theme=dark] .svnum div:last-child b{color:#f5b301}.svnumx{margin:0 0 14px;font-size:13px;color:var(--muted);text-align:center}
`;

(async () => {
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const conta = async (nome) => { const c = await br.newContext(); let x; for (let i = 0; i < 8; i++) { x = await c.request.post(B + '/api/signup', { data: { idade: true, name: nome, email: `sv${st}${nome.replace(/\W/g, '')}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 89000)) + 'T', role: 'Técnico em Radiologia', region: 3, password: 'senha12345', consent: true, fill: 5000, anon: false } }); if (x.status() < 300) break; }
    const u = (await x.json()).user, s = /unirad_session=([^;]+)/.exec(x.headers()['set-cookie'])[1]; await c.clearCookies(); const ck = { name: 'unirad_session', value: s, url: B, secure: false }; await c.addCookies([ck]); return { id: u.id, r: c.request, ck, nome }; };
  sql('DELETE FROM pw_log; DELETE FROM stories; DELETE FROM cursos; DELETE FROM vendedores;');
  const lia = await conta('Lia Moraes'), rui = await conta('Rui Sala'), beto = await conta('Beto Prado'), outros = []; for (const n of ['Caio Lemos', 'Duda Reis', 'Enzo Alves', 'Mel Costa']) outros.push(await conta(n)); const [caio, duda, enzo, mel] = outros;
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${[lia, rui, beto, ...outros].map((x) => x.id).join("','")}'); UPDATE users SET selo_plano = 'basico', selo_ate = ${st + 20 * DIA} WHERE id IN ('${lia.id}','${duda.id}'); UPDATE users SET selo_plano = 'plus', selo_ate = ${st + 20 * DIA} WHERE id = '${enzo.id}';
    INSERT INTO vendedores (user_id, destaque_ate, gratis_usado) VALUES ('${lia.id}', ${st + 20 * DIA}, 1);
    ${[lia, caio, duda, enzo, mel].map((x) => `INSERT INTO follows (follower_id, followee_id, created_at, status) VALUES ('${beto.id}','${x.id}',${st},'ok');`).join('')}`);
  const sobe = async (q, b, t, u) => (await (await q.r.post(B + u, { data: b, headers: { 'content-type': t } })).json()).key, foto = fs.readFileSync(FOTO);
  const posta = async (q, d) => { const r = await (await q.r.post(B + '/api/stories', { data: d })).json(); if (!r.id) throw new Error(JSON.stringify(r)); return r.id; };
  const sVid = await posta(lia, { image: await sobe(lia, foto, 'image/jpeg', '/api/upload'), bg: 0, caption: 'Turma nova de tomografia', video: await sobe(lia, fs.readFileSync(VID), 'video/mp4', '/api/status-video?seg=28') });
  const sFoto = await posta(lia, { image: await sobe(lia, foto, 'image/jpeg', '/api/upload'), bg: 0, caption: 'Inscrições abertas' });
  await posta(duda, { text: 'Bom dia!', bg: 2 }); await posta(enzo, { text: 'Plantão tranquilo', bg: 4 }); await posta(mel, { text: 'Estudando hoje', bg: 1 }); await posta(caio, { text: 'Café primeiro', bg: 5 });
  for (const q of [rui, duda, enzo, mel, caio]) await q.r.post(`${B}/api/stories/${sVid}/view`);
  const ck = await sobe(lia, fs.readFileSync(CAPA), 'image/jpeg', '/api/upload'), ck2 = await sobe(rui, fs.readFileSync(CAPA), 'image/jpeg', '/api/upload');
  const curso = (q, k, t, d, m, pr, i) => sql(`INSERT INTO cursos (id, slug, user_id, titulo, descricao, imagem, modalidade, preco, link, estado, created_at, updated_at) VALUES ('${crypto.randomUUID()}', 'exemplo-${st}-${i}', '${q.id}', '${t}', '${d}', '${k}', '${m}', ${pr}, 'https://exemplo.com.br/turma', 'aprovado', ${st - i}, ${st - i})`);
  curso(lia, ck, 'Tomografia do zero', 'Aulas gravadas, do posicionamento ao protocolo.', 'online', 9700, 1); curso(rui, ck2, 'Mamografia na prática', 'Curso de exemplo.', 'online', 12000, 2); curso(caio, ck2, 'Revisão de anatomia', 'Curso de exemplo.', 'online', null, 3);
  const venda = { [sVid]: { t: 'Saiba mais', d: 'link', u: 'https://exemplo.com.br/turma', viram: 48, tocaram: 9 }, [sFoto]: { t: 'Chamar no WhatsApp', d: 'zap', u: 'https://wa.me/5592900000000', viram: 31, tocaram: 6 } };

  const abre = async (q, w, tema, ordem, classe = 'svanel', vencido = false) => {
    const c = await br.newContext({ viewport: { width: w, height: w === 360 ? 740 : 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', permissions: ['camera'] }); await c.addCookies([q.ck]);
    await c.addInitScript((t) => { for (const [k, v] of Object.entries({ 'unirad-tema': t, 'unirad-install-x': '1', 'unirad-push-ask': String(Date.now()) })) localStorage.setItem(k, v); }, tema);
    await c.route(/\/app\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: app })); await c.route(/\/styles\.css/, (r) => r.fulfill({ contentType: 'text/css', body: css }));
    await c.route(/\/api\/stories(\?.*)?$/, async (r) => { if (r.request().method() !== 'GET') return r.continue(); const o = await r.fetch(), j = await o.json(); for (const g of [j.mine, ...j.groups]) for (const s of g.stories) if (venda[s.id] && !vencido) s.venda = venda[s.id];
      /* ordem nova: dentro do mesmo grupo e do mesmo "não visto", quem tem plano primeiro */ if (ordem) j.groups.sort((a, b) => (a.seen - b.seen) || (!!b.verde - !!a.verde)); await r.fulfill({ json: j }); });
    const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', (e) => console.log('ERRO', e.message)); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('.stitem') && !document.querySelector('.splash')); await sleep(700);
    await p.evaluate((c) => document.documentElement.classList.add(c), classe);
    await p.evaluate(() => { const e = document.createElement('div'); e.textContent = 'PRÉVIA'; e.style.cssText = 'position:fixed;left:0;bottom:0;z-index:999;padding:2px 7px;font:700 10px sans-serif;background:#0b1f3a;color:#f5b301;border-radius:0 8px 0 0;pointer-events:none'; document.documentElement.appendChild(e); });
    p.foto = async (n) => { await sleep(450); await p.screenshot({ path: path.join(__dirname, `${n}-${w}-${tema}.png`) }); }; return p;
  };
  const editor = async (p) => { await p.click('[data-action=new-story]:visible'); await p.setInputFiles('#snFile', FOTO); await p.waitForSelector('#sed .sed-minha'); await sleep(500); await p.click('[data-action=sx-fig]'); await p.waitForSelector('.svlin'); };
  const vejo = async (p, nome) => { await p.evaluate((n) => [...document.querySelectorAll('.stitem [data-action=st-open]')].find((e) => (e.getAttribute('aria-label') || '').includes(n)).click(), nome); await p.waitForSelector('#stv'); };
  const lista = []; for (const w of [360, 390]) for (const t of ['claro', 'escuro']) lista.push([w, t]);
  /* primeiro a fileira, com todos ainda "não vistos" */
  await Promise.all(lista.map(async ([w, t]) => { for (const [o, n, c] of [[0, '09-fileira-hoje', 'x'], [1, '10a-fileira-anel', 'svanel'], [1, '10b-fileira-texto', 'svtexto']]) { const p = await abre(beto, w, t, o, c); await p.foto(n); await p.context().close(); } }));
  for (const [w, t] of lista) await Promise.all([
    (async () => { const p = await abre(rui, w, t); await editor(p); await p.foto('01-editor-sem-plano'); await p.context().close(); })(),
    (async () => { const p = await abre(lia, w, t); await editor(p); await p.foto('02-editor-com-plano'); await p.click('[data-action=sv-abre]'); await p.foto('03-escolher-curso'); await p.click('[data-action=sv-t][data-v="Chamar no WhatsApp"]'); await p.foto('04-escolher-whatsapp'); await p.click('[data-action=sv-ok]'); await p.foto('05-editor-pronto'); await p.click('.sed-anon'); await p.foto('05b-editor-anonimo'); await p.context().close(); })(),
    (async () => { const p = await abre(beto, w, t); await vejo(p, 'Lia'); if (!(await p.$('.stad-vid'))) { await p.touchscreen.tap(30, 300); } await p.waitForFunction(() => { const v = document.querySelector('.stad-vid video'); return v && v.currentTime > 1; }); await p.foto('06-visto-video'); await p.click('.svbot'); await p.waitForSelector('.stlinku'); await p.foto('07-confirmacao'); await p.goBack(); await sleep(500); await p.waitForSelector('#stv'); await p.touchscreen.tap(w - 20, 300); await p.waitForFunction(() => document.querySelector('#stv') && !document.querySelector('.stad-vid')); await p.foto('08-visto-foto'); await p.context().close(); })(),
    (async () => { const p = await abre(lia, w, t); await p.click('.stitem [data-action=st-open]'); await p.waitForSelector('#stv'); if (!(await p.$('.stad-vid'))) { await p.touchscreen.tap(30, 300); await sleep(300); } await p.click('[data-action=st-views]'); await p.waitForSelector('.svnum'); await sleep(500); await p.foto('11-dono-numeros'); await p.context().close(); })(),
    (async () => { const p = await abre(beto, w, t); await vejo(p, 'Duda'); await p.foto('12-status-normal'); await p.context().close(); const v = await abre(beto, w, t, 0, 'x', true); await vejo(v, 'Lia'); await v.foto('13-status-plano-vencido'); await v.context().close(); })(),
    (async () => { const p = await abre(beto, w, t); const cu = async () => { await p.click('[data-action="cu-vitrine"]:visible'); await p.waitForSelector('.cucard'); await p.waitForFunction(() => [...document.querySelectorAll('.cucard img')].every((i) => i.complete)); }; await cu(); await p.foto('14-cursos-cartao-grande'); await p.click('.cucard.dest'); await p.waitForSelector('.cudt'); await p.foto('16-curso-aberto'); await p.goto(B + '/'); await p.waitForFunction(() => document.querySelector('.stitem') && !document.querySelector('.splash')); await p.evaluate(() => { window.SVCOMP = 1; }); await cu(); await p.foto('15-cursos-cartao-compacto'); await p.context().close(); })(),
  ]);
  await br.close(); console.log('pronto');
})().catch((e) => { console.error(e.message); process.exit(1); });
