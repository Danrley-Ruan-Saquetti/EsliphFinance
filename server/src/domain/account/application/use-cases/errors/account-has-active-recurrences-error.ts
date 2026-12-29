import { BaseError } from '@core/errors/base-error'

export class AccountHasActiveRecurrencesError extends BaseError {
  readonly code = 'ACCOUNT_HAS_ACTIVE_RECURRENCES'

  constructor(message = 'A conta não pode ser arquivada enquanto possuir repetições sem data final ou com data final futura') {
    super(message)
  }
}
