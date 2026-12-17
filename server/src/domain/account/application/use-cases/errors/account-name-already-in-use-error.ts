import { BaseError } from '@core/errors/base-error'

export class AccountNameAlreadyInUseError extends BaseError {
  readonly code = 'ACCOUNT_NAME_ALREADY_IN_USE'

  constructor(message = 'Já existe uma conta com este nome') {
    super(message)
  }
}
