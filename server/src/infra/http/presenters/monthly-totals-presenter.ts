import { MonthlyTotals } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'
import { StatusTotalsPresenter } from '@infra/http/presenters/status-totals-presenter'

export class MonthlyTotalsPresenter {
  static toHTTP({ month, income, expenses }: MonthlyTotals) {
    return {
      month: MonthPresenter.toHTTP(month),
      income: StatusTotalsPresenter.toHTTP(income),
      expenses: StatusTotalsPresenter.toHTTP(expenses),
    }
  }
}
