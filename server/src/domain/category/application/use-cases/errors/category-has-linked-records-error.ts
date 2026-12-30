import { BaseError } from '@core/errors/base-error'

export class CategoryHasLinkedRecordsError extends BaseError {
  readonly code = 'CATEGORY_HAS_LINKED_RECORDS'

  constructor(message = 'A categoria possui registros vinculados') {
    super(message)
  }
}
