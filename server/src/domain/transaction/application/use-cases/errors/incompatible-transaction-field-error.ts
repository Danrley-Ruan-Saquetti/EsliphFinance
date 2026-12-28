import { BaseError } from '@core/errors/base-error'

export class IncompatibleTransactionFieldError extends BaseError {
  readonly code = 'INCOMPATIBLE_TRANSACTION_FIELD'

  constructor(message = 'O dado informado não é compatível com o tipo da transação') {
    super(message)
  }
}
