# Pipeline HTTP

> **Cobre** `server/src/infra/http`, `server/src/infra/auth`, `server/src/main.ts` · **Requisitos** RNF-0005 · RNF-0007

## Rotas

| Método e caminho | Handler | Resposta | Marcada `@Public()` |
| ---------------- | ---------- | -------- | ------------------- |
| `GET /status` | `HealthController.status` | `200 {"status":true}` | sim |
| `POST /users` | `UserController.register` | `201 { user }`; `409 EMAIL_ALREADY_IN_USE`; `422` para corpo inválido ou senha curta | sim |
| `POST /sessions` | `SessionController.authenticate` | `200 { accessToken, refreshToken }`; `401 INVALID_CREDENTIALS` | sim |
| `POST /sessions/refresh` | `SessionController.refresh` | `200 { accessToken, refreshToken }`; `401 INVALID_REFRESH_TOKEN` | sim |
| `POST /sessions/logout` | `SessionController.end` | `204`; `401 INVALID_REFRESH_TOKEN` para token desconhecido ou de outro usuário | não |
| `GET /me` | `UserController.getMe` | `200 { user }` | não |
| `PATCH /me` | `UserController.updateMe` | `200 { user }`; `422` para nome vazio ou fuso inválido | não |
| `POST /account-groups` | `AccountGroupController.create` | `201 { accountGroup }`; `409 ACCOUNT_GROUP_NAME_ALREADY_IN_USE`; `422` para nome vazio ou tipo fora de `default`/`credit_card` | não |
| `GET /account-groups` | `AccountGroupController.list` | `200 { accountGroups }`, só os do usuário do token, por ordem de criação | não |
| `GET /account-groups/:accountGroupId` | `AccountGroupController.get` | `200 { accountGroup }`; `404` para grupo inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `PATCH /account-groups/:accountGroupId` | `AccountGroupController.update` | `200 { accountGroup }`; `404`; `409 ACCOUNT_GROUP_NAME_ALREADY_IN_USE`; `409 ACCOUNT_GROUP_HAS_ACCOUNTS` para troca de tipo do grupo com contas; `422` para nome vazio, tipo inválido ou id que não é UUID | não |
| `DELETE /account-groups/:accountGroupId` | `AccountGroupController.delete` | `204`; `404` para grupo inexistente ou de outro usuário; `409 ACCOUNT_GROUP_HAS_ACCOUNTS` para grupo com contas; `422` para id que não é UUID | não |
| `POST /accounts` | `AccountController.create` | `201 { account }`; `404` para grupo inexistente ou de outro usuário; `409 ACCOUNT_NAME_ALREADY_IN_USE`; `422 CREDIT_CARD_TERMS_REQUIRED`; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE`; `422` para corpo inválido ou dia fora de 1–31 | não |
| `GET /accounts` | `AccountController.list` | `200 { accounts }`, só as do usuário do token, por ordem de criação; com `?selectable=true`, sem as arquivadas; `422` para `selectable` diferente de `true` e `false` | não |
| `GET /accounts/:accountId` | `AccountController.get` | `200 { account }`; `404` para conta inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `PATCH /accounts/:accountId` | `AccountController.update` | `200 { account }`, com as Faturas posteriores à "Aberta" refeitas quando o dia de fechamento ou de vencimento muda; `404` para a conta ou o grupo novo; `409 ACCOUNT_NAME_ALREADY_IN_USE`; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE`; `422` para corpo inválido | não |
| `PATCH /accounts/:accountId/archive` | `AccountController.archive` | `200 { account }`, com `archivedAt` preenchido; arquivar de novo mantém o instante original; `404` para conta inexistente ou de outro usuário; `409 ACCOUNT_BALANCE_NOT_ZERO`; `409 AVAILABLE_LIMIT_DIFFERS_FROM_LIMIT`; `409 ACCOUNT_HAS_PLANNED_TRANSACTIONS`; `409 ACCOUNT_HAS_ACTIVE_RECURRENCES`; `422` para id que não é UUID | não |
| `PATCH /accounts/:accountId/unarchive` | `AccountController.unarchive` | `200 { account }`, com `archivedAt` nulo, também quando ela não estava arquivada; `404` para conta inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `DELETE /accounts/:accountId` | `AccountController.delete` | `204`, com as faturas sem lançamento e as repetições sem ocorrências da conta removidas; `404` para conta inexistente ou de outro usuário; `409 ACCOUNT_HAS_LINKED_RECORDS` para conta com transações, repetição com ocorrências, pagamentos de fatura, ajustes de saldo, cartões de débito ou meta; `422` para id que não é UUID | não |
| `GET /accounts/:accountId/balance` | `AccountController.getBalance` | `200 { balance, projectedBalance }`, com os estornos e os ajustes de saldo somados, os pagamentos de fatura subtraídos e, no projetado, as ocorrências não gravadas das repetições; `404` para conta inexistente ou de outro usuário; `422 ACCOUNT_WITHOUT_BALANCE` para conta de cartão; `422` para id que não é UUID | não |
| `GET /accounts/:accountId/available-limit` | `AccountController.getAvailableLimit` | `200 { availableLimit }`, o limite do cartão menos o saldo devedor das faturas não vencidas e as parcelas e o saldo anterior das futuras; `404` para conta inexistente ou de outro usuário; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para conta de grupo "Padrão"; `422` para id que não é UUID | não |
| `PATCH /accounts/:accountId/end-recurrences` | `AccountController.endRecurrences` | `204`, com a data final das repetições "Padrão" da conta na data atual e as parcelas previstas futuras excluídas; ação de risco: `422 RISKY_ACTION_NOT_CONFIRMED` sem `{ "confirmed": true }` no corpo; `404` para conta inexistente ou de outro usuário; `422` para corpo inválido ou id que não é UUID | não |
| `POST /debit-cards` | `DebitCardController.create` | `201 { debitCard }`; `404` para conta inexistente ou de outro usuário; `409 DEBIT_CARD_NAME_ALREADY_IN_USE`; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para conta de grupo "Cartão de Crédito"; `422` para corpo inválido | não |
| `GET /debit-cards` | `DebitCardController.list` | `200 { debitCards }`, só os do usuário do token, por ordem de criação; com `?selectable=true`, sem os arquivados; `422` para `selectable` diferente de `true` e `false` | não |
| `GET /debit-cards/:debitCardId` | `DebitCardController.get` | `200 { debitCard }`; `404` para cartão inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `PATCH /debit-cards/:debitCardId` | `DebitCardController.update` | `200 { debitCard }`; `404` para o cartão ou a conta nova; `409 DEBIT_CARD_NAME_ALREADY_IN_USE`; `409 DEBIT_CARD_HAS_TRANSACTIONS` para a troca da conta vinculada do cartão com transações ou usado por uma repetição; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE`; `422` para corpo inválido | não |
| `PATCH /debit-cards/:debitCardId/archive` | `DebitCardController.archive` | `200 { debitCard }`, com `archivedAt` preenchido; arquivar de novo mantém o instante original; `404` para cartão inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `PATCH /debit-cards/:debitCardId/unarchive` | `DebitCardController.unarchive` | `200 { debitCard }`, com `archivedAt` nulo, também quando ele não estava arquivado; `404` para cartão inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `DELETE /debit-cards/:debitCardId` | `DebitCardController.delete` | `204`; `404` para cartão inexistente ou de outro usuário; `409 DEBIT_CARD_HAS_TRANSACTIONS` para cartão com transações ou usado por uma repetição; `422` para id que não é UUID | não |
| `POST /categories` | `CategoryController.create` | `201 { category }`; `404 RESOURCE_NOT_FOUND` para categoria pai inexistente ou de outro usuário; `409 CATEGORY_NAME_ALREADY_IN_USE`; `422 CATEGORY_DEPTH_EXCEEDED`; `422 INCOMPATIBLE_CATEGORY_NATURE`; `422` para corpo inválido | não |
| `GET /categories` | `CategoryController.list` | `200 { categories }`, em ordem de criação; com `?selectable=true`, sem as arquivadas e sem as subcategorias delas; `422` para `selectable` diferente de `true` e `false` | não |
| `GET /categories/:categoryId` | `CategoryController.get` | `200 { category }`; `404 RESOURCE_NOT_FOUND`, também para categoria de outro usuário; `422` para identificador inválido | não |
| `PATCH /categories/:categoryId` | `CategoryController.update` | `200 { category }`; `404 RESOURCE_NOT_FOUND` para a categoria ou a categoria pai; `409 CATEGORY_NAME_ALREADY_IN_USE`; `422 CATEGORY_DEPTH_EXCEEDED`; `422 INCOMPATIBLE_CATEGORY_NATURE`; `422` para corpo inválido | não |
| `PATCH /categories/:categoryId/archive` | `CategoryController.archive` | `200 { category }`, com `archivedAt` preenchido; arquivar de novo mantém o instante original; `404 RESOURCE_NOT_FOUND`, também para categoria de outro usuário; `422` para identificador inválido | não |
| `PATCH /categories/:categoryId/unarchive` | `CategoryController.unarchive` | `200 { category }`, com `archivedAt` nulo, também quando ela não estava arquivada; `404 RESOURCE_NOT_FOUND`, também para categoria de outro usuário; `422` para identificador inválido | não |
| `DELETE /categories/:categoryId` | `CategoryController.delete` | `204`, com as repetições sem ocorrências da categoria removidas; `404` para categoria inexistente ou de outro usuário; `409 CATEGORY_HAS_LINKED_RECORDS` para categoria com transações, repetição com ocorrências, subcategorias ou orçamento; `422` para id que não é UUID | não |
| `POST /tags` | `TagController.create` | `201 { tag }`; `409 TAG_NAME_ALREADY_IN_USE`; `422` para nome vazio | não |
| `GET /tags` | `TagController.list` | `200 { tags }`, só as do usuário do token, da mais antiga para a mais nova | não |
| `GET /tags/:tagId` | `TagController.get` | `200 { tag }`; `404` para tag inexistente ou de outro usuário; `422` para `tagId` que não é UUID | não |
| `PATCH /tags/:tagId` | `TagController.edit` | `200 { tag }`; `404` para tag inexistente ou de outro usuário; `409 TAG_NAME_ALREADY_IN_USE`; `422` para nome vazio ou `tagId` que não é UUID | não |
| `DELETE /tags/:tagId` | `TagController.delete` | `204`, com a tag removida de todas as transações e repetições; `404` para tag inexistente ou de outro usuário; `422` para `tagId` que não é UUID | não |
| `POST /transactions` | `TransactionController.create` | `201 { transaction, installments }`, com as parcelas quando `recurrence` é `installments`; `404` para conta, categoria, cartão de débito ou tag inexistente ou de outro usuário; `422 ARCHIVED_ACCOUNT`; `422 INCOMPATIBLE_CATEGORY_NATURE`; `422 INCOMPATIBLE_DEBIT_CARD`; `422 ARCHIVED_DEBIT_CARD`; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para cartão de débito em conta de cartão de crédito; `422 RECURRENCE_START_OUTSIDE_FREQUENCY`, provisório (DA-0014); `422 INVARIANT_VIOLATION` para valor zero, negativo ou menor que um centavo por parcela ou data final da repetição anterior à data; `422` para corpo inválido, tipo fora de `income` e `expense` ou repetição que não é `installments` com 2 a 480 parcelas nem `standard` com uma das 13 frequências | não |
| `POST /transactions/transfers` | `TransactionController.transfer` | `201 { transaction, installments }`, com as parcelas quando `recurrence` é `installments`; `404` para conta ou tag inexistente ou de outro usuário; `422 TRANSFER_SAME_ACCOUNT`; `422 ARCHIVED_ACCOUNT`; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para conta de cartão de crédito; `422 RECURRENCE_START_OUTSIDE_FREQUENCY`, provisório (DA-0014); `422 INVARIANT_VIOLATION` para valor zero, negativo ou menor que um centavo por parcela ou data final da repetição anterior à data; `422` para corpo inválido, categoria ou cartão de débito informado ou repetição que não é `installments` com 2 a 480 parcelas nem `standard` com uma das 13 frequências | não |
| `GET /transactions?from&to&accountId` | `TransactionController.list` | `200 { transactions }`, só as do usuário do token com data de `from` a `to`, em ordem de data, com as ocorrências calculadas das repetições (`id: null`, `isCalculatedOccurrence: true`); `404` para `accountId` inexistente ou de outro usuário; `422` sem o intervalo, com data fora de `AAAA-MM-DD` ou inexistente, com `to` anterior a `from`, intervalo maior que 20 anos (DA-0021) ou `accountId` que não é UUID | não |
| `GET /transactions/:transactionId` | `TransactionController.get` | `200 { transaction }`; `404` para transação inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `PATCH /transactions/:transactionId` | `TransactionController.edit` | `200 { transaction }`, com o `scope` opcional do corpo (`only_this`, `this_and_future` ou `all`) na que se repete; `422 INCOMPATIBLE_TRANSACTION_FIELD`, também para os dois últimos na que não se repete; `422 SERIES_DATE_CHANGE_NOT_ALLOWED` para `date` com um deles, provisório (DA-0040); `404` para transação, conta, categoria, cartão de débito ou tag inexistente ou de outro usuário; `422 TRANSACTION_TYPE_CHANGE_NOT_ALLOWED`, também na que tem estornos; `422 REFUNDS_EXCEED_TRANSACTION_AMOUNT` para valor abaixo da soma dos estornos; `422 ARCHIVED_ACCOUNT` para a troca para uma conta arquivada; `422 INCOMPATIBLE_DEBIT_CARD`; `422 ARCHIVED_DEBIT_CARD` para a troca para um cartão arquivado; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para cartão de débito em conta de cartão de crédito; `422 INCOMPATIBLE_CATEGORY_NATURE`; `422 SETTLED_TRANSACTION_WITH_FUTURE_DATE`; `422 INVARIANT_VIOLATION` para valor zero ou negativo; `422` para corpo inválido, tipo fora de `income` e `expense` ou id que não é UUID | não |
| `PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate` | `RecurrenceController.edit` | `200 { transaction }` no formato da listagem, para a ocorrência calculada, com o mesmo corpo e os mesmos erros de `PATCH /transactions/:transactionId`: gravada em `only_this`, e ainda calculada (`id: null`) nos outros escopos; `404` para repetição inexistente ou de outro usuário, data que a série não gera, ou ocorrência já gravada ou já excluída; `422` para data fora de `AAAA-MM-DD` ou inexistente ou id que não é UUID | não |
| `PATCH /recurrences/:recurrenceId/occurrences/:occurrenceDate/settle` | `RecurrenceController.settle` | `200 { transaction }` da ocorrência calculada, gravada como efetivada, com a `date` opcional do corpo como data só dela; `404` para repetição inexistente ou de outro usuário, data que a série não gera, ou ocorrência já gravada ou já excluída; `422 SETTLED_TRANSACTION_WITH_FUTURE_DATE`; `422` para data fora de `AAAA-MM-DD` ou inexistente ou id que não é UUID | não |
| `PATCH /transactions/:transactionId/settle` | `TransactionController.settle` | `200 { transaction }` efetivada, com a `date` opcional do corpo como nova data; `404` para transação inexistente ou de outro usuário; `409 TRANSACTION_STATUS_CONFLICT` para a já efetivada; `422 SETTLED_TRANSACTION_WITH_FUTURE_DATE`; `422` para data fora de `AAAA-MM-DD` ou inexistente ou id que não é UUID | não |
| `PATCH /transactions/:transactionId/revert` | `TransactionController.revert` | `200 { transaction }` de volta a prevista, com a mesma data; `404` para transação inexistente ou de outro usuário; `409 TRANSACTION_STATUS_CONFLICT` para a já prevista ou a que tem estornos; `422` para id que não é UUID | não |
| `DELETE /transactions/:transactionId` | `TransactionController.delete` | `204`, com os estornos e os vínculos com tags da transação removidos, e com o `scope` opcional da consulta (`only_this`, `this_and_future` ou `all`) na que se repete; `422 INCOMPATIBLE_TRANSACTION_FIELD` para os dois últimos na que não se repete; `404` para transação inexistente ou de outro usuário; `422` para id que não é UUID ou `scope` desconhecido | não |
| `DELETE /recurrences/:recurrenceId/occurrences/:occurrenceDate` | `RecurrenceController.delete` | `204`, para a ocorrência calculada, com o mesmo `scope` de `DELETE /transactions/:transactionId`; `404` para repetição inexistente ou de outro usuário, data que a série não gera, ou ocorrência já gravada ou já excluída; `422` para data fora de `AAAA-MM-DD` ou inexistente, id que não é UUID ou `scope` desconhecido | não |
| `POST /transactions/:transactionId/refunds` | `RefundController.register` | `201 { refund }`; `404` para transação inexistente ou de outro usuário; `409 TRANSACTION_STATUS_CONFLICT` para a despesa prevista; `422 TRANSACTION_NOT_REFUNDABLE` para a que não é despesa; `422 REFUND_DATE_OUT_OF_RANGE` para data anterior à da despesa ou futura; `422 REFUNDS_EXCEED_TRANSACTION_AMOUNT`; `422 INVARIANT_VIOLATION` para valor zero ou negativo; `422` para corpo inválido, data fora de `AAAA-MM-DD` ou inexistente ou id que não é UUID | não |
| `GET /invoices?accountId` | `InvoiceController.list` | `200 { invoices }`, as faturas da conta de cartão, da mais recente para a mais antiga, sem o mês em que só cai ocorrência não gravada (DA-0020), com o saldo anterior, o valor total, o valor pago, o saldo devedor e a situação; `404` para conta inexistente ou de outro usuário; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para conta de grupo "Padrão"; `422` sem `accountId` ou com id que não é UUID | não |
| `GET /invoices/:invoiceId` | `InvoiceController.get` | `200 { invoice, transactions, refunds, payments }`, com a fatura no formato da listagem de faturas, as transações e os estornos do período e os pagamentos da fatura, em ordem de data, e as ocorrências calculadas das repetições como na listagem de transações; `404` para fatura inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `POST /invoices/:invoiceId/payments` | `InvoicePaymentController.register` | `201 { payment }`; `404` para fatura ou conta inexistente ou de outro usuário; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para conta pagadora de cartão de crédito; `422 INVOICE_PAYMENT_WITH_FUTURE_DATE`; `422 INVARIANT_VIOLATION` para valor zero ou negativo; `422` para corpo inválido ou id que não é UUID | não |
| `PATCH /invoice-payments/:paymentId` | `InvoicePaymentController.edit` | `200 { payment }`; `404` para pagamento ou conta inexistente ou de outro usuário; os mesmos `422` do registro | não |
| `DELETE /invoice-payments/:paymentId` | `InvoicePaymentController.delete` | `204`; `404` para pagamento inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `GET /dashboard/cash-flow-projection` | `DashboardController.cashFlowProjection` | `200 { cashFlowProjection }`, com o `consolidatedBalance` e, em `months`, o `projectedBalance` ao fim do mês corrente e dos 5 seguintes, no fuso do usuário do token | não |
| `GET /dashboard/category-spending?month` | `DashboardController.categorySpending` | `200 { categorySpending }`, com o `month` e, em `categories`, cada categoria raiz com gasto ou estorno no mês `AAAA-MM`: a `category`, o `settled` e o `planned` já somados aos das subcategorias, e estas detalhadas em `subcategories`; sem `month`, o mês corrente no fuso do usuário; `422` para mês fora de `AAAA-MM` ou inexistente | não |
| `GET /dashboard/consolidated-balance` | `DashboardController.consolidatedBalance` | `200 { consolidatedBalance }`, a soma dos saldos das contas "Padrão" não arquivadas do usuário do token; zero para quem não tem nenhuma | não |
| `GET /dashboard/monthly-evolution` | `DashboardController.monthlyEvolution` | `200 { monthlyEvolution }`, seis itens, do mais antigo ao mês corrente no fuso do usuário do token, cada um com o `month` `AAAA-MM` e as receitas e as despesas separadas em `settled` e `planned` | não |
| `GET /dashboard/monthly-totals?month` | `DashboardController.monthlyTotals` | `200 { monthlyTotals }`, com as receitas e as despesas do mês `AAAA-MM` do usuário do token, cada uma separada em `settled` e `planned`; sem `month`, o mês corrente no fuso do usuário; `422` para mês fora de `AAAA-MM` ou inexistente | não |
| `POST /balance-adjustments` | `BalanceAdjustmentController.register` | `201 { balanceAdjustment }`, com a diferença entre o `actualBalance` do corpo e o saldo calculado; `404` para conta inexistente ou de outro usuário; `422 ACCOUNT_WITHOUT_BALANCE` para conta de cartão; `422` para corpo inválido | não |
| `PATCH /balance-adjustments/:balanceAdjustmentId` | `BalanceAdjustmentController.edit` | `200 { balanceAdjustment }`, com `amount` e `date` opcionais; `404` para ajuste inexistente ou de outro usuário; `422` para corpo inválido, data fora de `AAAA-MM-DD` ou inexistente ou id que não é UUID | não |
| `DELETE /balance-adjustments/:balanceAdjustmentId` | `BalanceAdjustmentController.delete` | `204`; `404` para ajuste inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `POST /goals` | `GoalController.create` | `201 { goal }`, com o progresso pelo saldo da conta vinculada; `404` para conta inexistente ou de outro usuário; `409 ACCOUNT_ALREADY_HAS_GOAL`; `422 INCOMPATIBLE_ACCOUNT_GROUP_TYPE` para conta de grupo "Cartão de Crédito"; `422 INVARIANT_VIOLATION` para valor alvo que não é maior que zero; `422` para corpo inválido | não |
| `GET /goals` | `GoalController.list` | `200 { goals }`, só as do usuário do token, por ordem de criação, cada uma com o progresso | não |
| `GET /goals/:goalId` | `GoalController.get` | `200 { goal }`, com o progresso; `404` para meta inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `PATCH /goals/:goalId` | `GoalController.edit` | `200 { goal }`, com todos os campos opcionais e `targetDate` nulo para remover a data alvo; `404` para a meta ou a conta nova; os mesmos `409` e `422` do cadastro; `422` para id que não é UUID | não |
| `DELETE /goals/:goalId` | `GoalController.delete` | `204`; `404` para meta inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `POST /budgets` | `BudgetController.create` | `201 { budget }`; `404` para categoria inexistente ou de outro usuário; `409 CATEGORY_ALREADY_HAS_BUDGET`; `422 INCOMPATIBLE_CATEGORY_NATURE` para categoria "Receita"; `422 INVARIANT_VIOLATION` para valor limite que não é maior que zero, provisório (DA-0036); `422` para corpo inválido ou mês fora de `AAAA-MM` | não |
| `GET /budgets?month` | `BudgetController.list` | `200 { budgets }`, só os do usuário do token, por ordem de criação; com `month`, só os que valem no mês `AAAA-MM`, com o valor limite dele; `422` para mês fora de `AAAA-MM` ou inexistente | não |
| `GET /budgets/consumption?month` | `BudgetController.listConsumption` | `200 { budgetConsumption }`, com o `month` e, em `budgets`, os orçamentos do usuário do token que valem no mês `AAAA-MM`, cada um com o valor limite dele e o `consumedAmount`, negativo quando os estornos superam as despesas, provisório (DA-0042); sem `month`, o mês corrente no fuso do usuário; `422` para mês fora de `AAAA-MM` ou inexistente | não |
| `GET /budgets/:budgetId` | `BudgetController.get` | `200 { budget }`; `404` para orçamento inexistente ou de outro usuário; `422` para id que não é UUID | não |
| `PATCH /budgets/:budgetId` | `BudgetController.edit` | `200 { budget }`, com `categoryId` e `startMonth` opcionais; o valor limite não é alterado por aqui; `404` para o orçamento ou a categoria nova; `409 CATEGORY_ALREADY_HAS_BUDGET`; `422 INCOMPATIBLE_CATEGORY_NATURE`; `422` para corpo inválido ou id que não é UUID | não |
| `PUT /budgets/:budgetId/limit-amount` | `BudgetController.changeLimit` | `200 { budget }`; altera o valor limite do mês corrente, no fuso do usuário, em diante, menos nos meses com valor específico; `404` para orçamento inexistente ou de outro usuário; `422 INVARIANT_VIOLATION` para valor limite que não é maior que zero, provisório (DA-0036); `422` para corpo inválido ou id que não é UUID | não |
| `PUT /budgets/:budgetId/limit-amount/:month` | `BudgetController.changeMonthLimit` | `200 { budget }`; altera o valor limite só do mês `AAAA-MM`; `404` para orçamento inexistente ou de outro usuário; `422 BUDGET_NOT_IN_EFFECT` para mês anterior ao de início; `422 INVARIANT_VIOLATION` como na alteração geral; `422` para corpo inválido, mês fora de `AAAA-MM` ou id que não é UUID | não |
| `DELETE /budgets/:budgetId` | `BudgetController.delete` | `204`; `404` para orçamento inexistente ou de outro usuário; `422` para id que não é UUID | não |

Não há prefixo de versão nem prefixo global nas rotas.

## Registros globais

| Registro | Onde | Efeito |
| -------- | -------- | ------ |
| `APP_GUARD` → `JwtAuthGuard` | `infra/http/http.module.ts` | Toda rota sem `@Public()` exige `Authorization: Bearer <JWT>` válido; qualquer falha responde `401 UNAUTHENTICATED` |
| `APP_FILTER` → `AllExceptionsFilter` | `infra/http/http.module.ts` | Toda exceção vira o corpo descrito em [Erros da API](api-errors.md) |
| Cadeia de middlewares em `forRoutes('*')` | `infra/http/http.module.ts` | Os quatro middlewares abaixo rodam em toda rota |
| `EnvModule` com `@Global()` | `infra/env/env.module.ts` | `EnvService` é injetável em qualquer módulo |

Não há `APP_PIPE` nem `APP_INTERCEPTOR`.

## Middlewares, em ordem de execução

| # | Middleware | Comportamento |
| - | ---------- | ------------- |
| 1 | `CorsMiddleware` | Aplica a política de CORS (tabela abaixo) e responde ao preflight |
| 2 | `SecurityHeadersMiddleware` | Aplica os headers de segurança (tabela abaixo) |
| 3 | `RequestIdMiddleware` | Usa o `x-request-id` da requisição, sem espaços nas pontas, ou gera um UUID se ele faltar ou for vazio; grava o valor no header da requisição e no da resposta |
| 4 | `HttpsRedirectMiddleware` | Com `ENFORCE_HTTPS=true` e requisição insegura, responde **308** para `https://<host><url>`; sem header `Host`, lança `InsecureTransportError` (403) |

