# Prévia: Trocar região (não é código de produção)

## Decisões do dono (13/12/2026)
- Limite: **opção A, 1 troca a cada 30 dias.**
- **Não pedir o CRTR de novo.** O servidor só confere se o mesmo CRTR já existe na região nova (colisão).
- Migração aprovada, mas **só será executada** depois do prompt de código e da aprovação do PR.

## O que muda em relação às capturas
- Tela de confirmação: na versão final, o aviso ganha a linha "Depois de trocar, você só poderá trocar de novo em 30 dias." A captura atual ainda não mostra essa linha.
- Tela de limite (6-limite-atingido): já segue a regra de 30 dias ("próxima troca liberada em 02/01/2027"). Não muda.
- Nenhum campo de CRTR na troca. As capturas já estão assim.

## Servidor (para o PR de código)
- PATCH /api/me aceita `region` de 1 a 19.
- Recusa a troca se a última foi há menos de 30 dias. A mensagem mostra a data em que a próxima fica liberada.
- Se o UPDATE bater no UNIQUE(region, crtr), responde com um erro claro: já existe esse CRTR na região escolhida.
- Migração: `ALTER TABLE users ADD COLUMN region_changed_at INTEGER`.
- Custo D1: 0 leituras extras (a linha do usuário já é lida), 1 gravação por troca, nenhuma linha nova.
