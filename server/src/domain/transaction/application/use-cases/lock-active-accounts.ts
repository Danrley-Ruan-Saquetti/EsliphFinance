import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { ArchivedAccountError } from '@domain/account/application/use-cases/errors/archived-account-error'

export async function lockActiveAccounts(
  accountsRepository: AccountsRepository,
  accountIds: string[],
): Promise<ResourceNotFoundError | ArchivedAccountError | null> {
  for (const accountId of [...accountIds].sort()) {
    const account = await accountsRepository.findByIdForNoKeyUpdate(accountId)

    if (!account) {
      return new ResourceNotFoundError('Conta não encontrada')
    }
    if (account.isArchived()) {
      return new ArchivedAccountError()
    }
  }

  return null
}
