# Prévia: área de Concursos (só desenho, nada construído)

As capturas são do app local com dados inventados (órgãos e cidades fictícios). O "depois" é montado só no navegador de teste, com o selo "PRÉVIA".

| Tela | O que muda | Esforço | Risco |
|---|---|---|---|
| 1. Lista | o atalho Vagas abre duas abas, "💼 Vagas" e "🏛️ Concursos", com Minha região / Brasil todo; cartão com nome, órgão, vagas, "Inscrições até", "Ver edital ↗", autor e ⚡/comentários | médio | médio |
| 2. Publicar | tipo "🏛️ Concurso" ao lado de "Vaga"; campos nome, órgão, vagas (opcional), inscrições até, link do edital e texto, com contador | médio | baixo |
| 3. Post no feed | etiqueta "🏛️ CONCURSO" e o cartão do concurso, para não confundir com vaga | pequeno | baixo |
| 3b. Encerrado | etiqueta "CONCURSO · ENCERRADO", cartão mais apagado e no fim da lista, sem apagar | pequeno | baixo |
| 4a. Mover | no menu ⋮ do autor (e no Painel do fundador): "Mover para Concursos", muda só o tipo | pequeno | baixo |
| 4b. Sugestão | no tipo Vaga, ao escrever "concurso", "edital" ou "banca": "Parece um concurso. Publicar em Concursos?" (não bloqueia) | pequeno | baixo |
| 5. Alerta | chave separada "Avisar de concursos" no Perfil (desligada no começo, no máximo 3 por dia); o alerta de vaga não dispara para concurso | pequeno | baixo |
| 6. Saindo | "Você está saindo do UniRad", mostrando o endereço antes de abrir o edital | pequeno | baixo |

SQL sugerido (NÃO aplicado):
- `ALTER TABLE posts ADD COLUMN concurso TEXT;` (nome, órgão, vagas, prazo e edital juntos; o tipo usa a coluna `cat` que já existe, com o valor 'concursos')
- `CREATE INDEX IF NOT EXISTS idx_posts_cat ON posts (cat, region, created_at);` (lista de Concursos e de Vagas sem ler todos os posts da região)
- Só se quiser o alerta: `ALTER TABLE users ADD COLUMN concurso_alert INTEGER NOT NULL DEFAULT 0;` e `CREATE INDEX IF NOT EXISTS idx_users_concalert ON users (region, concurso_alert);`
