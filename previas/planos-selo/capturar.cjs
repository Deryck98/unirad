/* Prévia dos planos do selo (dez/2026). NÃO muda o app: abre o app real (wrangler dev, banco LOCAL),
   cria contas de teste só no banco local e desenha por cima as telas novas, com o CSS do próprio app.
   Como rodar: npx wrangler dev --port 8787 (em outro terminal) e depois: node previas/planos-selo/capturar.cjs */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..', '..');
const OUT = __dirname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();

/* ---------- selos novos (só para a prévia) ---------- */
const CK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="F"/><path d="M7.2 12.4l3.1 3.1 6.4-6.8" fill="none" stroke="S" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SELO = {
  azul: `<span class="nselo" role="img" aria-label="Técnico ou tecnólogo verificado">${CK.replace('F', '#1d9bf0').replace('S', '#fff')}</span>`,
  verde: `<span class="nselo" role="img" aria-label="Assinante UniRad">${CK.replace('F', '#1fa85a').replace('S', '#fff')}</span>`,
  amarelo: `<span class="nselo" role="img" aria-label="Estudante">${CK.replace('F', '#f5b301').replace('S', '#0b1f3a')}</span>`,
};
const CSS = `
.nselo{display:inline-flex;vertical-align:middle;margin-left:4px}
.nselo svg{width:16px;height:16px}
.pv-plan{border:1.5px solid var(--line2);border-radius:var(--r);padding:14px;margin:10px 0;background:var(--card)}
.pv-plan.on{border-color:#1fa85a;box-shadow:0 0 0 1px #1fa85a inset}
.pv-plan.off{opacity:.62}
.pv-plan h4{margin:0;font-size:var(--fs4);display:flex;align-items:center;gap:6px}
.pv-price{font-size:var(--fs5);font-weight:800;margin:4px 0 2px}.pv-price small{font-size:var(--fs2);font-weight:500;color:var(--muted)}
.pv-plan ul{margin:8px 0 0;padding:0;list-style:none}
.pv-plan li{display:flex;gap:8px;align-items:flex-start;padding:3px 0;font-size:var(--fs2)}
.pv-plan li svg{flex:none;color:#1fa85a;margin-top:2px}
.pv-pill{display:inline-block;font-size:var(--fs1);font-weight:700;border-radius:999px;padding:3px 10px;background:#d9f2e2;color:#14532d}
.pv-pill.soon{background:var(--soft);color:var(--muted)}
.pv-pill.warn{background:#fff0c2;color:#7a5600}
.pv-box{background:var(--soft);border-radius:var(--r);padding:12px;margin:10px 0}
.pv-key{display:flex;align-items:center;justify-content:space-between;gap:8px;font-family:ui-monospace,Menlo,monospace;font-size:var(--fs3);font-weight:700;background:var(--card);border:1px dashed var(--line2);border-radius:var(--r-s);padding:10px 12px;margin:6px 0}
.pv-steps{margin:8px 0;padding-left:20px;font-size:var(--fs2)}.pv-steps li{margin:4px 0}
.pv-legend{display:grid;gap:8px;margin:10px 0}
.pv-legend div{display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid var(--line2);border-radius:var(--r);padding:10px 12px;font-size:var(--fs2)}
.pv-tag{position:fixed;top:calc(8px + env(safe-area-inset-top));right:8px;z-index:99;background:#7c3aed;color:#fff;font:700 11px system-ui;padding:3px 8px;border-radius:999px;letter-spacing:.3px}
html[data-theme=dark] .pv-pill{background:#173a26;color:#9fe3b8}
html[data-theme=dark] .pv-pill.warn{background:#3a2e0a;color:#f3d98a}
html[data-theme=dark] .pv-pill.soon{background:var(--soft);color:var(--muted)}
html[data-theme=dark] .atag.good{background:#173a26;color:#9fe3b8}html[data-theme=dark] .atag.warn{background:#3a2e0a;color:#f3d98a}html[data-theme=dark] .atag.bad{background:#3a1c1f;color:#ffb4ab}
`;
const ok = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const sheet = (t, inner) => `<div class="overlay pvxsheet"><div class="sheet" role="dialog" aria-label="${t}"><div class="grab"><i></i></div><div class="row between"><h3>${t}</h3><button class="ghost" aria-label="Fechar"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>${inner}</div></div>`;
const li = (t) => `<li>${ok}<span>${t}</span></li>`;

