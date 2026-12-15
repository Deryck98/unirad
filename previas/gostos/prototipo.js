/* PRÉVIA "Hobbies e gostos" + "Pessoas em comum" (Fase 1). NÃO é código do app: este arquivo não é servido
   (a pasta previas/ está no .assetsignore) e nada dele roda no celular de ninguém.
   O roteiro capturar.cjs abre o app de verdade (servidor local) e injeta isto para desenhar o "depois" por cima
   das telas reais, usando as mesmas classes e cores do app. Nomes e gostos daqui são todos inventados. */
(() => {
  const SVG = (p, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  /* catálogo fechado: id curto (o que vai para o banco), nome e ícone. Ninguém digita texto. */
  const G = {
    hobby: { t: 'Hobbies', it: [
      ['futebol', 'Futebol', '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 3v4.5M16 10.4l4.3-1.4M14.5 15l2.7 3.7M9.5 15l-2.7 3.7M8 10.4 3.7 9"/>'],
      ['academia', 'Academia', '<path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/>'],
      ['corrida', 'Corrida', '<circle cx="14" cy="4.5" r="1.8"/><path d="M9 21l3-6 3 2v5M7 11l3-3h4l2 4 3 1M12 15l-1-4"/>'],
      ['bike', 'Bike', '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9 8 6H6M15 9l-3 7"/>'],
      ['guitarra', 'Guitarra', '<path d="M20 4l-6.5 6.5M18 3l3 3"/><path d="M13 10.5a3.5 3.5 0 0 0-5 .5c-.8 1-1.5 1.2-3 1.5A3 3 0 0 0 3.5 18 4 4 0 0 0 9 19.5c.3-1.5.5-2.2 1.5-3a3.5 3.5 0 0 0 .5-5"/><circle cx="9" cy="15" r="1"/>'],
      ['bateria', 'Bateria', '<ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9M8 3l3 5M16 3l-3 5"/>'],
      ['teclado', 'Teclado', '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 6v7M12 6v7M17 6v7"/>'],
      ['canto', 'Canto', '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>'],
      ['games', 'Games', '<path d="M6 8h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 13H9l-1.6 1.8A3 3 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/><path d="M7 11v2M6 12h2M16 11h.01M18 13h.01"/>'],
      ['moto', 'Moto', '<circle cx="5" cy="16" r="3"/><circle cx="19" cy="16" r="3"/><path d="M5 16h5l3-5h4l2 5M13 11l-2-4H8M15 7h3"/>'],
      ['carro', 'Carro', '<path d="M5 17H3v-5l2-5h14l2 5v5h-2M3 12h18M9.5 17h5"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/>'],
      ['pesca', 'Pesca', '<path d="M3 12c3-4 6.5-5.5 10.5-5 3 .4 5.3 2.3 6.5 5-1.2 2.7-3.5 4.6-6.5 5-4 .5-7.5-1-10.5-5z"/><path d="M3 12 1 9v6z"/><circle cx="15.5" cy="11" r=".7"/>'],
      ['viagem', 'Viagem', '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'],
      ['leitura', 'Leitura', '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>'],
      ['familia', 'Família', '<circle cx="8" cy="6" r="2.5"/><circle cx="16" cy="6" r="2.5"/><circle cx="12" cy="13" r="2"/><path d="M4 21v-6a4 4 0 0 1 4-4M20 21v-6a4 4 0 0 0-4-4M9 21v-2a3 3 0 0 1 6 0v2"/>'],
      ['pets', 'Pets', '<circle cx="5.5" cy="10" r="2"/><circle cx="9.5" cy="5.5" r="2"/><circle cx="14.5" cy="5.5" r="2"/><circle cx="18.5" cy="10" r="2"/><path d="M12 12c-3 0-6 4-6 6.5 0 1.7 1.5 2.5 3 2.5 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.5 0 3-.8 3-2.5C18 16 15 12 12 12z"/>'],
      ['concurso', 'Concurso', '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6"/>'],
      ['danca', 'Dança', '<circle cx="13" cy="4" r="2"/><path d="M8 9l4-2 3 3 4 1M12 7l-1 6 3 3v5M11 13l-4 3-2 4"/>'],
      ['culinaria', 'Culinária', '<path d="M6 13.9A4 4 0 0 1 7.5 6a5 5 0 0 1 9 0A4 4 0 0 1 18 13.9V20H6zM6 17h12"/>']
    ] },
    musica: { t: 'Música', it: [
      ['sertanejo', 'Sertanejo', '<path d="M3 15c3 2 15 2 18 0M6 15c0-4 1-9 3-9 1 0 2 1 3 1s2-1 3-1c2 0 3 5 3 9"/>'],
      ['pagode', 'Pagode', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><path d="M12 4v1.5M12 18.5V20M4 12h1.5M18.5 12H20"/>'],
      ['forro', 'Forró', '<path d="M4 7h3v10H4zM17 7h3v10h-3zM7 8l2.5 8L12 8l2.5 8L17 8"/>'],
      ['rock', 'Rock', '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M16 11V5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2a1.5 1.5 0 0 1 3 0M11 11h5"/>'],
      ['mpb', 'MPB', '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'],
      ['funk', 'Funk', '<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><circle cx="12" cy="6.5" r="1.2"/>'],
      ['eletronico', 'Eletrônico', '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z"/>'],
      ['rap', 'Rap', '<circle cx="15" cy="9" r="5"/><path d="M11.5 12.5 4 20l1 1 7.5-7.5"/>'],
      ['brega', 'Brega', '<path d="M9 18V6l10-2v8"/><circle cx="6.5" cy="18" r="2.5"/><path d="M17 21s-3-1.8-3-3.8a1.5 1.5 0 0 1 3-.7 1.5 1.5 0 0 1 3 .7c0 2-3 3.8-3 3.8z"/>'],
      ['antigas', 'Músicas antigas', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 6a6 6 0 0 0-6 6"/>'],
      ['internacional', 'Internacional', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>']
    ] },
    tela: { t: 'Séries e filmes', it: [
      ['acao', 'Ação', '<path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z"/>'],
      ['comedia', 'Comédia', '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9.5h.01M15 9.5h.01"/>'],
      ['terror', 'Terror', '<path d="M5 21V10a7 7 0 0 1 14 0v11l-2.5-2-2.3 2-2.2-2-2.2 2-2.3-2z"/><path d="M9.5 10h.01M14.5 10h.01"/>'],
      ['romance', 'Romance', '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z"/>'],
      ['dorama', 'Dorama', '<circle cx="12" cy="12" r="2"/><path d="M12 10c-2-4 0-7 0-7s2 3 0 7M14 12c4-2 7 0 7 0s-3 2-7 0M12 14c2 4 0 7 0 7s-2-3 0-7M10 12c-4 2-7 0-7 0s3-2 7 0"/>'],
      ['anime', 'Anime', '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'],
      ['documentario', 'Documentário', '<rect x="2" y="7" width="14" height="10" rx="2"/><path d="M16 11l6-3v8l-6-3"/>'],
      ['ficcao', 'Ficção', '<path d="M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.9A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2z"/><path d="M9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5"/>'],
      ['drama', 'Drama', '<path d="M3 4h10v6a5 5 0 0 1-10 0z"/><path d="M6 8h.01M10 8h.01M6 12a2.5 2.5 0 0 1 4 0"/><path d="M14 9h7v6a5 5 0 0 1-8.5 3.5"/><path d="M16 12h.01M19 12h.01M16 15a2.5 2.5 0 0 0 3 0"/>'],
      ['suspense', 'Suspense', '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
      ['desenho', 'Desenho', '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'],
      ['novela', 'Novela', '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M17 2l-5 5-5-5"/>']
    ] }
  };
  const ITEM = {}; for (const g in G) for (const [id, n, p] of G[g].it) ITEM[id] = { g, n, p };
  const IC = {
    cap: '<path d="M22 9 12 4 2 9l10 5 10-5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
    mala: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20"/>',
    medalha: '<circle cx="12" cy="15" r="6"/><path d="M8.5 10.5 6 3h4l2 5 2-5h4l-2.5 7.5"/><path d="M12 12.5v5M10 14.5h4" stroke-width="1.6"/>',
    chev: '<path d="m9 18 6-6-6-6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', mais: '<path d="M12 5v14M5 12h14"/>',
    par: '<circle cx="9" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.6"/><path d="M3 20a6 6 0 0 1 12 0M14 14.2a5 5 0 0 1 7 4.8"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'
  };
  const OFC = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 1.6l2.3 1.7 2.9-.2.9 2.7 2.4 1.6-.9 2.7.9 2.7-2.4 1.6-.9 2.7-2.9-.2L12 22.4l-2.3-1.7-2.9.2-.9-2.7-2.4-1.6.9-2.7-.9-2.7 2.4-1.6.9-2.7 2.9.2z" fill="#1fa85a"/><path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const CSS = `
  /* bolinhas: 44 px, ícone e nome pequeno embaixo; no máximo 3 + selinho "+N" */
  .gbubs{display:flex;gap:6px;margin:10px 0 2px;align-self:stretch;justify-content:flex-start}
  .gbub{display:flex;flex-direction:column;align-items:center;gap:3px;width:62px;padding:0;position:relative}
  .gbub i{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--soft);color:var(--navy);border:1.5px solid var(--line2)}
  .gbub.eq i{background:#fff3d6;border-color:var(--gold);color:#6b4a00}
  .gbub span{font-size:var(--fs1);color:var(--muted);max-width:62px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.2}
  .gbub b.gn{position:absolute;top:-4px;right:2px;min-width:24px;height:22px;padding:0 6px;border-radius:999px;background:var(--gold);color:var(--navy);font-size:var(--fs1);font-weight:800;display:grid;place-items:center;border:2px solid var(--card)}
  /* faixa amarela "Vocês têm em comum" */
  .gcom{display:flex;align-items:center;gap:8px;align-self:stretch;margin:8px 0 0;padding:8px 12px;border-radius:12px;background:#fff8e1;color:#6b4a00;font-size:var(--fs2);text-align:left;line-height:1.3}
  .gcom svg{flex:none;color:#b07d00}
  /* três atalhos */
  .gatl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0 4px}
  .gatl button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 4px;border:1px solid var(--line);border-radius:var(--r);background:var(--card);min-height:44px}
  .gatl i{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--soft);color:var(--navy)}
  .gatl b{font-size:var(--fs4);line-height:1;color:var(--text)}
  .gatl span{font-size:var(--fs1);color:var(--muted)}
  /* Seguir em azul-marinho (antes de seguir) */
  .btn.gnavy,#ufollow.gnavy{background:var(--navy);color:#fff;border:1.5px solid var(--navy)}
  /* bio em 3 linhas + "ver mais" */
  .gclamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
  .gmore{color:var(--link);font-weight:600;font-size:var(--fs2);padding:2px 0;align-self:flex-start;min-height:24px}
  /* selo verde em uma linha */
  .gselo{display:flex;align-items:center;gap:8px;width:100%;margin:8px 0 2px;padding:8px 12px;border:1px solid var(--line);border-radius:999px;font-size:var(--fs2);color:var(--text);min-height:40px;text-align:left}
  .gselo b{font-weight:700}.gselo svg:last-child{margin-left:auto;color:var(--muted)}
  /* convites */
  .gconv{display:flex;align-items:center;gap:10px;width:100%;margin:10px 0 2px;padding:10px 12px;border:1.5px dashed var(--line2);border-radius:var(--r);color:var(--text);text-align:left;font-size:var(--fs2);min-height:44px}
  .gconv i{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#fff3d6;color:#6b4a00;flex:none}
  .gconv svg:last-child{margin-left:auto;color:var(--muted)}
  .gpub{text-align:center;padding:18px 16px;border:1px solid var(--line);border-radius:var(--r);background:var(--card);margin:10px 0}
  .gpub i{width:52px;height:52px;border-radius:50%;display:inline-grid;place-items:center;background:#fff3d6;color:#6b4a00;margin-bottom:6px}
  .gpub b{display:block;font-size:var(--fs3)}.gpub p{color:var(--muted);font-size:var(--fs2);margin:2px 0 10px}
  .gpub .btn{width:auto;display:inline-flex;margin:0;min-height:44px}
  /* folha dos hobbies */
  .gaviso{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:#fff8e1;color:#6b4a00;font-size:var(--fs2);font-weight:700;margin:2px 0 6px}
  .ggrp{margin:12px 0 0}.ggrp h4{margin:0 0 8px;font-size:var(--fs2);color:var(--muted);font-weight:700;display:flex;justify-content:space-between}
  .gchips{display:flex;flex-wrap:wrap;gap:8px}
  .gchip{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px 0 10px;border-radius:999px;border:1.5px solid var(--line2);background:var(--card);color:var(--text);font-size:var(--fs2);font-weight:600}
  .gchip svg{color:var(--navy)}
  .gchip.eq,.gchip.on{background:var(--gold);border-color:var(--gold);color:var(--navy)}.gchip.eq svg,.gchip.on svg{color:var(--navy)}
  .gvazio{color:var(--muted);font-size:var(--fs2)}
  .glist{list-style:none;margin:6px 0 0;padding:0}.glist li{padding:12px 0;border-bottom:1px solid var(--line);font-size:var(--fs3)}
  .gmed{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}
  .gmed i{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:#fff3d6;color:#6b4a00;flex:none}
  .gmed b{display:block}.gmed small{color:var(--muted);font-size:var(--fs2)}
  .gintro{font-size:var(--fs2);color:var(--text);margin:0 0 6px}
  .gpriv{display:flex;gap:6px;align-items:center;font-size:var(--fs2);color:var(--muted);margin:0 0 4px}
  /* cartão "Pessoas em comum" no Início */
  .gppl{background:var(--card);border:1px solid var(--line);border-radius:var(--r);padding:12px 0 12px;margin:10px 0}
  .gppl h3{margin:0 14px 2px;font-size:var(--fs3);display:flex;align-items:center;gap:6px}
  .gppl>p{margin:0 14px 10px;color:var(--muted);font-size:var(--fs2)}
  .gtrk{display:flex;gap:10px;overflow-x:auto;padding:0 14px 4px;scrollbar-width:none}.gtrk::-webkit-scrollbar{display:none}
  .gpc{flex:none;width:214px;border:1px solid var(--line);border-radius:var(--r);padding:12px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;background:var(--card)}
  .gpc .gav{width:60px;height:60px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:var(--fs4);color:#fff}
  .gpc .gnm{font-weight:700;display:flex;align-items:center;gap:4px;max-width:100%}
  .gpc .gnm span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .gpc .grole{font-size:var(--fs1);color:var(--muted)}
  .gpc .gwhy{display:flex;align-items:center;gap:6px;justify-content:center;background:#fff8e1;color:#6b4a00;border-radius:10px;padding:6px 8px;font-size:var(--fs1);font-weight:700;line-height:1.25;width:100%;min-height:40px}
  .gpc .gwhy svg{flex:none}
  .gpc .gbt{display:flex;gap:6px;width:100%;margin-top:4px}.gpc .gbt .btn{flex:1;margin:0;min-height:40px;padding:0 8px;font-size:var(--fs2)}
  html[data-theme=dark] .gbub i{background:var(--soft);color:var(--text);border-color:var(--line2)}
  html[data-theme=dark] .gbub.eq i,html[data-theme=dark] .gconv i,html[data-theme=dark] .gpub i,html[data-theme=dark] .gmed i{background:#3a2e0a;border-color:var(--gold);color:#f5d36b}
  html[data-theme=dark] .gcom,html[data-theme=dark] .gaviso,html[data-theme=dark] .gpc .gwhy{background:#2e2509;color:#f3d98a}
  html[data-theme=dark] .gcom svg{color:#f5b301}
  html[data-theme=dark] .gatl i{background:var(--soft);color:var(--text)}
  html[data-theme=dark] .btn.gnavy:not(.out):not(.wa),html[data-theme=dark] #ufollow.gnavy{background:#1d3d6e;border-color:#3b5f99;color:#fff}
  html[data-theme=dark] .gchip svg{color:var(--text)}
  html[data-theme=dark] .gchip.eq,html[data-theme=dark] .gchip.on{color:#0b1f3a}html[data-theme=dark] .gchip.eq svg,html[data-theme=dark] .gchip.on svg{color:#0b1f3a}
  `;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  /* ---------- pedaços ---------- */
  const total = (g) => g.hobby.length + g.musica.length + g.tela.length;
  /* até 3 bolinhas: 1 hobby, 1 música e 1 série/filme; o que é em comum vem primeiro; faltando grupo, completa com hobbies */
  function escolhe3(g, eq) {
    const ord = (l) => [...l.filter((x) => eq.has(x)), ...l.filter((x) => !eq.has(x))];
    const h = ord(g.hobby), m = ord(g.musica), t = ord(g.tela);
    const out = [h[0], m[0], t[0]].filter(Boolean);
    const resto = [...h.slice(1), ...m.slice(1), ...t.slice(1)];
    while (out.length < 3 && resto.length) out.push(resto.shift());
    return out;
  }
  function bolinhas(g, eq = new Set()) {
    const l = escolhe3(g, eq), n = total(g) - l.length;
    return `<div class="gbubs" role="group" aria-label="Hobbies e gostos">${l.map((id, i) => `<button type="button" class="gbub ${eq.has(id) ? 'eq' : ''}" data-g="abrir"${i === l.length - 1 && n > 0 ? ` aria-label="${esc(ITEM[id].n)} e mais ${n}. Ver todos"` : ''}><i>${SVG(ITEM[id].p, 22)}</i><span>${esc(ITEM[id].n)}</span>${i === l.length - 1 && n > 0 ? `<b class="gn">+${n}</b>` : ''}</button>`).join('')}</div>`;
  }
  const faixa = (eq) => (eq.length ? `<div class="gcom">${SVG(IC.par, 18)}<span>Vocês têm em comum: <b>${eq.map((id) => esc(ITEM[id].n)).join(' • ')}</b></span></div>` : '');
  const atalhos = (c) => `<div class="gatl">${[['cap', c.cap, 'Capacitações'], ['mala', c.exp, 'Experiências'], ['medalha', c.conq, 'Conquistas']].map(([i, n, l]) => `<button type="button"><i>${SVG(IC[i], 20)}</i><b>${n}</b><span>${l}</span></button>`).join('')}</div>`;
  const overlay = (titulo, inner) => `<div class="overlay gov"><div class="sheet" role="dialog" aria-label="${esc(titulo)}" id="gsheet2"><div class="grab"><i></i></div><div class="row between"><h3>${esc(titulo)}</h3><button class="ghost" aria-label="Fechar">${SVG(IC.x)}</button></div>${inner}</div></div>`;
  const abreFolha = (titulo, inner) => { document.querySelectorAll('.gov').forEach((x) => x.remove()); const d = document.createElement('div'); d.innerHTML = overlay(titulo, inner); document.body.appendChild(d.firstElementChild); };

  /* bio: corta em 3 linhas com "ver mais" (só aparece quando passa de 3 linhas) */
  function corta(el) {
    if (!el) return;
    el.classList.add('gclamp');
    if (el.scrollHeight > el.clientHeight + 2) { const b = document.createElement('button'); b.type = 'button'; b.className = 'gmore'; b.textContent = 'ver mais'; el.after(b); }
  }

  /* ---------- PERFIL DE OUTRA PESSOA (folha) ---------- */
  function perfilOutro(d) {
    const s = document.querySelector('#gsheet'); if (!s) return 'sem folha';
    const eq = new Set(d.comum);
    s.querySelectorAll('.bdgs').forEach((x) => x.remove());              /* etiquetas amarelas empilhadas saem (inclui "Verificado") */
    const bio = s.querySelector('.ubio'); corta(bio);
    const ancora = s.querySelector('.gmore') || bio || s.querySelector('.uhero .muted.small');
    if (d.mostrar && total(d.gostos)) ancora.insertAdjacentHTML('afterend', bolinhas(d.gostos, eq));
    const bub = s.querySelector('.gbubs') || ancora;
    bub.insertAdjacentHTML('afterend', faixa(d.comum));
    const f = s.querySelector('#ufollow'); if (f && /^(Seguir|Pedir para seguir)$/.test(f.textContent.trim())) f.classList.add('gnavy');
    const det = s.querySelector('details.udet');
    const at = atalhos(d.cont);
    if (det) det.outerHTML = at; else s.querySelector('.uhero').insertAdjacentHTML('afterend', at);
    return 'ok';
  }

  /* ---------- MEU PERFIL (aba Perfil) ---------- */
  function meuPerfil(d) {
    const h = document.querySelector('main.prof .phero'); if (!h) return 'sem perfil';
    h.querySelectorAll('.bdgs').forEach((x) => x.remove());
    const papel = h.querySelector(':scope > .muted');
    if (total(d.gostos)) papel.insertAdjacentHTML('afterend', bolinhas(d.gostos));
    else papel.insertAdjacentHTML('afterend', `<button type="button" class="gconv"><i>${SVG(IC.mais, 18)}</i><span><b>Escolha seus hobbies e gostos</b><br><small class="muted">Para achar colegas parecidos com você</small></span>${SVG(IC.chev, 18)}</button>`);
    corta(h.querySelector('.pbio'));
    const rows = [...h.querySelectorAll(':scope > .prow')]; const r1 = rows[0];
    r1.insertAdjacentHTML('beforebegin', atalhos(d.cont));
    const sb = h.querySelector('.selobox');
    if (sb) { const t = sb.querySelector('b').textContent; sb.outerHTML = `<button type="button" class="gselo">${OFC}<span><b>${esc(t)}</b></span>${SVG(IC.chev, 16)}</button>`; }
    if (d.semPosts) {
      const e = document.querySelector('.myposts .empty');
      if (e) e.outerHTML = `<div class="gpub"><i>${SVG(IC.medalha, 26)}</i><b>Faça sua primeira publicação</b><p>E ganhe a conquista Primeira publicação</p><button class="btn">${SVG(IC.mais, 16)} Publicar agora</button></div>`;
    }
    return 'ok';
  }

  /* ---------- folhas ---------- */
  function folhaGostos(nome, g, eq) {
    const E = new Set(eq);
    const grupo = (k) => `<div class="ggrp"><h4>${G[k].t}</h4><div class="gchips">${g[k].length ? g[k].map((id) => `<span class="gchip ${E.has(id) ? 'eq' : ''}">${SVG(ITEM[id].p, 18)}${esc(ITEM[id].n)}</span>`).join('') : '<span class="gvazio">Nada escolhido</span>'}</div></div>`;
    abreFolha(`Hobbies e gostos de ${nome}`, `<span class="gaviso">${SVG(IC.par, 16)} Em comum com você: ${eq.length}</span>${grupo('hobby')}${grupo('musica')}${grupo('tela')}<p class="muted small" style="margin-top:14px">Em amarelo: o que vocês dois escolheram.</p>`);
  }
  function folhaAtalho(tipo, nome, d) {
    if (tipo === 'cap') abreFolha(`Capacitações de ${nome}`, `<ul class="glist">${d.cap.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
    if (tipo === 'exp') abreFolha(`Experiências de ${nome}`, `<ul class="glist">${d.exp.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
    if (tipo === 'conq') abreFolha(`Conquistas de ${nome}`, `${d.conq.map(([n, s]) => `<div class="gmed"><i>${SVG(IC.medalha, 22)}</i><span><b>${esc(n)}</b><small>${esc(s)}</small></span></div>`).join('')}<p class="muted small" style="margin-top:12px">As conquistas chegam sozinhas, conforme a pessoa participa.</p>`);
  }

  /* ---------- EDITAR PERFIL: linha nova + folha "Hobbies e gostos" ---------- */
  function linhaEditar(resumo) {
    const f = document.querySelector('form[data-form=profile]'); if (!f) return 'sem form';
    const alvo = f.querySelector('.lkrow') || f.querySelector('.fcount');
    alvo.insertAdjacentHTML('afterend', `<button type="button" class="lrow lkrow"><span>Hobbies e gostos<small class="muted">${esc(resumo)}</small></span>${SVG(IC.chev, 18)}</button>`);
    return 'ok';
  }
  function editarGostos(sel, chaves) {
    const S = new Set(sel);
    const grupo = (k) => { const n = G[k].it.filter(([id]) => S.has(id)).length; return `<div class="ggrp"><h4><span>${G[k].t}</span><span>${n}/5</span></h4><div class="gchips">${G[k].it.map(([id, nm, p]) => `<button type="button" class="gchip ${S.has(id) ? 'on' : ''}" aria-pressed="${S.has(id)}">${SVG(p, 18)}${esc(nm)}</button>`).join('')}</div></div>`; };
    abreFolha('Hobbies e gostos', `<p class="gintro">Escolhe até 5 em cada grupo. Exemplo: futebol, guitarra, academia. É assim que tu encontra pessoas em comum contigo.</p>
      <p class="gpriv">${SVG('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', 15)} Só aparece se você deixar.</p>
      ${grupo('hobby')}${grupo('musica')}${grupo('tela')}
      <div class="list" style="margin-top:16px">
        <label class="lrow"><span>Mostrar meus hobbies no perfil<small class="muted">Desligado: você continua nas conexões, mas quem vê seu perfil só enxerga o que tem em comum com você.</small></span><input type="checkbox" class="sw" ${chaves[0] ? 'checked' : ''}></label>
        <label class="lrow"><span>Aparecer em Pessoas em comum<small class="muted">Desligado: você não aparece nas sugestões de ninguém.</small></span><input type="checkbox" class="sw" ${chaves[1] ? 'checked' : ''}></label>
      </div>
      <div class="row gap8 stickybtns"><button type="button" class="btn out">Cancelar</button><button class="btn" style="flex:2">Salvar</button></div>`);
  }

  /* ---------- INÍCIO: cartão "Pessoas em comum" e convite ---------- */
  const CORES = ['#1f6feb', '#14803d', '#8a3ffc', '#c2410c', '#0e7490', '#be185d'];
  const ini = (n) => n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  function cartaoInicio(pessoas) {
    const feed = document.querySelector('main.feed'); if (!feed) return 'sem feed';
    const html = `<section class="gppl" aria-label="Pessoas em comum"><h3>${SVG(IC.par, 18)} Pessoas em comum</h3><p>Colegas com gostos parecidos com os seus</p><div class="gtrk">${pessoas.map((p, i) => `<div class="gpc"><span class="gav" style="background:${CORES[i % CORES.length]}">${esc(ini(p.nome))}</span><span class="gnm"><span>${esc(p.nome)}</span>${p.verde ? OFC : '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1f6feb"/><path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'}</span><span class="grole">${esc(p.papel)}</span><span class="gwhy">${SVG(ITEM[p.icone].p, 16)}<span>${esc(p.motivo)}</span></span><div class="gbt"><button class="btn out">${SVG(IC.msg, 15)} Conversar</button><button class="btn gnavy">Seguir</button></div></div>`).join('')}</div></section>`;
    const p1 = feed.querySelector('article.post');
    if (p1) p1.insertAdjacentHTML('afterend', html); else feed.insertAdjacentHTML('beforeend', html);
    return 'ok';
  }
  function conviteInicio() {
    const feed = document.querySelector('main.feed'); if (!feed) return 'sem feed';
    const html = `<button type="button" class="gconv" style="background:var(--card);border-style:solid"><i>${SVG(IC.par, 18)}</i><span><b>Ache colegas parecidos com você</b><br><small class="muted">Escolha seus hobbies e gostos</small></span>${SVG(IC.chev, 18)}</button>`;
    const p1 = feed.querySelector('article.post');
    if (p1) p1.insertAdjacentHTML('afterend', html); else feed.insertAdjacentHTML('beforeend', html);
    return 'ok';
  }

  window.PG = { perfilOutro, meuPerfil, folhaGostos, folhaAtalho, linhaEditar, editarGostos, cartaoInicio, conviteInicio, ITEM };
})();
