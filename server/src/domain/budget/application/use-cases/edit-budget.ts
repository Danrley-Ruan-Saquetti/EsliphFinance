import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { CategoryUnavailableForBudgetError, findCategoryAvailableForBudget } from '@domain/budget/application/use-cases/find-category-available-for-budget'
import { Budget } from '@domain/budget/enterprise/entities/budget'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'

export interface EditBudgetRequest {
  budgetId: string
  ownerId: string
  categoryId?: string
  startMonth?: LocalDate
}

export type EditBudgetResponse = Either<CategoryUnavailableForBudgetError, { budget: Budget }>

export class EditBudgetUseCase implements UseCase<EditBudgetRequest, EditBudgetResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly categoriesRepository: CategoriesRepository,
  ) {}

  async execute({ budgetId, ownerId, categoryId, startMonth }: EditBudgetRequest): Promise<EditBudgetResponse> {
    const budget = await this.budgetsRepository.findById(budgetId)

    if (!budget || !budget.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Orçamento não encontrado'))
    }

    const targetCategoryResult = await this.resolveTargetCategoryId(budget, categoryId)

    if (targetCategoryResult.isLeft()) {
      return left(targetCategoryResult.value)
    }

    budget.assignTo(targetCategoryResult.value)
    budget.changeStartMonth(startMonth ?? budget.startMonth)

    await this.budgetsRepository.save(budget)

    return right({ budget })
  }

  private async resolveTargetCategoryId(
    budget: Budget,
    categoryId: string | undefined,
  ): Promise<Either<CategoryUnavailableForBudgetError, UniqueEntityID>> {
    if (categoryId === undefined || categoryId === budget.categoryId.toString()) {
      return right(budget.categoryId)
    }

    const categoryResult = await findCategoryAvailableForBudget(this.categoriesRepository, this.budgetsRepository, categoryId, budget.ownerId.toString())

    if (categoryResult.isLeft()) {
      return left(categoryResult.value)
    }

    return right(categoryResult.value.id)
  }
}
