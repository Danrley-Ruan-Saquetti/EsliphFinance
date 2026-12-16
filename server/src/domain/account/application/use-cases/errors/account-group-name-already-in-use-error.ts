import { BaseError } from '@core/errors/base-error'

export class AccountGroupNameAlreadyInUseError extends BaseError {
  readonly code = 'ACCOUNT_GROUP_NAME_ALREADY_IN_USE'

  constructor(message = 'Já existe um grupo de contas com este nome') {
    super(message)
  }
}
