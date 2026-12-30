/* PRÉVIA (não faz parte do app): primeira postagem, por cima do app de verdade */
window.__telas = () => {
  const { ic, esc } = window.__pv, F = ['Oi, pessoal! Cheguei agora no UniRad. 👋', 'Sou da radiologia e meu combustível é café. ☕', 'Cheguei! Quem mais aqui trabalha à noite? 🌙'];
  const oi = (n) => `<h4>Diga oi para a sua região 👋<button class="ghost" aria-label="Fechar">${ic('x', 18)}</button></h4><div class="nvfr" role="group" aria-label="Escolha uma frase">${F.map((t, i) => `<button class="${i === n ? 'on' : ''}">${esc(t)}</button>`).join('')}</div><button class="btn big" style="margin:0">Dizer oi</button><p class="muted small center">Vai com o seu nome, só para a sua região. <b>Mudar para anônimo</b></p>`;
  const post = () => [...document.querySelectorAll('.post')].find((e) => e.getClientRects().length);
  return {
    oi: (n) => document.querySelector('.stbar').insertAdjacentHTML('afterend', `<section class="nvoi">${oi(n)}</section>`),
    guia: (txt) => { const p = post(), b = p.querySelector('.act[data-action="like"]'); const y = b.getBoundingClientRect().top; scrollTo(0, scrollY + y - 480); const r = b.getBoundingClientRect(), cx = r.left + 16, cy = r.top + r.height / 2; document.body.insertAdjacentHTML('beforeend', `<div class="nvesc" style="background:radial-gradient(circle at ${cx}px ${cy}px,transparent 30px,rgba(4,10,28,.62) 32px)"></div><div class="nvbal" style="left:${Math.max(12, cx - 28)}px;top:${cy - 38}px;transform:translateY(-100%)">${txt}</div>`); },
    limpa: () => document.querySelectorAll('.nvesc,.nvbal').forEach((e) => e.remove()),
    chegou: () => { const p = post(), acts = p.querySelector('.act[data-action="like"]').parentElement; acts.insertAdjacentHTML('beforebegin', '<div class="nvet">👋 Primeira publicação</div>'); acts.insertAdjacentHTML('afterend', '<div class="nvdoi"><span>Bento acabou de chegar. Dê as boas-vindas!</span><button class="btn sm">Dar oi</button></div>'); scrollTo(0, p.getBoundingClientRect().top + scrollY - 200); },
  };
};
