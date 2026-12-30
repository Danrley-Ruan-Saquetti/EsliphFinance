import { StatusTotals } from '@domain/transaction/application/repositories/transactions-repository'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class StatusTotalsPresenter {
  static toHTTP({ settled, planned }: StatusTotals) {
    return {
      settled: MoneyPresenter.toHTTP(settled),
      planned: MoneyPresenter.toHTTP(planned),
    }
  }
}
