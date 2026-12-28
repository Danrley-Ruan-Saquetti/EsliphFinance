import { BaseError } from '@core/errors/base-error'

export class RecurrenceStartOutsideFrequencyError extends BaseError {
  readonly code = 'RECURRENCE_START_OUTSIDE_FREQUENCY'

  constructor(message = 'A data da transação deve ser um dia em que a frequência da repetição ocorre') {
    super(message)
  }
}