const PLANOS = sheet('Selo verde', `
  <p class="muted small" style="margin:0 0 4px">Escolha um plano. O <b>primeiro mês é grátis</b> e o selo aparece na hora. Depois, você paga por Pix todo mês, se quiser continuar.</p>
  <div class="pv-plan on"><div class="row between"><h4>Básico${SELO.verde}</h4><span class="pv-pill">1º mês grátis</span></div>
    <div class="pv-price">R$ 9,90 <small>por mês</small></div>
    <ul>${li('Selo verde ao lado do seu nome')}${li('Suporte direto no app, pelo chat')}${li('Agendar posts')}</ul>
    <button class="btn">Começar meu mês grátis</button></div>
  <div class="pv-plan off"><div class="row between"><h4>Plus${SELO.verde}</h4><span class="pv-pill soon">Em breve</span></div>
    <div class="pv-price">R$ 19,90 <small>por mês</small></div>
    <ul>${li('Tudo do Básico')}${li('Aparece primeiro na busca de profissionais')}${li('Currículo digital com link público')}${li('Contador de visitas do perfil')}</ul>
    <button class="btn out" disabled>Abre quando os benefícios estiverem prontos</button></div>
  <p class="muted small center">Post anônimo nunca mostra selo.</p>`);

const PIX = sheet('Renovar o Básico', `
  <div class="pv-box"><div class="row between"><b>Básico · 1 mês</b><b style="font-size:var(--fs5)">R$ 9,90</b></div>
  <small class="muted">Seu mês grátis vai até 14/01/2027. Pagando agora, o selo vai até 14/02/2027.</small></div>
  <ol class="pv-steps"><li>Copie a chave Pix e pague <b>R$ 9,90</b> no app do seu banco.</li><li>Na descrição do Pix, escreva o código <b>UR-4F7K</b>.</li><li>Volte aqui e toque em <b>Já paguei</b>.</li></ol>
  <div class="muted small">Chave Pix (e-mail)</div>
  <div class="pv-key"><span>pix@unirad.app.br</span><button class="btn out small">Copiar</button></div>
  <div class="muted small">Código do pedido</div>
  <div class="pv-key"><span>UR-4F7K</span><button class="btn out small">Copiar</button></div>
  <label class="muted small" style="display:block;margin-top:8px">Nome de quem pagou (se for outra pessoa)<input style="width:100%;min-height:44px;margin-top:4px;padding:0 12px;border:1px solid var(--line2);border-radius:var(--r-s);background:var(--card);font-size:16px" placeholder="Opcional"></label>
  <button class="btn">Já paguei, avisar o UniRad</button>
  <p class="muted small center" style="margin:0">O fundador confere o Pix e ativa. Costuma levar até 1 dia.</p>`);

const ESPERA = sheet('Meu selo', `
  <div class="pv-plan on"><div class="row between"><h4>Básico${SELO.verde}</h4><span class="pv-pill">Ativo</span></div>
    <p class="small" style="margin:6px 0 0">Mês grátis até <b>14/01/2027</b>.</p></div>
  <div class="pv-box"><div class="row between"><b>Pix avisado</b><span class="pv-pill warn">Aguardando</span></div>
    <p class="small" style="margin:6px 0 0">Você avisou o pagamento de <b>R$ 9,90</b> (código UR-4F7K) hoje às 14:32. Quando o fundador ativar, você recebe um aviso no sino.</p></div>
  <button class="btn out">Mandar mensagem ao suporte</button>
  <button class="btn out danger">Cancelar aviso de pagamento</button>
  <p class="muted small center">Se não renovar, o selo sai sozinho no fim do prazo. Nada é cobrado automaticamente.</p>`);

const CORTESIA = sheet('Selo verde', `
  <div class="pv-plan on"><div class="row between"><h4>Cortesia UniRad${SELO.verde}</h4><span class="pv-pill">Vitalício</span></div>
    <p class="small" style="margin:6px 0 0">Você foi convidado pelo fundador. É grátis para sempre, com tudo do Básico e do Plus quando ele abrir.</p>
    <button class="btn">Resgatar minha cortesia</button></div>
  <p class="muted small center">Só aparece para as contas convidadas. Ninguém mais vê este cartão.</p>`);

