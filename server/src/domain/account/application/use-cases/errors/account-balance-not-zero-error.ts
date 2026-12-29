import { BaseError } from '@core/errors/base-error'

export class AccountBalanceNotZeroError extends BaseError {
  readonly code = 'ACCOUNT_BALANCE_NOT_ZERO'

  constructor(message = 'A conta só pode ser arquivada com saldo igual a zero') {
    super(message)
  }
}
