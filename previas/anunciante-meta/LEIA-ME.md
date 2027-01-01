# Prévia: painel do anunciante e público (sem construir)
Nada construído no app, nenhum SQL aplicado. Contas, anúncios e números inventados. As telas são o app de verdade no computador de teste, com `ant.js` e `ant.css` somados só dentro do navegador (`capturar.cjs`).

## Já existe
- "Por que estou vendo isso?", ocultar e denunciar no ⋮ do Início; no status, "Ocultar" e denunciar separados.
- `anuncios.onde` (região e lugar), pausar, editar, excluir, conferência, aviso de link conferido.
- `anuncio_dias`: aparições e toques por dia, Início e status separados. O dono não conta.
- `anuncio_pessoas`: uma linha por pessoa, já gravada a cada aparição. Guarda só o dia de hoje e o ANUNCIANTE visto, não o anúncio.
- Cadastro: região e tipo de conta (técnico, tecnólogo, estudante).

## PR (a): "Por que estou vendo" + alcance e frequência. Sem SQL
- Na mesma linha de `anuncio_pessoas` que já é gravada, guardar "anúncio : último dia em que viu", por 30 dias. Nenhuma gravação a mais.
- Alcance = quantas linhas têm o anúncio com último dia dentro do período. Uma leitura da tabela serve a todos os anunciantes e fica 15 minutos na memória.
- Frequência média = aparições ÷ alcance. A conta começa no dia em que o PR entrar: nos primeiros dias o painel diz "desde dd/mm".

## PR (b): tipo de conta + período + objetivo. Só acrescenta 4 colunas, nenhuma tabela (rascunho, NÃO aplicar)
    ALTER TABLE anuncios ADD COLUMN publico TEXT;
    ALTER TABLE anuncios ADD COLUMN inicio_em INTEGER;
    ALTER TABLE anuncios ADD COLUMN fim_em INTEGER;
    ALTER TABLE anuncios ADD COLUMN objetivo TEXT;
Vazio = todos os tipos, sem prazo e o objetivo que combina com o botão atual: os anúncios de hoje continuam iguais.
- "Encerrado" e "Programado" são calculados na hora, pela data. Sem tarefa agendada e sem gravação.
- Público com menos de 10 pessoas não é aceito: com um grupo muito pequeno, o número revelaria quem viu.
- O objetivo define o botão e o resultado do painel. Não muda quem vê o anúncio.

## Continua igual
Frequência, 5 por dia, distância de 10 publicações, região, dono fora dos números, quem comprou não vê, conferência antes de entrar no ar.