O `HttpsRedirectMiddleware` considera a requisição segura pelo primeiro valor de `x-forwarded-proto` (`https`, sem diferenciar maiúsculas). Sem esse header, usa `request.secure`.

## CORS

| Opção | Valor |
| ----- | ----- |
| Origens | `*` se `CORS_ORIGINS` contém `*`; senão a lista de `CORS_ORIGINS` |
| Métodos | `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` |
| Headers aceitos | `Content-Type`, `Authorization`, `x-request-id` |
| Headers expostos | `x-request-id` |
| Credenciais | desabilitadas (`credentials: false`) |
| Cache do preflight | 86400 s (24 h) |

## Headers de segurança

Aplicados pelo helmet em toda resposta. As linhas marcadas **configurado** vêm de `security-headers-middleware.ts`; as demais são padrões do helmet.

| Header | Valor | Origem |
| ------ | ----- | ------ |
| `Content-Security-Policy` | `default-src 'none';base-uri 'self';font-src 'self' https: data:;form-action 'self';frame-ancestors 'none';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';style-src 'self' https: 'unsafe-inline';upgrade-insecure-requests` | **configurado** (`default-src` e `frame-ancestors`), demais diretivas padrão |
| `X-Frame-Options` | `DENY` | **configurado** |
| `Referrer-Policy` | `no-referrer` | **configurado** |
| `Cross-Origin-Resource-Policy` | `same-origin` | **configurado** |
| `Strict-Transport-Security` | `max-age=<HSTS_MAX_AGE>; includeSubDomains; preload`, só com `ENFORCE_HTTPS=true` | **configurado** |
| `Cross-Origin-Opener-Policy` | `same-origin` | padrão |
| `Origin-Agent-Cluster` | `?1` | padrão |
| `X-Content-Type-Options` | `nosniff` | padrão |
| `X-DNS-Prefetch-Control` | `off` | padrão |
| `X-Download-Options` | `noopen` | padrão |
| `X-Permitted-Cross-Domain-Policies` | `none` | padrão |
| `X-XSS-Protection` | `0` | padrão |
| `X-Powered-By` | removido | padrão |

