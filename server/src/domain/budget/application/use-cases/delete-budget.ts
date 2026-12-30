import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'

export interface DeleteBudgetRequest {
  budgetId: string
  ownerId: string
}

export type DeleteBudgetResponse = Either<ResourceNotFoundError, null>

export class DeleteBudgetUseCase implements UseCase<DeleteBudgetRequest, DeleteBudgetResponse> {
  constructor(
    private readonly budgetsRepository: BudgetsRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ budgetId, ownerId }: DeleteBudgetRequest): Promise<DeleteBudgetResponse> {
    return this.unitOfWork.run(async () => {
      const budget = await this.budgetsRepository.findByIdForUpdate(budgetId)

      if (!budget || !budget.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Orçamento não encontrado'))
      }

      await this.budgetsRepository.delete(budget)

      return right(null)
    })
  }
}
