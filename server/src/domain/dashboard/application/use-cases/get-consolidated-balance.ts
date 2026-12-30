import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'
import { BalanceRepositories, calculateSettledBalance } from '@domain/transaction/application/use-cases/calculate-account-balance'

export interface GetConsolidatedBalanceRequest {
  ownerId: string
}

export interface ConsolidatedBalance {
  accountIds: string[]
  consolidatedBalance: Money
}

export type GetConsolidatedBalanceResponse = Either<never, { consolidatedBalance: Money }>

export class GetConsolidatedBalanceUseCase implements UseCase<GetConsolidatedBalanceRequest, GetConsolidatedBalanceResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly balanceRepositories: BalanceRepositories,
  ) {}

  async execute({ ownerId }: GetConsolidatedBalanceRequest): Promise<GetConsolidatedBalanceResponse> {
    const accounts = await this.accountsRepository.findManyByOwnerId(ownerId)

    const { consolidatedBalance } = await calculateConsolidatedBalance(this.balanceRepositories, accounts)

    return right({ consolidatedBalance })
  }
}

export async function calculateConsolidatedBalance(balanceRepositories: BalanceRepositories, accounts: Account[]): Promise<ConsolidatedBalance> {
  const accountIds: string[] = []
  let initialBalances = Money.zero()

  for (const account of accounts) {
    const { initialBalance } = account

    if (initialBalance === null || account.isArchived()) {
      continue
    }

    accountIds.push(account.id.toString())
    initialBalances = initialBalances.add(initialBalance)
  }

  const consolidatedBalance = await calculateSettledBalance(balanceRepositories, { accountIds, initialBalance: initialBalances })

  return { accountIds, consolidatedBalance }
}
