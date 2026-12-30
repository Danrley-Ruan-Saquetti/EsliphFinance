import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { findToday } from '@domain/budget/application/use-cases/find-today'
import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetBudgetRequest {
  budgetId: string
  ownerId: string
}

export type GetBudgetResponse = Either<ResourceNotFoundError, MonthlyBudget>

export class GetBudgetUseCase implements UseCase<GetBudgetRequest, GetBudgetResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ budgetId, ownerId }: GetBudgetRequest): Promise<GetBudgetResponse> {
    const todayResult = await findToday(this.usersRepository, this.clock, ownerId)

    if (todayResult.isLeft()) {
      return left(todayResult.value)
    }

    const budget = await this.budgetsRepository.findById(budgetId)

    if (!budget || !budget.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Orçamento não encontrado'))
    }

    return right({ budget, month: budget.firstMonthInEffectFrom(todayResult.value) })
  }
}
