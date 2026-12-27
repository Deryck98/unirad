/* Aviso de versão nova + "Atualizado às" no Painel + comentários de 600 caracteres.
   Versão: o sw.js novo espera (não assume sozinho), responde a versão e assume quando o app pede ('pular').
   Celular (iPhone 13): faixa "Nova versão do UniRad pronta" com "Atualizar" (e X que não bloqueia nada);
   ao atualizar, recarrega e mostra "UniRad atualizado" (só quando a versão mudou); Perfil › Configurações mostra
   "Versão NNN" e "Procurar atualização"; puxar para atualizar mostra "Atualizado".
   Painel › Visão: "Atualizar" com carregando, "Atualizado às HH:MM" (Manaus) e o aviso de erro de rede.
   Comentários: limite 600 no app e no servidor (um valor só, em limites.js), contador perto do limite, até 4 linhas
   com "ver mais" na janela de comentários e o texto inteiro no post aberto.
   Antes: falha. Depois: passa. Precisa do wrangler dev em :8787. Uso: node testes/atualizacao.cjs
   Durante o teste o sw.js é trocado por um instante (versão de mentira) e volta ao original no fim. */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = 'http://127.0.0.1:8787';
const ROOT = path.join(__dirname, '..');
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' ? '  — ' + i : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sql = (q) => execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } }).toString();
const rows = (q) => { try { return JSON.parse(sql(q))[0].results; } catch { return []; } };
const api = (pg, m, u, b) => pg.evaluate(async ({ m, u, b }) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); const tx = await r.text(); let d = null; try { d = JSON.parse(tx); } catch {} return { s: r.status, d, tx }; }, { m, u, b });
const SWF = path.join(ROOT, 'sw.js');
const SW0 = fs.readFileSync(SWF, 'utf8');
const restaura = () => { try { if (fs.readFileSync(SWF, 'utf8') !== SW0) fs.writeFileSync(SWF, SW0); } catch { /* ok */ } };
process.on('exit', restaura); process.on('SIGINT', () => { restaura(); process.exit(1); });

/* texto de 600 caracteres, sem nomes de pessoas */
const LONGO = ('Plantão de hoje: aparelho de raio X voltou a funcionar depois da manutenção e a fila andou. Lembrem de conferir o dosímetro e de registrar cada exame no sistema. ').repeat(5).slice(0, 599) + '.';

