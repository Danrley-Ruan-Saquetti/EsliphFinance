import { BaseError } from '@core/errors/base-error'

export class ArchivedDebitCardError extends BaseError {
  readonly code = 'ARCHIVED_DEBIT_CARD'

  constructor(message = 'O cartão de débito arquivado não pode ser usado na transação') {
    super(message)
  }
}
