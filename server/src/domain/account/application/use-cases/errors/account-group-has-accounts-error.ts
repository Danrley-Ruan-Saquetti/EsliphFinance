import { BaseError } from '@core/errors/base-error'

export class AccountGroupHasAccountsError extends BaseError {
  readonly code = 'ACCOUNT_GROUP_HAS_ACCOUNTS'

  constructor(message = 'O grupo de contas possui contas vinculadas') {
    super(message)
  }
}
