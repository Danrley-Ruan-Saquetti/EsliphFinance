import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface ListTransactionsRequest {
  ownerId: string
  from: LocalDate
  to: LocalDate
  accountId?: string
}

export interface TransactionListEntry {
  transaction: Transaction
  isCalculatedOccurrence: boolean
}

export type ListTransactionsResponse = Either<ResourceNotFoundError, { entries: TransactionListEntry[] }>

export class ListTransactionsUseCase implements UseCase<ListTransactionsRequest, ListTransactionsResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute(request: ListTransactionsRequest): Promise<ListTransactionsResponse> {
    if (request.accountId !== undefined) {
      const account = await this.accountsRepository.findById(request.accountId)

      if (!account || !account.isOwnedBy(request.ownerId)) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }
    }

    const transactions = await this.transactionsRepository.findMany(request)
    const recurrences = await this.recurrencesRepository.findManyStandard(request)
    const occurrences = recurrences.flatMap(recurrence => recurrence.listOccurrences(request))

    const entries = [
      ...transactions.map(transaction => ({ transaction, isCalculatedOccurrence: false })),
      ...occurrences.map(transaction => ({ transaction, isCalculatedOccurrence: true })),
    ]

    return right({ entries: entries.sort(compareByDateThenCreationThenId) })
  }
}

function compareByDateThenCreationThenId(a: TransactionListEntry, b: TransactionListEntry): number {
  if (a.transaction.date.isBefore(b.transaction.date)) {
    return -1
  }
  if (a.transaction.date.isAfter(b.transaction.date)) {
    return 1
  }

  const byCreation = a.transaction.createdAt.getTime() - b.transaction.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return stableIdOf(a) < stableIdOf(b) ? -1 : 1
}

function stableIdOf({ transaction, isCalculatedOccurrence }: TransactionListEntry): string {
  const seriesId = isCalculatedOccurrence ? transaction.recurrenceId : null

  return (seriesId ?? transaction.id).toString()
}
