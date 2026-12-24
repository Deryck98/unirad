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
