import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountTransactionTotals, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export class InMemoryTransactionsRepository extends TransactionsRepository {
  readonly items: Transaction[] = []

  create(transaction: Transaction): Promise<void> {
    this.items.push(transaction)

    return Promise.resolve()
  }

  findById(id: string): Promise<Transaction | null> {
    return Promise.resolve(this.items.find(transaction => transaction.id.toString() === id) ?? null)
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
