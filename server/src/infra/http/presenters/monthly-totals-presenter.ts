import { MonthlyTotals } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { StatusTotals } from '@domain/transaction/application/repositories/transactions-repository'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'

export class MonthlyTotalsPresenter {
  static toHTTP({ month, income, expenses }: MonthlyTotals) {
    return {
      month: MonthPresenter.toHTTP(month),
      income: MonthlyTotalsPresenter.statusTotalsToHTTP(income),
      expenses: MonthlyTotalsPresenter.statusTotalsToHTTP(expenses),
    }
  }

  private static statusTotalsToHTTP({ settled, planned }: StatusTotals) {
    return {
      settled: MoneyPresenter.toHTTP(settled),
      planned: MoneyPresenter.toHTTP(planned),
    }
  }
}
