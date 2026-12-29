import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { Budget } from '@domain/budget/enterprise/entities/budget'

export interface GetBudgetRequest {
  budgetId: string
  ownerId: string
}

export type GetBudgetResponse = Either<ResourceNotFoundError, { budget: Budget }>

export class GetBudgetUseCase implements UseCase<GetBudgetRequest, GetBudgetResponse> {
  constructor(private readonly budgetsRepository: BudgetsRepository) {}

  async execute({ budgetId, ownerId }: GetBudgetRequest): Promise<GetBudgetResponse> {
    const budget = await this.budgetsRepository.findById(budgetId)

    if (!budget || !budget.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Orçamento não encontrado'))
    }

    return right({ budget })
  }
}
