import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'

export class BudgetPresenter {
  static toHTTP({ budget, month }: MonthlyBudget) {
    return {
      id: budget.id.toString(),
      categoryId: budget.categoryId.toString(),
      startMonth: MonthPresenter.toHTTP(budget.startMonth),
      limitMonth: MonthPresenter.toHTTP(month),
      limitAmount: MoneyPresenter.toHTTP(budget.limitAmountIn(month)),
      hasSpecificLimit: budget.hasSpecificLimitIn(month),
      createdAt: budget.createdAt.toISOString(),
    }
  }
}
