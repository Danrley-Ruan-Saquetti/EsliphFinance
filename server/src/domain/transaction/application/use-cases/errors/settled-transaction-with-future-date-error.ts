import { BaseError } from '@core/errors/base-error'

export class SettledTransactionWithFutureDateError extends BaseError {
  readonly code = 'SETTLED_TRANSACTION_WITH_FUTURE_DATE'

  constructor(message = 'A transação efetivada não pode ter data futura') {
    super(message)
  }
}
