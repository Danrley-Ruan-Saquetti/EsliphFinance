import { BaseError } from '@core/errors/base-error'

export class IncompatibleCategoryNatureError extends BaseError {
  readonly code = 'INCOMPATIBLE_CATEGORY_NATURE'

  constructor(message = 'A natureza da subcategoria deve ser igual à da categoria à qual está vinculada') {
    super(message)
  }
}
