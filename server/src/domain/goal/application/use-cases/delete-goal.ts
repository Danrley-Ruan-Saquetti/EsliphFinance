import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'

export interface DeleteGoalRequest {
  goalId: string
  ownerId: string
}

export type DeleteGoalResponse = Either<ResourceNotFoundError, null>

export class DeleteGoalUseCase implements UseCase<DeleteGoalRequest, DeleteGoalResponse> {
  constructor(private readonly goalsRepository: GoalsRepository) {}

  async execute({ goalId, ownerId }: DeleteGoalRequest): Promise<DeleteGoalResponse> {
    const goal = await this.goalsRepository.findById(goalId)

    if (!goal || !goal.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Meta não encontrada'))
    }

    await this.goalsRepository.delete(goal)

    return right(null)
  }
}
