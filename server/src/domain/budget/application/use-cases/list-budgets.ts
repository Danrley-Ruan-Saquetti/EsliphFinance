import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { findToday } from '@domain/budget/application/use-cases/find-today'
import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface ListBudgetsRequest {
  ownerId: string
  month?: LocalDate
}

export type ListBudgetsResponse = Either<ResourceNotFoundError, { budgets: MonthlyBudget[] }>

export class ListBudgetsUseCase implements UseCase<ListBudgetsRequest, ListBudgetsResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ ownerId, month }: ListBudgetsRequest): Promise<ListBudgetsResponse> {
    const todayResult = await findToday(this.usersRepository, this.clock, ownerId)

    if (todayResult.isLeft()) {
      return left(todayResult.value)
    }

    const budgets = await this.budgetsRepository.findManyByOwnerId(ownerId)

    if (month === undefined) {
      return right({ budgets: budgets.map(budget => ({ budget, month: budget.firstMonthInEffectFrom(todayResult.value) })) })
    }

    return right({ budgets: budgets.filter(budget => budget.isInEffectIn(month)).map(budget => ({ budget, month: month.startOfMonth() })) })
  }
}
