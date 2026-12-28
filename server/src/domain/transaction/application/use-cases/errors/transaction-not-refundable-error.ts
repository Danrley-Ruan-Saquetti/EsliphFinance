import { BaseError } from '@core/errors/base-error'

export class TransactionNotRefundableError extends BaseError {
  readonly code = 'TRANSACTION_NOT_REFUNDABLE'

  constructor(message = 'Somente a despesa pode ser estornada') {
    super(message)
  }
}