## Validação de entrada

`ZodValidationPipe` em `infra/http/pipes/zod-validation-pipe.ts`, aplicado por parâmetro:

```ts
@Body(new ZodValidationPipe(createAccountBodySchema)) body: CreateAccountBody
```

| Comportamento | Detalhe |
| ------------- | ------- |
| Saída | O valor devolvido pelo schema, com as transformações aplicadas |
| Falha | Lança `ValidationError` com um item em `details` por problema |
| Idioma das mensagens | Locale português do Zod (`z.locales.pt()`) |

| Schema compartilhado | Arquivo | Aceita | Devolve |
| -------------------- | ------- | ------ | ------- |
| `moneySchema` | `infra/http/schemas/money-schema.ts` | inteiro (centavos) | `Money` |
| `localDateSchema` | `infra/http/schemas/local-date-schema.ts` | texto `AAAA-MM-DD` | `LocalDate` |
| `monthSchema` | `infra/http/schemas/month-schema.ts` | texto `AAAA-MM` | `LocalDate` do primeiro dia do mês |
| `timeZoneSchema` | `infra/http/schemas/time-zone-schema.ts` | identificador IANA | `TimeZone` |
| `accountGroupTypeSchema` | `infra/http/schemas/account-group-type-schema.ts` | `default` ou `credit_card` | `AccountGroupType` |
| `creditCardLimitSchema` | `infra/http/schemas/credit-card-terms-schema.ts` | inteiro (centavos) maior que zero | `Money` |
| `creditCardDaySchema` | `infra/http/schemas/credit-card-terms-schema.ts` | inteiro de 1 a 31 | `number` |
| `riskyActionBodySchema` | `infra/http/schemas/risky-action-body-schema.ts` | corpo `{ "confirmed": boolean }`; o corpo ou o campo ausente vale `false` | `{ confirmed: boolean }` (`RiskyActionBody`) |
| `listSelectionQuerySchema` | `infra/http/schemas/list-selection-query-schema.ts` | query `selectable` com o texto `true` ou `false`; ausente vale `false` | `{ selectable: boolean }` (`ListSelectionQuery`) |

