import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { GoalProgressCalculator } from '@domain/goal/application/services/goal-progress-calculator'
import { AccountUnavailableForGoalError, findAccountAvailableForGoal } from '@domain/goal/application/use-cases/find-account-available-for-goal'
import { Goal } from '@domain/goal/enterprise/entities/goal'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'

export interface CreateGoalRequest {
  ownerId: string
  accountId: string
  name: string
  targetAmount: Money
  targetDate?: LocalDate | null
}

export type CreateGoalResponse = Either<AccountUnavailableForGoalError, { goal: Goal; progress: GoalProgress }>

export class CreateGoalUseCase implements UseCase<CreateGoalRequest, CreateGoalResponse> {
  constructor(
    private readonly goalsRepository: GoalsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly goalProgressCalculator: GoalProgressCalculator,
  ) {}

  async execute({ ownerId, accountId, name, targetAmount, targetDate }: CreateGoalRequest): Promise<CreateGoalResponse> {
    const accountResult = await findAccountAvailableForGoal(this.accountsRepository, this.goalsRepository, accountId, ownerId)

    if (accountResult.isLeft()) {
      return left(accountResult.value)
    }

    const goal = Goal.create({
      ownerId: new UniqueEntityID(ownerId),
      accountId: accountResult.value.id,
      name,
      targetAmount,
      targetDate: targetDate ?? null,
    })

    await this.goalsRepository.create(goal)

    const progress = await this.goalProgressCalculator.calculate(goal)

    return right({ goal, progress })
  }
}
