import { BaseError } from '@core/errors/base-error'

export class RiskyActionNotConfirmedError extends BaseError {
  readonly code = 'RISKY_ACTION_NOT_CONFIRMED'

  constructor(message = 'Esta é uma ação de risco e exige a confirmação explícita para ser executada') {
    super(message)
  }
}
