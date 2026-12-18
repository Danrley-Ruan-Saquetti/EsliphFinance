import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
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
}
