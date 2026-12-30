import { BaseError } from '@core/errors/base-error'

export class CategoryAlreadyHasBudgetError extends BaseError {
  readonly code = 'CATEGORY_ALREADY_HAS_BUDGET'

  constructor(message = 'A categoria já possui um orçamento') {
    super(message)
  }
}
