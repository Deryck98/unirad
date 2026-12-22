/* Nível "Fundador UniRad": só a conta do fundador (o administrador mais antigo, a mesma regra da agenda de posts).
   - Todos os benefícios de qualquer plano (Básico, Plus e os que vierem), sem assinatura: temPlano() sempre verdadeiro.
   - Selo verde (o mesmo da conta oficial) no lugar do azul; ao tocar: "Fundador UniRad · Técnico verificado".
   - Para sempre: sem data, sem aviso de renovação, sem pedido, sem preço. Nada de plano ou Cortesia na conta do fundador.
   - Outro administrador NÃO ganha. Ninguém consegue marcar, pedir ou comprar. Anônimo nunca mostra selo.
   - Painel > Usuários: a linha do fundador mostra "Fundador UniRad" (sem data) e continua sem "Suspender".
   Antes: falha (o fundador fica com o azul e "Administrador"); depois: passa.
   Precisa do wrangler dev em :8787. Uso: node testes/fundador-unirad.cjs (leva ~2 min: espera a regra ser relida) */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };

(async () => {
  check('sw.js v215 ou mais nova', Number((fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/unirad-v(\d+)/) || [])[1]) >= 215);
  check('nenhum nome de pessoa no código da regra', !/fundador\s*=\s*['"][A-Za-zÀ-ú]+ [A-Za-zÀ-ú]+/.test(fs.readFileSync(path.join(ROOT, 'worker/selo.js'), 'utf8')));
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); const tag = String(stamp).slice(-6).split('').map((d) => 'abcdefghij'[d]).join('');
  const errs = [];
  const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch {} return { s: r.status, d }; }, { m, u, b });
  let k = 0;
  const conta = async (nome, extra = {}) => {
    const c = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); const pg = await c.newPage();
    pg.on('pageerror', (e) => errs.push(nome + ': ' + e.message));
    await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: `${nome} ${tag}`, email: `fu${k++}x${stamp}@ex.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false, ...extra });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d.user : null;
    return { c, pg, r, id: me && me.id };
  };
  const F = await conta('Renata Fundadora'), A2 = await conta('Otavio Lemos'), P = await conta('Paula Colega');
  check('dados prontos', [F, A2, P].every((x) => x.r.s === 201));
  /* quem era o fundador local antes (para devolver no fim) */
  const antes = rows('SELECT id, created_at FROM users WHERE is_admin = 1 AND suspended = 0 ORDER BY created_at ASC LIMIT 1')[0];
  rows(`UPDATE users SET is_admin = 1, verified = 1, created_at = 1 WHERE id = '${F.id}'`); /* a conta de administrador mais antiga */
  rows(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${A2.id}'`); /* outro administrador, mais novo */
  rows(`UPDATE users SET verified = 1 WHERE id = '${P.id}'`);
  console.log('… esperando o servidor reler quem é o fundador (61 s)'); await sleep(61000);

  try {
    /* ===== o fundador ===== */
    const meF = (await api(F.pg, 'GET', '/api/me')).d.user;
    check('fundador: selo verde "fundador" (no lugar do azul)', meF.verde === 'fundador:T', meF.verde);
    check('fundador: nível Fundador, sem data', meF.selo && meF.selo.fundador && meF.selo.plano === 'fundador' && meF.selo.ate === null, JSON.stringify(meF.selo));
    const meA = (await api(A2.pg, 'GET', '/api/me')).d.user;
    check('outro administrador NÃO ganha o nível', !meA.verde && !meA.selo, JSON.stringify({ v: meA.verde, s: meA.selo }));
    const meP = (await api(P.pg, 'GET', '/api/me')).d.user;
    check('pessoa comum: nada muda (azul, sem selo verde)', meP.verified && !meP.verde && !meP.selo);

    /* benefícios: a regra única temPlano() (Básico, Plus e qualquer plano futuro) */
    const S = await import(path.join(ROOT, 'worker/selo.js'));
    const envF = { DB: { prepare: () => ({ first: async () => ({ id: 'f-1', role: 'Técnico em Radiologia' }) }) } };
    await S.carregaFundador(envF, true);
    check('benefício do Básico vale para o fundador', S.temPlano({ id: 'f-1' }, 'basico'));
    check('benefício do Plus vale para o fundador', S.temPlano({ id: 'f-1' }, 'plus'));
    check('benefício de um plano que ainda vai existir já vale para o fundador', S.temPlano({ id: 'f-1' }, 'plano-futuro'));
    check('sem plano: outra pessoa não tem benefício', !S.temPlano({ id: 'x', verified: 1 }, 'basico'));
    check('Básico não libera o Plus', !S.temPlano({ id: 'x', verified: 1, selo_ate: Date.now() + 1e9, selo_plano: 'basico' }, 'plus'));
    check('Plus libera o Básico', S.temPlano({ id: 'x', verified: 1, selo_ate: Date.now() + 1e9, selo_plano: 'plus' }, 'basico'));

    /* o selo aparece para os outros: perfil, busca, post, comentário */
    const pf = (await api(P.pg, 'GET', `/api/users/${F.id}`)).d.user;
    check('perfil do fundador: selo verde para os outros', pf && pf.verde === 'fundador:T', pf && pf.verde);
    const sr = (await api(P.pg, 'GET', `/api/search?q=${encodeURIComponent('Renata Fundadora ' + tag)}`)).d;
    const srF = ((sr && sr.people) || []).find((x) => x.id === F.id);
    check('busca: selo verde do fundador', srF && srF.verde === 'fundador:T', JSON.stringify(srF || {}).slice(0, 120));
    const po = await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: `Post do fundador ${tag}` });
    const pa = await api(F.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: true, text: `Post anônimo ${tag}` });
    await api(F.pg, 'POST', `/api/posts/${po.d.id}/comments`, { text: `Comentário do fundador ${tag}`, anon: false });
    const feed = (await api(P.pg, 'GET', '/api/posts?view=brasil')).d;
    const fp = (feed.posts || []).find((x) => x.id === po.d.id), fa = (feed.posts || []).find((x) => x.id === pa.d.id);
    check('post: selo verde do fundador', fp && fp.authorVerde === 'fundador:T', JSON.stringify(fp && { v: fp.authorVerde }));
    check('post anônimo do fundador: sem selo nenhum', fa && !fa.authorVerde && !fa.authorVerified, JSON.stringify(fa && { v: fa.authorVerde, ver: fa.authorVerified }));
    const cm = fp && (fp.comments || []).find((c) => /Comentário do fundador/.test(c.text));
    check('comentário: selo verde do fundador', cm && cm.verde === 'fundador:T', JSON.stringify(cm || {}).slice(0, 140));

    /* ninguém marca, pede ou compra; nada de plano ou Cortesia na conta do fundador */
    const r1 = await api(F.pg, 'POST', '/api/admin/selos/cortesia', { id: F.id, on: true });
    check('Painel: marcar Cortesia na conta do fundador é recusado', r1.s === 409, r1.s);
    const r2 = await api(F.pg, 'POST', '/api/admin/selos/renovar', { id: F.id, plano: 'plus' });
    check('Painel: dar plano à conta do fundador é recusado', r2.s === 409, r2.s);
    const r3 = await api(F.pg, 'POST', '/api/admin/selos/tirar', { id: F.id });
    check('Painel: "Tirar selo" do fundador é recusado (dura para sempre)', r3.s === 409, r3.s);
    const r4 = await api(F.pg, 'POST', '/api/selo/pedido', { plano: 'plus' });
    check('o fundador não faz pedido de plano', r4.s === 409, r4.s);
    const r5 = await api(P.pg, 'POST', '/api/selo/pedido', { plano: 'fundador' });
    check('ninguém pede o nível Fundador', r5.s === 403, r5.s);
    const r6 = await api(F.pg, 'POST', '/api/admin/selos/renovar', { id: A2.id, plano: 'fundador' });
    const meA2 = (await api(A2.pg, 'GET', '/api/me')).d.user;
    check('Painel: não existe como dar o nível Fundador a outra conta', !String(meA2.verde || '').startsWith('fundador'), `${r6.s} ${meA2.verde}`);
    const r7 = await api(A2.pg, 'POST', '/api/admin/selos/renovar', { id: F.id, plano: 'basico' });
    check('outro administrador também não mexe no nível do fundador', r7.s === 409, r7.s);
    const meF2 = (await api(F.pg, 'GET', '/api/me')).d.user;
    check('depois de tudo, o fundador continua Fundador UniRad', meF2.verde === 'fundador:T' && meF2.selo.fundador);
    check('nenhuma assinatura ou pedido gravado para o fundador', rows(`SELECT (SELECT COUNT(*) FROM assinaturas WHERE user_id = '${F.id}') + (SELECT COUNT(*) FROM pedidos WHERE user_id = '${F.id}') AS n`)[0].n === 0);

    /* Painel > Usuários */
    const au = (await api(F.pg, 'GET', `/api/admin/users?f=all&q=${encodeURIComponent(tag)}`)).d.users;
    const uF = au.find((x) => x.id === F.id), uA = au.find((x) => x.id === A2.id), uP = au.find((x) => x.id === P.id);
    check('Painel (dados): fundador marcado, outro administrador não', uF && uF.fundador && uA && !uA.fundador && uP && !uP.fundador);

    /* ===== tela ===== */
    await F.pg.goto(B + '/'); await F.pg.waitForTimeout(3000);
    await F.pg.evaluate(() => document.querySelector('[data-action="open-admin"]').click()); await F.pg.waitForTimeout(1200);
    await F.pg.evaluate(() => document.querySelector('[data-action="adm-tab"][data-v="usr"]').click()); await F.pg.waitForTimeout(600);
    await F.pg.evaluate(() => document.querySelector('[data-action="adm-f"][data-v="all"]').click()); await F.pg.waitForTimeout(1200);
    await F.pg.fill('#admq', tag).catch(() => {}); await F.pg.waitForTimeout(1800);
    const lin = await F.pg.evaluate(({ f, a }) => {
      const row = (id) => { const b = document.querySelector(`[data-action="adm-open"][data-id="${id}"]`) || document.querySelector(`[data-id="${id}"]`); return b; };
      return { f: !!row(f), a: !!row(a) };
    }, { f: F.id, a: A2.id });
    const abre = async (id) => { await F.pg.evaluate((id) => { const b = document.querySelector(`#admlist [data-id="${id}"]`); if (b) b.click(); }, id); await F.pg.waitForTimeout(700); return F.pg.evaluate(() => document.querySelector('#admlist').innerText); };
    const tF = await abre(F.id);
    check('Painel na tela: linha do fundador mostra "Fundador UniRad"', /Fundador UniRad/.test(tF), JSON.stringify(lin));
    check('Painel na tela: linha do fundador sem "Suspender" e sem marcar Cortesia', await F.pg.evaluate((id) => !document.querySelector(`[data-action="adm-susp"][data-id="${id}"]`) && !document.querySelector(`[data-action="adm-cortesia"][data-id="${id}"]`), F.id));
    check('Painel na tela: sem data de vencimento para o fundador', !/vence|até \d/i.test(tF.split('Fundador UniRad')[1] ? tF.split('Fundador UniRad')[1].slice(0, 60) : ''));
    const tA = await abre(A2.id);
    check('Painel na tela: outro administrador continua "Administrador"', /Administrador/.test(tA));
    /* perfil do próprio fundador */
    await F.pg.evaluate(() => document.querySelector('.overlay [data-action="close-modal"]')?.click()); await F.pg.waitForTimeout(400);
    await F.pg.evaluate(() => document.querySelector('.nav [data-action="tab"][data-t="perfil"]').click()); await F.pg.waitForTimeout(1500);
    /* desde o "Hobbies e gostos" (sw v223), o selo do fundador é uma faixa fina no perfil; o texto completo abre ao tocar nela */
    const faixa = await F.pg.evaluate(() => { const g = document.querySelector('main.prof .gselo'); return g ? { t: g.innerText, renovar: !!document.querySelector('main.prof [data-action="selo-renovar"]') } : null; });
    if (faixa) { await F.pg.evaluate(() => document.querySelector('main.prof .gselo').click()); await F.pg.waitForTimeout(900); }
    const sb0 = await F.pg.evaluate(() => { const b = [...document.querySelectorAll('.selobox')].pop(); return b ? { t: b.innerText, renovar: !!b.querySelector('[data-action="selo-renovar"]') } : null; });
    const sb = sb0 && faixa ? { t: faixa.t + ' ' + sb0.t, renovar: sb0.renovar || faixa.renovar } : sb0;
    if (faixa) { await F.pg.goBack(); await F.pg.waitForTimeout(700); }
    check('perfil do fundador: "Selo verde · Fundador UniRad", para sempre, sem Renovar', sb && /Fundador UniRad/.test(sb.t) && /para sempre/.test(sb.t) && !sb.renovar && !/R\$|vence/i.test(sb.t), JSON.stringify(sb));
    /* outra pessoa toca no selo */
    await P.pg.goto(B + '/'); await P.pg.waitForTimeout(2500);
    await P.pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'view-user'; b.dataset.id = id; document.body.appendChild(b); b.click(); }, F.id); await P.pg.waitForTimeout(2000);
    const sel = await P.pg.evaluate(() => { const s = document.querySelector('[data-action="selo-info"]'); if (!s) return null; const azul = !!(s.closest('.pname, .phead, .profile, section') || document).querySelector('.pname .vchk'); s.click(); return { v: s.dataset.v, azul }; });
    await P.pg.waitForTimeout(300);
    const toast = await P.pg.evaluate(() => (document.getElementById('toast') || {}).textContent || '');
    check('perfil do fundador visto por outra pessoa: selo verde no lugar do azul', sel && sel.v === 'fundador:T' && !sel.azul, JSON.stringify(sel));
    check('tocar no selo: "Fundador UniRad · Técnico verificado"', /Fundador UniRad · Técnico verificado/.test(toast), toast);
    check('sem erros de JavaScript', !errs.length, errs.join(' | ').slice(0, 300));
  } finally {
    /* devolve a base local como estava */
    rows(`UPDATE users SET is_admin = 0, created_at = ${stamp} WHERE id IN ('${F.id}', '${A2.id}')`);
    if (antes) rows(`UPDATE users SET created_at = ${antes.created_at} WHERE id = '${antes.id}'`);
    await br.close();
  }
  console.log(`\n${ok} OK, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
