import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export interface LockRecurrenceSeriesRepositories {
  recurrencesRepository: RecurrencesRepository
  accountsRepository: AccountsRepository
}

export interface LockRecurrenceSeriesRequest {
  recurrenceId: string
  ownerId: string
  newAccountIds: string[]
}

export async function lockRecurrenceSeries(
  { recurrencesRepository, accountsRepository }: LockRecurrenceSeriesRepositories,
  { recurrenceId, ownerId, newAccountIds }: LockRecurrenceSeriesRequest,
): Promise<Recurrence[]> {
  const recurrence = await recurrencesRepository.findById(recurrenceId)

  if (!recurrence || !recurrence.isOwnedBy(ownerId)) {
    return []
  }

  const originId = recurrence.originId.toString()
  const segments = await recurrencesRepository.findManyByOriginId(originId)
  const accountIds = new Set([...segments.flatMap(segment => segment.accountIds()), ...newAccountIds])

  // As Contas vêm antes da série, na ordem do encerramento das repetições; a inversa daria impasse.
  for (const accountId of [...accountIds].sort()) {
    const account = await accountsRepository.findById(accountId)

    if (account?.isOwnedBy(ownerId)) {
      await accountsRepository.findByIdForNoKeyUpdate(accountId)
    }
  }

  return recurrencesRepository.findManyByOriginIdForUpdate(originId)
}
