/* Prévia do Plano Destaque: desenhada por cima do app real só durante as capturas (ver capturar.cjs). Não vai para o site. */
const DB_SIT = (v, M) => (v.destaque ? 'ativo' : v.venceu ? 'vencido' : M.pediu ? 'pedido' : v.gratis ? 'novo' : 'sem');
const dbDesc = (M) => !!(M.plus && M.preco != null && M.precoPlus != null); /* quem tem o selo Plus paga metade */
const dbPreco = (M) => (M.preco == null ? null : cuPreco(dbDesc(M) ? M.precoPlus : M.preco)); /* sempre o valor do Painel */
const dbRisco = (M) => (dbDesc(M) ? `<span class="dbplus"><s class="pgcheio">${cuPreco(M.preco)}</s> <i class="pgdesc">Desconto do selo Plus</i></span>` : '');
function dbBotao(s, M, cls) {
  if (s === 'ativo') return '';
  if (s === 'pedido') return `<button class="btn ${cls}" disabled>${ic('check', 16)} Pedido enviado</button>`;
  if (s === 'novo') return `<button class="btn ${cls}" data-action="${cls === 'big' ? 'cu-db-pede' : 'cu-db-abre'}">Quero o mês grátis</button>`;
  return `<button class="btn ${cls}" data-action="pg-destaque"${M.preco == null ? ' disabled' : ''}>${s === 'vencido' ? 'Renovar' : 'Quero o Destaque'}</button>`;
}
function dbCartao(M, v) {
  const s = DB_SIT(v, M), p = dbPreco(M), gr = s === 'novo' || s === 'pedido';
  const dias = v.destaque ? Math.max(0, Math.ceil((v.destaque - Date.now()) / 86400000)) : 0;
  const link = '<button class="linkbtn dblk" data-action="cu-db-abre">Ver benefícios</button>';
  if (s === 'ativo') return `<div class="cudest on dbc"><b>${ic('check', 16)} Destaque ativo até ${diaMes(v.destaque)}</b><small class="cufalta">${dias <= 1 ? 'Vence hoje' : `Faltam ${dias} dias`}</small><small class="muted">Seus cursos aparecem primeiro na vitrine, com cartão maior.</small><div class="dbacts">${link}</div></div>`;
  return `<div class="cudest dbc">${s === 'vencido' ? `<p class="cuvenc">Seu Destaque venceu em ${diaMes(v.venceu)}. Seus cursos continuam na vitrine, no cartão compacto.</p>` : ''}
    <b>Plano Destaque: seu curso na frente</b><small class="muted">Seu curso no começo da vitrine, em cartão maior.</small>
    ${p || gr ? `<p class="dbpr">${p ? `<b>${p}/mês</b>` : ''}${p && gr ? ' · ' : ''}${gr ? '1º mês grátis' : ''}${dbRisco(M)}</p>` : ''}
    <div class="dbacts">${dbBotao(s, M, 'sm')}${link}</div>${s === 'pedido' ? '<small class="muted">O UniRad responde pelo sino.</small>' : ''}</div>`;
}
const dbDes = (a, b) => `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="90" fill="${a}"/><circle cx="122" cy="24" r="34" fill="${b}" opacity=".55"/><path d="M0 90 50 36l34 34 22-20 54 40z" fill="${b}"/></svg>`;
MODAIS_EXTRA.destben = () => {
  const M = ui.cuMeus || {}, v = M.vendedor || {}, s = DB_SIT(v, M), p = dbPreco(M), gr = s === 'novo' || s === 'pedido';
  const li = (t, d) => `<li>${ic('check', 18)}<span><b>${t}</b><small class="muted">${d}</small></span></li>`;
  const passo = (n, t, d) => `<li><i>${n}</i><span><b>${t}</b><small class="muted">${d}</small></span></li>`;
  const topo = s === 'ativo' ? `<p class="pgativo">${ic('check', 16)} Destaque ativo até ${diaMes(v.destaque)}</p>` : s === 'vencido' ? `<p class="cuvenc dbctr">Seu Destaque venceu em ${diaMes(v.venceu)}</p>` : '';
  const preco = `<div class="dbpreco">${p ? `<p><b>${p}/mês</b>${gr ? ' depois do mês grátis' : ''}${dbRisco(M)}</p>` : ''}<small class="muted">O UniRad avisa antes de qualquer cobrança. Se o plano vencer, seu curso não some: ele volta ao cartão compacto.</small>${p && !M.plus && M.precoPlus != null ? `<p class="dbselo"><b>Quem tem o selo Plus paga metade</b><small class="muted">Com o selo Plus no perfil, o Destaque sai por ${cuPreco(M.precoPlus)}/mês. O selo Plus chega em breve.</small></p>` : ''}</div>`;
  return sheet('Plano Destaque', `${topo}<ul class="pgben">${li('Nas primeiras posições', 'Seu curso aparece no começo da vitrine.')}${li('Cartão maior', 'Com borda amarela e a etiqueta "Em destaque".')}${li('Contador de cliques', 'Veja quantas pessoas tocaram em cada curso.')}</ul>
    <h4 class="dbh">Veja a diferença</h4>
    <div class="dbex" role="img" aria-label="Exemplo: um curso com Destaque, em cartão maior com borda amarela, ao lado de um curso comum, em cartão compacto">
      <div><small class="muted">Com Destaque</small><div class="dbd"><span>${dbDes('#1d4e89', '#7fb2e5')}<i class="cutag">Em destaque</i></span><div><b>Curso de exemplo A</b><small class="muted">Online</small><em>R$ 100,00</em></div></div></div>
      <div><small class="muted">Comum</small><div class="dbn"><span>${dbDes('#5b6b7c', '#aab7c4')}</span><div><b>Curso de exemplo B</b><small class="muted">Online</small><em>R$ 100,00</em></div></div></div>
    </div>
    ${gr ? `<h4 class="dbh">Como funciona</h4><ol class="dbpas">${passo(1, 'Você pede', 'Toque em "Quero o mês grátis".')}${passo(2, 'O UniRad ativa o mês grátis', 'Você recebe um aviso no sino.')}${passo(3, 'Seu curso sobe', 'Ele vai para o começo da vitrine.')}</ol>` : ''}
    ${preco}<p class="dberr" id="dbErr" role="alert" hidden>Não deu para enviar. Confira a internet.</p>${dbBotao(s, M, 'big')}${s === 'pedido' ? '<p class="muted small pgnota">O UniRad responde pelo sino.</p>' : ''}`);
};
VOLTA_UM.add('destben');
async function dbAcao(a, el) {
  if (a === 'cu-db-abre') { openOver('destben'); return true; }
  const er = document.getElementById('dbErr'); er.hidden = true;
  const ok = await btnRoda(el, async () => { try { await Store.sendFeedback('sugestao', 'Quero o plano Destaque para os meus cursos (pedido feito em Meus cursos).'); return true; } catch { return false; } }, { busy: 'Enviando…', ok: 'Pedido enviado', err: 'Tente de novo' });
  if (!ok) { er.hidden = false; er.scrollIntoView({ block: 'nearest' }); return true; }
  ui.cuMeus.pediu = true; render(); return true;
}
