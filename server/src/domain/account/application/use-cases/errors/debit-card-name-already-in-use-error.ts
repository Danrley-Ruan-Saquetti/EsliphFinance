import { BaseError } from '@core/errors/base-error'

export class DebitCardNameAlreadyInUseError extends BaseError {
  readonly code = 'DEBIT_CARD_NAME_ALREADY_IN_USE'

  constructor(message = 'Já existe um cartão de débito com este nome') {
    super(message)
  }
}
