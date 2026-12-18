import { BaseError } from '@core/errors/base-error'

export class IncompatibleDebitCardError extends BaseError {
  readonly code = 'INCOMPATIBLE_DEBIT_CARD'

  constructor(message = 'O cartão de débito não é compatível com a transação') {
    super(message)
  }
}
