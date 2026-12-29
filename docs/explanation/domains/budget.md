# Orçamentos

> **Cobre** `server/src/domain/budget` · **Requisitos** RF-0010 · RNF-0004 · RN-0010 · RN-0011 · RN-0069 · RN-0117 · RN-0119 · RN-0120 · RN-0123 · RN-0217 · RN-0218 · **Em aberto** DA-0035 · DA-0036 · DA-0037

O _Orçamento_ é o valor que o _Usuário_ aceita gastar por mês numa _Categoria_. Ele é um registro só, que vale para todos os meses a partir do **mês de início**: nenhuma linha é criada quando o mês vira.

## Modelo

A entidade `Budget` guarda o dono, o `categoryId`, o `startMonth` e o `limitAmount` (RN-0069). Ela lança `InvariantError` para o **valor limite** que não é maior que zero, uma recusa provisória (DA-0036).

O mês é uma `LocalDate` no primeiro dia: a entidade reduz qualquer data ao começo do mês, e por isso a comparação entre meses é a comparação entre datas (RN-0119). `Budget.isInEffectIn(month)` responde se o _Orçamento_ vale no mês, o que acontece no **mês de início** e em todos os seguintes, sem fim (RN-0120). Na API o mês trafega como `AAAA-MM`.

## Cadastro e edição

`POST /budgets` recebe `categoryId`, `startMonth` e `limitAmount` em centavos. `PATCH /budgets/:budgetId` altera a **categoria** e o **mês de início**, e o campo ausente fica como está.

| Situação | Resposta |
| -------- | -------- |
| _Orçamento_ ou _Categoria_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| _Categoria_ de **natureza** "Receita" | `422 INCOMPATIBLE_CATEGORY_NATURE` (RN-0217) |
| _Categoria_ que já possui _Orçamento_ | `409 CATEGORY_ALREADY_HAS_BUDGET` (RN-0123) |
| **Valor limite** zero ou negativo | `422 INVARIANT_VIOLATION` (DA-0036) |
| Corpo inválido, mês fora de `AAAA-MM` ou id que não é UUID | `422 VALIDATION_FAILED` |

A função `findCategoryAvailableForBudget` faz as três checagens da _Categoria_, nesta ordem: dono, **natureza** e _Orçamento_ existente. A _Categoria_ alheia responde `404` mesmo quando já possui _Orçamento_, para que a resposta não revele nada sobre ela (ADR-0007). A edição só chama a função quando a _Categoria_ muda: informar a atual não é um segundo _Orçamento_.

A unicidade é por _Categoria_, e a subcategoria é uma _Categoria_: ela pode ter o seu _Orçamento_ ao lado do da **categoria** pai (RN-0218). A mesma _Despesa_ consome os dois, então os **valores limite** não devem ser somados.

O `PATCH` não altera o **valor limite**, e o `limitAmount` enviado nele é ignorado. A alteração vale do mês corrente em diante e preserva os meses anteriores (RN-0121), e gravar por cima do valor atual mudaria também os meses que já passaram.

A mudança da **natureza** da _Categoria_ para "Receita" (DA-0035) e o arquivamento dela (DA-0037) não consultam o _Orçamento_. As duas são respostas provisórias a perguntas em aberto.

## Consulta e listagem

`GET /budgets` lista os _Orçamentos_ do usuário do token por ordem de criação, com o id como desempate, inclusive os que ainda não começaram. `GET /budgets?month=AAAA-MM` traz só os que valem naquele mês: o _Orçamento_ não aparece num mês anterior ao de início. `GET /budgets/:budgetId` devolve um. O _Orçamento_ de outro usuário responde `404`, como o inexistente, e o `BudgetPresenter` não expõe o dono.

O filtro do mês roda em memória, sobre os _Orçamentos_ do _Usuário_, que não passam do número de _Categorias_ dele (RN-0123).

## Exclusão

`DELETE /budgets/:budgetId` apaga a linha e responde `204`. As _Transações_ da _Categoria_ não são tocadas (RN-0117), e a _Categoria_ fica livre para outro _Orçamento_.

## Persistência

A tabela `budgets` tem `category_id`, `start_month`, do tipo `date` e sempre no primeiro dia do mês, e `limit_amount` em `moneyAmount`. As chaves estrangeiras apontam para `users` e `categories`, sem `ON DELETE CASCADE`: o banco recusa a exclusão de uma _Categoria_ com _Orçamento_ (RN-0034).

O índice único `budgets_category_id_unique`, em `category_id`, garante a RN-0123 quando dois cadastros para a mesma _Categoria_ chegam juntos. Nesse caso o segundo responde 500, e não 409, como nas outras unicidades. O índice `budgets_owner_id_index` atende à listagem.

O `limit_amount` é o valor que vale desde o **mês de início**. As alterações por mês podem entrar numa tabela própria, ligada ao _Orçamento_, sem migrar o que já está gravado: o mês sem alteração anterior continua com o valor desta coluna.

## O que ainda não existe

- A alteração do **valor limite**, geral ou de um mês específico (LIPH-100).
- O consumo do mês (LIPH-101).
- O alerta ao atingir o percentual do **valor limite** (RN-0072).
