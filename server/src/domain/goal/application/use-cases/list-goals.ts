import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { GoalProgressCalculator } from '@domain/goal/application/services/goal-progress-calculator'
import { Goal } from '@domain/goal/enterprise/entities/goal'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'

export interface ListGoalsRequest {
  ownerId: string
}

export type ListGoalsResponse = Either<never, { goals: { goal: Goal; progress: GoalProgress }[] }>

export class ListGoalsUseCase implements UseCase<ListGoalsRequest, ListGoalsResponse> {
  constructor(
    private readonly goalsRepository: GoalsRepository,
    private readonly goalProgressCalculator: GoalProgressCalculator,
  ) {}

  async execute({ ownerId }: ListGoalsRequest): Promise<ListGoalsResponse> {
    const ownedGoals = await this.goalsRepository.findManyByOwnerId(ownerId)
    const goals = await Promise.all(ownedGoals.map(async goal => ({ goal, progress: await this.goalProgressCalculator.calculate(goal) })))

    return right({ goals })
  }
}
