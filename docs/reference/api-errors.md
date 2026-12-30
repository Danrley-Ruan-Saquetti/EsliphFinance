# Erros da API

> **Cobre** `server/src/infra/http/errors`, `server/src/infra/http/filters/all-exceptions-filter.ts`

Toda resposta de erro tem o mesmo corpo, produzido pelo `AllExceptionsFilter`.

## Corpo

```json
{
  "statusCode": 422,
  "code": "VALIDATION_FAILED",
  "message": "Falha na validação",
  "details": [{ "field": "name", "message": "Tipo inválido: esperado string, recebido undefined" }],
  "path": "/accounts",
  "timestamp": "2026-12-01T12:00:00.000Z",
  "requestId": "6d0f1a1e-2b6b-4a5f-9a0e-2f2b0e7d51c3"
}
```

| Campo | Tipo | Presença | Conteúdo |
| ----- | ---- | -------- | -------- |
| `statusCode` | `number` | sempre | Status HTTP da resposta |
| `code` | `string` | sempre | Código estável em inglês; é o campo que o cliente usa para decidir o que fazer |
| `message` | `string` | sempre | Texto em português, pronto para exibição |
| `details` | `{ field, message }[]` | só em `VALIDATION_FAILED` | Um item por problema de validação |
| `details[].field` | `string` | | Caminho do campo (`creditCard.limit`); quando o problema não é de um campo, a origem do valor (`body`, `query`, `param`) |
| `details[].message` | `string` | | Texto em português |
| `path` | `string` | sempre | URL da requisição |
| `timestamp` | `string` (ISO 8601) | sempre | Momento da resposta |
| `requestId` | `string` | sempre | Valor do header `x-request-id`; um UUID novo se a requisição não o tiver |

## Classificação da exceção

O filtro testa nesta ordem e usa a primeira que casar:

| Ordem | Exceção | `statusCode` | `code` | `message` |
| ----- | ------- | ------------ | ------ | --------- |
| 1 | `ValidationError` | Pelo mapa abaixo | `VALIDATION_FAILED` | `Falha na validação`, com `details` |
| 2 | Subclasse de `BaseError` | Pelo mapa abaixo | O `code` do erro | A mensagem do erro |
| 3 | `HttpException` do Nest, status < 500 | O da exceção | Nome do status (`NOT_FOUND`); `HTTP_ERROR` se o status não tiver nome | A mensagem do Nest, em inglês (`Cannot GET /nao-existe`) |
| 4 | `HttpException` do Nest, status ≥ 500 | O da exceção | Nome do status | `Erro interno do servidor` |
| 5 | Qualquer outra | 500 | `INTERNAL_SERVER_ERROR` | `Erro interno do servidor` |

Respostas com status ≥ 500 geram um log de erro com método, caminho, status, `requestId` e stack. Respostas 4xx não são logadas.

## Mapa `code` → status

Em `server/src/infra/http/errors/http-status-by-error-code.ts`. Um `code` fora do mapa responde **400**.

