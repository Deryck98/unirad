/* Cópia de segurança das fotos: um segundo depósito (R2 "unirad-fotos-copia", ligação PHOTOS_COPIA), separado do principal.
   - Foto nova: copiada na hora do envio.
   - Uma vez por dia: confere as fotos registradas desde a última conferência (pela ordem interna da tabela uploads,
     sem reler as antigas) e copia as que faltarem. A primeira vez copia todas as que já existem.
   - Foto de status: quando o status vence (24 h) e a foto não é usada em mais nada, a cópia sai na hora (sem lixeira).
   - Foto apagada no app: a cópia vai para "apagadas/AAAA-MM-DD/" e fica 30 dias (dá para desfazer um erro); depois some.
   Sem a ligação PHOTOS_COPIA, nada acontece. Não usa tabela nova: o ponto da conferência fica na tabela config. */
export const LIXEIRA_DIAS = 30;
export const LOTE = 500;
const DIA = 86400000;
const ok = (env) => !!(env && env.PHOTOS_COPIA);
const fundo = (env, p) => { if (env.ctx && env.ctx.waitUntil) env.ctx.waitUntil(p.catch(() => {})); else return p.catch(() => {}); };
const dia = (t) => new Date(t).toISOString().slice(0, 10);

/* na hora do envio */
export function copiaNova(env, key, buf, contentType) {
  if (!ok(env) || !key) return;
  return fundo(env, env.PHOTOS_COPIA.put(key, buf, { httpMetadata: { contentType } }));
}
/* status vencido: tira a cópia (sem lixeira) */
export function copiaTira(env, key) {
  if (!ok(env) || !key) return;
  return fundo(env, env.PHOTOS_COPIA.delete(key));
}
/* foto apagada no app: a cópia vai para a lixeira com a data de hoje */
export async function copiaParaLixeira(env, keys, now = Date.now()) {
  if (!ok(env)) return 0;
  let n = 0;
  for (const key of [].concat(keys || []).filter(Boolean)) {
    const o = await env.PHOTOS_COPIA.get(key);
    if (!o) continue;
    await env.PHOTOS_COPIA.put(`apagadas/${dia(now)}/${key}`, await o.arrayBuffer(), { httpMetadata: o.httpMetadata, customMetadata: { apagada: String(now) } });
    await env.PHOTOS_COPIA.delete(key);
    n++;
  }
  return n;
}
export const copiaParaLixeiraFundo = (env, keys) => (ok(env) ? fundo(env, copiaParaLixeira(env, keys)) : undefined);

/* rotina diária */
export async function copiaRotina(env, { now = Date.now(), maxLotes = 20 } = {}) {
  if (!ok(env)) return { off: true };
  const cfg = await env.DB.prepare("SELECT v FROM config WHERE k = 'copia_fotos'").first();
  const st = cfg ? JSON.parse(cfg.v) : { rowid: 0, copiadas: 0 };
  let copiadas = 0, conferidas = 0;
  for (let l = 0; l < maxLotes; l++) {
    const r = await env.DB.prepare('SELECT rowid AS rid, key FROM uploads WHERE rowid > ? ORDER BY rowid LIMIT ?').bind(st.rowid, LOTE).all();
    for (const x of r.results) {
      conferidas++;
      st.rowid = x.rid;
      if (await env.PHOTOS_COPIA.head(x.key)) continue;
      const o = await env.PHOTOS.get(x.key);
      if (!o) continue; /* já foi apagada no principal */
      await env.PHOTOS_COPIA.put(x.key, await o.arrayBuffer(), { httpMetadata: o.httpMetadata });
      copiadas++;
    }
    if (r.results.length < LOTE) break;
  }
  /* lixeira: apaga o que está lá há mais de 30 dias */
  const corte = dia(now - LIXEIRA_DIAS * DIA);
  let apagadas = 0, cursor;
  for (let p = 0; p < 20; p++) {
    const lst = await env.PHOTOS_COPIA.list({ prefix: 'apagadas/', cursor, limit: 1000 });
    const velhas = lst.objects.map((o) => o.key).filter((k) => k.slice(9, 19) < corte);
    for (let i = 0; i < velhas.length; i += 500) await env.PHOTOS_COPIA.delete(velhas.slice(i, i + 500));
    apagadas += velhas.length;
    if (!lst.truncated) break;
    cursor = lst.cursor;
  }
  st.copiadas = (st.copiadas || 0) + copiadas; st.t = now; st.ultimas = copiadas; st.conferidas = conferidas; st.lixo = apagadas;
  await env.DB.prepare("INSERT INTO config (k, v) VALUES ('copia_fotos', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(st)).run();
  return { copiadas, conferidas, apagadas, rowid: st.rowid };
}
export async function copiaEstado(env) {
  if (!ok(env)) return { off: true };
  const cfg = await env.DB.prepare("SELECT v FROM config WHERE k = 'copia_fotos'").first();
  return cfg ? JSON.parse(cfg.v) : { nunca: true };
}
