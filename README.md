# UniRad

A força da radiologia unida. Rede dos técnicos e tecnólogos em radiologia para se unir por piso salarial, jornada e salário em dia. Começa em Manaus e vai para o Brasil todo.

## Estado atual: app em produção
PWA feito para celular (instala no iPhone, Android e notebook), com backend próprio.

## O que tem
- **Conta:** cadastro só para a categoria (CRTR + região), login, recuperação de senha, perfil com foto e capa, seguir e perfil privado
- **Comunidade:** posts, comentários, reações, enquetes, salvos, tags e menções, comunidades, status, busca e tendências
- **Categoria:** mural de atrasos, locais, empresas, vagas com alerta, cursos, agenda, conselhos e sindicato
- **Chat** entre usuários, com mudo, limpar conversa e denúncia
- **Avisos** no app e push, com avisos agrupados
- **Conteúdo oficial:** posts como UniRad (selo verde), boas-vindas automática, notícia do dia e pergunta do dia (enquete às 7h de Manaus)
- **Painel admin:** usuários, denúncias, conteúdo, feedback, backup e avisos gerais
- Visão Minha região, Brasil todo ou outra região; aba de direitos e regras de uso (sem dados de pacientes)

## Tecnologia
- Front-end: JS puro (`app.js`, `styles.css`, `sw.js`)
- Backend: Cloudflare Workers (`worker/`), banco D1 (`migrations/`), fotos no R2, 2 crons diários

## Pendências
- Conferir no site do CONTER os estados das regiões 7, 9, 11, 12, 13 e 15 (`check: true` em `data.js`)
- Revisar com advogado e CRTR a aba Direitos e os termos de uso
- Checagem real do número do CRTR (hoje só é exigido o número)

## Rodar e publicar
```
npm install
npm run migrate:local
npm run dev            # local
npm run migrate:remote
npm run deploy         # publica no Cloudflare
```
