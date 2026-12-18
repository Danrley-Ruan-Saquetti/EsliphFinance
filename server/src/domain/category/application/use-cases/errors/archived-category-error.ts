import { BaseError } from '@core/errors/base-error'

export class ArchivedCategoryError extends BaseError {
  readonly code = 'ARCHIVED_CATEGORY'

  constructor(message = 'A categoria arquivada não pode ser usada na transação') {
    super(message)
  }
}
