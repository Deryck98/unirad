# Prévia: notificação de comentário no estilo Instagram

Ao tocar numa notificação de comentário, resposta ou menção (push, aba UniRad, "Últimos comentários"):
- abre o post com a janela de Comentários já por cima;
- o comentário da notificação fica no topo, destacado, com as respostas abertas logo abaixo;
- se for resposta, o comentário-pai fica no topo e a resposta fica destacada;
- a caixa já vem em "Respondendo a [nome]" com X e "@nome" escrito, e o cursor fica pronto;
- no modo UniRad, mostra também "Como UniRad".

Reaproveita do #75: a busca do comentário certo, o link do push `post:ID:CID`, a mudança do servidor e a marcação dos comentários.
Custo no D1: zero linhas novas e zero leituras extras, porque o post já carrega todos os comentários.
Servidor e migração: nada muda além do que o #75 já fez.
Quem não usa notificação: 0 diferenças em 20 telas (celular e PC, claro e escuro).
Teclado: no iPhone abre ao tocar dentro do app. Vindo do push, o iOS não deixa abrir sozinho, então é preciso um toque na caixa.
