import { BaseError } from '@core/errors/base-error'

export class AccountHasPlannedTransactionsError extends BaseError {
  readonly code = 'ACCOUNT_HAS_PLANNED_TRANSACTIONS'

  constructor(message = 'A conta não pode ser arquivada enquanto possuir transações previstas') {
    super(message)
  }
}
