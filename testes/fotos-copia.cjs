/* Cópia de segurança das fotos (depósito R2 separado "unirad-fotos-copia"):
   - foto nova é copiada na hora; a rotina diária copia o que faltar (a 1ª vez, todas) sem reler as já conferidas;
   - foto apagada no app vai para "apagadas/AAAA-MM-DD/" e fica 30 dias; depois a rotina apaga;
   - foto de status vencido (que não é usada em mais nada) sai da cópia na hora, sem lixeira;
   - o Painel mostra quantas fotos foram copiadas.
   1) sem servidor, com depósitos simulados; 2) no servidor local (wrangler dev em :8787 com a ligação PHOTOS_COPIA).
   Antes: falha. Depois: passa.  Uso: node testes/fotos-copia.cjs */
const { execSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), B = 'http://127.0.0.1:8787';
let ok = 0, fail = 0; const check = (n, c, i = '') => { c ? ok++ : fail++; console.log((c ? 'OK   ' : 'FALHA') + ' ' + n + (i !== '' && !c ? '  — ' + i : '')); };
const sql = (q) => JSON.parse(execSync(`npx wrangler d1 execute unirad-db --local --json --command "${q}"`, { cwd: ROOT, stdio: 'pipe' }).toString())[0].results;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = () => {
  const m = new Map(), ops = { put: 0, head: 0, get: 0 };
  return { m, ops, put: async (k, v, o) => { ops.put++; m.set(k, { v: Buffer.from(v instanceof ArrayBuffer ? new Uint8Array(v) : v), o }); }, head: async (k) => { ops.head++; return m.has(k) ? {} : null; },
    get: async (k) => { ops.get++; const x = m.get(k); return x ? { arrayBuffer: async () => x.v, httpMetadata: (x.o || {}).httpMetadata || {} } : null; }, delete: async (ks) => { for (const k of [].concat(ks)) m.delete(k); },
    list: async ({ prefix }) => ({ objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false }) };
};
const dbFalso = (uploads) => {
  const cfg = new Map(); const st = { lidas: 0 };
  return { st, cfg, prepare(q) { let a = []; const o = { bind: (...x) => { a = x; return o; },
    all: async () => { if (/FROM uploads WHERE rowid > \?/.test(q)) { const rows = uploads.filter((u) => u.rid > a[0]).slice(0, a[1]); st.lidas += rows.length; return { results: rows.map((u) => ({ rid: u.rid, key: u.key })) }; } return { results: [] }; },
    first: async () => (/FROM config/.test(q) ? (cfg.has('copia_fotos') ? { v: cfg.get('copia_fotos') } : null) : null),
    run: async () => { if (/INSERT INTO config/.test(q)) cfg.set('copia_fotos', a[0]); return {}; } }; return o; } };
};

