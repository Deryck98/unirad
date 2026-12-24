/* PRÉVIA do novo layout do chat. NÃO faz parte do app: o capturar.cjs soma este arquivo ao app.js só na hora da captura.
   Só muda a apresentação no celular (abaixo de 1024 px). Nenhum pedido novo ao servidor. Nenhum atributo on...=. */
(() => {
  const cel = () => !wide();
  const antigo = { linhas: chatRowsHtml, lista: modalInbox, msgs: chatMsgsHtml, chat: modalChat, campo: chatComposerHtml, cresce: chatGrow, depois: chatAfterRender, pollFull };
  const svg = (d, s = 22, cls = '') => `<svg class="${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CLIPE = '<path d="M21 11.5l-8.8 8.8a5.6 5.6 0 0 1-8-8L13 3.5a3.8 3.8 0 0 1 5.4 5.4l-8.8 8.8a1.9 1.9 0 0 1-2.7-2.7l8.1-8.1"/>';
  const NUVEM = '<path d="M3 3l18 18"/><path d="M8.5 8.6A6 6 0 0 0 7 19h10.5"/><path d="M20.4 17.3A4 4 0 0 0 18 10h-1.2A7 7 0 0 0 11 5"/>';
  const SINO = '<path d="M3 3l18 18"/><path d="M18 13V9a6 6 0 0 0-9.6-4.8"/><path d="M6 9v5l-2 3h13"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>';
  const ALERTA = '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.5h.01"/>';

  /* ---------- textos ---------- */
  const visto = (p) => (!p ? '' : p.on ? 'online' : `visto por último há ${p.min !== undefined ? `${Math.max(5, p.min)} min` : `${p.h} h`}`);
  const horaLista = (t) => {
    const d = new Date(t), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000);
    return dias <= 0 ? hm(t) : dias === 1 ? 'Ontem' : dias < 7 ? d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  };
  const faixaRede = () => (navigator.onLine ? '' : `<div class="choff" role="status">${svg(NUVEM, 16)}<span>Sem internet. O que você enviar sai quando ela voltar.</span></div>`);

  /* ---------- lista de conversas ---------- */
  const esqLista = () => `<div class="cheskl" role="status" aria-label="Carregando">${[62, 44, 70, 52, 58, 40, 66].map((w) => `<div><i></i><span><b style="width:${w - 14}%"></b><b style="width:${w + 22}%"></b></span></div>`).join('')}</div>`;
  chatRowsHtml = function () {
    const c = chatState();
    if (!cel() || atuOn()) return antigo.linhas();
    if (!c.list) return esqLista();
    if (!c.list.length) return `<div class="chvazio"><span class="chvic">${ic('send', 34)}</span><b>Comece uma conversa</b><p>Mande um oi para um colega: pode ser uma dúvida, uma vaga ou só para trocar ideia.</p><button class="btn gold" data-action="chat-new">Nova conversa</button></div>`;
    const peds = c.list.filter((x) => x.pedido === 'recebido'), normais = c.list.filter((x) => x.pedido !== 'recebido'), nl = normais.filter((x) => x.unread);
    const aba = c.aba === 'pedidos' || c.aba === 'naolidas' ? c.aba : 'conversas', lista = aba === 'pedidos' ? peds : aba === 'naolidas' ? nl : normais;
    const chip = (k, nome, n) => `<button type="button" role="tab" class="${aba === k ? 'on' : ''}" aria-selected="${aba === k}" data-action="chat-aba" data-k="${k}"><span>${nome}${n ? ` <i>${n}</i>` : ''}</span></button>`;
    const filtros = `<div class="chfil" role="tablist">${chip('conversas', 'Todas')}${chip('naolidas', 'Não lidas', nl.length)}${chip('pedidos', 'Pedidos', peds.length)}</div>`;
    const itemPed = aba === 'conversas' && peds.length ? `<button class="chrow chpedi" data-action="chat-aba" data-k="pedidos"><span class="chpic">${ic('msg', 24)}</span><span class="chtx"><b>Pedidos de mensagem</b><small>${peds.length === 1 ? `${esc(peds[0].other.name)} quer conversar` : `${peds.length} pessoas querem conversar`}</small></span><span class="chmeta"><i class="chdot">${peds.length}</i></span></button>` : '';
    const nota = aba === 'pedidos' && peds.length ? '<p class="chfnota">De quem você não segue e que não segue você. A pessoa só sabe que você viu depois que você aceitar.</p>' : '';
    const vazia = { conversas: 'Nenhuma conversa por aqui ainda.', naolidas: 'Tudo lido por aqui 👌', pedidos: 'Nenhum pedido de mensagem.' }[aba];
    const linha = (x) => {
      const l = x.last, meu = l && l.mine;
      /* ✓ ou ✓✓ só quando o servidor disser se foi lida (campo "visto", que ainda não existe); até lá, "Você:" */
      const quem = !meu || l.deleted ? '' : l.visto === undefined ? 'Você: ' : `<span class="chltk${l.visto ? ' lida' : ''}">${TK(l.visto ? '<polyline points="1.5 12.5 6.5 17.5 15 7"/><polyline points="10 15 12.5 17.5 21.5 7"/>' : '<polyline points="4 12.5 9.5 18 20 6.5"/>')}</span>`;
      const tx = x.blocked ? 'Você bloqueou esta pessoa' : !l ? '' : l.deleted ? (meu ? 'Você apagou uma mensagem' : 'Mensagem apagada') : quem + (l.fig ? 'Figurinha' : qdDoTexto(l.text) ? '⚔️ Desafio no Que exame é esse?' : esc(x.pedido === 'recebido' ? String(l.text || '').replace(/https?:\/\/\S+/gi, '🔒 link') : l.text));
      return `<button class="chrow ${x.unread ? 'unr' : ''}" data-action="chat-open" data-id="${x.id}" data-uid="${x.other.id}">${presAv(chatAv(x.other, ''), x.other.presence)}<span class="chtx"><b><span>${esc(x.other.name)}</span>${chatBadge(x.other)}</b><small>${tx}</small></span><span class="chmeta"><time>${horaLista(x.t)}</time><span class="chsin">${x.muted ? svg(SINO, 15) : ''}${x.unread ? `<i class="chdot">${x.unread > 99 ? '99+' : x.unread}</i>` : ''}</span></span></button>`;
    };
    return filtros + itemPed + nota + (lista.map(linha).join('') || `<p class="chfnada">${vazia}</p>`);
  };
  modalInbox = function () {
    const h = antigo.lista(); if (!cel()) return h;
    return h.replace('<div class="chbody" id="chlist">', `${faixaRede()}<div class="chbody" id="chlist">`);
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-action=chat-aba]'); if (!b || !cel()) return;
    e.stopPropagation(); chatState().aba = b.dataset.k; const l = document.getElementById('chlist'); if (l) { l.innerHTML = chatRowsHtml(); l.scrollTop = 0; }
  }, true);

  /* ---------- mensagens ---------- */
  const esqMsgs = () => `<div class="cheskm" role="status" aria-label="Carregando">${[['ot', 58], ['ot', 40], ['me', 52], ['ot', 66], ['me', 34], ['me', 60], ['ot', 46]].map(([l, w]) => `<i class="${l}" style="width:${w}%"></i>`).join('')}</div>`;
  const EMOJI = /^(?:\p{RI}\p{RI}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/u;
  const contaEmoji = (t) => { let s = String(t || '').replace(/\s+/g, ''), n = 0, m; while (s && (m = s.match(EMOJI))) { s = s.slice(m[0].length); n++; } return s ? 0 : n; };
  chatMsgsHtml = function () {
    if (!cel()) return antigo.msgs();
    const t = ui.chat.cur;
    if (!t.msgs) return esqMsgs();
    if (!t.msgs.length) return `<div class="chola">${chatAv(t.other, '')}<b>${esc(t.other.name)}</b><p>${t.other.official ? 'Fale direto com a equipe do UniRad.' : `Vocês ainda não conversaram. Diga olá para ${esc(fname(t.other.name))} 👋`}</p></div>`;
    const cx = document.createElement('template'); cx.innerHTML = antigo.msgs(); const raiz = cx.content, porId = new Map(t.msgs.map((m) => [m.id, m]));
    /* conversa é sempre entre duas pessoas: a foto já está no topo, então sai do lado de cada balão */
    raiz.querySelectorAll('.brow').forEach((b) => b.replaceWith(b.lastElementChild));
    let lado = '';
    for (const el of [...raiz.children]) {
      if (el.matches('.rx')) continue;
      if (!el.matches('.bub,.bfig,.stre')) { lado = ''; continue; }
      const l = el.classList.contains('me') ? 'me' : 'ot', ini = l !== lado; lado = l;
      el.classList.toggle('cauda', ini && el.matches('.bub:not(.del)')); el.classList.add(ini ? 'ini' : 'seq');
      const m = porId.get(el.dataset.mid || el.dataset.id); if (!m) continue;
      const hora = el.querySelector('small.bh'), bt = el.querySelector(':scope > .bt');
      if (m.falhou) { const f = el.querySelector('.tkfail'); if (f) f.outerHTML = `<span class="tkw">${svg(ALERTA, 14, 'tk')}</span>`; el.insertAdjacentHTML('afterend', `<button type="button" class="chfalha" data-action="chat-retry" data-id="${m.id}">${svg(ALERTA, 16)} Não enviada. Toque para reenviar</button>`); }
      const n = bt && !m.reply && !m.image && !m.falhou ? contaEmoji(m.text) : 0;
      if (n && n < 4) { el.classList.add('emo', 'emo' + n); el.classList.remove('cauda', 'tx'); }
      /* espaço invisível do tamanho exato da hora: o texto nunca passa por baixo dela e a hora só desce quando não cabe */
      else if (bt && hora) { el.classList.add('hr'); bt.insertAdjacentHTML('beforeend', `<span class="chesp" aria-hidden="true">${hora.innerHTML}</span>`); }
      /* foto: o lugar já nasce do tamanho certo (as medidas vêm no nome do arquivo), então nada pula quando ela carrega */
      const im = el.querySelector(':scope > .bimg');
      if (im) { const d = String(m.image).match(/_(\d+)x(\d+)\./); im.style.aspectRatio = d ? String(Math.min(1.8, Math.max(0.75, d[1] / d[2]))) : '4 / 3'; }
    }
    return cx.innerHTML;
  };

  /* ---------- conversa: cabeçalho e barra de digitar ---------- */
  const arrumaTopo = () => { const p = document.getElementById('chpres'), t = ui.chat && ui.chat.cur; if (p && t && cel()) p.textContent = visto(t.other.presence); };
  pollFull = async function (...a) { const r = await antigo.pollFull(...a); arrumaTopo(); return r; };
  modalChat = function () {
    const h = antigo.chat(); if (!cel()) return h;
    const t = chatState().cur;
    return h.replace(/(<small id="chpres"[^>]*>)[^<]*/, (_, a) => a + visto(t.other.presence)).replace('<div class="chbody chmsgs"', `${faixaRede()}<div class="chbody chmsgs"`);
  };
  chatComposerHtml = function () {
    const c = chatState(), t = c.cur;
    if (!cel() || (t.msgs && (t.pedido === 'recebido' || !t.canSend))) return antigo.campo();
    const so = c.editing || t.soTexto, cita = c.editing ? ['Editando mensagem', '', 'chat-edit-cancel', 'Cancelar edição'] : c.reply ? [c.reply.mine ? 'Você' : fname(t.other.name), c.reply.text, 'chat-reply-cancel', 'Cancelar resposta'] : null;
    return `${c.figOpen && !c.editing ? figTray('chat') : ''}${t.soTexto && !c.editing ? `<div class="chnota">${ic('lock', 15)}<span>${esc(fname(t.other.name))} e você não se seguem: a primeira mensagem chega como pedido, só com texto.</span></div>` : ''}<div class="chcomp"><div class="chcaixa">${cita ? `<div class="chcita"><span><b>${esc(cita[0])}</b>${cita[1] ? `<em>${esc(cita[1])}</em>` : ''}</span><button type="button" class="ghost" data-action="${cita[2]}" aria-label="${cita[3]}">${ic('x', 18)}</button></div>` : ''}<div class="chlin">${so ? '' : `<button type="button" class="chatt" data-action="chat-fig" aria-label="Figurinhas" aria-expanded="${!!c.figOpen}">${ic('smile', 24)}</button>`}<textarea id="chin" rows="1" maxlength="1000" placeholder="Mensagem" aria-label="Mensagem"></textarea>${so ? '' : `<button type="button" class="chatt" data-action="chat-attach" aria-label="Escolher foto da galeria">${svg(CLIPE, 22)}</button><button type="button" class="chatt chcam" data-chcam="1" aria-label="Tirar foto">${ic('camera', 23)}</button><input type="file" id="chfile" accept="image/*" hidden>`}</div></div><button type="button" class="chsend" data-action="chat-send" aria-label="${c.editing ? 'Salvar edição' : 'Enviar'}">${ic(c.editing ? 'check' : 'send', 22)}</button></div>`;
  };
  /* clipe abre a galeria; câmera abre a câmera. É o mesmo envio de foto que já existe. */
  document.addEventListener('click', (e) => {
    const f = document.getElementById('chfile'); if (!f || !e.target.closest) return;
    if (e.target.closest('[data-chcam]')) { f.setAttribute('capture', 'environment'); f.click(); } else if (e.target.closest('[data-action=chat-attach]')) f.removeAttribute('capture');
  }, true);
  const noFim = (b) => b && b.scrollHeight - b.scrollTop - b.clientHeight < 90;
  /* cresce até 5 linhas sem esconder a última mensagem */
  chatGrow = function (inp) {
    if (!cel()) return antigo.cresce(inp);
    const b = document.getElementById('chmsgs'), fim = noFim(b);
    inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 136) + 'px'; inp.style.overflowY = inp.scrollHeight > 136 ? 'auto' : 'hidden';
    if (fim) b.scrollTop = b.scrollHeight;
  };
  /* iPhone: quando o teclado abre, a tela da conversa passa a ocupar só a parte visível; o topo e a barra ficam sempre à vista */
  let abertoAntes = false;
  const encaixa = () => {
    const el = document.querySelector('.chatfs.chat'), v = window.visualViewport; if (!el || !v || !cel()) return;
    const aberto = window.innerHeight - v.height > 80 && Math.abs(v.scale - 1) < 0.02, b = document.getElementById('chmsgs'), fim = noFim(b) || aberto !== abertoAntes;
    el.classList.toggle('teclado', aberto); el.style.height = aberto ? v.height + 'px' : ''; el.style.transform = aberto ? `translateY(${v.offsetTop}px)` : ''; abertoAntes = aberto;
    if (fim && b) b.scrollTop = b.scrollHeight;
  };
  if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, encaixa);
  /* quem estava no fim da conversa continua no fim quando a área encolhe (teclado do Android, campo crescendo, aviso de sem internet) */
  let altAntes = 0, vendo = null;
  const olho = new ResizeObserver(() => { const b = vendo; if (!b || !b.isConnected) return; const fim = b.scrollHeight - b.scrollTop - altAntes < 90; altAntes = b.clientHeight; if (fim) b.scrollTop = b.scrollHeight; });
  const vigia = () => { const b = document.getElementById('chmsgs'); if (!b || !cel() || b === vendo) return; olho.disconnect(); vendo = b; altAntes = b.clientHeight; olho.observe(b); };
  chatAfterRender = function () { antigo.depois(); vigia(); const v = window.visualViewport; if (v && window.innerHeight - v.height > 80) encaixa(); };
  for (const ev of ['online', 'offline']) window.addEventListener(ev, () => {
    if (!cel()) return; document.querySelectorAll('.choff').forEach((x) => x.remove());
    const b = document.querySelector('.chatfs > .chbody'); if (b && !navigator.onLine) { const fim = noFim(b); b.insertAdjacentHTML('beforebegin', faixaRede()); if (fim) b.scrollTop = b.scrollHeight; }
  });
})();
