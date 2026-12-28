import { BaseError } from '@core/errors/base-error'

export class RefundDateOutOfRangeError extends BaseError {
  readonly code = 'REFUND_DATE_OUT_OF_RANGE'

  constructor(message = 'A data do estorno deve estar entre a data da transação e a data atual') {
    super(message)
  }
}
