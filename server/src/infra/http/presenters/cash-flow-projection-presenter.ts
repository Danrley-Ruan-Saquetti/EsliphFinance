import { CashFlowProjection } from '@domain/dashboard/application/use-cases/get-cash-flow-projection'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'

export class CashFlowProjectionPresenter {
  static toHTTP({ consolidatedBalance, months }: CashFlowProjection) {
    return {
      consolidatedBalance: MoneyPresenter.toHTTP(consolidatedBalance),
      months: months.map(({ month, projectedBalance }) => ({
        month: MonthPresenter.toHTTP(month),
        projectedBalance: MoneyPresenter.toHTTP(projectedBalance),
      })),
    }
  }
}
