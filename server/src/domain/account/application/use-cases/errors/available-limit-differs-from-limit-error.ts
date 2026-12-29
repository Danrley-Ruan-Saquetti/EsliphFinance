import { BaseError } from '@core/errors/base-error'

export class AvailableLimitDiffersFromLimitError extends BaseError {
  readonly code = 'AVAILABLE_LIMIT_DIFFERS_FROM_LIMIT'

  constructor(message = 'A conta de cartão de crédito só pode ser arquivada quando o limite disponível for igual ao limite') {
    super(message)
  }
}
