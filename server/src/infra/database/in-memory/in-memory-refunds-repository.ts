import { Money } from '@core/value-objects/money'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'

export class InMemoryRefundsRepository extends RefundsRepository {
  items: Refund[] = []

  constructor(private readonly transactionsRepository: InMemoryTransactionsRepository) {
    super()
  }

  create(refund: Refund): Promise<void> {
    this.items.push(refund)

    return Promise.resolve()
  }

  deleteManyByTransactionId(transactionId: string): Promise<void> {
    this.items = this.items.filter(refund => refund.transactionId.toString() !== transactionId)

    return Promise.resolve()
  }

  sumAmountsByTransactionId(transactionId: string): Promise<Money> {
    return Promise.resolve(sumAmounts(this.items.filter(refund => refund.transactionId.toString() === transactionId)))
  }

  sumAmountsByAccountId(accountId: string): Promise<Money> {
    const accountTransactionIds = new Set(
      this.transactionsRepository.items.filter(transaction => transaction.accountId.toString() === accountId).map(transaction => transaction.id.toString()),
    )

    return Promise.resolve(sumAmounts(this.items.filter(refund => accountTransactionIds.has(refund.transactionId.toString()))))
  }
}

function sumAmounts(refunds: Refund[]): Money {
  return refunds.reduce((total, refund) => total.add(refund.amount), Money.zero())
}
