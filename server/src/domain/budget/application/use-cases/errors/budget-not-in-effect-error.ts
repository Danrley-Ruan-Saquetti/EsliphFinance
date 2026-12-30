import { BaseError } from '@core/errors/base-error'

export class BudgetNotInEffectError extends BaseError {
  readonly code = 'BUDGET_NOT_IN_EFFECT'

  constructor(message = 'O orçamento não vale em um mês anterior ao mês de início') {
    super(message)
  }
}
