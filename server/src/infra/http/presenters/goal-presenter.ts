import { Goal } from '@domain/goal/enterprise/entities/goal'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class GoalPresenter {
  static toHTTP(goal: Goal, progress: GoalProgress) {
    return {
      id: goal.id.toString(),
      accountId: goal.accountId.toString(),
      name: goal.name,
      targetAmount: MoneyPresenter.toHTTP(goal.targetAmount),
      targetDate: goal.targetDate?.toString() ?? null,
      progress: {
        balance: MoneyPresenter.toHTTP(progress.balance),
        percentage: progress.percentage,
      },
      createdAt: goal.createdAt.toISOString(),
    }
  }
}