## Autenticação

| Peça | Arquivo | Comportamento |
| ---- | ------- | ------------- |
| `@Public()` | `infra/auth/public-decorator.ts` | Grava o metadado `public-route = true` na rota ou no controller; o `JwtAuthGuard` libera a rota marcada sem credencial |
| `JwtAuthGuard` | `infra/auth/jwt-auth-guard.ts` | Guard global; libera a rota `@Public()` e, nas outras, valida o token e preenche `request.user` |
| `@CurrentUser()` | `infra/auth/current-user-decorator.ts` | Devolve `request.user` (`{ id: string }`); lança `UnauthenticatedError` se ele não existir |

O `JwtAuthGuard` preenche `request.user` com o `sub` do token. O token é aceito quando a assinatura HS256 confere com `JWT_SECRET`, o `exp` não passou pelo relógio da porta `Clock` e o `sub` é UUID.

## Presenters

| Presenter | Entrada | Saída |
| --------- | ------- | ----- |
| `MoneyPresenter.toHTTP` | `Money` | `{ "amountInCents": 123456, "formatted": "1234.56" }` |
| `AccountGroupPresenter.toHTTP` | `AccountGroup` | `{ "id", "name", "type", "createdAt" }`, sem o dono |
| `TagPresenter.toHTTP` | `Tag` | `{ "id", "name", "createdAt" }`, sem o dono |