const CURSOS = sheet('Vender cursos no UniRad', `
  <p class="muted small" style="margin:0 0 4px">Para quem vende curso. <b>1º mês grátis</b> em qualquer plano; depois, Pix todo mês.</p>
  <div class="pv-plan"><div class="row between"><h4>Curso 1</h4><span class="pv-pill">1º mês grátis</span></div><div class="pv-price">R$ 14,90 <small>por mês</small></div><ul>${li('Benefícios a definir pelo fundador')}</ul></div>
  <div class="pv-plan on"><div class="row between"><h4>Curso 2</h4><span class="pv-pill">1º mês grátis</span></div><div class="pv-price">R$ 29,90 <small>por mês</small></div><ul>${li('Benefícios a definir pelo fundador')}</ul></div>
  <div class="pv-plan"><div class="row between"><h4>Curso 3</h4><span class="pv-pill">1º mês grátis</span></div><div class="pv-price">R$ 49,90 <small>por mês</small></div><ul>${li('Benefícios a definir pelo fundador')}</ul></div>
  <p class="muted small center">Mesma tabela, mesmo Pix e mesmo Painel do selo verde. Só muda o nome do produto.</p>`);

const LEGENDA = sheet('O que cada selo quer dizer', `<div class="pv-legend">
  <div>${SELO.azul}<span><b>Azul</b> · técnico ou tecnólogo verificado. Só o fundador concede.</span></div>
  <div>${SELO.amarelo}<span><b>Amarelo</b> · estudante de radiologia.</span></div>
  <div>${SELO.verde}<span><b>Verde</b> · assinante UniRad (Básico, Plus ou Cortesia).</span></div>
  <div><span class="ochk"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 1.5l2.4 1.7 2.9-.3 1.2 2.7 2.7 1.2-.3 2.9L22.6 12l-1.7 2.4.3 2.9-2.7 1.2-1.2 2.7-2.9-.3L12 22.5l-2.4-1.7-2.9.3-1.2-2.7-2.7-1.2.3-2.9L1.4 12l1.7-2.4-.3-2.9 2.7-1.2 1.2-2.7 2.9.3z" fill="#1fa85a"/><path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg></span><span><b>Verde de pontas</b> · conta oficial do UniRad (como já é hoje).</span></div>
  <div><span style="width:16px;text-align:center">—</span><span><b>Anônimo</b> · nunca mostra selo, nem se a pessoa paga.</span></div></div>`);

const req = (n, plano, valor, cod, quando, extra = '') => `<div class="acard"><div class="arow" style="align-items:flex-start;gap:8px"><span><b>${n}</b><br><small class="muted">${plano} · ${valor} · código ${cod} · ${quando}</small></span><span class="atag warn">Aguardando</span></div>${extra}<div class="arow gap8" style="margin-top:10px;justify-content:flex-start"><button class="btn small">Ativar 1 mês</button><button class="btn out small">Recusar</button><button class="btn out small">Conversar</button></div></div>`;
const PAINEL = (tabs) => sheet('Painel do fundador', `${tabs}
  <div class="agrid"><div class="astat"><div class="muted small">Pix para conferir</div><div class="av" style="color:#b26a00">2</div></div><div class="astat"><div class="muted small">Selos ativos</div><div class="av">37</div><div class="small ok">12 no mês grátis</div></div><div class="astat"><div class="muted small">Vencem em 7 dias</div><div class="av">5</div></div><div class="astat"><div class="muted small">Recebido no mês</div><div class="av">R$ 247,50</div></div></div>
  <div class="segtabs"><button class="on">Pix (2)</button><button>A vencer</button><button>Ativos</button><button>Vencidos</button></div>
  ${req('Marina Lopes', 'Básico', 'R$ 9,90', 'UR-4F7K', 'hoje 14:32', '<small class="muted" style="display:block;margin-top:6px">Pagou em nome de: Marina L. Souza</small>')}
  ${req('Pedro Nunes', 'Curso 2', 'R$ 29,90', 'UR-9Q2B', 'ontem 19:05')}
  <div class="acard"><div class="arow"><span><b>Carlos Souza</b><br><small class="muted">Básico · vence 17/12 · não avisou Pix</small></span><span class="atag bad">Vence em 3 dias</span></div><div class="arow gap8" style="margin-top:10px;justify-content:flex-start"><button class="btn out small">Renovar 1 mês</button><button class="btn out small">Lembrar</button><button class="btn out small danger">Tirar selo agora</button></div></div>
  <p class="muted small">Confira no extrato do seu banco o valor e o código antes de ativar. "Ativar" soma 1 mês a partir do fim do prazo atual (nunca perde dias). O selo sai sozinho quando vence.</p>`);

