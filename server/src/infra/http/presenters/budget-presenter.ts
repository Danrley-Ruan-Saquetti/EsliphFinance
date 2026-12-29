import { Budget } from '@domain/budget/enterprise/entities/budget'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'

export class BudgetPresenter {
  static toHTTP(budget: Budget) {
    return {
      id: budget.id.toString(),
      categoryId: budget.categoryId.toString(),
      startMonth: MonthPresenter.toHTTP(budget.startMonth),
      limitAmount: MoneyPresenter.toHTTP(budget.limitAmount),
      createdAt: budget.createdAt.toISOString(),
    }
  }
}
