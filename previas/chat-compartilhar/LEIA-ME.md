# Prévia: compartilhar publicação no chat

**É só uma prévia. Nada mudou no app, no servidor nem no banco.** As telas são capturas do app de verdade, com o desenho novo somado só na hora da foto. Usam também o novo visual do chat da prévia anterior (`previas/chat-layout`). Nomes, fotos e publicações são inventados, e o teclado é um desenho.

Pastas: `390-claro`, `390-escuro`, `360-claro` e `360-escuro` (largura do celular e tema).

| Tela | O que mostra |
|---|---|
| 01 | Publicação no feed, com o avião de papel embaixo da foto |
| 02 | Janela de compartilhar aberta, ninguém marcado, com os atalhos embaixo |
| 02b | A mesma janela enquanto carrega |
| 03 | Pesquisa: a lista filtra enquanto digita (acento não faz diferença) |
| 04 | 1 pessoa marcada: aparecem o campo de mensagem e "Enviar" |
| 05 | 3 pessoas marcadas: "Enviar separadamente (3)" |
| 06 e 06b | Teclado aberto, simulando iPhone e Android |
| 07 | Confirmação curta: "Enviado para 3 pessoas" |
| 08 | Cartão na conversa, sem mensagem |
| 09 | Cartão com a mensagem no balão logo abaixo |
| 10 | Publicação aberta pelo chat, com a barra "Responder a…" e as reações |
| 11 | Escrevendo a resposta |
| 12 | De volta à conversa, com a reação no cartão |
| 13 | Publicação anônima: sem nome nem foto de quem escreveu |
| 14 | Conta privada, para quem não pode ver: "Publicação indisponível" |
| 15 | Publicação apagada: "Publicação indisponível" |
| 16 | Publicação só com texto |
| 17 | **Simulação:** foto e selo do autor no cartão. O servidor ainda não manda esses dois dados |

## Como funciona
- Aparecem as conversas recentes, quem eu sigo e quem me segue. Pedidos de mensagem, bloqueados e desconhecidos ficam de fora.
- Até 5 pessoas por vez. Cada uma recebe na própria conversa. Valem os limites atuais do chat.
- O cartão guarda só o número da publicação. A foto é a mesma do feed.
- O app não tem conversa em grupo, então não há botão de grupo.
- Os atalhos aparecem ao abrir pela publicação. Pelo botão ao lado do cartão, a janela mostra só os contatos.
- "Copiar link" e "Mais" só aparecem em publicações que já podem sair do app (anônimas e privadas não podem).
- Publicação de conta privada não pode ser enviada por outra pessoa. Essa regra já existe no servidor.
- Na publicação aberta pelo chat, a barra "Responder a…" fica no lugar do campo de comentário. Para comentar, é só tocar no balão embaixo da foto.

## Arquivos de apoio
`proposta.js` e `proposta.css` (o desenho), `exemplo.cjs` (contas inventadas, só no banco local), `capturar.cjs` (fotos) e `conferir.cjs` (conferência com envio no banco local).
