import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { GoalProgressCalculator } from '@domain/goal/application/services/goal-progress-calculator'
import { Goal } from '@domain/goal/enterprise/entities/goal'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'

export interface GetGoalRequest {
  goalId: string
  ownerId: string
}

export type GetGoalResponse = Either<ResourceNotFoundError, { goal: Goal; progress: GoalProgress }>

export class GetGoalUseCase implements UseCase<GetGoalRequest, GetGoalResponse> {
  constructor(
    private readonly goalsRepository: GoalsRepository,
    private readonly goalProgressCalculator: GoalProgressCalculator,
  ) {}

  async execute({ goalId, ownerId }: GetGoalRequest): Promise<GetGoalResponse> {
    const goal = await this.goalsRepository.findById(goalId)

    if (!goal || !goal.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Meta não encontrada'))
    }

    const progress = await this.goalProgressCalculator.calculate(goal)

    return right({ goal, progress })
  }
}
