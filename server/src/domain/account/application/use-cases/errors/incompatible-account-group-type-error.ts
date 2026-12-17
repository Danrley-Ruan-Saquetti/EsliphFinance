import { BaseError } from '@core/errors/base-error'

export class IncompatibleAccountGroupTypeError extends BaseError {
  readonly code = 'INCOMPATIBLE_ACCOUNT_GROUP_TYPE'

  constructor(message = 'O dado informado não é compatível com o tipo do grupo da conta') {
    super(message)
  }
}
