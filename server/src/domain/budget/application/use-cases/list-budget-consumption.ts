import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { findToday } from '@domain/budget/application/use-cases/find-today'
import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'
import { StatusTotals } from '@domain/transaction/application/repositories/transactions-repository'
import { ExpenseRepositories, sumExpensesByCategory } from '@domain/transaction/application/use-cases/sum-expenses-by-category'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface ListBudgetConsumptionRequest {
  ownerId: string
  month?: LocalDate
}

export interface BudgetConsumption extends MonthlyBudget {
  consumedAmount: Money
}

export interface MonthlyBudgetConsumption {
  month: LocalDate
  budgets: BudgetConsumption[]
}

export type ListBudgetConsumptionResponse = Either<ResourceNotFoundError, MonthlyBudgetConsumption>

export class ListBudgetConsumptionUseCase implements UseCase<ListBudgetConsumptionRequest, ListBudgetConsumptionResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly expenseRepositories: ExpenseRepositories,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ ownerId, month: requestedMonth }: ListBudgetConsumptionRequest): Promise<ListBudgetConsumptionResponse> {
    const todayResult = await findToday(this.usersRepository, this.clock, ownerId)

    if (todayResult.isLeft()) {
      return left(todayResult.value)
    }

    const month = (requestedMonth ?? todayResult.value).startOfMonth()

    const budgets = await this.budgetsRepository.findManyByOwnerId(ownerId)
    const categories = await this.categoriesRepository.findManyByOwnerId(ownerId)
    const expensesByCategoryId = await sumExpensesByCategory(this.expenseRepositories, { ownerId, from: month, to: month.endOfMonth() })

    const consumedByCategoryId = sumConsumedByCategoryId(categories, expensesByCategoryId)
    const budgetsInEffect = budgets.filter(budget => budget.isInEffectIn(month))

    return right({
      month,
      budgets: budgetsInEffect.map(budget => ({
        budget,
        month,
        consumedAmount: consumedByCategoryId.get(budget.categoryId.toString()) ?? Money.zero(),
      })),
    })
  }
}

function sumConsumedByCategoryId(categories: Category[], expensesByCategoryId: Map<string, StatusTotals>): Map<string, Money> {
  const consumedByCategoryId = new Map<string, Money>()

  function addConsumed(categoryId: string, amount: Money): void {
    const consumed = consumedByCategoryId.get(categoryId) ?? Money.zero()

    consumedByCategoryId.set(categoryId, consumed.add(amount))
  }

  for (const category of categories) {
    const expenses = expensesByCategoryId.get(category.id.toString())

    if (expenses === undefined) {
      continue
    }

    const amount = expenses.settled.add(expenses.planned)

    addConsumed(category.id.toString(), amount)

    if (category.parentId !== undefined) {
      addConsumed(category.parentId.toString(), amount)
    }
  }

  return consumedByCategoryId
}
