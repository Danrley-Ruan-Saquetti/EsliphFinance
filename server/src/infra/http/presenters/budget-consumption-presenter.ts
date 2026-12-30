import { MonthlyBudgetConsumption } from '@domain/budget/application/use-cases/list-budget-consumption'
import { BudgetPresenter } from '@infra/http/presenters/budget-presenter'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'

export class BudgetConsumptionPresenter {
  static toHTTP({ month, budgets }: MonthlyBudgetConsumption) {
    return {
      month: MonthPresenter.toHTTP(month),
      budgets: budgets.map(({ consumedAmount, ...monthlyBudget }) => ({
        ...BudgetPresenter.toHTTP(monthlyBudget),
        consumedAmount: MoneyPresenter.toHTTP(consumedAmount),
      })),
    }
  }
}
