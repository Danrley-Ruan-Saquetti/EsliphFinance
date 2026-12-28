import { BaseError } from '@core/errors/base-error'

export class TransferSameAccountError extends BaseError {
  readonly code = 'TRANSFER_SAME_ACCOUNT'

  constructor(message = 'A conta de origem e a conta de destino da transferência não podem ser a mesma') {
    super(message)
  }
}
