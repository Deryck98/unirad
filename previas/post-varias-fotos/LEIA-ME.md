# Post com várias fotos (carrossel)

Capturas reais do app já construído, iPhone 13 simulado (390) e celular estreito (360), claro e escuro. As contas são de exemplo e as fotos são desenhos neutros numerados de 1 a 5.

| Arquivo | O que mostra |
|---|---|
| `01-compositor-sem-foto` | Nova publicação, igual a hoje. |
| `02-fotos-escolhidas-na-galeria` | Depois de escolher 3 fotos de uma vez: miniaturas com "Capa" na 1ª, X em cada uma e "+". |
| `03-miniaturas-reordenando` | Segurando uma foto e arrastando para o lado para mudar a ordem. |
| `04-limite-de-5-atingido` | Com 5 fotos o "+" some e aparece "Limite de 5 fotos por post". |
| `05` a `07` | No Início: pílula "1/3" no canto de cima à direita e bolinhas embaixo, passando para a 2ª e para a 3ª. |
| `08-carregando-a-proxima` | Fundo cinza que brilha enquanto a próxima foto chega. |
| `09-perfil-grade-icone-varias` | Grade do perfil com o ícone de várias fotos. |
| `10-salvos` | Salvos com miniatura e o ícone de várias fotos. |
| `11-cartao-no-chat` | Cartão do post no chat com o ícone e "+2". |
| `12-publicacao-aberta` | Publicação aberta com o mesmo carrossel. |

Como funciona:
- **Limite:** 5 fotos por post. Fica num lugar só: `FOTOS_MAX` em `limites.js`, que vale para o app e para o servidor.
- **Altura:** no celular, a foto do carrossel nunca passa do espaço livre entre as abas e a barra de baixo. Assim o contador e as bolinhas sempre cabem juntos. Post de uma foto só fica como era.
- **Toque na foto:** igual à foto única de hoje. No Início, um toque não abre nada e dois toques dão o ⚡. Na publicação aberta, um toque amplia.
- **Carregar aos poucos:** só baixa a foto que está na tela e a vizinha.
- **Apagar:** apagar o post (ou cancelar um agendado) apaga TODAS as fotos, pela mesma rotina da foto única. A cópia diária de segurança já inclui as fotos extras.

## SQL (aprovado e já aplicado na produção em 24/12/2026)

```sql
ALTER TABLE posts ADD COLUMN fotos TEXT;
```

Arquivo: `migrations/0064_post_fotos.sql`. Só acrescenta: os posts antigos ficam com a coluna vazia e não mudam.

## Correções depois do teste no celular (13 a 24)

| Arquivo | O que mostra |
|---|---|
| `13-publicar-enviando-foto-2-de-3` | Ao tocar em Publicar: botão desligado, círculo girando e o progresso das fotos. |
| `14-publicar-publicando` | Fotos enviadas, gravando o post: "Publicando…". |
| `15-publicar-erro-tentar-de-novo` | Sem internet: aviso vermelho logo acima do botão, que vira "Tentar de novo". O texto e as fotos continuam lá. |
| `16-publicado` | Deu certo: a janela fecha, aparece "Publicado!" e o post novo fica no topo do Início. |
| `17-arrastando-com-o-dedo` | Segurando ~0,3 s com o dedo: a miniatura "levanta", acompanha o dedo e as outras abrem espaço. |
| `18-setinhas-para-mover` | Tocar numa miniatura mostra ◀ ▶ para mover uma casa, sem arrastar. |
| `19` a `22` | No Início, fotos em pé, deitada, quadrada e bem alta aparecem inteiras. A moldura branca desenhada na borda de cada foto aparece toda, sem corte. |
| `23-publicacao-aberta-inteira` | Publicação aberta: foto inteira, com contador e bolinhas. |
| `24-ampliada-inteira` | Foto ampliada: inteira. |

O que ficou em cada lugar:
- **Carrossel** (Início, perfil, publicação aberta): cada foto aparece inteira, com fundo neutro nas sobras (cinza-claro no tema claro, quase preto no escuro). A área continua com a altura limitada no celular.
- **Ampliada:** já mostrava a foto inteira e continua assim.
- **Miniaturas do compositor:** agora mostram a foto inteira, para a pessoa saber qual é qual.
- **Cartão no chat, grade do perfil e Salvos:** continuam com o corte de capa (miniatura quadrada), como no Instagram.
- **Post de uma foto só:** não mudou.
