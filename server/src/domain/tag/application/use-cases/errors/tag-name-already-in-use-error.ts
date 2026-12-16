import { BaseError } from '@core/errors/base-error'

export class TagNameAlreadyInUseError extends BaseError {
  readonly code = 'TAG_NAME_ALREADY_IN_USE'

  constructor(message = 'Já existe uma tag com este nome') {
    super(message)
  }
}
