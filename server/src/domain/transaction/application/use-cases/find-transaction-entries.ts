import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsListFilter, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface TransactionListEntry {
  transaction: Transaction
  isCalculatedOccurrence: boolean
}

export async function findTransactionEntries(
  transactionsRepository: TransactionsRepository,
  recurrencesRepository: RecurrencesRepository,
  filter: TransactionsListFilter,
): Promise<TransactionListEntry[]> {
  const transactions = await transactionsRepository.findMany(filter)
  const recurrences = await recurrencesRepository.findManyStandard(filter)
  const occurrences = recurrences.flatMap(recurrence => recurrence.listOccurrences(filter))

  const entries = [
    ...transactions.map(transaction => ({ transaction, isCalculatedOccurrence: false })),
    ...occurrences.map(transaction => ({ transaction, isCalculatedOccurrence: true })),
  ]

  return entries.sort(compareByDateThenCreationThenId)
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
