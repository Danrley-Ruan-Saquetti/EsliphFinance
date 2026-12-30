import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { BudgetNotInEffectError } from '@domain/budget/application/use-cases/errors/budget-not-in-effect-error'
import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'

export interface ChangeBudgetMonthLimitRequest {
  budgetId: string
  ownerId: string
  month: LocalDate
  limitAmount: Money
}

export type ChangeBudgetMonthLimitResponse = Either<ResourceNotFoundError | BudgetNotInEffectError, MonthlyBudget>

export class ChangeBudgetMonthLimitUseCase implements UseCase<ChangeBudgetMonthLimitRequest, ChangeBudgetMonthLimitResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ budgetId, ownerId, month, limitAmount }: ChangeBudgetMonthLimitRequest): Promise<ChangeBudgetMonthLimitResponse> {
    return this.unitOfWork.run(async () => {
      const budget = await this.budgetsRepository.findByIdForUpdate(budgetId)

      if (!budget || !budget.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Orçamento não encontrado'))
      }

      if (!budget.isInEffectIn(month)) {
        return left(new BudgetNotInEffectError())
      }

      budget.changeLimitAmountOnlyIn(month, limitAmount)

      await this.budgetsRepository.save(budget)

      return right({ budget, month: month.startOfMonth() })
    })
  }
}
