# Prévia do novo layout do chat

**Isto é só uma prévia. Nada mudou no app.** Cada imagem mostra o chat de hoje (ANTES) e a proposta (DEPOIS), lado a lado.
As duas são capturas do app rodando num computador de teste. Nomes e conversas são inventados, e as fotos são desenhos.

Pastas: [390 claro](390-claro) · [390 escuro](390-escuro) · [360 claro](360-claro) · [360 escuro](360-escuro) (390 e 360 são a largura do celular).

## O que muda em cada tela

| Tela | O que muda |
|---|---|
| 01 Lista | Topo azul-escuro, filtros Todas, Não lidas e Pedidos, nome em uma linha só, hora de verdade ("20:28", "Ontem"), bolinha amarela, "Pedidos de mensagem" em cima só quando há pedido |
| 02 Segurar uma conversa | As opções são as mesmas de hoje |
| 03 Pedidos | Vira um filtro, com explicação mais curta |
| 04 Pedido aberto | Mesmos botões (Aceitar, Apagar, Bloquear), com o visual novo |
| 05 e 06 Conversa | Fundo com desenho leve, balões alinhados, mensagens seguidas mais juntas, sem a foto repetida ao lado, ✓✓ amarelo quando lida, reação presa no balão, só emoji fica grande |
| 07 Não lidas | Linha fina no lugar da faixa larga |
| 08 Mensagem longa | Azul mais suave e texto com mais espaço |
| 09 Foto | Hora em cima da foto; a conversa abre no fim de verdade |
| 10 Link | Cartão ocupa o balão inteiro, texto alinhado à esquerda, endereço comprido em uma linha só |
| 11 Desafio | Cartão alinhado e botão amarelo |
| 12 Busca | Topo azul-escuro, sem o contorno grosso no campo |
| 13 Teclado no iPhone | O topo com o nome não some mais |
| 13b Teclado no Android | A última mensagem não fica mais escondida |
| 14 Escrevendo | Campo largo, cresce até 5 linhas; o botão de enviar só aparece com texto |
| 15 Respondendo | A mensagem respondida aparece dentro do campo |
| 16 Sem internet | Aviso no topo e "Não enviada. Toque para reenviar" embaixo do balão |
| 17 e 19 Carregando | Formas do próprio chat, que dá para enxergar |
| 18 Lista com ✓✓ | **Precisa de uma mudança pequena no servidor** |
| 20 e 21 Vazio | Convite mais claro para começar a conversa |

## O que a proposta tira ou troca

- Sai a foto ao lado de cada balão (ela já está no topo; tocar no topo abre o perfil).
- Sai a frase "Segure uma conversa para excluir ou silenciar". Segurar continua funcionando.
- Sai a bolinha de online na foto do topo da conversa, porque o texto "online" já diz isso.
- Sai o "x" de limpar do campo de busca. A seta de voltar fecha a busca.
- "Ativo há 25 min" vira "visto por último há 25 min".
- A bolinha de não lidas passa de azul para amarela.
- O botão de foto vira dois: clipe (galeria) e câmera. O envio é o mesmo de hoje.
- O rostinho continua abrindo as **figurinhas**, que é o que existe hoje. Emoji no texto continua vindo do teclado do celular.

## Limites desta prévia

- O teclado das telas 13 e 13b é um desenho, e o comportamento do iPhone foi simulado. Precisa ser conferido em um iPhone de verdade.
- "Não lidas" filtra as conversas que o app já carrega hoje (as 60 mais recentes).
- Na tela 18, a informação de "lida" foi colocada só para a captura.
- O desenho vale para o celular. O computador não muda.

## Algumas telas (390, tema claro)

![Lista](390-claro/01-lista.jpg)
![Conversa](390-claro/06-conversa-muitas.jpg)
![Teclado no iPhone](390-claro/13-teclado-iphone.jpg)
![Link](390-claro/10-link.jpg)

---
Para refazer as capturas: `exemplo.cjs` cria as conversas, `capturar.cjs` fotografa, `montar.cjs` junta e `conferir.cjs` mede. O desenho novo está em `proposta.css` e `proposta.js`.
