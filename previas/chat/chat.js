/* Prévia do chat do UniRad (estático, só para captura). Uso: chat.html?t=lista&tema=escuro. Nomes inventados. */
(function () {
  const P = new URLSearchParams(location.search), T = P.get('t') || 'lista';
  document.documentElement.dataset.theme = P.get('tema') === 'escuro' ? 'dark' : 'light';
  const I = {
    back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    dots: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
    search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    cam: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    emo: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1.8 2 5.2 2 7 0"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/></svg>',
    clip: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11l-8 8a5 5 0 01-7-7l8-8a3.5 3.5 0 015 5l-8 8a2 2 0 01-3-3l7-7"/></svg>',
    mic: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg>',
    send: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20l18-8L3 4l2 7 9 1-9 1z"/></svg>',
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>',
    pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
    down: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
    up: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>',
    x: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
    trash: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>'
  };
  const ck = (rd) => `<span class="ck${rd ? ' rd' : ''}">✓✓</span>`;
  const av = (ini, c, cls = '', on = false) => `<span class="av ${c} ${cls}">${ini}${on ? '<i class="on"></i>' : ''}</span>`;
  const hd = (ini, c, nome, sub, extra = '') => `<div class="hd"><span class="ib">${I.back}</span>${av(ini, c, 'sm', true)}<span class="nm"><b>${nome}</b><small>${sub}</small></span>${extra}<span class="ib">${I.dots}</span></div>`;
  const foot = (txt = 'Mensagem') => `<div class="foot"><span class="in">${I.emo}<span>${txt}</span>${I.clip}${I.cam}</span><span class="mic">${I.mic}</span></div>`;
  const me = (t, h, rd = true, cls = '') => `<div class="b me ${cls}">${t}<span class="h">${h} ${rd === null ? '<span class="ck">✓</span>' : ck(rd)}</span></div>`;
  const ot = (t, h, cls = '') => `<div class="b ot ${cls}">${t}<span class="h">${h}</span></div>`;
  const wave = (n, p) => `<span class="wave">${Array.from({ length: n }, (_, i) => `<i class="${i < p ? 'p' : ''}" style="height:${6 + Math.round(20 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)))}px"></i>`).join('')}</span>`;
  const conversaBase = () => `
    <div class="day">Ontem</div>
    ${ot('Oi! Você vai no plantão de sábado?', '21:40', 't')}
    ${me('Vou sim, das 7 às 19 😅', '21:42', true, 't')}
    <div class="day">Hoje</div>
    ${me('Vi a escala. Fico com a tarde então', '07:58', true, 't')}
    ${me('Me manda o protocolo de tórax depois?', '07:58', true)}
    <div class="unl">2 mensagens não lidas</div>
    ${ot('Bom dia! Mando sim, já já', '08:15', 't')}
    ${ot('Trocaram a sala 2 de horário, viu?', '08:16')}`;
  const S = {
    /* 1. lista de conversas */
    lista: () => `<div class="top"><h1>Mensagens</h1><span class="ib">${I.search}</span><span class="ib">${I.dots}</span></div>
      <div class="seg"><span class="chip on">Todas</span><span class="chip">Não lidas <b>3</b></span><span class="chip">Pedidos <b>2</b></span><span class="chip">Arquivadas</span></div>
      <div class="list">
        <div class="req"><span class="ic">✉️</span><b>Pedidos de mensagem<small>2 pessoas que você não segue</small></b><span class="badge">2</span></div>
        <div class="row unr">${av('CE', 'c1', '', true)}<span class="tx"><b>Clara Exemplo <span class="sel">✔</span></b><small>Trocaram a sala 2 de horário, viu?</small></span><span class="meta"><span>08:16</span><span class="badge">2</span></span></div>
        <div class="row">${av('RT', 'c2')}<span class="tx"><b>Rafael Teste <span class="pin">📌</span></b><small>✓✓ Fechado, obrigado!</small></span><span class="meta">07:30</span></div>
        <div class="row unr">${av('UR', 'c3')}<span class="tx"><b>UniRad <span class="sel">✔</span></b><small>⚔️ Desafio no Que exame é esse?</small></span><span class="meta"><span>Ontem</span><span class="badge">1</span></span></div>
        <div class="row">${av('MS', 'c4')}<span class="tx"><b>Marta Simulada <span class="mute">🔕</span></b><small>🎤 Mensagem de voz (0:24)</small></span><span class="meta">Ontem</span></div>
        <div class="row">${av('JE', 'c5', '', true)}<span class="tx"><b>Júlio Exemplo</b><small>digitando…</small></span><span class="meta">Seg</span></div>
        <div class="row">${av('LF', 'c6')}<span class="tx"><b>Lia Fictícia</b><small>📷 Foto</small></span><span class="meta">12/12</span></div>
        <div class="row">${av('BE', 'c2')}<span class="tx"><b>Bruno Exemplo</b><small>Rascunho: vou levar o dosímetro…</small></span><span class="meta">10/12</span></div>
      </div>`,
    /* 2. conversa com balões, hora, separador, ✓✓ e seta para o fim */
    conversa: () => `${hd('CE', 'c1', 'Clara Exemplo', 'online')}<div class="conv">${conversaBase()}<div class="typing"><i></i><i></i><i></i></div>
      <span class="fab">${I.down}<b>1</b></span></div>${foot()}`,
    /* 3. responder (deslizar) e citação */
    responder: () => `${hd('CE', 'c1', 'Clara Exemplo', 'online')}<div class="conv">
      <div class="day">Hoje</div>
      ${ot('Bom dia! Conseguiu ver a escala nova?', '08:02', 't')}
      ${ot('Trocaram a sala 2 de horário', '08:02')}
      ${me('<div class="q"><b>Clara Exemplo</b>Trocaram a sala 2 de horário</div>Sério? Para quando?', '08:20', true, 't gap')}
      ${ot('<div class="q"><b>Você</b>Sério? Para quando?</div>A partir de segunda 🙃', '08:21', 't gap')}
      ${ot('Deslize uma mensagem para o lado para responder ela', '08:21')}
      </div><div class="reply"><div class="q"><b>Respondendo a Clara Exemplo</b>A partir de segunda 🙃</div><span>${I.x}</span></div>${foot('Escreva a resposta')}`,
    /* 4. segurar: reações + menu */
    menu: () => `${hd('CE', 'c1', 'Clara Exemplo', 'online')}<div class="conv">${conversaBase()}</div>${foot()}
      <div class="dim"></div>
      <div class="pop" style="top:150px">
        <div class="emo"><i>⚡</i><i>❤️</i><i>😂</i><i>😮</i><i>🙏</i><i>👍</i><span class="plus">+</span></div>
        <div class="b me" style="align-self:flex-end">Me manda o protocolo de tórax depois?<span class="h">07:58 ${ck(true)}</span></div>
        <div class="menu"><div>Responder <span>↩️</span></div><div>Copiar <span>📋</span></div><div>Encaminhar <span>↪️</span></div><div>Fixar na conversa <span>📌</span></div><div>Editar <span>✏️</span></div><div>Apagar para mim <span>🗑️</span></div><div class="dg">Apagar para todos <span>🗑️</span></div></div>
      </div>`,
    /* 5. reações nos balões */
    reacoes: () => `${hd('RT', 'c2', 'Rafael Teste', 'visto por último hoje às 07:31')}<div class="conv">
      <div class="day">Hoje</div>
      ${ot('Passei na prova do conselho!! 🎉', '07:10', 't rxb')}<span class="rx" style="position:relative;bottom:auto;align-self:flex-start;margin:-18px 0 6px 14px">🎉 ❤️ 2</span>
      ${me('Parabéns!!! Merecido demais', '07:12', true, 't')}
      ${ot('Valeu! Agora é estudar para a pós', '07:20', 't')}
      ${me('Bora montar um grupo de estudo?', '07:25', true, 't rxb')}<span class="rx" style="position:relative;bottom:auto;align-self:flex-end;margin:-18px 14px 6px 0">👍</span>
      ${ot('Fechado, obrigado!', '07:30', 't')}
      </div>${foot()}`,
    /* 6. gravando voz (segurar, cadeado) */
    gravando: () => `${hd('MS', 'c4', 'Marta Simulada', 'online')}<div class="conv">${conversaBase()}</div>
      <div class="lock">${I.lock}<span>${I.up}</span></div>
      <div class="rec"><span style="color:var(--muted)">${I.trash}</span><span class="dot"></span><span class="tm">0:07</span>${wave(26, 26)}<span class="sl">‹ deslize para cancelar</span><span class="bigmic">${I.mic}</span></div>`,
    /* 7. mensagem de voz tocando (1,5x) */
    voz: () => `${hd('MS', 'c4', 'Marta Simulada', 'online')}<div class="conv">
      <div class="day">Hoje</div>
      ${ot(`<span class="voice"><span class="play">${I.pause}</span>${wave(30, 12)}<span class="spd">1,5x</span></span><div style="font-size:12px;opacity:.7;margin-top:2px">0:09 / 0:24</div>`, '09:41', 't')}
      ${me(`<span class="voice"><span class="play">${I.play}</span>${wave(30, 0)}<span class="spd">1x</span></span><div style="font-size:12px;opacity:.7;margin-top:2px">0:12</div>`, '09:43', true, 't')}
      ${ot('Ouvi aqui, faz sentido. Amanhã eu confirmo', '09:45', 't')}
      </div>${foot()}`,
    /* 8. foto com legenda (várias fotos) */
    legenda: () => `<div class="cap"><div class="hd" style="background:#000"><span class="ib">${I.x}</span><span class="nm"><b>Para Clara Exemplo</b><small>3 fotos</small></span></div>
      <div class="capimg"><svg width="300" height="380" viewBox="0 0 300 380"><rect width="300" height="380" rx="14" fill="#1b2638"/><rect x="40" y="40" width="220" height="300" rx="10" fill="#0b1220"/><path d="M150 70v240" stroke="#9fb3d1" stroke-width="10" opacity=".6"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M150 ${100 + i * 34}c-40 -6 -70 6 -86 24M150 ${100 + i * 34}c40 -6 70 6 86 24" stroke="#c9d6ea" stroke-width="7" fill="none" opacity=".75"/>`).join('')}<text x="150" y="360" fill="#93a1bb" font-size="13" text-anchor="middle" font-family="system-ui">Imagem ilustrativa (desenho)</text></svg></div>
      <div class="thumbs"><i class="on" style="background:#1b2638"></i><i style="background:#2b3a55"></i><i style="background:#3a4a68"></i><i style="background:#222;display:grid;place-items:center;color:#fff;font-size:24px">+</i></div>
      <div class="capin"><span>Legenda: posicionamento do PA de tórax</span><span class="send">${I.send}</span></div></div>`,
    /* 9. convite de desafio como cartão */
    desafio: () => `${hd('JE', 'c5', 'Júlio Exemplo', 'online')}<div class="conv">
      <div class="day">Hoje</div>
      ${ot('Bora? Valendo um café ☕', '19:50', 't')}
      ${ot('<span class="qd"><b>⚔️ Desafio no Que exame é esse?</b><small>5 perguntas · vale por 24 horas</small><span>Aceitar e jogar</span></span>', '19:51')}
      ${me('Aceito! Vou jogar agora', '19:55', true, 't')}
      ${ot('<span class="qd" style="background:linear-gradient(135deg,#0b1f3a,#1f6feb)"><b>🏆 Resultado: você venceu 4 × 3</b><small>1 contra 1 · terminou agora</small><span>Ver o placar</span></span>', '20:10', 't')}
      </div>${foot()}`,
    /* 10. link com pré-visualização (link do UniRad abre no app) */
    link: () => `${hd('LF', 'c6', 'Lia Fictícia', 'online')}<div class="conv">
      <div class="day">Hoje</div>
      ${ot('<span class="card"><span class="im">📰 UniRad</span><span class="ct"><b>Publicação: dicas de proteção radiológica</b><small>unirad.app.br · abre dentro do app</small></span></span><span class="lk">unirad.app.br/p/exemplo</span>', '10:02', 't')}
      ${me('<span class="card"><span class="im" style="background:linear-gradient(135deg,#334155,#64748b)">🌐 site externo</span><span class="ct"><b>Título da página de exemplo</b><small>exemplo.com.br · pede confirmação antes de sair</small></span></span><span class="lk">exemplo.com.br/artigo</span>', '10:05', true, 't')}
      ${ot('⚠️ Link encurtado: o UniRad mostra o endereço completo antes de abrir', '10:06', 't')}
      </div>${foot()}`,
    /* 11. buscar na conversa */
    buscar: () => `${hd('CE', 'c1', 'Clara Exemplo', 'online')}<div class="sbar"><span class="in">protocolo</span><small>2 de 5</small><span class="navs"><span>${I.up}</span><span>${I.down}</span></span></div><div class="conv">
      <div class="day">12 de dezembro</div>
      ${ot('Achei o <mark>protocolo</mark> de coluna antigo', '14:20', 't')}
      <div class="day">Ontem</div>
      ${me('Tem o <mark>protocolo</mark> de crânio também?', '21:30', true, 't')}
      ${ot('Tenho, te mando amanhã', '21:31', 't')}
      <div class="day">Hoje</div>
      ${me('Me manda o <mark>protocolo</mark> de tórax depois?', '08:15', false, 't')}
      </div>${foot()}`,
    /* 12. pedidos de mensagem (quem não segue) */
    pedidos: () => `<div class="top"><span class="ib">${I.back}</span><h1 style="font:700 19px system-ui">Pedidos de mensagem</h1></div>
      <div class="tab"><span class="on">Pedidos (2)</span><span>Filtrados (1)</span></div>
      <div class="list"><div class="row unr">${av('NE', 'c3')}<span class="tx"><b>Nina Exemplo</b><small>Oi! Vi seu post sobre dosimetria…</small></span><span class="meta"><span>09:12</span></span></div>
      <div class="row">${av('?', 'c4')}<span class="tx"><b>Otávio Teste</b><small>Tenho uma oportunidade para você, clique…</small></span><span class="meta">Ontem</span></div>
      <div class="reqhint"><b>Nina Exemplo quer conversar</b><p>Ela não sabe se você viu a mensagem até você aceitar. Fotos e links ficam escondidos até lá.</p><div class="acts"><span class="ok">Aceitar</span><span>Apagar</span><span class="dg">Bloquear</span></div></div></div>`,
    /* 13. aviso no celular com resposta rápida, agrupado por conversa */
    aviso: () => `<div class="lock-s"><div class="clock">08:16</div><div class="date">terça-feira, 23 de dezembro</div>
      <div class="nt"><div class="r1"><span class="lg">U</span>UniRad · agora</div><b>Clara Exemplo (2 mensagens)</b><p>Bom dia! Mando sim, já já</p><p>Trocaram a sala 2 de horário, viu?</p>
        <div class="qr"><span>Responder…</span><span>${I.send}</span></div><div class="acts"><span>Marcar como lida</span><span>Silenciar 8 h</span></div></div>
      <div class="nt"><div class="r1"><span class="lg">U</span>UniRad · 5 min</div><b>Júlio Exemplo</b><p>⚔️ te desafiou no “Que exame é esse?” · falta 23 h</p></div></div>`
  };
  document.getElementById('app').innerHTML = (S[T] || S.lista)();
})();