| `code` | Status | Lançado por |
| ------ | ------ | ----------- |
| `VALIDATION_FAILED` | 422 | `ValidationError`, no `ZodValidationPipe` |
| `INVARIANT_VIOLATION` | 422 | `InvariantError`, em entidade ou Value Object |
| `UNAUTHENTICATED` | 401 | `UnauthenticatedError`, no `@CurrentUser()` |
| `INVALID_CREDENTIALS` | 401 | `InvalidCredentialsError`, no `AuthenticateUserUseCase` |
| `INVALID_REFRESH_TOKEN` | 401 | `InvalidRefreshTokenError`, no `RefreshSessionUseCase` e no `EndSessionUseCase` |
| `RESOURCE_NOT_FOUND` | 404 | `ResourceNotFoundError` |
| `NOT_ALLOWED` | 403 | `NotAllowedError` |
| `RISKY_ACTION_NOT_CONFIRMED` | 422 | `RiskyActionNotConfirmedError`, em todo caso de uso que estende `RiskyAction`, para a chamada sem a confirmação explícita (RN-0114) |
| `INSECURE_TRANSPORT` | 403 | `InsecureTransportError`, no `HttpsRedirectMiddleware` |
| `EMAIL_ALREADY_IN_USE` | 409 | `EmailAlreadyInUseError`, no `RegisterUserUseCase` |
| `ACCOUNT_GROUP_NAME_ALREADY_IN_USE` | 409 | `AccountGroupNameAlreadyInUseError`, no `CreateAccountGroupUseCase` e no `UpdateAccountGroupUseCase` |
| `ACCOUNT_GROUP_HAS_ACCOUNTS` | 409 | `AccountGroupHasAccountsError`, no `UpdateAccountGroupUseCase` e no `DeleteAccountGroupUseCase` |
| `ACCOUNT_NAME_ALREADY_IN_USE` | 409 | `AccountNameAlreadyInUseError`, no `CreateAccountUseCase` e no `UpdateAccountUseCase` |
| `CREDIT_CARD_TERMS_REQUIRED` | 422 | `CreditCardTermsRequiredError`, no `CreateAccountUseCase` |
| `INCOMPATIBLE_ACCOUNT_GROUP_TYPE` | 422 | `IncompatibleAccountGroupTypeError`, no `CreateAccountUseCase` e no `UpdateAccountUseCase`, e no `CreateDebitCardUseCase` e no `UpdateDebitCardUseCase` pela conta vinculada de grupo "Cartão de Crédito", e no `CreateTransactionUseCase` e no `EditTransactionUseCase` pelo cartão de débito numa conta de grupo "Cartão de Crédito", e no `CreateTransferUseCase` e no `EditTransactionUseCase` pela conta de origem ou de destino da transferência de grupo "Cartão de Crédito", e no `ListInvoicesUseCase` e no `GetAvailableLimitUseCase` pela conta de grupo "Padrão", e no `RegisterInvoicePaymentUseCase` e no `EditInvoicePaymentUseCase` pela conta pagadora de grupo "Cartão de Crédito", e no `CreateGoalUseCase` e no `EditGoalUseCase` pela conta vinculada de grupo "Cartão de Crédito" |
| `DEBIT_CARD_NAME_ALREADY_IN_USE` | 409 | `DebitCardNameAlreadyInUseError`, no `CreateDebitCardUseCase` e no `UpdateDebitCardUseCase` |
| `DEBIT_CARD_HAS_TRANSACTIONS` | 409 | `DebitCardHasTransactionsError`, no `DeleteDebitCardUseCase` e no `UpdateDebitCardUseCase` pela troca da conta vinculada |
| `ARCHIVED_DEBIT_CARD` | 422 | `ArchivedDebitCardError`, no `CreateTransactionUseCase` e no `EditTransactionUseCase` |
| `ARCHIVED_ACCOUNT` | 422 | `ArchivedAccountError`, no `CreateTransactionUseCase`, no `CreateTransferUseCase` e no `EditTransactionUseCase` |
| `ACCOUNT_BALANCE_NOT_ZERO` | 409 | `AccountBalanceNotZeroError`, no `ArchiveAccountUseCase` |
| `AVAILABLE_LIMIT_DIFFERS_FROM_LIMIT` | 409 | `AvailableLimitDiffersFromLimitError`, no `ArchiveAccountUseCase` |
| `ACCOUNT_HAS_PLANNED_TRANSACTIONS` | 409 | `AccountHasPlannedTransactionsError`, no `ArchiveAccountUseCase` |
| `ACCOUNT_HAS_ACTIVE_RECURRENCES` | 409 | `AccountHasActiveRecurrencesError`, no `ArchiveAccountUseCase` |
| `ACCOUNT_HAS_LINKED_RECORDS` | 409 | `AccountHasLinkedRecordsError`, no `DeleteAccountUseCase`, para a conta com transações, pagamentos de fatura, ajustes de saldo, cartões de débito ou meta |
| `ACCOUNT_WITHOUT_BALANCE` | 422 | `AccountWithoutBalanceError`, no `GetAccountBalanceUseCase` e no `RegisterBalanceAdjustmentUseCase` |
| `CATEGORY_NAME_ALREADY_IN_USE` | 409 | `CategoryNameAlreadyInUseError`, no `CreateCategoryUseCase` e no `UpdateCategoryUseCase` |
| `CATEGORY_HAS_LINKED_RECORDS` | 409 | `CategoryHasLinkedRecordsError`, no `DeleteCategoryUseCase`, para a categoria com transações, subcategorias ou orçamento |
| `CATEGORY_DEPTH_EXCEEDED` | 422 | `CategoryDepthExceededError`, no `CreateCategoryUseCase` e no `UpdateCategoryUseCase` |
| `INCOMPATIBLE_CATEGORY_NATURE` | 422 | `IncompatibleCategoryNatureError`, no `CreateCategoryUseCase`, no `UpdateCategoryUseCase`, no `CreateTransactionUseCase`, no `EditTransactionUseCase`, no `CreateBudgetUseCase` e no `EditBudgetUseCase` |
| `ARCHIVED_CATEGORY` | 422 | `ArchivedCategoryError`, no `CreateTransactionUseCase` e no `EditTransactionUseCase` |
| `TAG_NAME_ALREADY_IN_USE` | 409 | `TagNameAlreadyInUseError`, no `CreateTagUseCase` e no `EditTagUseCase` |
| `TRANSACTION_STATUS_CONFLICT` | 409 | `TransactionStatusConflictError`, no `SettleTransactionUseCase`, no `RevertTransactionUseCase` (inclusive para a transação que tem estornos) e no `RegisterRefundUseCase`, para a despesa prevista |
| `TRANSACTION_TYPE_CHANGE_NOT_ALLOWED` | 422 | `TransactionTypeChangeNotAllowedError`, no `EditTransactionUseCase`, de ou para transferência e na transação que tem estornos |
| `SETTLED_TRANSACTION_WITH_FUTURE_DATE` | 422 | `SettledTransactionWithFutureDateError`, no `EditTransactionUseCase`, no `SettleTransactionUseCase` e no `SettleOccurrenceUseCase` |
| `INCOMPATIBLE_DEBIT_CARD` | 422 | `IncompatibleDebitCardError`, no `CreateTransactionUseCase` e no `EditTransactionUseCase`, pelo cartão de débito numa "Receita" ou vinculado a outra conta |
| `TRANSACTION_NOT_REFUNDABLE` | 422 | `TransactionNotRefundableError`, no `RegisterRefundUseCase`, para a transação que não é "Despesa" |
| `RECURRENCE_START_OUTSIDE_FREQUENCY` | 422 | `RecurrenceStartOutsideFrequencyError`, no `CreateTransactionUseCase` e no `CreateTransferUseCase`, para a data que não é um dia da frequência da repetição "Padrão"; recusa provisória (DA-0014) |
| `REFUND_DATE_OUT_OF_RANGE` | 422 | `RefundDateOutOfRangeError`, no `RegisterRefundUseCase`, para a data do estorno anterior à da despesa ou posterior à data atual |
| `INVOICE_PAYMENT_WITH_FUTURE_DATE` | 422 | `InvoicePaymentWithFutureDateError`, no `RegisterInvoicePaymentUseCase` e no `EditInvoicePaymentUseCase`, para a data posterior à atual no fuso do usuário |
| `REFUNDS_EXCEED_TRANSACTION_AMOUNT` | 422 | `RefundsExceedTransactionAmountError`, no `RegisterRefundUseCase`, quando a soma dos estornos passaria do valor da despesa, e no `EditTransactionUseCase`, quando o valor ficaria abaixo dela |
| `INCOMPATIBLE_TRANSACTION_FIELD` | 422 | `IncompatibleTransactionFieldError`, no `EditTransactionUseCase`, pela categoria numa transferência, pela conta de destino numa receita ou despesa ou pelo escopo da série numa transação que não se repete, no `EditOccurrenceUseCase` pelos dois primeiros, e no `DeleteTransactionUseCase` pelo último |
| `SERIES_DATE_CHANGE_NOT_ALLOWED` | 422 | `SeriesDateChangeNotAllowedError`, no `EditTransactionUseCase` e no `EditOccurrenceUseCase`, pela data com o escopo "Esta e as futuras" ou "Todas"; provisório (DA-0040) |
| `TRANSFER_SAME_ACCOUNT` | 422 | `TransferSameAccountError`, no `CreateTransferUseCase` e no `EditTransactionUseCase`, pela conta de origem igual à de destino |
| `ACCOUNT_ALREADY_HAS_GOAL` | 409 | `AccountAlreadyHasGoalError`, no `CreateGoalUseCase` e no `EditGoalUseCase`, pela conta que já é a conta vinculada de outra meta |
| `CATEGORY_ALREADY_HAS_BUDGET` | 409 | `CategoryAlreadyHasBudgetError`, no `CreateBudgetUseCase` e no `EditBudgetUseCase`, pela categoria que já possui um orçamento |
| `BUDGET_NOT_IN_EFFECT` | 422 | `BudgetNotInEffectError`, no `ChangeBudgetMonthLimitUseCase`, pelo mês anterior ao de início do orçamento |

