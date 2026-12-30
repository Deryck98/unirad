/* Backup do banco feito EM PARTES: lê cada tabela aos poucos (1.000 linhas por vez, pela ordem interna das linhas,
   sem "pular" linhas já lidas) e vai enviando o arquivo ao R2 em pedaços de 5 MB (envio em partes do R2).
   A memória fica perto de 5 MB, qualquer que seja o tamanho do banco. O arquivo final é o mesmo JSON de antes:
   {"app":"unirad","created":"...","tables":{"tabela":[linhas...]}} — dá para restaurar do mesmo jeito. */
export const BACKUP_SKIP = new Set(['sessions', 'push_subs', 'd1_migrations', 'pw_resets', 'pw_log', 'messages', 'email_links', 'busca_pessoas', 'falhas']);
export const BACKUP_KEEP = 14;
export const BACKUP_PARTE = 5 * 1024 * 1024; /* o R2 pede pelo menos 5 MB por parte (só a última pode ser menor) */
export const BACKUP_PAGINA = 1000;

/* lê uma tabela página a página. Pela ordem interna (rowid) cada linha é lida uma vez só; se a tabela não tiver rowid, usa LIMIT/OFFSET */
async function* linhas(env, t, pagina) {
  let ult = null, porRowid = true;
  try { await env.DB.prepare(`SELECT rowid FROM "${t}" LIMIT 0`).all(); } catch { porRowid = false; }
  if (porRowid) {
    for (;;) {
      const r = ult === null
        ? await env.DB.prepare(`SELECT rowid AS "__rid", * FROM "${t}" ORDER BY rowid LIMIT ${pagina}`).all()
        : await env.DB.prepare(`SELECT rowid AS "__rid", * FROM "${t}" WHERE rowid > ? ORDER BY rowid LIMIT ${pagina}`).bind(ult).all();
      for (const x of r.results) { ult = x.__rid; delete x.__rid; yield x; }
      if (r.results.length < pagina) return;
    }
  }
  for (let off = 0; off < 5000000; off += pagina) {
    const r = await env.DB.prepare(`SELECT * FROM "${t}" LIMIT ${pagina} OFFSET ${off}`).all();
    for (const x of r.results) yield x;
    if (r.results.length < pagina) return;
  }
}

export async function runBackup(env, { parte = BACKUP_PARTE, pagina = BACKUP_PAGINA, hoje = new Date() } = {}) {
  const names = (await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name").all()).results.map((r) => r.name).filter((n) => !BACKUP_SKIP.has(n));
  const key = `backups/${hoje.toISOString().slice(0, 10)}.json`;
  const up = await env.PHOTOS.createMultipartUpload(key, { httpMetadata: { contentType: 'application/json' } });
  const enc = new TextEncoder(), parts = [];
  let buf = [], len = 0, total = 0, linhasTot = 0;
  /* o R2 exige que todas as partes, menos a última, tenham EXATAMENTE o mesmo tamanho: corta em pedaços iguais e guarda a sobra */
  const envia = async (fim) => {
    while (len >= parte || (fim && len)) {
      const n = fim && len < parte ? len : parte, pedaco = new Uint8Array(n); let o = 0;
      while (o < n) {
        const b = buf[0], quero = n - o;
        if (b.length <= quero) { pedaco.set(b, o); o += b.length; buf.shift(); }
        else { pedaco.set(b.subarray(0, quero), o); o += quero; buf[0] = b.subarray(quero); }
      }
      len -= n;
      parts.push(await up.uploadPart(parts.length + 1, pedaco));
    }
  };
  const escreve = async (s) => { const b = enc.encode(s); buf.push(b); len += b.length; total += b.length; if (len >= parte) await envia(false); };
  try {
    await escreve(`{"app":"unirad","created":${JSON.stringify(hoje.toISOString())},"tables":{`);
    for (let i = 0; i < names.length; i++) {
      await escreve(`${i ? ',' : ''}${JSON.stringify(names[i])}:[`);
      let n = 0;
      for await (const x of linhas(env, names[i], pagina)) { await escreve((n++ ? ',' : '') + JSON.stringify(x)); }
      linhasTot += n;
      await escreve(']');
    }
    await escreve('}}');
    await envia(true);
    await up.complete(parts);
  } catch (e) {
    try { await up.abort(); } catch { /* nada a desfazer */ }
    throw e;
  }
  const list = await env.PHOTOS.list({ prefix: 'backups/' });
  const old = list.objects.map((o) => o.key).sort().reverse().slice(BACKUP_KEEP);
  if (old.length) await env.PHOTOS.delete(old);
  const t = Date.now();
  await env.DB.prepare("INSERT INTO config (k, v) VALUES ('last_backup', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify({ t, size: total, tables: names.length, key, partes: parts.length, linhas: linhasTot })).run();
  return { t, size: total, tables: names.length, partes: parts.length, linhas: linhasTot };
}
