import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { CategoryUnavailableForBudgetError, findCategoryAvailableForBudget } from '@domain/budget/application/use-cases/find-category-available-for-budget'
import { findToday } from '@domain/budget/application/use-cases/find-today'
import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'
import { Budget } from '@domain/budget/enterprise/entities/budget'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface EditBudgetRequest {
  budgetId: string
  ownerId: string
  categoryId?: string
  startMonth?: LocalDate
}

export type EditBudgetResponse = Either<CategoryUnavailableForBudgetError, MonthlyBudget>

export class EditBudgetUseCase implements UseCase<EditBudgetRequest, EditBudgetResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ budgetId, ownerId, categoryId, startMonth }: EditBudgetRequest): Promise<EditBudgetResponse> {
    return this.unitOfWork.run(async () => {
      const todayResult = await findToday(this.usersRepository, this.clock, ownerId)

      if (todayResult.isLeft()) {
        return left(todayResult.value)
      }

      const budget = await this.budgetsRepository.findByIdForUpdate(budgetId)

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

      return right({ budget, month: budget.firstMonthInEffectFrom(todayResult.value) })
    })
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
