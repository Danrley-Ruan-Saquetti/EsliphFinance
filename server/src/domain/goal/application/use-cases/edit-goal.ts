import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { GoalProgressCalculator } from '@domain/goal/application/services/goal-progress-calculator'
import { AccountUnavailableForGoalError, findAccountAvailableForGoal } from '@domain/goal/application/use-cases/find-account-available-for-goal'
import { Goal } from '@domain/goal/enterprise/entities/goal'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'

export interface EditGoalRequest {
  goalId: string
  ownerId: string
  accountId?: string
  name?: string
  targetAmount?: Money
  targetDate?: LocalDate | null
}

export type EditGoalResponse = Either<AccountUnavailableForGoalError, { goal: Goal; progress: GoalProgress }>

export class EditGoalUseCase implements UseCase<EditGoalRequest, EditGoalResponse> {
  constructor(
    private readonly goalsRepository: GoalsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly goalProgressCalculator: GoalProgressCalculator,
  ) {}

  async execute({ goalId, ownerId, accountId, name, targetAmount, targetDate }: EditGoalRequest): Promise<EditGoalResponse> {
    const goal = await this.goalsRepository.findById(goalId)

    if (!goal || !goal.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Meta não encontrada'))
    }

    const targetAccountResult = await this.resolveTargetAccountId(goal, accountId)

    if (targetAccountResult.isLeft()) {
      return left(targetAccountResult.value)
    }

    goal.rename(name ?? goal.name)
    goal.changeTargetAmount(targetAmount ?? goal.targetAmount)
    goal.changeTargetDate(targetDate === undefined ? goal.targetDate : targetDate)
    goal.linkTo(targetAccountResult.value)

    await this.goalsRepository.save(goal)

    const progress = await this.goalProgressCalculator.calculate(goal)

    return right({ goal, progress })
  }

  private async resolveTargetAccountId(goal: Goal, accountId: string | undefined): Promise<Either<AccountUnavailableForGoalError, UniqueEntityID>> {
    if (accountId === undefined || accountId === goal.accountId.toString()) {
      return right(goal.accountId)
    }

    const accountResult = await findAccountAvailableForGoal(this.accountsRepository, this.goalsRepository, accountId, goal.ownerId.toString())

    if (accountResult.isLeft()) {
      return left(accountResult.value)
    }

    return right(accountResult.value.id)
  }
}
