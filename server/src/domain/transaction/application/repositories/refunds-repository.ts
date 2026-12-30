import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Refund } from '@domain/transaction/enterprise/entities/refund'

export interface CategoryRefundTotal {
  categoryId: string
  refunded: Money
}

export interface MonthlyRefundTotal {
  month: LocalDate
  refunded: Money
}

export abstract class RefundsRepository {
  abstract create(refund: Refund): Promise<void>
  abstract deleteManyByTransactionId(transactionId: string): Promise<void>
  abstract findManyByTransactionId(transactionId: string): Promise<Refund[]>
  abstract findManyByAccountIdAndDateRange(accountId: string, from: LocalDate, to: LocalDate): Promise<Refund[]>
  abstract sumAmountsByTransactionId(transactionId: string): Promise<Money>
  abstract sumAmountsByAccountIds(accountIds: string[]): Promise<Money>
  abstract sumAmountsByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<Money>
  abstract sumAmountsPerMonthByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<MonthlyRefundTotal[]>
  abstract sumAmountsPerCategoryByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<CategoryRefundTotal[]>
}
