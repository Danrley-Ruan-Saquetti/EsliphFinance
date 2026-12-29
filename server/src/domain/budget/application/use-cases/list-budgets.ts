import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { Budget } from '@domain/budget/enterprise/entities/budget'

export interface ListBudgetsRequest {
  ownerId: string
  month?: LocalDate
}

export type ListBudgetsResponse = Either<never, { budgets: Budget[] }>

export class ListBudgetsUseCase implements UseCase<ListBudgetsRequest, ListBudgetsResponse> {
  constructor(private readonly budgetsRepository: BudgetsRepository) {}

  async execute({ ownerId, month }: ListBudgetsRequest): Promise<ListBudgetsResponse> {
    const budgets = await this.budgetsRepository.findManyByOwnerId(ownerId)

    if (month === undefined) {
      return right({ budgets })
    }

    return right({ budgets: budgets.filter(budget => budget.isInEffectIn(month)) })
  }
}
