import { BaseError } from '@core/errors/base-error'

export class AccountHasLinkedRecordsError extends BaseError {
  readonly code = 'ACCOUNT_HAS_LINKED_RECORDS'

  constructor(message = 'A conta possui registros vinculados') {
    super(message)
  }
}
