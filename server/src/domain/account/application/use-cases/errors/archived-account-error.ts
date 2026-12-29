import { BaseError } from '@core/errors/base-error'

export class ArchivedAccountError extends BaseError {
  readonly code = 'ARCHIVED_ACCOUNT'

  constructor(message = 'A conta arquivada não pode ser usada na transação') {
    super(message)
  }
}
