import { InvariantError } from '@core/errors/invariant-error'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Goal } from '@domain/goal/enterprise/entities/goal'
import { GoalProgress } from '@domain/goal/enterprise/value-objects/goal-progress'
import { BalanceRepositories, calculateSettledBalance } from '@domain/transaction/application/use-cases/calculate-account-balance'

export class GoalProgressCalculator {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly balanceRepositories: BalanceRepositories,
  ) {}

  async calculate(goal: Goal): Promise<GoalProgress> {
    const accountId = goal.accountId.toString()
    const account = await this.accountsRepository.findById(accountId)
    const initialBalance = account?.initialBalance ?? null

    if (initialBalance === null) {
      throw new InvariantError('A conta vinculada da meta deve existir e pertencer a um grupo "Padrão"')
    }

    const balance = await calculateSettledBalance(this.balanceRepositories, { accountIds: [accountId], initialBalance })

    return goal.progressFor(balance)
  }
}
