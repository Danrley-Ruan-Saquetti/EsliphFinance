import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'

export interface DeleteBudgetRequest {
  budgetId: string
  ownerId: string
}

export type DeleteBudgetResponse = Either<ResourceNotFoundError, null>

export class DeleteBudgetUseCase implements UseCase<DeleteBudgetRequest, DeleteBudgetResponse> {
  constructor(private readonly budgetsRepository: BudgetsRepository) {}

  async execute({ budgetId, ownerId }: DeleteBudgetRequest): Promise<DeleteBudgetResponse> {
    const budget = await this.budgetsRepository.findById(budgetId)

    if (!budget || !budget.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Orçamento não encontrado'))
    }

    await this.budgetsRepository.delete(budget)

    return right(null)
  }
}
