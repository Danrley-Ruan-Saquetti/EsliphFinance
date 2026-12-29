import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { Money } from '@core/value-objects/money'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { findToday } from '@domain/budget/application/use-cases/find-today'
import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface ChangeBudgetLimitRequest {
  budgetId: string
  ownerId: string
  limitAmount: Money
}

export type ChangeBudgetLimitResponse = Either<ResourceNotFoundError, MonthlyBudget>

export class ChangeBudgetLimitUseCase implements UseCase<ChangeBudgetLimitRequest, ChangeBudgetLimitResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ budgetId, ownerId, limitAmount }: ChangeBudgetLimitRequest): Promise<ChangeBudgetLimitResponse> {
    return this.unitOfWork.run(async () => {
      const todayResult = await findToday(this.usersRepository, this.clock, ownerId)

      if (todayResult.isLeft()) {
        return left(todayResult.value)
      }

      const budget = await this.budgetsRepository.findByIdForUpdate(budgetId)

      if (!budget || !budget.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Orçamento não encontrado'))
      }

      budget.changeLimitAmountFrom(todayResult.value, limitAmount)

      await this.budgetsRepository.save(budget)

      return right({ budget, month: budget.firstMonthInEffectFrom(todayResult.value) })
    })
  }
}
