# Prévia: levantamento da categoria por região
Só prévia: nada construído no app, nenhum SQL aplicado. Números, nomes e protocolos inventados.
As telas são capturas do app de verdade rodando no computador de teste, com `lev.js` e `lev.css` somados só dentro do navegador (`capturar.cjs`). O mapa (`mapa.js`) é desenho próprio.

## Já existe e dá para reaproveitar
Enquete do feed (aparência e voto na hora), regra de estudante em salário e escala, comentários com anônimo, região do CRTR (19, um número por pessoa), soma por região com voto secreto do Termômetro, cartão 9:16, conta oficial e "atuar como UniRad", avisos no sino, títulos, denúncia, Painel, Cobranças ao conselho (texto + apoio, sempre anônimas).
## Falta
Resultado por região, mínimo de votos, campanha com meta, mapa, propostas com meta e origem, ofício, quadro de respostas, dossiê, contas autorizadas. Não existe "estado" separado: oito regiões juntam dois estados.

## Tabelas novas (rascunho, para aprovar depois)
votações · quem já votou (pessoa + votação, sem a resposta) · soma (votação + região + opção) · propostas · apoios · soma de apoios por região · denúncias de proposta · "já enviei" · respostas dos conselhos · contas autorizadas. Todas as consultas pela chave principal.

## Privacidade
- O banco guarda que a pessoa votou, não em quê. O voto só sai do celular depois de alguns segundos, para dar tempo de "Desfazer"; depois não muda mais.
- Região com menos de 10 votos conta no total de participantes, mas não entra nos percentuais do Brasil (senão daria para descobrir por subtração).
- Região com todos na mesma resposta: mostrar "mais de 90%", nunca 100%.
