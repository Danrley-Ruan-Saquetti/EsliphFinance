import { BaseError } from '@core/errors/base-error'

export class RefundsExceedTransactionAmountError extends BaseError {
  readonly code = 'REFUNDS_EXCEED_TRANSACTION_AMOUNT'

  constructor(message = 'A soma dos estornos não pode ultrapassar o valor da transação') {
    super(message)
  }
}
