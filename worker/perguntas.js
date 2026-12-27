import { buscaDoPost } from './busca.js';
/* Pergunta do dia: enquete oficial do UniRad, publicada todo dia de manhã (horário de Manaus).
   Só perguntas com faixas de resposta: rápido de votar e ninguém se expõe. */
export const PERGUNTAS = [
  ['Quanto você recebe por plantão de 12h?', ['Menos de R$ 150', 'R$ 150 a R$ 250', 'R$ 250 a R$ 400', 'Mais de R$ 400']],
  ['Seu pagamento costuma atrasar?', ['Nunca atrasa', 'Às vezes (poucos dias)', 'Quase todo mês', 'Estou sem receber']],
  ['Como você é contratado hoje?', ['Carteira assinada (CLT)', 'PJ / nota fiscal', 'Concurso / estatutário', 'Sem contrato']],
  ['Quantas horas você trabalha por semana?', ['Até 24 horas', '24 a 36 horas', '36 a 48 horas', 'Mais de 48 horas']],
  ['Você tem mais de um vínculo ao mesmo tempo?', ['Só um', 'Dois', 'Três ou mais', 'Faço extras avulsos']],
  ['Você recebe adicional de insalubridade?', ['Sim, certinho', 'Recebo, mas acho baixo', 'Não recebo', 'Não sei se tenho direito']],
  ['Você usa dosímetro no trabalho?', ['Sempre', 'Às vezes', 'Nunca', 'Não sei']],
  ['Como é o avental de chumbo onde você trabalha?', ['Bom estado', 'Velho, mas serve', 'Quebrado ou rachado', 'Não tem para todos']],
  ['Você tira folga e feriado normalmente?', ['Sim, sempre', 'Às vezes', 'Raramente', 'Nunca']],
  ['Você tem intervalo para descanso no plantão?', ['Sim, completo', 'Parcial', 'Quase nunca', 'Nunca']],
  ['Você conhece o piso da sua categoria?', ['Sim, sei o valor', 'Já ouvi falar', 'Não conheço', 'Não existe onde moro']],
  ['Você recebe o piso ou mais?', ['Recebo o piso ou mais', 'Menos que o piso', 'Não sei qual é o piso', 'Prefiro não dizer']],
  ['Você já foi dispensado sem receber tudo?', ['Nunca', 'Já, recebi depois', 'Já, e ainda não recebi', 'Nunca fui dispensado']],
  ['Quando foi seu último reajuste?', ['Este ano', 'Ano passado', 'Há mais de 2 anos', 'Nunca tive']],
  ['O que mais pesa no seu dia a dia?', ['Salário baixo', 'Atraso no pagamento', 'Jornada longa', 'Falta de segurança']],
  ['Você pagaria uma pequena taxa a um sindicato forte?', ['Sim', 'Depende do que oferece', 'Não', 'Quero saber mais']],
  ['Você já pensou em largar a radiologia?', ['Nunca', 'Já pensei', 'Penso sempre', 'Já larguei e voltei']],
  ['Quanto tempo você tem de profissão?', ['Menos de 2 anos', '2 a 5 anos', '5 a 10 anos', 'Mais de 10 anos']],
  ['Onde você trabalha hoje?', ['Hospital público', 'Hospital particular', 'Clínica de imagem', 'Mais de um tipo']],
  ['Você sente que seu trabalho é valorizado?', ['Sim', 'Um pouco', 'Quase nada', 'Nada']],
  ['Você acompanha as notícias da categoria?', ['Todo dia', 'De vez em quando', 'Só quando chega no grupo', 'Quase nunca']],
  ['Se o piso fosse cumprido em todo lugar, você ficaria?', ['Sim, com certeza', 'Provavelmente', 'Talvez', 'Não mudaria nada']]
];

const dia = (t) => new Date(t - 4 * 3600 * 1000).toISOString().slice(0, 10); /* dia em Manaus */

async function cfg(env, k) { const r = await env.DB.prepare('SELECT v FROM config WHERE k = ?').bind(k).first(); return r ? r.v : null; }
async function setCfg(env, k, v) { await env.DB.prepare('INSERT INTO config (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, String(v)).run(); }

export async function proximaPergunta(env) {
  const i = Number(await cfg(env, 'pq_idx')) || 0;
  const [text, options] = PERGUNTAS[i % PERGUNTAS.length];
  return { index: i % PERGUNTAS.length, total: PERGUNTAS.length, text, options, hoje: (await cfg(env, 'pq_day')) === dia(Date.now()) };
}

/* Publica a próxima pergunta. Uma por dia, a menos que `force` (botão do painel). */
export async function postarPerguntaDoDia(env, { force = false, id: cid = null } = {}) {
  const hoje = dia(Date.now());
  if (!force && (await cfg(env, 'pq_day')) === hoje) return { skipped: true };
  const adm = await env.DB.prepare('SELECT id, region FROM users WHERE is_admin = 1 AND suspended = 0 ORDER BY created_at ASC LIMIT 1').first();
  if (!adm) return { skipped: true };
  /* a mesma tentativa enviada de novo não posta outra pergunta */
  if (cid && (await env.DB.prepare('SELECT 1 AS x FROM posts WHERE id = ?').bind(cid).first())) return { id: cid, dup: true };
  const { index, text, options } = await proximaPergunta(env);
  const id = cid || crypto.randomUUID();
  await env.DB.prepare('INSERT INTO posts (id, user_id, cat, scope, region, anon, author_name, text, place, salary, created_at, poll, image, community_id, official) VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL, NULL, ?, ?, NULL, NULL, 1)')
    .bind(id, adm.id, 'enquete', 'brasil', adm.region, 'UniRad', `Pergunta do dia: ${text}`, Date.now(), JSON.stringify(options)).run();
  await buscaDoPost(env, id, `Pergunta do dia: ${text}`);
  await setCfg(env, 'pq_idx', (index + 1) % PERGUNTAS.length);
  await setCfg(env, 'pq_day', hoje);
  return { id, text };
}
