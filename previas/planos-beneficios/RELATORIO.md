# Novos benefícios dos planos: prévia (fase 1)

**Ajuste dos banners:**
- Viraram pílulas pequenas com o logo de verdade (Instagram, YouTube, site), logo abaixo da bio e dos hobbies, antes de "Editar perfil".
- Básico tem 1 pílula; Plus tem até 3 lado a lado, que deslizam para o lado. Sem plano, fica o link simples.
- "Apoiador UniRad" é uma etiqueta verde pequena logo acima das pílulas. Tocar na figurinha do status faz ela explodir em miniaturas (captura 09b).

Só prévia. Nada foi para o app, nenhum PR novo, nenhuma mudança no banco. O PR #178 não foi mexido.

## O que já existia e o que é novo

| Benefício | Hoje | Nesta prévia |
|---|---|---|
| Selo verde | existe | igual |
| Busca: quem tem plano primeiro | só o Plus sobe | Básico também sobe (depois do Plus) |
| "Colegas que você pode conhecer" | sem prioridade (e, por um defeito, o selo verde nunca aparecia nessa lista) | quem tem plano vem primeiro; o defeito do selo foi corrigido na prévia |
| Figurinhas da radiologia | não existe | 20 figurinhas novas na bandeja do status, com o texto dentro do desenho e nenhuma frase cortada (conferido pelo computador, uma por uma); sem plano aparece o cadeado |
| Banner no perfil | só o link simples | Básico: 1 banner (Instagram); Plus: até 3 (Instagram, YouTube, site) |
| Etiqueta "Apoiador UniRad" | não existe | aparece no perfil de quem tem plano |
| Agendar posts | 10 ao mesmo tempo, para todo plano | Básico: 5; Plus: sem limite |
| Turbinar post | não existe | Plus: 1 post por mês, por 24 horas |
| Currículo digital | existe (Plus): link público, visitas | novo: resumo curto, "Disponível para o mercado", "Tenho interesse", baixar PDF |
| Vaga em primeira mão | não existe | Plus: aviso na hora, no celular |

## Custo no banco (por pessoa, por mês)

- **Figurinhas, banner, etiqueta e PDF:** zero leitura extra. Usam dados que já vêm junto com o perfil e o status.
- **Prioridade na busca:** zero leitura extra. É só a ordem do resultado que muda, na mesma consulta de hoje.
- **"Colegas que você pode conhecer":** zero leitura extra. A lista já vem do banco e só é reordenada.
- **"Tenho interesse":** 1 gravação por pedido e 1 leitura quando o dono abre o sino. Com 5.000 pessoas e cerca de 200 pedidos por mês: cerca de 200 gravações e 600 leituras.
- **Turbinar:** 1 gravação por uso, no máximo 1 por mês por pessoa. A ordem do Início lê uma coluna a mais, na mesma consulta.
- **Vaga em primeira mão:** 1 leitura por vaga nova, para achar quem tem Plus na região, mais os avisos.
  - Com 5.000 pessoas e 300 vagas por mês: 300 leituras.
  - Precisa de um índice novo.

**Ideia pesada:** mandar a vaga "antes" e segurar para os outros. Isso exige uma fila e um horário de liberação.

**Versão leve sugerida:** a vaga aparece para todos na hora, como hoje. Só o aviso no celular vai primeiro (e só) para quem tem Plus.

## SQL previsto (só mostrando; nada aplicado)

```sql
ALTER TABLE curriculos ADD COLUMN resumo TEXT;
ALTER TABLE curriculos ADD COLUMN disponivel INTEGER DEFAULT 0;
CREATE TABLE IF NOT EXISTS cv_interesses (
  id TEXT PRIMARY KEY, dono_id TEXT NOT NULL, de_user_id TEXT,
  nome TEXT, contato TEXT, msg TEXT, situacao TEXT DEFAULT 'novo', criado_em INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_cvint_dono ON cv_interesses (dono_id, criado_em);
ALTER TABLE posts ADD COLUMN turbo_ate INTEGER;
CREATE INDEX IF NOT EXISTS idx_users_selo ON users (selo_plano, selo_ate);
```

## Como isso afeta quem não paga

- A busca continua mostrando todo mundo. Quem tem plano só vem antes; ninguém some nem perde lugar no resultado.
- Nas sugestões, a lista continua com as mesmas pessoas e só muda a ordem.
- Post turbinado: no máximo 1 a cada 10 posts do Início fica no alto. Os outros posts seguem na ordem de hoje.
- O currículo nunca mostra telefone, e-mail, WhatsApp nem número do CRTR. O contato só é liberado se o dono decidir.
- Se o plano vencer, o link do currículo fica pausado ("currículo indisponível"). Os dados continuam guardados.

## Sugestões para o que não foi decidido

- **Texto da etiqueta:** "Apoiador UniRad".
- **Turbinar:** 24 horas, 1 vez por mês, só post próprio e não anônimo.
- **"Tenho interesse" sem conta:**
  - 3 pedidos por dia de um mesmo aparelho;
  - mensagem de até 300 letras.
- **"Disponível para o mercado":** começa desligado.
- **Figurinhas:**
  - Básico usa as 20;
  - Plus ganha as próximas que forem lançadas antes de todo mundo.

## Capturas (pasta previas/planos-beneficios, claro e escuro)

1. **Planos**
   - 01: Básico
   - 02: Plus
2. **Quem tem plano primeiro**
   - 03: busca
   - 04: "Colegas que você pode conhecer"
3. **Figurinhas**
   - 05: as 20 figurinhas grandes
   - 06: bandeja com plano
   - 07: bandeja sem plano, com cadeado
   - 08: figurinha aplicada e movida
   - 09: o que quem assiste vê
   - 09b: quem assiste toca na figurinha e ela explode em miniaturas
4. **Perfil**
   - 10: perfil com 1 banner (Básico)
   - 11: perfil com 3 banners (Plus)
   - 12: outra pessoa vendo o perfil com banner
   - 13: Editar perfil
   - 14: perfil sem plano, com link simples
5. **Currículo**
   - 15: Meu currículo
   - 16: página pública sem login, sem dados de contato
   - 17: "Tenho interesse" com conta
   - 18: "Tenho interesse" sem conta (desenho: a página pública ainda não tem esse botão)
   - 19: aviso no sino
   - 20: decidir o pedido de contato
6. **Turbinar e vaga**
   - 21: Turbinar post
   - 22: post turbinado confirmado
   - 23: vaga em primeira mão (desenho)
