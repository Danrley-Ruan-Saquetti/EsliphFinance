import { BaseError } from '@core/errors/base-error'

export class AccountWithoutBalanceError extends BaseError {
  readonly code = 'ACCOUNT_WITHOUT_BALANCE'

  constructor(message = 'A conta de cartão de crédito não possui saldo, e sim limite e faturas') {
    super(message)
  }
}
