# Orçamentos

> **Cobre** `server/src/domain/budget` · **Requisitos** RF-0010 · RNF-0004 · RN-0010 · RN-0011 · RN-0025 · RN-0035 · RN-0069 · RN-0070 · RN-0071 · RN-0100 · RN-0117 · RN-0119 · RN-0120 · RN-0121 · RN-0122 · RN-0123 · RN-0124 · RN-0129 · RN-0135 · RN-0204 · RN-0217 · RN-0218 · RN-0219 · **Em aberto** DA-0035 · DA-0036 · DA-0037 · DA-0038 · DA-0039 · DA-0042

O _Orçamento_ é o valor que o _Usuário_ aceita gastar por mês numa _Categoria_. Ele é um registro só, que vale para todos os meses a partir do **mês de início**: nenhuma linha é criada quando o mês vira.

## Modelo

A entidade `Budget` guarda o dono, o `categoryId`, o `startMonth` e os **valores limite** (RN-0069). Ela lança `InvariantError` para o **valor limite** que não é maior que zero, uma recusa provisória (DA-0036).

O mês é uma `LocalDate` no primeiro dia: a entidade reduz qualquer data ao começo do mês, e por isso a comparação entre meses é a comparação entre datas (RN-0119). `Budget.isInEffectIn(month)` responde se o _Orçamento_ vale no mês, o que acontece no **mês de início** e em todos os seguintes, sem fim (RN-0120). Na API o mês trafega como `AAAA-MM`.

## Valor limite do mês

O **valor limite** muda com o tempo, e por isso a entidade não tem um único valor. `Budget.limitAmountIn(month)` é quem responde qual vale num mês, e todo código que precisa do **valor limite** o obtém por ele. A resposta é o primeiro que existir:

1. o valor específico daquele mês (`specificLimits`, RN-0122);
2. a alteração geral mais recente feita até aquele mês (`limitChanges`, RN-0121);
3. o valor do cadastro (`initialLimitAmount`).

O valor específico vem primeiro, e é por isso que a alteração geral não o sobrescreve, nem no mês corrente nem num mês futuro (RN-0219). `hasSpecificLimitIn(month)` diz se o mês tem um. Num mês anterior ao de início o _Orçamento_ não vale, e `limitAmountIn` lança `InvariantError`: quem consulta confere `isInEffectIn` antes.

`PUT /budgets/:budgetId/limit-amount` faz a alteração geral, que vale do mês corrente em diante. O mês corrente é o do fuso do _Usuário_ (RN-0129). A alteração fica gravada com o mês em que foi feita, e os meses anteriores continuam com o valor que tinham. No _Orçamento_ que ainda não começou, ela vale desde o **mês de início**. Uma segunda alteração no mesmo mês substitui a primeira. Ela também substitui as de meses posteriores, que só existem quando o _Usuário_ muda para um fuso em que o mês ainda não virou.

`PUT /budgets/:budgetId/limit-amount/:month` altera só o mês `AAAA-MM` informado. Aceita qualquer mês a partir do de início, inclusive um que já passou, porque a RN-0122 não o restringe. O mês anterior ao de início responde `422 BUDGET_NOT_IN_EFFECT`.

Repetir qualquer uma das duas chega ao mesmo resultado. As rotas são separadas do `PATCH` para que o cliente que devolve o `limitAmount` lido, talvez o específico do mês, não o transforme em valor geral sem querer.

A remoção de um valor específico não existe (DA-0039).

### O que a resposta mostra

Toda resposta traz o `limitAmount` de um mês só, e o `limitMonth` diz qual: o mês consultado em `GET /budgets?month=`, o mês alterado no `PUT` de um mês, e, nas demais, o mês corrente, ou o de início do _Orçamento_ que ainda não começou. `hasSpecificLimit` diz se o valor é específico do mês. Quando o mês corrente tem um, a resposta da alteração geral continua mostrando o valor específico, que é o que vale nele.

## Cadastro e edição

`POST /budgets` recebe `categoryId`, `startMonth` e `limitAmount` em centavos. `PATCH /budgets/:budgetId` altera a **categoria** e o **mês de início**, e o campo ausente fica como está.

| Situação | Resposta |
| -------- | -------- |
| _Orçamento_ ou _Categoria_ inexistente ou de outro usuário | `404` (RN-0010, RN-0011) |
| _Categoria_ de **natureza** "Receita" | `422 INCOMPATIBLE_CATEGORY_NATURE` (RN-0217) |
| _Categoria_ que já possui _Orçamento_ | `409 CATEGORY_ALREADY_HAS_BUDGET` (RN-0123) |
| **Valor limite** zero ou negativo, no cadastro ou na alteração | `422 INVARIANT_VIOLATION` (DA-0036) |
| Corpo inválido, mês fora de `AAAA-MM` ou id que não é UUID | `422 VALIDATION_FAILED` |

A função `findCategoryAvailableForBudget` faz as três checagens da _Categoria_, nesta ordem: dono, **natureza** e _Orçamento_ existente. A _Categoria_ alheia responde `404` mesmo quando já possui _Orçamento_, para que a resposta não revele nada sobre ela (ADR-0007). A edição só chama a função quando a _Categoria_ muda: informar a atual não é um segundo _Orçamento_.

A unicidade é por _Categoria_, e a subcategoria é uma _Categoria_: ela pode ter o seu _Orçamento_ ao lado do da **categoria** pai (RN-0218). A mesma _Despesa_ consome os dois, então os **valores limite** não devem ser somados.

