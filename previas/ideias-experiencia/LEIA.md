# Prévias das 4 ideias (só desenho, nada construído)

Montadas no app local, com dados inventados. O selo roxo "PRÉVIA" marca o que é protótipo.

| Ideia | Telas | Esforço | Banco (D1) | Risco |
|---|---|---|---|---|
| 4. Alerta de vaga | Perfil › "Avisar de vagas", sino, aviso no celular | pequeno: **já existe**, falta o limite diário | hoje cada vaga lê a tabela de pessoas inteira (≈760 linhas); com 5.000 pessoas ≈1 milhão de linhas por mês. Com o índice novo, só lê quem pediu aviso | baixo |
| 1. Seu 2026 no UniRad | convite no Início, capa 9:16, números + botões | médio | ≈2 mil linhas por visita, guardado no aparelho por 1 dia: ≈3 milhões de linhas no mês hoje, ≈20 milhões com 5.000 pessoas; 0 gravações | baixo |
| 2. Termômetro | tela da região, cartão 9:16, visão de estudante | médio | resumo 1 vez por dia: ≈0,1 milhão de linhas lidas no mês hoje, ≈1,5 milhão com 5.000 pessoas, e ≈30 gravações por dia; quem abre a tela lê 1 linha | médio: hoje há pouquíssimos relatos de atraso, então quase tudo apareceria como "sem dados suficientes" |
| 3. Calculadora + colinha | calculadora, lista de incidências, detalhe | médio no código, alto no conteúdo | nenhum | alto se os valores estiverem errados: precisam de fonte reconhecida e da revisão do dono |

SQL sugerido (NÃO aplicado; só com OK do dono):
- Ideia 4: `CREATE INDEX IF NOT EXISTS idx_users_jobalert ON users (region, job_alert);`
- Ideia 1: `CREATE INDEX IF NOT EXISTS idx_likes_user ON likes (user_id);` (para contar "raios que você deu" sem ler a tabela de raios inteira)
- Ideia 2: `CREATE TABLE IF NOT EXISTS termometro (region INTEGER PRIMARY KEY, dados TEXT NOT NULL, atualizado INTEGER NOT NULL);`
