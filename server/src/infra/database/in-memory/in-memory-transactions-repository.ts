import { TransactionsListFilter, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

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
