import { MonthlyTotals } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { StatusTotals } from '@domain/transaction/application/repositories/transactions-repository'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

const YEAR_AND_MONTH_LENGTH = 'AAAA-MM'.length

export class MonthlyTotalsPresenter {
  static toHTTP({ month, income, expenses }: MonthlyTotals) {
    return {
      month: month.toString().slice(0, YEAR_AND_MONTH_LENGTH),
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
