import { BaseError } from '@core/errors/base-error'

export class TransactionTypeChangeNotAllowedError extends BaseError {
  readonly code = 'TRANSACTION_TYPE_CHANGE_NOT_ALLOWED'

  constructor(message = 'O tipo da transação não pode ser alterado de ou para transferência; exclua a transação e crie um novo lançamento') {
    super(message)
  }
}