(async () => {
  const swv = Number((SW0.match(/unirad-v(\d+)/) || [])[1]);
  check('sw.js v227 ou mais nova', swv >= 227, String(swv));
  const inst = (SW0.match(/addEventListener\('install'[\s\S]*?\n\}\);/) || [''])[0];
  check('sw.js: versão nova espera (não assume sozinha ao instalar)', !!inst && !/skipWaiting/.test(inst));
  check('sw.js: assume quando o app pede e responde a versão', /tipo === 'pular'\) self\.skipWaiting\(\)/.test(SW0) && /tipo === 'versao'/.test(SW0));
  let lim = ''; try { lim = fs.readFileSync(path.join(ROOT, 'limites.js'), 'utf8'); } catch { lim = ''; }
  check('limite do comentário num lugar só (limites.js = 600)', /export const COMENTARIO_MAX = 600;/.test(lim));
  check('sw.js guarda limites.js para o modo sem internet', /'limites\.js'/.test(SW0));
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), wk = fs.readFileSync(path.join(ROOT, 'worker/index.js'), 'utf8');
  check('app e servidor usam o mesmo valor (sem 300 escrito no comentário)', /from '\.\/limites\.js'/.test(app) && /from '\.\.\/limites\.js'/.test(wk) && !/id="cin" maxlength="300"/.test(app) && !/'comment' \? 300/.test(app));

  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const br = await chromium.launch(); const stamp = Date.now(); let k = 0; const erros = [];
  const conta = async (nome) => {
    const c = await br.newContext({ serviceWorkers: 'block' }); const pg = await c.newPage(); await pg.goto(B + '/api/health');
    const r = await api(pg, 'POST', '/api/signup', { idade: true, name: nome, email: `at${k++}x${stamp}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 8, password: 'senha12345', fill: 5000, anon: false });
    const me = r.s === 201 ? (await api(pg, 'GET', '/api/me')).d : null; if (!me) console.log('cadastro falhou', nome, r.s, r.tx.slice(0, 200));
    return { c, pg, id: me && me.user.id };
  };
  /* nomes inventados */
  const A = await conta('Heitor Sampaio'), Bp = await conta('Irene Lobato');
  sql(`UPDATE users SET verified = 1 WHERE id IN ('${A.id}','${Bp.id}')`);
  await api(A.pg, 'POST', `/api/users/${Bp.id}/follow`); await api(Bp.pg, 'POST', `/api/users/${A.id}/follow`);

  /* ---------- servidor: 600 caracteres ---------- */
  const po = await api(A.pg, 'POST', '/api/posts', { cat: 'geral', scope: 'regiao', anon: false, text: 'Post para comentários longos ' + stamp });
  const pid = po.d && po.d.id;
  const c1 = await api(Bp.pg, 'POST', `/api/posts/${pid}/comments`, { text: LONGO, anon: false });
  const c2 = await api(Bp.pg, 'POST', `/api/posts/${pid}/comments`, { text: LONGO + ' e mais um pouco', anon: true });
  const c3 = await api(A.pg, 'POST', `/api/posts/${pid}/comments`, { text: LONGO, anon: false, parent: c1.d && c1.d.id });
  const c4 = await api(Bp.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'Comentário curto.', anon: false });
  const len = (id) => Number((rows(`SELECT length(text) AS n FROM comments WHERE id = '${id}'`)[0] || {}).n || 0);
  check('servidor guarda comentário de 600 caracteres inteiro', len(c1.d && c1.d.id) === 600, String(len(c1.d && c1.d.id)));
  check('servidor guarda resposta de 600 caracteres inteira', len(c3.d && c3.d.id) === 600, String(len(c3.d && c3.d.id)));
  check('comentário anônimo: corta em 600, não em 300', len(c2.d && c2.d.id) === 600, String(len(c2.d && c2.d.id)));
  const ed = await api(Bp.pg, 'PATCH', `/api/comments/${c4.d && c4.d.id}`, { text: LONGO });
  check('editar comentário: aceita 600 caracteres', ed.s < 300 && len(c4.d && c4.d.id) === 600, `${ed.s} ${len(c4.d && c4.d.id)}`);
  const c5 = await api(Bp.pg, 'POST', `/api/posts/${pid}/comments`, { text: 'Outro comentário curto.', anon: false });
  const av = await api(A.pg, 'GET', '/api/notifications?full=1');
  check('aviso no sino com comentário longo: continua funcionando (texto cortado no aviso)', av.s === 200 && Array.isArray(av.d.items), String(av.s));

  /* ---------- celular ---------- */
  sql(`UPDATE users SET is_admin = 1 WHERE id = '${A.id}'`);
  for (const tema of ['claro', 'escuro']) {
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
    await c.addCookies(await A.c.cookies()); await c.addInitScript((t) => { try { localStorage.setItem('unirad-tema', t); } catch {} }, tema);
    const pg = await c.newPage(); pg.on('pageerror', (e) => erros.push(String(e)));
    const abre = async () => { await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500); };
    await abre();
    await pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});

    /* comentários: até 4 linhas e "ver mais" */
    await pg.waitForSelector(`article.post[data-pid="${pid}"] [data-action="open-comments"]`, { timeout: 15000 });
    await pg.$eval(`article.post[data-pid="${pid}"] [data-action="open-comments"]`, (e) => e.click());
    await pg.waitForSelector('#csheet .cmt', { timeout: 10000 }); await sleep(900);
    const cm = await pg.evaluate((id) => { const el = document.querySelector(`#csheet .cmt[data-cid="${id}"] .ctext`); const b = el && el.nextElementSibling; const lh = el ? parseFloat(getComputedStyle(el).lineHeight) : 0; const curto = [...document.querySelectorAll('#csheet .cmt')].find((x) => /Outro comentário curto/.test(x.textContent)); return { h: el ? el.clientHeight : 0, lh, full: el ? el.scrollHeight : 0, mais: !!(b && b.classList.contains('cmais') && !b.hidden && b.textContent === 'ver mais'), curtoMais: !!(curto && curto.querySelector('.cmais:not([hidden])')) }; }, c1.d.id);
    check(`comentário de 600 (${tema}): no máximo 4 linhas + "ver mais"`, cm.mais && cm.h <= cm.lh * 4 + 2 && cm.full > cm.h, JSON.stringify(cm));
    check(`comentário curto (${tema}): sem "ver mais"`, !cm.curtoMais);
    await pg.click(`#csheet .cmt[data-cid="${c1.d.id}"] .cmais`); await sleep(300);
    const ab = await pg.evaluate((id) => { const el = document.querySelector(`#csheet .cmt[data-cid="${id}"] .ctext`); return { cl: el.classList.contains('cclamp'), h: el.clientHeight, full: el.scrollHeight, b: !!document.querySelector(`#csheet .cmt[data-cid="${id}"] .cmais`) }; }, c1.d.id);
    check(`"ver mais" (${tema}): abre o resto`, !ab.cl && !ab.b && ab.h >= ab.full - 2, JSON.stringify(ab));
    /* contador perto do limite */
    await pg.fill('#cin', 'Comentário curto');
    check(`contador (${tema}): escondido longe do limite`, await pg.evaluate(() => document.getElementById('ccnt').hidden));
    await pg.fill('#cin', LONGO + ' passa do limite');
    const ct = await pg.evaluate(() => { const i = document.getElementById('cin'), o = document.getElementById('ccnt'); return { max: i.maxLength, n: i.value.length, t: o.textContent, on: !o.hidden, lim: o.classList.contains('lim') }; });
    check(`caixa de comentário (${tema}): limite 600`, ct.max === 600 && ct.n === 600, JSON.stringify(ct));
    check(`contador (${tema}): "600/600" no limite`, ct.on && ct.t === '600/600' && ct.lim, JSON.stringify(ct));
    await pg.fill('#cin', ''); await pg.goBack(); await sleep(700);
    /* post aberto: texto inteiro */
    await pg.evaluate((id) => { const b = document.createElement('button'); b.dataset.action = 'sr-post'; b.dataset.id = id; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }, pid);
    await pg.waitForSelector(`.pvcm .cmt[data-cid="${c3.d.id}"]`, { timeout: 10000 }).catch(() => {});
    await pg.evaluate((id) => { const b = document.querySelector(`.pvcm .cmt[data-cid="${id}"]`); if (b) return; const t = document.querySelector('.pvcm [data-action="toggle-replies"]'); if (t) t.click(); }, c3.d.id); await sleep(500);
    const pv = await pg.evaluate((id) => { const el = document.querySelector(`.pvcm .cmt[data-cid="${id}"] .ctext`); return el ? { cl: el.classList.contains('cclamp'), h: el.clientHeight, full: el.scrollHeight, n: el.textContent.length } : null; }, c1.d.id);
    check(`post aberto (${tema}): comentário de 600 inteiro, sem "ver mais"`, !!pv && !pv.cl && pv.n >= 600 && pv.h >= pv.full - 2, JSON.stringify(pv));
    await pg.goBack(); await sleep(700);

    /* puxar para atualizar no Início */
    await pg.evaluate(() => window.scrollTo(0, 0));
    await pg.evaluate(async () => {
      const mk = (y) => new Touch({ identifier: 1, target: document.body, clientX: 190, clientY: y });
      document.dispatchEvent(new TouchEvent('touchstart', { touches: [mk(120)], bubbles: true }));
      for (let y = 140; y <= 320; y += 30) document.dispatchEvent(new TouchEvent('touchmove', { touches: [mk(y)], bubbles: true }));
      await new Promise((r) => setTimeout(r, 50));
      document.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true }));
    });
    const gira = await pg.evaluate(() => !!document.querySelector('.ptr.spin'));
    await pg.waitForFunction(() => { const t = document.getElementById('toast'); return t && t.classList.contains('show') && t.textContent === 'Atualizado'; }, null, { timeout: 8000 }).then(() => true, () => false).then((v) => check(`puxar para atualizar (${tema}): carregando e "Atualizado" no fim`, gira && v, String(gira)));

    /* Configurações: versão e "Procurar atualização" */
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500); await pg.click('[data-action="cfg-open"]'); await sleep(500); /* no celular, Configurações é uma tela própria */
    await pg.waitForFunction(() => /Versão \d+/.test((document.getElementById('vernum') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {});
    const vr = await pg.evaluate(() => { const e = document.getElementById('vernum'); const b = document.querySelector('[data-action="ver-procura"]'); return { t: e ? e.textContent : '', b: b ? b.textContent : '' }; });
    check(`Configurações (${tema}): "Versão ${swv}" e "Procurar atualização"`, vr.t === `Versão ${swv}` && vr.b === 'Procurar atualização', JSON.stringify(vr));
    await pg.click('[data-action="ver-procura"]');
    await pg.waitForFunction(() => { const t = document.getElementById('toast'); return t && t.classList.contains('show') && /Você já está na versão mais recente/.test(t.textContent); }, null, { timeout: 15000 }).then(() => true, () => false).then((v) => check(`"Procurar atualização" (${tema}): "Você já está na versão mais recente"`, v));

    /* versão nova: troca o sw.js por um instante */
    const nova = swv + 1000 + (tema === 'claro' ? 0 : 1);
    fs.writeFileSync(SWF, SW0.replace(/unirad-v\d+/, `unirad-v${nova}`));
    await sleep(1200);
    await pg.click('[data-action="ver-procura"]');
    const fx = await pg.waitForFunction(() => { const b = document.getElementById('verbar'); return b && !b.hidden && b.offsetHeight > 0; }, null, { timeout: 20000 }).then(() => true, () => false);
    const fb = await pg.evaluate(() => { const b = document.getElementById('verbar'), n = document.querySelector('.nav'); if (!b) return null; const r = b.getBoundingClientRect(), rn = n.getBoundingClientRect(); return { t: b.textContent, up: !!b.querySelector('[data-action="ver-atualizar"]'), acima: r.bottom <= rn.top + 1, h: r.height }; });
    check(`faixa (${tema}): "Nova versão do UniRad pronta" com "Atualizar", acima da barra de baixo`, fx && !!fb && /Nova versão do UniRad pronta/.test(fb.t) && fb.up && fb.acima, JSON.stringify(fb));
    await pg.goBack(); await sleep(700); /* fecha Configurações */
    /* não bloqueia: a barra de baixo continua funcionando */
    await pg.click('.nav [data-action="tab"][data-t="inicio"]'); await sleep(800);
    check(`faixa (${tema}): não bloqueia a barra de baixo`, await pg.evaluate(() => !document.querySelector('main.prof') && !!document.getElementById('verbar') && !document.getElementById('verbar').hidden));
    await pg.click('#verbar [data-action="ver-fechar"]'); await sleep(300);
    check(`faixa (${tema}): o X fecha`, await pg.evaluate(() => document.getElementById('verbar').hidden));
    /* próxima abertura: volta */
    await pg.reload(); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    const volta = await pg.waitForFunction(() => { const b = document.getElementById('verbar'); return b && !b.hidden; }, null, { timeout: 8000 }).then(() => true, () => false);
    check(`faixa (${tema}): volta na próxima abertura`, volta);
    await pg.click('#verbar [data-action="ver-atualizar"]');
    await pg.waitForFunction(() => !document.querySelector('.splash') && document.getElementById('toast') && /UniRad atualizado/.test(document.getElementById('toast').textContent) && document.getElementById('toast').classList.contains('show'), null, { timeout: 20000 })
      .then(() => true, () => false).then((v) => check(`"Atualizar" (${tema}): recarrega e mostra "UniRad atualizado"`, v));
    const ver2 = await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { w: !!(r && r.waiting), b: !!(document.getElementById('verbar') && !document.getElementById('verbar').hidden) }; });
    check(`depois de atualizar (${tema}): sem faixa e sem versão esperando`, !ver2.w && !ver2.b, JSON.stringify(ver2));
    await sleep(3200);
    check(`"UniRad atualizado" (${tema}): some depois de 3 s`, await pg.evaluate(() => !document.getElementById('toast').classList.contains('show')));
    await pg.reload(); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(2500);
    check(`abrir de novo sem versão nova (${tema}): não mostra "UniRad atualizado"`, await pg.evaluate(() => !/UniRad atualizado/.test((document.getElementById('toast') || {}).textContent || '')));
    fs.writeFileSync(SWF, SW0);

    /* Painel › Visão: Atualizar */
    await pg.click('.nav [data-action="tab"][data-t="perfil"]'); await sleep(1500);
    await pg.click('main.prof [data-action="open-admin"]'); await pg.waitForSelector('#aonl', { timeout: 15000 }); await sleep(600);
    const hm = /^Atualizado às \d{2}:\d{2}$/;
    const at0 = await pg.$eval('#aonl .aatu', (e) => e.textContent);
    check(`Painel (${tema}): "Atualizado às HH:MM" ao lado dos números`, hm.test(at0), at0);
    const hManaus = new Date(Date.now() - 4 * 3600000).toISOString().slice(11, 16);
    check(`Painel (${tema}): hora de Manaus`, Math.abs((+at0.slice(-5, -3) * 60 + +at0.slice(-2)) - (+hManaus.slice(0, 2) * 60 + +hManaus.slice(3))) <= 2, `${at0} × ${hManaus}`);
    await pg.click('#aonl [data-action="adm-onl"]');
    const busy = await pg.evaluate(() => { const b = document.querySelector('#aonl [data-action="adm-onl"]'); return !!(b && b.disabled && b.querySelector('.bspin')); });
    check(`Painel (${tema}): "Atualizar" mostra carregando`, busy);
    await pg.waitForFunction(() => { const b = document.querySelector('#aonl [data-action="adm-onl"]'); return b && !b.disabled; }, null, { timeout: 8000 });
    check(`Painel (${tema}): depois, "Atualizado às" de novo`, hm.test(await pg.$eval('#aonl .aatu', (e) => e.textContent)));
    await pg.route('**/api/admin/online', (r) => r.abort());
    await pg.click('#aonl [data-action="adm-onl"]');
    await pg.waitForFunction(() => /Não deu para atualizar\./.test((document.querySelector('#aonl .aatu') || {}).textContent || ''), null, { timeout: 8000 }).then(() => true, () => false).then((v) => check(`Painel (${tema}): erro de rede: "Não deu para atualizar."`, v));
    await pg.unroute('**/api/admin/online');
    await pg.click('#aonl [data-action="adm-onl"]'); await sleep(1200);
    check(`Painel (${tema}): volta ao normal quando a rede volta`, hm.test(await pg.$eval('#aonl .aatu', (e) => e.textContent)));
    await c.close();
  }
  /* login: sem faixa */
  {
    const c = await br.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); const pg = await c.newPage(); pg.on('pageerror', (e) => erros.push(String(e)));
    await pg.goto(B + '/'); await pg.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 15000 }); await sleep(1500);
    check('tela de entrada: sem faixa de versão', await pg.evaluate(() => { const b = document.getElementById('verbar'); return !b || b.hidden; }));
    await c.close();
  }
  restaura();
  check('sw.js voltou ao original', fs.readFileSync(SWF, 'utf8') === SW0);
  check('sem erro de JS', !erros.length, erros.slice(0, 3).join(' | '));
  sql(`UPDATE users SET is_admin = 0 WHERE id = '${A.id}'`);
  await br.close();
  console.log(`\n${ok} ok, ${fail} falhas`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { restaura(); console.log('FALHA parou com erro:', String(e && e.stack || e).slice(0, 500)); console.log(`\n${ok} ok, ${fail + 1} falhas`); process.exit(1); });