(async () => {
  let M = null;
  try { M = await import(path.join(ROOT, 'worker/fotocopia.js')); } catch (e) { check('módulo da cópia das fotos existe', false, String(e.message).slice(0, 120)); }
  if (M) {
    const P = r2(), C = r2();
    const ups = Array.from({ length: 1203 }, (_, i) => ({ rid: i + 1, key: `foto${i}.jpg` }));
    for (const u of ups) await P.put(u.key, Buffer.from('img' + u.key), { httpMetadata: { contentType: 'image/jpeg' } });
    await C.put('foto5.jpg', Buffer.from('img' + 'foto5.jpg'));
    P.m.delete('foto7.jpg'); /* apagada no principal antes da 1ª cópia */
    const DB = dbFalso(ups), env = { DB, PHOTOS: P, PHOTOS_COPIA: C };
    const r1 = await M.copiaRotina(env, { now: Date.parse('2026-12-23T07:00:00Z') });
    check('1ª rotina copia todas as fotos que já existem (menos a já copiada e a já apagada)', r1.copiadas === 1201 && C.m.has('foto0.jpg') && C.m.has('foto1202.jpg') && !C.m.has('foto7.jpg'), JSON.stringify(r1));
    check('a cópia é igual à original', C.m.get('foto10.jpg').v.toString() === 'imgfoto10.jpg');
    const lidas1 = DB.st.lidas;
    ups.push({ rid: 1204, key: 'nova.jpg' }); await P.put('nova.jpg', Buffer.from('imgnova'));
    const r2b = await M.copiaRotina(env, { now: Date.parse('2026-12-24T07:00:00Z') });
    check('rotina seguinte só confere as fotos novas (não relê as antigas)', r2b.conferidas === 1 && r2b.copiadas === 1 && DB.st.lidas - lidas1 === 1 && C.m.has('nova.jpg'), JSON.stringify(r2b));
    const e2 = JSON.parse(DB.cfg.get('copia_fotos'));
    check('guarda o total copiado e a data da conferência', e2.copiadas === 1202 && e2.t === Date.parse('2026-12-24T07:00:00Z'), JSON.stringify(e2));
    /* lixeira */
    const n = await M.copiaParaLixeira(env, ['foto1.jpg', 'naoexiste.jpg'], Date.parse('2026-12-01T10:00:00Z'));
    await M.copiaParaLixeira(env, ['foto2.jpg'], Date.parse('2026-12-20T10:00:00Z'));
    check('foto apagada no app vai para a lixeira da cópia com a data', n === 1 && !C.m.has('foto1.jpg') && C.m.has('apagadas/2026-12-01/foto1.jpg') && C.m.get('apagadas/2026-12-01/foto1.jpg').v.toString() === 'imgfoto1.jpg');
    await M.copiaRotina(env, { now: Date.parse('2026-12-31T07:00:00Z') });
    check('com menos de 30 dias, continua na lixeira', C.m.has('apagadas/2026-12-01/foto1.jpg') && C.m.has('apagadas/2026-12-20/foto2.jpg'));
    const r3 = await M.copiaRotina(env, { now: Date.parse('2027-01-02T07:00:00Z') });
    check('passados 30 dias, a rotina apaga da lixeira (e só a vencida)', r3.apagadas === 1 && !C.m.has('apagadas/2026-12-01/foto1.jpg') && C.m.has('apagadas/2026-12-20/foto2.jpg'), JSON.stringify(r3));
    check('sem o depósito da cópia, nada acontece', (await M.copiaRotina({ DB, PHOTOS: P })).off === true);
  }

  /* servidor local */
  const { chromium } = require('playwright');
  try { sql('DELETE FROM pw_log'); } catch { /* ok */ }
  const getCopia = (key) => { const f = path.join(os.tmpdir(), `cp-${Date.now()}-${Math.random().toString(36).slice(2)}`); try { execSync(`npx wrangler r2 object get unirad-fotos-copia/${key} --local --file ${f}`, { cwd: ROOT, stdio: 'pipe' }); const b = fs.readFileSync(f); fs.unlinkSync(f); return b; } catch { return null; } };
  const br = await chromium.launch(); const c = await br.newContext(); const pg = await c.newPage(); await pg.goto(B + '/api/health');
  const api = (mt, u, b) => pg.evaluate(async ({ mt, u, b }) => { const r = await fetch(u, { method: mt, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); let d = null; try { d = await r.json(); } catch { /* vazio */ } return { s: r.status, d }; }, { mt, u, b });
  const s = await api('POST', '/api/signup', { idade: true, name: 'Fundador Exemplo Fotos', email: `fc${Date.now()}@exemplo.com`, crtr: String(100000 + Math.floor(Math.random() * 800000)) + 'T', role: 'Técnico em Radiologia', region: 7, password: 'senha12345', fill: 5000, anon: false });
  sql(`UPDATE users SET is_admin = 1, verified = 1 WHERE id = '${s.d.user.id}'`);
  const sobe = () => pg.evaluate(async () => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); x.fillRect(0, 0, 64, 64); const b = await new Promise((r) => cv.toBlob(r, 'image/png')); return (await (await fetch('/api/upload', { method: 'POST', body: b })).json()).key; });
  const k1 = await sobe(); await sleep(1500);
  const orig = (() => { const f = path.join(os.tmpdir(), `or-${Date.now()}`); execSync(`npx wrangler r2 object get unirad-fotos/${k1} --local --file ${f}`, { cwd: ROOT, stdio: 'pipe' }); const b = fs.readFileSync(f); fs.unlinkSync(f); return b; })();
  const cp1 = getCopia(k1);
  check('servidor: foto nova é copiada na hora do envio', cp1 && cp1.equals(orig), String(cp1 && cp1.length));
  /* post com foto, depois apagado: a cópia vai para a lixeira */
  const po = await api('POST', '/api/posts', { cat: 'geral', scope: 'brasil', anon: false, text: 'Post de teste com foto da cópia', image: k1 });
  const del = await api('DELETE', `/api/posts/${po.d.id}`);
  await sleep(1500);
  const hoje = new Date().toISOString().slice(0, 10);
  check('servidor: foto apagada sai da cópia e vai para a lixeira (30 dias)', [200, 201].includes(po.s) && del.s === 200 && !getCopia(k1) && !!getCopia(`apagadas/${hoje}/${k1}`), JSON.stringify([po.s, del.s]));
  /* status com foto, vencido: sai da cópia sem lixeira */
  const k2 = await sobe(); await sleep(1200);
  const stt = await api('POST', '/api/stories', { image: k2, text: '' });
  check('servidor: status com foto publicado (foto copiada)', [200, 201].includes(stt.s) && !!getCopia(k2), JSON.stringify(stt).slice(0, 120));
  sql(`UPDATE stories SET created_at = ${Date.now() - 3 * 86400000} WHERE image = '${k2}'`);
  await fetch(B + '/__scheduled?cron=0+7+*+*+*').catch(() => {}); await sleep(6000);
  check('servidor: status vencido tira a foto da cópia, sem lixeira', !getCopia(k2) && !getCopia(`apagadas/${hoje}/${k2}`));
  /* Painel */
  let bk; for (let i = 0; i < 40; i++) { bk = await api('GET', '/api/admin/backup'); if (bk.d && bk.d.fotos && bk.d.fotos.t) break; await sleep(3000); } /* a rotina roda junto com o backup */
  check('Painel: mostra quantas fotos foram copiadas', bk.s === 200 && bk.d.fotos && bk.d.fotos.copiadas >= 0 && bk.d.fotos.t > 0, JSON.stringify(bk.d && bk.d.fotos));
  await br.close();
  console.log(`\n${ok} OK, ${fail} FALHA`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
