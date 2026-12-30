import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoryRefundTotal, MonthlyRefundTotal, RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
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

  findManyByTransactionId(transactionId: string): Promise<Refund[]> {
    return Promise.resolve(this.items.filter(refund => refund.transactionId.toString() === transactionId).sort(compareByDateThenCreationThenId))
  }

  findManyByAccountIdAndDateRange(accountId: string, from: LocalDate, to: LocalDate): Promise<Refund[]> {
    const matches = this.itemsOf([accountId]).filter(refund => !refund.date.isBefore(from) && !refund.date.isAfter(to))

    return Promise.resolve(matches.sort(compareByDateThenCreationThenId))
  }

  sumAmountsByTransactionId(transactionId: string): Promise<Money> {
    return Promise.resolve(sumAmounts(this.items.filter(refund => refund.transactionId.toString() === transactionId)))
  }

  sumAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    return Promise.resolve(sumAmounts(this.itemsOf(accountIds)))
  }

  sumAmountsByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<Money> {
    return Promise.resolve(sumAmounts(this.itemsOfOwner(ownerId, from, to)))
  }

  sumAmountsPerMonthByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<MonthlyRefundTotal[]> {
    const refunds = this.itemsOfOwner(ownerId, from, to)
    const months = new Set(refunds.map(refund => refund.date.startOfMonth().toString()))

    const totals = [...months].map(text => {
      const month = LocalDate.parse(text)

      return { month, refunded: sumAmounts(this.itemsOfOwner(ownerId, month, month.endOfMonth())) }
    })

    return Promise.resolve(totals)
  }

  sumAmountsPerCategoryByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<CategoryRefundTotal[]> {
    const refundedByCategoryId = new Map<string, Money>()

    for (const refund of this.itemsOfOwner(ownerId, from, to)) {
      const transaction = this.transactionsRepository.items.find(({ id }) => id.equals(refund.transactionId))
      const categoryId = transaction!.categoryId!.toString()
      const refunded = refundedByCategoryId.get(categoryId) ?? Money.zero()

      refundedByCategoryId.set(categoryId, refunded.add(refund.amount))
    }

    return Promise.resolve([...refundedByCategoryId].map(([categoryId, refunded]) => ({ categoryId, refunded })))
  }

  private itemsOfOwner(ownerId: string, from: LocalDate, to: LocalDate): Refund[] {
    return this.items.filter(refund => refund.ownerId.toString() === ownerId && !refund.date.isBefore(from) && !refund.date.isAfter(to))
  }

  private itemsOf(accountIds: string[]): Refund[] {
    const accountTransactionIds = new Set(
      this.transactionsRepository.items.filter(transaction => accountIds.includes(transaction.accountId.toString())).map(transaction => transaction.id.toString()),
    )

    return this.items.filter(refund => accountTransactionIds.has(refund.transactionId.toString()))
  }
}

function compareByDateThenCreationThenId(a: Refund, b: Refund): number {
  if (!a.date.equals(b.date)) {
    return a.date.isBefore(b.date) ? -1 : 1
  }

  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}

function sumAmounts(refunds: Refund[]): Money {
  return refunds.reduce((total, refund) => total.add(refund.amount), Money.zero())
}