## Classes de erro

| Classe | Arquivo | `code` | Mensagem padrão |
| ------ | ------- | ------ | --------------- |
| `BaseError` (abstrata) | `src/core/errors/base-error.ts` | definido pela subclasse | — |
| `InvariantError` | `src/core/errors/invariant-error.ts` | `INVARIANT_VIOLATION` | nenhuma; a mensagem é obrigatória |
| `ResourceNotFoundError` | `src/core/errors/resource-not-found-error.ts` | `RESOURCE_NOT_FOUND` | `Registro não encontrado` |
| `NotAllowedError` | `src/core/errors/not-allowed-error.ts` | `NOT_ALLOWED` | `Operação não permitida` |
| `RiskyActionNotConfirmedError` | `src/core/errors/risky-action-not-confirmed-error.ts` | `RISKY_ACTION_NOT_CONFIRMED` | `Esta é uma ação de risco e exige a confirmação explícita para ser executada` |
| `UnauthenticatedError` | `src/infra/auth/errors/unauthenticated-error.ts` | `UNAUTHENTICATED` | `Autenticação necessária` |
| `ValidationError` | `src/infra/http/errors/validation-error.ts` | `VALIDATION_FAILED` | `Falha na validação` |
| `EmailAlreadyInUseError` | `src/domain/user/application/use-cases/errors/email-already-in-use-error.ts` | `EMAIL_ALREADY_IN_USE` | `Este e-mail já está em uso` |
| `InvalidCredentialsError` | `src/domain/user/application/use-cases/errors/invalid-credentials-error.ts` | `INVALID_CREDENTIALS` | `E-mail ou senha inválidos` |
| `InvalidRefreshTokenError` | `src/domain/user/application/use-cases/errors/invalid-refresh-token-error.ts` | `INVALID_REFRESH_TOKEN` | `Sessão inválida ou expirada` |
| `AccountGroupNameAlreadyInUseError` | `src/domain/account/application/use-cases/errors/account-group-name-already-in-use-error.ts` | `ACCOUNT_GROUP_NAME_ALREADY_IN_USE` | `Já existe um grupo de contas com este nome` |
| `AccountGroupHasAccountsError` | `src/domain/account/application/use-cases/errors/account-group-has-accounts-error.ts` | `ACCOUNT_GROUP_HAS_ACCOUNTS` | `O grupo de contas possui contas vinculadas` |
| `AccountNameAlreadyInUseError` | `src/domain/account/application/use-cases/errors/account-name-already-in-use-error.ts` | `ACCOUNT_NAME_ALREADY_IN_USE` | `Já existe uma conta com este nome` |
| `CreditCardTermsRequiredError` | `src/domain/account/application/use-cases/errors/credit-card-terms-required-error.ts` | `CREDIT_CARD_TERMS_REQUIRED` | `A conta de cartão de crédito exige o limite, o dia de fechamento e o dia de vencimento` |
| `IncompatibleAccountGroupTypeError` | `src/domain/account/application/use-cases/errors/incompatible-account-group-type-error.ts` | `INCOMPATIBLE_ACCOUNT_GROUP_TYPE` | `O dado informado não é compatível com o tipo do grupo da conta` |
| `DebitCardNameAlreadyInUseError` | `src/domain/account/application/use-cases/errors/debit-card-name-already-in-use-error.ts` | `DEBIT_CARD_NAME_ALREADY_IN_USE` | `Já existe um cartão de débito com este nome` |
| `DebitCardHasTransactionsError` | `src/domain/account/application/use-cases/errors/debit-card-has-transactions-error.ts` | `DEBIT_CARD_HAS_TRANSACTIONS` | `O cartão de débito possui transações vinculadas`; os casos de uso informam `O cartão de débito não pode ser excluído porque possui transações vinculadas; ele pode ser arquivado` ou `A conta vinculada do cartão de débito não pode ser alterada porque ele possui transações vinculadas` |
| `ArchivedDebitCardError` | `src/domain/account/application/use-cases/errors/archived-debit-card-error.ts` | `ARCHIVED_DEBIT_CARD` | `O cartão de débito arquivado não pode ser usado na transação` |
| `ArchivedAccountError` | `src/domain/account/application/use-cases/errors/archived-account-error.ts` | `ARCHIVED_ACCOUNT` | `A conta arquivada não pode ser usada na transação` |
| `AccountBalanceNotZeroError` | `src/domain/account/application/use-cases/errors/account-balance-not-zero-error.ts` | `ACCOUNT_BALANCE_NOT_ZERO` | `A conta só pode ser arquivada com saldo igual a zero` |
| `AvailableLimitDiffersFromLimitError` | `src/domain/account/application/use-cases/errors/available-limit-differs-from-limit-error.ts` | `AVAILABLE_LIMIT_DIFFERS_FROM_LIMIT` | `A conta de cartão de crédito só pode ser arquivada quando o limite disponível for igual ao limite` |
| `AccountHasPlannedTransactionsError` | `src/domain/account/application/use-cases/errors/account-has-planned-transactions-error.ts` | `ACCOUNT_HAS_PLANNED_TRANSACTIONS` | `A conta não pode ser arquivada enquanto possuir transações previstas` |
| `AccountHasActiveRecurrencesError` | `src/domain/account/application/use-cases/errors/account-has-active-recurrences-error.ts` | `ACCOUNT_HAS_ACTIVE_RECURRENCES` | `A conta não pode ser arquivada enquanto possuir repetições sem data final ou com data final futura` |
| `AccountHasLinkedRecordsError` | `src/domain/account/application/use-cases/errors/account-has-linked-records-error.ts` | `ACCOUNT_HAS_LINKED_RECORDS` | `A conta possui registros vinculados`; o caso de uso informa o vínculo, como em `A conta não pode ser excluída porque possui transações vinculadas; ela pode ser arquivada` |
| `AccountWithoutBalanceError` | `src/domain/account/application/use-cases/errors/account-without-balance-error.ts` | `ACCOUNT_WITHOUT_BALANCE` | `A conta de cartão de crédito não possui saldo, e sim limite e faturas` |
| `CategoryNameAlreadyInUseError` | `src/domain/category/application/use-cases/errors/category-name-already-in-use-error.ts` | `CATEGORY_NAME_ALREADY_IN_USE` | `Já existe uma categoria com este nome no mesmo nível` |
| `CategoryHasLinkedRecordsError` | `src/domain/category/application/use-cases/errors/category-has-linked-records-error.ts` | `CATEGORY_HAS_LINKED_RECORDS` | `A categoria possui registros vinculados`; o caso de uso informa o vínculo, como em `A categoria não pode ser excluída porque possui transações vinculadas; ela pode ser arquivada` |
| `CategoryDepthExceededError` | `src/domain/category/application/use-cases/errors/category-depth-exceeded-error.ts` | `CATEGORY_DEPTH_EXCEEDED` | `Uma subcategoria não pode ter subcategorias` |
| `IncompatibleCategoryNatureError` | `src/domain/category/application/use-cases/errors/incompatible-category-nature-error.ts` | `INCOMPATIBLE_CATEGORY_NATURE` | `A natureza da subcategoria deve ser igual à da categoria à qual está vinculada`; o orçamento informa `O orçamento não aceita categoria de natureza "Receita"` |
| `ArchivedCategoryError` | `src/domain/category/application/use-cases/errors/archived-category-error.ts` | `ARCHIVED_CATEGORY` | `A categoria arquivada não pode ser usada na transação` |
| `TagNameAlreadyInUseError` | `src/domain/tag/application/use-cases/errors/tag-name-already-in-use-error.ts` | `TAG_NAME_ALREADY_IN_USE` | `Já existe uma tag com este nome` |
| `TransactionTypeChangeNotAllowedError` | `src/domain/transaction/application/use-cases/errors/transaction-type-change-not-allowed-error.ts` | `TRANSACTION_TYPE_CHANGE_NOT_ALLOWED` | `O tipo da transação não pode ser alterado de ou para transferência; exclua a transação e crie um novo lançamento` |
| `TransactionStatusConflictError` | `src/domain/transaction/application/use-cases/errors/transaction-status-conflict-error.ts` | `TRANSACTION_STATUS_CONFLICT` | `A situação atual da transação não permite esta operação`; os casos de uso informam `A transação já está efetivada` ou `A transação já está prevista` |
| `SettledTransactionWithFutureDateError` | `src/domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error.ts` | `SETTLED_TRANSACTION_WITH_FUTURE_DATE` | `A transação efetivada não pode ter data futura` |
| `IncompatibleDebitCardError` | `src/domain/transaction/application/use-cases/errors/incompatible-debit-card-error.ts` | `INCOMPATIBLE_DEBIT_CARD` | `O cartão de débito não é compatível com a transação` |
| `TransactionNotRefundableError` | `src/domain/transaction/application/use-cases/errors/transaction-not-refundable-error.ts` | `TRANSACTION_NOT_REFUNDABLE` | `Somente a despesa pode ser estornada` |
| `RecurrenceStartOutsideFrequencyError` | `src/domain/transaction/application/use-cases/errors/recurrence-start-outside-frequency-error.ts` | `RECURRENCE_START_OUTSIDE_FREQUENCY` | `A data da transação deve ser um dia em que a frequência da repetição ocorre` |
| `RefundDateOutOfRangeError` | `src/domain/transaction/application/use-cases/errors/refund-date-out-of-range-error.ts` | `REFUND_DATE_OUT_OF_RANGE` | `A data do estorno deve estar entre a data da transação e a data atual`; o caso de uso informa `A data do estorno não pode ser anterior à data da transação` ou `A data do estorno não pode ser futura` |
| `InvoicePaymentWithFutureDateError` | `src/domain/invoice/application/use-cases/errors/invoice-payment-with-future-date-error.ts` | `INVOICE_PAYMENT_WITH_FUTURE_DATE` | `A data do pagamento da fatura não pode ser futura` |
| `RefundsExceedTransactionAmountError` | `src/domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error.ts` | `REFUNDS_EXCEED_TRANSACTION_AMOUNT` | `A soma dos estornos não pode ultrapassar o valor da transação`; a edição informa `O valor da transação não pode ser menor que a soma dos seus estornos` |
| `IncompatibleTransactionFieldError` | `src/domain/transaction/application/use-cases/errors/incompatible-transaction-field-error.ts` | `INCOMPATIBLE_TRANSACTION_FIELD` | `O dado informado não é compatível com o tipo da transação` |
| `SeriesDateChangeNotAllowedError` | `src/domain/transaction/application/use-cases/errors/series-date-change-not-allowed-error.ts` | `SERIES_DATE_CHANGE_NOT_ALLOWED` | `A data só pode ser alterada em uma ocorrência de cada vez` |
| `TransferSameAccountError` | `src/domain/transaction/application/use-cases/errors/transfer-same-account-error.ts` | `TRANSFER_SAME_ACCOUNT` | `A conta de origem e a conta de destino da transferência não podem ser a mesma` |
| `AccountAlreadyHasGoalError` | `src/domain/goal/application/use-cases/errors/account-already-has-goal-error.ts` | `ACCOUNT_ALREADY_HAS_GOAL` | `A conta já está vinculada a outra meta` |
| `CategoryAlreadyHasBudgetError` | `src/domain/budget/application/use-cases/errors/category-already-has-budget-error.ts` | `CATEGORY_ALREADY_HAS_BUDGET` | `A categoria já possui um orçamento` |
| `BudgetNotInEffectError` | `src/domain/budget/application/use-cases/errors/budget-not-in-effect-error.ts` | `BUDGET_NOT_IN_EFFECT` | `O orçamento não vale em um mês anterior ao mês de início` |
| `InsecureTransportError` | `src/infra/http/errors/insecure-transport-error.ts` | `INSECURE_TRANSPORT` | `É necessário usar HTTPS` |
