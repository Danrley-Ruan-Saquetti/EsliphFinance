import { BaseError } from '@core/errors/base-error'

export class CategoryDepthExceededError extends BaseError {
  readonly code = 'CATEGORY_DEPTH_EXCEEDED'

  constructor(message = 'Uma subcategoria não pode ter subcategorias') {
    super(message)
  }
}
