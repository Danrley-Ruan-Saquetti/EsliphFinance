import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountTransactionTotals, TransactionsListFilter, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export class InMemoryTransactionsRepository extends TransactionsRepository {
  readonly items: Transaction[] = []

  create(transaction: Transaction): Promise<void> {
    this.items.push(transaction)

    return Promise.resolve()
  }

  save(transaction: Transaction): Promise<void> {
    const index = this.items.findIndex(item => item.equals(transaction))

    this.items[index] = transaction

    return Promise.resolve()
  }

  delete(transaction: Transaction): Promise<void> {
    const index = this.items.findIndex(item => item.equals(transaction))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<Transaction | null> {
    return Promise.resolve(this.items.find(transaction => transaction.id.toString() === id) ?? null)
  }

  findByIdForUpdate(id: string): Promise<Transaction | null> {
    return this.findById(id)
  }

  findMany({ ownerId, from, to, accountId }: TransactionsListFilter): Promise<Transaction[]> {
    const matches = this.items.filter(
      transaction =>
        transaction.isOwnedBy(ownerId) &&
        !transaction.date.isBefore(from) &&
        !transaction.date.isAfter(to) &&
        (accountId === undefined || transaction.accountId.toString() === accountId),
    )

    return Promise.resolve(matches.sort(compareByDateThenCreationThenId))
  }

  existsByDebitCardId(debitCardId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(transaction => transaction.debitCardId?.toString() === debitCardId))
  }

  sumSignedAmountsByAccountId(accountId: string, plannedUntil: LocalDate): Promise<AccountTransactionTotals> {
    const totals = { settled: Money.zero(), plannedUntil: Money.zero() }

    for (const transaction of this.items) {
      if (transaction.accountId.toString() !== accountId || transaction.type === TransactionType.Transfer) {
        continue
      }

      const signedAmount = transaction.type === TransactionType.Income ? transaction.amount : Money.zero().subtract(transaction.amount)

      if (transaction.status === TransactionStatus.Settled) {
        totals.settled = totals.settled.add(signedAmount)
      } else if (!transaction.date.isAfter(plannedUntil)) {
        totals.plannedUntil = totals.plannedUntil.add(signedAmount)
      }
    }

    return Promise.resolve(totals)
  }
}

function compareByDateThenCreationThenId(a: Transaction, b: Transaction): number {
  if (!a.date.equals(b.date)) {
    return a.date.isBefore(b.date) ? -1 : 1
  }

  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}
