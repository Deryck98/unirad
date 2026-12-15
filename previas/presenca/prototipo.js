/* PRÉVIA "Presença online" (Fase 1). NÃO é código do app: este arquivo não é servido
   (a pasta previas/ está no .assetsignore) e nada dele roda no celular de ninguém.
   O roteiro capturar.cjs abre o app de verdade (servidor local, contas inventadas) e injeta isto para desenhar
   o "depois" por cima das telas reais, com as mesmas classes e cores que o app já usa para presença
   (.prw, .prdot, .pron, .upres). Antes de injetar, o roteiro define:
     window.PRES_MAPA   = { idDaPessoa: { on: true } | { min: 10 } | { h: 2 } }   (estado de cada conta inventada)
     window.PRES_ESTILO = 'A' (bolinha cinza + "Ativo há…") ou 'B' (só o texto, sem bolinha cinza)
     window.PRES_PAINEL = { online, hoje, h24 }  (contados no banco local com a consulta proposta) */
(() => {
  const M = () => window.PRES_MAPA || {};
  const txt = (p) => (!p ? '' : p.on ? 'Online agora' : p.min !== undefined ? `Ativo há ${Math.max(5, p.min)} min` : `Ativo há ${p.h} h`);
  const B = () => window.PRES_ESTILO === 'B';
  const css = document.createElement('style');
  css.id = 'prescss';
  css.textContent = `
    .pv-ln{display:flex;align-items:center;gap:5px;font-size:var(--fs1);color:var(--muted);font-weight:400;margin-top:1px;line-height:1.2}
    .pv-ln.on{color:#1b7f4b;font-weight:600}
    html[data-theme=dark] .pv-ln.on{color:#4ade80}
    .frow .prdot,.srp .prdot{width:11px;height:11px;border-width:2px;right:-2px;bottom:-2px}
    .pv-wrap{display:flex;flex-direction:column;align-items:flex-start;min-width:0;flex:1}
    .pv-wrap .fname{flex:none;padding:4px 0 0;max-width:100%}
    .pv-wrap .pv-ln{padding-bottom:4px}
    .gpc .prw{margin:0 auto}
    .gpc .pv-ln{justify-content:center;margin:2px 0 0}
    .pv-b .prdot:not(.on){display:none!important}
    .pv-b .upres .prdot:not(.on){display:none!important}
    .pv-on{display:block}
    .pv-card .agrid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px}
    .pv-card .astat .av{color:var(--text)}
    .pv-card .astat.on .av{color:#1b7f4b}
    html[data-theme=dark] .pv-card .astat.on .av{color:#4ade80}
    .pv-card .astat.on .av::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;background:#1fa155;margin-right:6px;vertical-align:middle}
    html[data-theme=dark] .pv-card .astat.on .av::before{background:#22c55e}
    .pv-card .pv-rod{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}
  `;
  if (!document.getElementById('prescss')) document.head.appendChild(css);

  /* coloca a bolinha no avatar (mesmo desenho do app: .prw + .prdot) */
  const dot = (avEl, p) => {
    if (!avEl || !p || avEl.closest('.prw')) return;
    const w = document.createElement('span'); w.className = 'prw';
    avEl.parentNode.insertBefore(w, avEl); w.appendChild(avEl);
    const i = document.createElement('i'); i.className = 'prdot' + (p.on ? ' on' : ''); i.setAttribute('aria-hidden', 'true'); w.appendChild(i);
  };
  const linha = (p) => { const s = document.createElement('span'); s.className = 'pv-ln' + (p.on ? ' on' : ''); s.textContent = txt(p); return s; };

  function pinta() {
    document.documentElement.classList.toggle('pv-b', B());
    const mapa = M();
    /* busca (resultados de pessoas) */
    for (const b of document.querySelectorAll('.srp[data-action="view-user"][data-id]')) {
      const p = mapa[b.dataset.id]; if (!p || b.dataset.pv) continue; b.dataset.pv = 1;
      dot(b.querySelector('.avatar'), p);
      const nome = b.querySelector('span > b'); if (nome && nome.parentNode) nome.parentNode.appendChild(linha(p));
    }
    /* seguidores e seguindo */
    for (const r of document.querySelectorAll('.frow')) {
      const n = r.querySelector('.fname[data-id]'); const p = n && mapa[n.dataset.id]; if (!p || r.dataset.pv) continue; r.dataset.pv = 1;
      dot(r.querySelector('.avatar'), p);
      const w = document.createElement('span'); w.className = 'pv-wrap'; n.parentNode.insertBefore(w, n); w.appendChild(n); w.appendChild(linha(p));
    }
    /* cartão "Pessoas em comum" */
    for (const c of document.querySelectorAll('.gpc')) {
      const t = c.querySelector('[data-action="view-user"][data-id]'); const p = t && mapa[t.dataset.id]; if (!p || c.dataset.pv) continue; c.dataset.pv = 1;
      dot(c.querySelector('.avatar'), p);
      const nm = c.querySelector('.gnm'); if (nm) nm.insertAdjacentElement('afterend', linha(p));
    }
    /* Configurações: texto proposto da chave (a chave já existe no app) */
    for (const l of document.querySelectorAll('label.lrow')) {
      if (!/Mostrar quando estou online/.test(l.textContent) || l.dataset.pv) continue; l.dataset.pv = 1;
      const sm = l.querySelector('small'); if (sm) sm.textContent = 'Os colegas veem uma bolinha verde quando você está no app e "Ativo há…" depois. Desligado, ninguém vê e você também não vê o dos outros. Publicações anônimas nunca contam.';
    }
    /* Painel do fundador › Visão: os 3 números no topo */
    const P = window.PRES_PAINEL; const g = document.querySelector('.agrid');
    if (P && g && !document.querySelector('.pv-card')) {
      const st = (t, v, on) => `<div class="astat${on ? ' on' : ''}"><div class="muted small">${t}</div><div class="av">${v}</div></div>`;
      const d = document.createElement('div'); d.className = 'acard pv-card';
      d.innerHTML = `<b>Agora no UniRad</b>
        <div class="agrid3">${st('Online agora', P.online, true)}${st('Ativos hoje', P.hoje)}${st('Últimas 24 horas', P.h24)}</div>
        <div class="pv-rod"><small class="muted">Atualiza sozinho a cada 1 minuto · hoje = dia de Manaus</small><button type="button" class="btn out sm">Atualizar</button></div>`;
      g.parentNode.insertBefore(d, g);
    }
  }
  window.PV = { pinta };
  pinta();
  new MutationObserver(() => pinta()).observe(document.body, { childList: true, subtree: true });
})();
