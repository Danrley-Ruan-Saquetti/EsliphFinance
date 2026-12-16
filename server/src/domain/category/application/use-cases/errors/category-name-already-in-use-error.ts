import { BaseError } from '@core/errors/base-error'

export class CategoryNameAlreadyInUseError extends BaseError {
  readonly code = 'CATEGORY_NAME_ALREADY_IN_USE'

  constructor(message = 'Já existe uma categoria com este nome no mesmo nível') {
    super(message)
  }
}