(async () => {
  const br = await chromium.launch(); const stamp = Date.now();
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let n = 0;
  const conta = async (nome, theme, role = 'Técnico em Radiologia') => {
    try { sql('DELETE FROM pw_log'); } catch {}
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
    await c.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, theme);
    const pg = await c.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.goto(B + '/api/health');
    let r; for (let i = 0; i < 5; i++) { r = await api(pg, 'POST', '/api/signup', { name: nome, email: `pv${n++}x${stamp}${i}@ex.com`, crtr: String(10000 + Math.floor(Math.random() * 80000)) + 'T', role, region: 19, password: 'senha12345', consent: true, fill: 5000, anon: false }); if (r.s === 201) break; }
    const me = (await api(pg, 'GET', '/api/me')).d.user;
    return { c, pg, me, errs };
  };
  const boot = async (pg) => { await pg.goto(B + '/'); await sleep(1200); await pg.waitForSelector('.splash', { state: 'detached', timeout: 12000 }).catch(() => {}); await sleep(700); await pg.addStyleTag({ content: CSS }); };
  const tagPrev = (pg) => pg.evaluate(() => { if (!document.querySelector('.pv-tag')) document.body.insertAdjacentHTML('beforeend', '<span class="pv-tag">PRÉVIA</span>'); });
  const shot = async (pg, nome) => { await tagPrev(pg); await sleep(250); await pg.screenshot({ path: path.join(OUT, nome) }); console.log('ok', nome); };
  const overlay = async (pg, html) => { await pg.evaluate((h) => { document.querySelectorAll('.pvxsheet').forEach((e) => e.remove()); document.body.insertAdjacentHTML('beforeend', h); }, html); };

  /* posts de exemplo (só no banco local) */
  const F = await conta('Fundador Prévia', 'claro');
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${F.me.id}'`);
  const M = await conta('Marina Lopes', 'claro');
  const C = await conta('Carlos Souza', 'claro');
  const E = await conta('Bia Ramos', 'claro');
  sql(`UPDATE users SET verified = 1 WHERE id = '${C.me.id}'`);
  await api(M.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: 'Meu plantão de sábado foi trocado sem aviso de novo. Alguém sabe se pode? (post anônimo: não mostra selo)' });
  await api(E.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Estou no 3º semestre do curso técnico. Quem tem dica de estágio em Manaus?' });
  await api(C.pg, 'POST', '/api/posts', { cat: 'vagas', scope: 'brasil', anon: false, text: 'Vaga de técnico em tomografia, plantão 12x36, zona sul. Chama no chat.' });
  await api(M.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Bom dia, colegas! Hoje tem reunião do sindicato às 18h.' });
  await api(F.pg, 'POST', '/api/posts', { cat: 'novidade', scope: 'brasil', anon: false, official: true, text: 'Novidade: selo verde chegando ao UniRad.' });

  const selos = (pg) => pg.evaluate(({ S }) => {
    const put = (name, html, role) => document.querySelectorAll('.pwho .name, .pname, .sgp b').forEach((el) => {
      if (el.textContent.trim().startsWith(name)) { el.querySelectorAll('.vchk,.nselo').forEach((x) => x.remove()); const ln = el.querySelector('.linkname'); if (ln) ln.insertAdjacentHTML('afterend', html); else el.insertAdjacentHTML('beforeend', html); }
    });
    put('Marina Lopes', S.verde); put('Carlos Souza', S.azul); put('Bia Ramos', S.amarelo); put('Fundador Prévia', S.azul);
  }, { S: SELO });

  for (const th of ['claro', 'escuro']) {
    const s = th;
    /* 1 feed com os selos */
    const V = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: await F.c.storageState() });
    await V.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, th);
    const pg = await V.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await boot(pg);
    const first = await pg.$('.post'); if (first) await first.evaluate((e) => e.scrollIntoView({ block: 'start' }));
    await pg.evaluate(() => window.scrollBy(0, -70)); await sleep(300);
    const go = async (i) => { await pg.evaluate((i) => { const p = document.querySelectorAll('.post')[i]; if (p) window.scrollTo(0, p.getBoundingClientRect().top + window.scrollY - 190); }, i); await sleep(400); };
    await go(1); await selos(pg); await shot(pg, `planos-selo-1-feed-selos-${s}.png`);
    await go(3); await selos(pg); await shot(pg, `planos-selo-1b-feed-estudante-e-anonimo-${s}.png`);
    await overlay(pg, LEGENDA); await shot(pg, `planos-selo-2-legenda-selos-${s}.png`);
    await pg.evaluate(() => document.querySelectorAll('.pvxsheet').forEach((e) => e.remove()));

    /* 3-6 telas da pessoa (conta da Marina) */
    const MV = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block', storageState: await M.c.storageState() });
    await MV.addInitScript((t) => { localStorage.setItem('unirad-tema', t); localStorage.setItem('unirad-push-ask', String(Date.now())); localStorage.setItem('unirad_inst_hide', String(Date.now() + 9e9)); localStorage.setItem('unirad_chtip', '1'); localStorage.setItem('unirad_ofc_sg', '1'); }, th);
    const mp = await MV.newPage(); mp.on('pageerror', (e) => errs.push(e.message));
    await boot(mp);
    await mp.click('.nav button[data-t="perfil"]'); await sleep(900); await mp.addStyleTag({ content: CSS });
    await selos(mp);
    await mp.evaluate(() => {
      const l = [...document.querySelectorAll('.prof .list')][0];
      if (l) l.insertAdjacentHTML('afterbegin', '<button class="lrow" id="pvrow" style="box-shadow:inset 4px 0 0 #1fa85a"><span>Selo verde e planos<small class="muted">Básico · mês grátis até 14/01/2027</small></span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg></button>');
      const h = document.querySelector('.prof h4.usec'); if (h) window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 330);
    });
    await mp.evaluate(() => window.scrollTo(0, 0)); await sleep(300); await shot(mp, `planos-selo-3-perfil-selo-verde-${s}.png`);
    await sleep(1500); await mp.evaluate(() => { const r = document.getElementById('pvrow'); if (r) r.scrollIntoView({ block: 'center' }); }); await sleep(500);
    await shot(mp, `planos-selo-3b-perfil-entrada-planos-${s}.png`);
    await mp.evaluate(() => window.scrollTo(0, 0));
    await overlay(mp, PLANOS); await shot(mp, `planos-selo-4-escolher-plano-${s}.png`);
    await overlay(mp, PIX); await shot(mp, `planos-selo-5-pagar-pix-${s}.png`);
    await overlay(mp, ESPERA); await shot(mp, `planos-selo-6-aviso-enviado-${s}.png`);
    await overlay(mp, CORTESIA); await shot(mp, `planos-selo-7-cortesia-${s}.png`);
    await overlay(mp, CURSOS); await shot(mp, `planos-selo-9-vendedor-cursos-${s}.png`);

    /* 8 Painel do fundador, aba nova "Selos" (abas reais + aba nova) */
    await pg.click('.nav button[data-t="perfil"]'); await sleep(700);
    await pg.click('.prof [data-action="open-admin"]'); await sleep(1200);
    const tabs = await pg.evaluate(() => { const t = document.querySelector('.utabs.adm'); if (!t) return ''; t.querySelectorAll('button').forEach((b) => b.classList.remove('on')); t.querySelector('button:last-child').insertAdjacentHTML('beforebegin', '<button class="on">Selos <i class="cnt">2</i></button>'); return t.outerHTML.replace('class="utabs adm"', 'class="utabs adm" id="pvtabs"'); });
    await pg.evaluate(() => { document.querySelectorAll('.overlay').forEach((e) => { if (!e.classList.contains('pvxsheet')) e.remove(); }); });
    await overlay(pg, PAINEL(tabs)); await pg.addStyleTag({ content: CSS }); await pg.evaluate(() => { const t = document.getElementById('pvtabs'); if (t) t.scrollLeft = 999; }); await shot(pg, `planos-selo-8-painel-fundador-${s}.png`);
    if (errs.length) console.log('erros JS', errs);
    await V.close(); await MV.close();
  }
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
