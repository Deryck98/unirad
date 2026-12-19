# Editor de status — PR 1 (base, cartão e imagem)

Capturas reais do app, iPhone 13 simulado. Nomes e fotos inventados.

## O que mudou
- O editor foi refeito sem código "dentro do HTML" (era isso que a regra de segurança do site bloqueava).
- A imagem aparece inteira e centralizada, com fundo desfocado, sem corte e sem zoom.
- A descrição (nome, foto do autor e texto do post) só aparece quando você toca no cartão. Um segundo toque esconde.
- A busca de "Marcar pessoas" agora filtra enquanto você digita.
- Arrastar, pinça, giro e lixeira chegam no PR 2.

## Capturas

| Claro | Escuro |
|---|---|
| <img src="01-cartao-com-imagem-claro.jpg" width="200" alt="Cartão"> | <img src="01-cartao-com-imagem-escuro.jpg" width="200" alt="Cartão"> |
| <img src="02-depois-do-toque-descricao-claro.jpg" width="200" alt="Descrição"> | <img src="02-depois-do-toque-descricao-escuro.jpg" width="200" alt="Descrição"> |
| <img src="03-marcar-busca-filtrando-claro.jpg" width="200" alt="Marcar"> | <img src="03-marcar-busca-filtrando-escuro.jpg" width="200" alt="Marcar"> |
| <img src="04-texto-digitando-claro.jpg" width="200" alt="Texto"> | <img src="04-texto-digitando-escuro.jpg" width="200" alt="Texto"> |
| <img src="05-texto-sobre-a-imagem-claro.jpg" width="200" alt="Texto na imagem"> | <img src="05-texto-sobre-a-imagem-escuro.jpg" width="200" alt="Texto na imagem"> |
| <img src="06-post-sem-foto-claro.jpg" width="200" alt="Post sem foto"> | <img src="06-post-sem-foto-escuro.jpg" width="200" alt="Post sem foto"> |

## Teste com o dedo no celular
1. No Feed, num post com foto, toque no botão de compartilhar (na fileira embaixo do post) e escolha "Compartilhar no meu status" (segunda opção da folha "Compartilhar").
2. A imagem deve aparecer inteira, no meio, com "Toque para ver mais" em cima.
3. Toque na imagem: aparece o cartão branco com o nome e o texto. Toque de novo: some.
4. Toque em **Aa** (bolinha à direita, a primeira): escreva algo e toque no ✓.
5. Toque em **@** (segunda bolinha): digite parte de um nome; a lista deve filtrar na hora.
6. Com a folha do @ aberta, use o voltar do aparelho: fecha só a folha.
7. Escreva na legenda (embaixo, "Adicione uma legenda...").