O `PATCH` não altera o **valor limite**, e o `limitAmount` enviado nele é ignorado.

Mudar o **mês de início** ou a **categoria** não mexe nos **valores limite** gravados: cada um continua preso ao seu mês. O que fica antes do novo **mês de início** deixa de aparecer, e volta se o **mês de início** recuar. Os meses que o _Orçamento_ passa a cobrir sem alteração até eles usam o valor do cadastro. É uma resposta provisória (DA-0038).

A mudança da **natureza** da _Categoria_ para "Receita" (DA-0035) e o arquivamento dela (DA-0037) não consultam o _Orçamento_. As duas são respostas provisórias a perguntas em aberto.

## Consulta e listagem

`GET /budgets` lista os _Orçamentos_ do usuário do token por ordem de criação, com o id como desempate, inclusive os que ainda não começaram. `GET /budgets?month=AAAA-MM` traz só os que valem naquele mês: o _Orçamento_ não aparece num mês anterior ao de início. `GET /budgets/:budgetId` devolve um. O _Orçamento_ de outro usuário responde `404`, como o inexistente, e o `BudgetPresenter` não expõe o dono.

O filtro do mês roda em memória, sobre os _Orçamentos_ do _Usuário_, que não passam do número de _Categorias_ dele (RN-0123).

## Consumo do mês

`GET /budgets/consumption?month=AAAA-MM` devolve os _Orçamentos_ que valem no mês, cada um com o **valor limite** dele e o `consumedAmount`, o consumo. Sem `month`, vale o mês corrente no fuso do _Usuário_ (RN-0129), e a resposta diz qual foi usado. O mês é um só para a lista toda, e por isso o _Orçamento_ que ainda não começou não aparece, ao contrário de `GET /budgets` sem mês.

O consumo é a soma das _Despesas_ da **categoria** e das suas subcategorias com **data** no mês, "Efetivadas" e "Previstas", menos os _Estornos_ (RN-0070):

- **_Ocorrência_ não gravada.** É "Prevista" (RN-0204) e consome. A _Transação_ que deu origem à _Repetição_ está gravada e não é contada de novo.
- **_Estorno_.** Abate no mês da **data** dele, e não no da _Despesa_ (RN-0100). Quando supera as _Despesas_ do mês, o consumo fica negativo, uma resposta provisória (DA-0042).
- **Subcategoria com _Orçamento_ próprio.** A _Despesa_ dela consome os dois (RN-0218), e os consumos também não devem ser somados.
- **_Receita_, _Transferência_ e ajuste de saldo.** Não consomem (RN-0070, RN-0071, RN-0135).
- **Itens arquivados.** A _Despesa_ da _Categoria_, da subcategoria e da _Conta_ arquivadas continua consumindo, porque o arquivamento preserva o histórico (RN-0035, RN-0025).

Nada é gravado: o consumo é calculado a cada consulta, só com o que é do mês. É por isso que a sobra e o excesso não passam ao mês seguinte (RN-0124), e que a _Despesa_ editada, excluída ou movida de **categoria** já aparece certa na próxima leitura.

A soma por _Categoria_ é de `sumExpensesByCategory`, do contexto de transações, a mesma dos [gastos por _Categoria_](dashboard.md#gastos-por-categoria) do painel, e por isso os dois números fecham. `ListBudgetConsumptionUseCase` só junta o efetivado ao previsto e soma a subcategoria à **categoria** pai. As consultas são por _Usuário_ e mês, e a quantidade delas não cresce com o número de _Orçamentos_. Nenhuma medição foi feita.

## Exclusão

`DELETE /budgets/:budgetId` apaga o _Orçamento_ com os seus **valores limite** e responde `204`. As _Transações_ da _Categoria_ não são tocadas (RN-0117), e a _Categoria_ fica livre para outro _Orçamento_.

## Persistência

A tabela `budgets` tem `category_id`, `start_month`, do tipo `date` e sempre no primeiro dia do mês, e `limit_amount` em `moneyAmount`. As chaves estrangeiras apontam para `users` e `categories`, sem `ON DELETE CASCADE`: o banco recusa a exclusão de uma _Categoria_ com _Orçamento_, e o `DeleteCategoryUseCase` a recusa antes, com a mensagem (RN-0034). Ver [Exclusão da Categoria](category.md#exclusão).

O índice único `budgets_category_id_unique`, em `category_id`, garante a RN-0123 quando dois cadastros para a mesma _Categoria_ chegam juntos. Nesse caso o segundo responde 500, e não 409, como nas outras unicidades. O índice `budgets_owner_id_index` atende à listagem.

O `limit_amount` é o valor do cadastro, que vale até a primeira alteração. As alterações ficam em `budget_limits`, uma linha por _Orçamento_, mês e `scope`: `from_month` para a geral e `only_month` para a do mês específico. Os três formam a chave primária, e por isso um mês pode ter as duas. Nenhuma linha é criada na virada do mês.

O repositório carrega o _Orçamento_ com todos os seus **valores limite**, e o `save` os regrava. A edição, as duas alterações do **valor limite** e a exclusão leem o _Orçamento_ com `findByIdForUpdate`, dentro da `UnitOfWork`: a gravação é atômica, e duas alterações simultâneas não apagam uma à outra.

## O que ainda não existe

- O alerta ao atingir o percentual do **valor limite** (RN-0072).
