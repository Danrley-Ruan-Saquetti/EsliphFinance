import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'

export async function lockOwnedAccounts(accountsRepository: AccountsRepository, ownerId: string, accountIds: string[]): Promise<void> {
  for (const accountId of [...new Set(accountIds)].sort()) {
    const account = await accountsRepository.findById(accountId)

    if (account?.isOwnedBy(ownerId)) {
      await accountsRepository.findByIdForNoKeyUpdate(accountId)
    }
  }
}
