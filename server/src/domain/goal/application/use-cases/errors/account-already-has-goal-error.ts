import { BaseError } from '@core/errors/base-error'

export class AccountAlreadyHasGoalError extends BaseError {
  readonly code = 'ACCOUNT_ALREADY_HAS_GOAL'

  constructor(message = 'A conta já está vinculada a outra meta') {
    super(message)
  }
}
