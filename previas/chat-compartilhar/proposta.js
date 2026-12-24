/* PRÉVIA: compartilhar publicação no chat. NÃO faz parte do app: o capturar.cjs soma este arquivo ao app.js só na captura,
   depois da prévia do layout do chat (../chat-layout/proposta.js). Só celular. Nenhum pedido novo ao servidor: usa os que já existem. */
(() => {
  const cel = () => !wide(), MAX = 5;
  const antes = { abre: openShareTo, janela: modalShareTo, msgs: chatMsgsHtml, post: modalPview, depois: chatAfterRender };
  const svg = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PONTOS = '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>', CERTO = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
  const el$ = (id) => document.getElementById(id);
  const doPost = () => cel() && ui.shareTo && ui.shareTo.kind === 'post';

  /* ---------- janela de compartilhar ---------- */
  /* quem aparece: conversas recentes (sem pedidos, bloqueios nem conta oficial) e depois quem eu sigo ou me segue */
  async function contatos() {
    const c = chatState(), l = c.list || (c.list = (await Store.chats()).chats);
    const out = new Map(), fora = new Set([ui.user.id, 'unirad']);
    for (const x of l) if (x.blocked || x.pedido) fora.add(x.other.id);
    for (const x of l) if (x.other && !x.other.official && !fora.has(x.other.id)) out.set(x.other.id, { ...x.other, cid: x.id });
    const f = await Store.requests();
    for (const u of [...(f.following || []), ...(f.followers || [])]) if (!fora.has(u.id) && !out.has(u.id)) out.set(u.id, u);
    return [...out.values()];
  }
  openShareTo = async function (o) {
    if (!cel() || o.kind !== 'post') return antes.abre(o);
    const p = findPost((x) => x.id === o.id); if (p) ui.sharePost = p;
    if (p && !p.pub && !p.mine && !p.official && !isAnon(p.author)) return toast('Este perfil é privado: a publicação não pode ser enviada.');
    const sh = ui.shareTo = { ...o, people: null, q: '', sel: [], txt: '', ids: {} }; openOver('shareto');
    try { sh.people = await contatos(); } catch (e) { sh.people = []; toast(e.message); }
    if (ui.modal === 'shareto' && ui.shareTo === sh) { pintaGrade(); presAgenda(50); }
  };
  const grade = () => {
    const sh = ui.shareTo; if (!sh.people) return `<div class="shgr" role="status" aria-label="Carregando">${'<div class="shp esq"><i></i><b></b></div>'.repeat(9)}</div>`;
    if (!sh.people.length) return '<p class="shnada">Siga colegas para poder enviar publicações para eles.</p>';
    const q = normQ(sh.q), l = sh.people.filter((x) => !q || normQ(x.name).includes(q));
    if (!l.length) return '<p class="shnada">Ninguém com esse nome entre as suas conversas e quem você segue.</p>';
    return `<div class="shgr">${l.map((x) => {
      const on = sh.sel.includes(x.id), pr = x.presence || presDe(x.id), min = pr && !pr.on && pr.min !== undefined ? `<i class="shmin">há ${Math.max(5, pr.min)} min</i>` : '';
      return `<button type="button" class="shp${on ? ' on' : ''}" data-action="sh-marca" data-id="${x.id}" aria-pressed="${on}"><span class="shft"${x.presence ? '' : ` data-pres="${esc(x.id)}"`}>${avatar(x.name, x.avatar, '')}${pr && pr.on ? '<i class="prdot on" aria-hidden="true"></i>' : ''}${min}<i class="shok">${svg(CERTO, 15)}</i></span><b><span>${esc(x.name)}</span>${selo(x)}</b></button>`;
    }).join('')}</div>`;
  };
  const pe = () => {
    const sh = ui.shareTo, n = sh.sel.length, p = findPost((x) => x.id === sh.id);
    if (n) return `<div class="shenv"><textarea id="shTxt" rows="1" maxlength="1000" placeholder="Escreva uma mensagem…" aria-label="Mensagem (opcional)">${esc(sh.txt)}</textarea><button type="button" class="btn gold" data-action="sh-envia"${sh.busy ? ' disabled' : ''}>${rotulo()}</button></div>`;
    if (!p || (ui.stk || []).slice(-1)[0] === 'chat') return '';
    const at = (act, ico, t, x = '') => `<button type="button" class="shat" data-action="${act}"${x}><span>${ico}</span>${t}</button>`;
    return `<div class="shats">${at('post-to-status', ic('plus', 24), 'Adicionar<br>ao status')}${p.pub ? at('copy-link', ic('link', 23), 'Copiar<br>link', ` data-url="${esc(`${SITE}/s/${p.id}`)}"`) + at('sh-mais', svg(PONTOS, 25), 'Mais') : ''}</div>`;
  };
  const rotulo = () => (ui.shareTo.busy ? 'Enviando…' : ui.shareTo.sel.length > 1 ? `Enviar separadamente (${ui.shareTo.sel.length})` : 'Enviar');
  const pintaGrade = () => { const g = el$('shgrade'); if (g) g.innerHTML = grade(); };
  const pintaPe = () => { const f = el$('shpe'); if (f) { f.innerHTML = pe(); f.hidden = !f.innerHTML; cresce(el$('shTxt')); } };
  const cresce = (t) => { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 92) + 'px'; };
  modalShareTo = function () {
    if (!doPost()) return antes.janela();
    const de = (ui.stk || [])[(ui.stk || []).length - 1], fundo = de === 'chat' && ui.chat && ui.chat.cur ? modalChat() : de === 'pview' && ui.pview ? modalPview(true) : '', p = pe();
    return `${fundo}<div class="overlay shov" data-action="close-modal"><div class="sheet shsheet" role="dialog" aria-label="Compartilhar publicação" data-stop="1" id="shsheet"><div class="grab" id="grab"><i></i></div>
      <label class="shbusca">${ic('search', 19)}<input id="shBusca" type="search" placeholder="Pesquisar" aria-label="Pesquisar contatos" autocomplete="off" enterkeyhint="search" value="${esc(ui.shareTo.q)}"></label>
      <div class="shgrade" id="shgrade">${grade()}</div><div class="shpe" id="shpe"${p ? '' : ' hidden'}>${p}</div></div></div>`;
  };
  async function envia() {
    const sh = ui.shareTo; if (sh.busy || !sh.sel.length) return;
    sh.busy = true; pintaPe(); const falhou = [], ok = []; let erro = '';
    for (const id of sh.sel) {
      const x = sh.people.find((y) => y.id === id);
      try {
        /* o cartão leva só o número da publicação; o texto vai na mesma mensagem (uma gravação só) */
        const cid = x.cid || (await Store.chatWith(id)).id; x.cid = cid;
        await Store.chatSend(cid, { id: (sh.ids[id] = sh.ids[id] || newId()), kind: 'post', ref: sh.id, text: sh.txt.trim() }, 15000); ok.push(x);
      } catch (e) { falhou.push(x); erro = e.message; }
    }
    sh.busy = false; if (ok.length) chatState().list = null;
    if (falhou.length) { sh.sel = falhou.map((x) => x.id); pintaGrade(); pintaPe(); return toast(ok.length ? `Enviado para ${ok.length}. Não foi para ${falhou.map((x) => fname(x.name)).join(', ')}: ${erro}` : erro); }
    ui.stk = (ui.stk || []).filter((x) => x !== 'sharepost'); closeModal(); toast(ok.length === 1 ? `Enviado para ${fname(ok[0].name)}` : `Enviado para ${ok.length} pessoas`, 0, 2200, true);
  }

  /* ---------- cartão na conversa ---------- */
  const indisp = () => `<div class="shcard fora">${ic('eyeoff', 24)}<b>Publicação indisponível</b></div>`;
  const cartao = (m) => {
    const p = m.post; if (p.gone) return indisp();
    const anon = isAnon(p.author), d = p.image && keyWH(p.image), ar = d ? Math.min(1.25, Math.max(0.8, d[0] / d[1])) : 1;
    /* selo e foto do autor: só se o servidor mandar (campo "autor", que ainda não existe). Anônimo nunca tem nenhum dos dois. */
    const a = !anon && p.autor, cab = `<span class="shcab">${anon ? `<i class="shan">${ic('user', 15)}</i>` : a ? avatar(p.author, a.avatar, '') : ''}<b>${anon ? 'Publicação anônima' : esc(p.author)}</b>${p.official ? obadgeS() : a ? selo(a) : ''}</span>`;
    const tx = p.text || (p.poll ? 'Enquete' : 'Publicação');
    return `<button type="button" class="shcard${p.image ? '' : ' txt'}" data-action="chat-post" data-id="${m.id}" aria-label="Abrir ${anon ? 'publicação anônima' : 'publicação de ' + esc(p.author)}"${p.image ? ` style="aspect-ratio:${ar.toFixed(3)}"` : ''}>${p.image ? `<img src="${thumbUrl(p.image)}" alt="" loading="lazy" decoding="async">` : `<span class="shtx">${esc(tx.slice(0, 180))}</span>`}${cab}</button>`;
  };
  chatMsgsHtml = function () {
    const h = antes.msgs(), t = ui.chat.cur; if (!cel() || !t.msgs) return h;
    const cx = document.createElement('template'); cx.innerHTML = h; const porId = new Map(t.msgs.map((m) => [m.id, m]));
    for (const b of [...cx.content.querySelectorAll('.bub[data-mid]')]) {
      const m = porId.get(b.dataset.mid); if (!m || !m.post) continue;
      const lado = m.mine ? 'me' : 'ot', hora = b.querySelector('.bh').outerHTML, txt = m.text && !m.oculto ? b.querySelector(':scope > .bt') : null, w = document.createElement('div');
      w.className = `brow shlin ${lado} ${b.classList.contains('ini') ? 'ini' : 'seq'}`;
      w.innerHTML = `<div class="bub shb hr ${lado}${m.pending ? ' pend' : ''}" ${txt ? '' : `data-mid="${m.id}"`} data-action="${m.falhou ? 'chat-retry' : 'chat-bub'}" data-id="${m.id}" role="button" tabindex="0">${cartao(m)}${txt ? '' : hora}</div>${m.post.gone || m.pending || m.falhou ? '' : `<button type="button" class="shfw" data-action="sh-fwd" data-id="${m.post.id}" aria-label="Enviar para outra pessoa">${ic('send', 19)}</button>`}`;
      b.before(w);
      if (txt) { b.className = `bub ${lado} hr seq shmsg`; b.innerHTML = txt.outerHTML + hora; const e = b.querySelector('.chesp'), n = b.querySelector('.bt'); if (!e && n) n.insertAdjacentHTML('beforeend', `<span class="chesp" aria-hidden="true">${b.querySelector('.bh').innerHTML}</span>`); } else b.remove();
    }
    return cx.innerHTML;
  };

  /* ---------- publicação aberta pelo chat: responder ou reagir na conversa ---------- */
  const doChat = () => { const v = ui.pvChat, t = ui.chat && ui.chat.cur; return cel() && v && ui.pview && ui.pview.id === v.post && t && t.id === v.cid && t.canSend && (ui.stk || []).includes('chat') ? { v, t, m: (t.msgs || []).find((x) => x.id === v.mid) } : null; };
  const barra = ({ t, m }) => `<div class="shresp" id="shresp"><textarea id="shRes" rows="1" maxlength="1000" placeholder="Responder a ${esc(fname(t.other.name))}…" aria-label="Responder a ${esc(t.other.name)} na conversa"></textarea><span class="shrxs">${['❤️', '😂', '😮'].map((e) => `<button type="button" class="${m.myReaction === e ? 'on' : ''}" data-action="sh-rx" data-e="${e}" aria-label="Reagir ${e}">${emo(e)}</button>`).join('')}<button type="button" data-action="sh-rxmais" aria-label="Mais reações">${ic('plus', 22)}</button></span><button type="button" class="chsend" data-action="sh-resp" aria-label="Enviar resposta">${ic('send', 21)}</button></div>`;
  modalPview = function (under) {
    const h = antes.post(under), x = !under && doChat(), p = ui.pview && ui.pview.post;
    return x && x.m && p && !ui.pview.err ? h.replace(commentForm(p), () => barra(x)) : h;
  };
  const pintaBarra = () => { const b = el$('shresp'), x = doChat(); if (b && x) b.outerHTML = barra(x); };
  async function responde() {
    const x = doChat(), i = el$('shRes'), text = i && i.value.trim(); if (!x || !text) return;
    const { t, m } = x, n = { id: newId(), mine: true, text, t: Date.now(), edited: false, deleted: false, reactions: [], reply: { id: m.id, mine: m.mine, text: m.text || '📰 Publicação' } };
    i.value = ''; i.blur(); pintaBarra(); t.msgs.push(n); t.unl = null; ui.chVolta = null;
    await chatEnvia(t, n, { text, replyTo: m.id }); toast(n.falhou ? 'Sem internet: a resposta sai quando ela voltar.' : `Resposta enviada para ${fname(t.other.name)}`, 0, 2200, !n.falhou);
  }

  /* ---------- toques ---------- */
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-action]'); if (!b || !cel()) return; const a = b.dataset.action, sh = ui.shareTo;
    if (a === 'chat-post') { const t = ui.chat.cur, m = t.msgs.find((x) => x.id === b.dataset.id), c = el$('chmsgs'); ui.pvChat = { cid: t.id, mid: m.id, post: m.post.id }; ui.chVolta = c ? { cid: t.id, y: c.scrollTop } : null; return; }
    if (a === 'open-comments' && ui.modal === 'pview' && el$('shresp')) { e.stopPropagation(); ui.pvChat = null; render(); const i = el$('cin'); if (i) i.focus(); return; }
    if (a === 'cm-fwd') { const c = chatState(), m = c.cur && c.menu && c.cur.msgs.find((x) => x.id === c.menu.id); if (!m || !m.post || m.post.gone) return; e.stopPropagation(); ui.modal = 'chat'; if (ui.stk) ui.stk.pop(); guarda(); return openShareTo({ kind: 'post', id: m.post.id }); }
    if (!a.startsWith('sh-')) return; e.stopPropagation(); e.preventDefault();
    if (a === 'sh-fwd') { guarda(); return openShareTo({ kind: 'post', id: b.dataset.id }); }
    if (a === 'sh-marca') {
      const id = b.dataset.id, i = sh.sel.indexOf(id), n0 = sh.sel.length;
      if (i >= 0) sh.sel.splice(i, 1); else if (n0 >= MAX) return toast(`Dá para enviar para até ${MAX} pessoas por vez.`); else sh.sel.push(id);
      b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', String(i < 0));
      if (!n0 !== !sh.sel.length) { pintaPe(); if (i < 0) b.scrollIntoView({ block: 'nearest' }); } else { const g = document.querySelector('[data-action=sh-envia]'); if (g) g.textContent = rotulo(); }
      return;
    }
    if (a === 'sh-envia') return envia();
    if (a === 'sh-mais') { const p = findPost((x) => x.id === sh.id); if (!navigator.share) { closeModal(); return openShareOut(p.id); } try { await navigator.share({ title: 'UniRad', url: `${SITE}/s/${p.id}` }); } catch { /* cancelado */ } return; }
    if (a === 'sh-resp') return responde();
    if (a === 'sh-rxmais') { document.querySelector('.pvpage').insertAdjacentHTML('beforeend', `<div class="shemo" id="shemo"><button type="button" class="ghost" data-action="sh-rxfecha" aria-label="Fechar">${ic('x', 20)}</button>${emojiPickerHtml('sh-rx')}</div>`); el$('emscroll').dataset.a = 'sh-rx'; return; }
    if (a === 'sh-rxfecha') { const x = el$('shemo'); if (x) x.remove(); return; }
    if (a === 'sh-rx') { const x = doChat(), q = el$('shemo'); if (q) q.remove(); if (!x || !x.m) return; const tira = x.m.myReaction === b.dataset.e; const r = reactNow(x.t.id, x.m, b.dataset.e); pintaBarra(); await r; pintaBarra(); return toast(tira ? 'Reação retirada' : `Reação enviada para ${fname(x.t.other.name)}`, 0, 1800, true); }
  }, true);
  document.addEventListener('input', (e) => {
    const t = e.target; if (t.id === 'shBusca' && doPost()) { ui.shareTo.q = t.value; pintaGrade(); el$('shgrade').scrollTop = 0; presAgenda(400); }
    else if (t.id === 'shTxt' && doPost()) { ui.shareTo.txt = t.value; cresce(t); } else if (t.id === 'shRes') cresce(t);
  });
  /* voltar para a conversa no mesmo ponto em que ela estava */
  const guarda = () => { const c = el$('chmsgs'), t = ui.chat && ui.chat.cur; ui.chVolta = c && t ? { cid: t.id, y: c.scrollTop } : null; };
  chatAfterRender = function () {
    antes.depois(); const v = ui.chVolta, c = el$('chmsgs');
    if (v && c && ui.chat.cur && ui.chat.cur.id === v.cid && cel()) { c.scrollTop = v.y; if (ui.modal === 'chat') { ui.chVolta = null; chatFabSync(); } }
    if (ui.modal === 'shareto' && doPost()) { bindSheetDrag('shsheet', 'shgrade'); encaixa(); }
  };
  /* teclado: a janela ocupa só a parte visível da tela (iPhone); no Android a tela já encolhe sozinha */
  const encaixa = () => {
    const v = window.visualViewport; if (!v || !cel()) return; const kb = window.innerHeight - v.height > 80 && Math.abs(v.scale - 1) < 0.02;
    for (const o of document.querySelectorAll('.shov,.pvov')) { if (o.matches('.pvov') && !el$('shresp')) continue; o.style.height = kb ? v.height + 'px' : ''; o.style.bottom = kb ? 'auto' : ''; o.style.transform = kb ? `translateY(${v.offsetTop}px)` : ''; o.classList.toggle('teclado', kb); }
  };
  if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, encaixa);
  document.addEventListener('focusin', (e) => { const s = e.target.closest && e.target.closest('.shsheet'); if (s && e.target.matches('input,textarea')) s.classList.add('alta'); });
  document.addEventListener('focusout', (e) => { const s = e.target.closest && e.target.closest('.shsheet'); if (s) setTimeout(() => { if (!s.contains(document.activeElement) || !document.activeElement.matches('input,textarea')) s.classList.remove('alta'); }, 120); });
})();
