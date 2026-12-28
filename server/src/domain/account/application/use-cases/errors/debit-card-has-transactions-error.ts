import { BaseError } from '@core/errors/base-error'

export class DebitCardHasTransactionsError extends BaseError {
  readonly code = 'DEBIT_CARD_HAS_TRANSACTIONS'

  constructor(message = 'O cartão de débito possui transações vinculadas') {
    super(message)
  }
}
