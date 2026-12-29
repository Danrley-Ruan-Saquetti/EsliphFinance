import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { CategoryUnavailableForBudgetError, findCategoryAvailableForBudget } from '@domain/budget/application/use-cases/find-category-available-for-budget'
import { Budget } from '@domain/budget/enterprise/entities/budget'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'

export interface CreateBudgetRequest {
  ownerId: string
  categoryId: string
  startMonth: LocalDate
  limitAmount: Money
}

export type CreateBudgetResponse = Either<CategoryUnavailableForBudgetError, { budget: Budget }>

export class CreateBudgetUseCase implements UseCase<CreateBudgetRequest, CreateBudgetResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly categoriesRepository: CategoriesRepository,
  ) {}

  async execute({ ownerId, categoryId, startMonth, limitAmount }: CreateBudgetRequest): Promise<CreateBudgetResponse> {
    const categoryResult = await findCategoryAvailableForBudget(this.categoriesRepository, this.budgetsRepository, categoryId, ownerId)

    if (categoryResult.isLeft()) {
      return left(categoryResult.value)
    }

    const budget = Budget.create({
      ownerId: new UniqueEntityID(ownerId),
      categoryId: categoryResult.value.id,
      startMonth,
      limitAmount,
    })

    await this.budgetsRepository.create(budget)

    return right({ budget })
  }
}
