import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, getTableColumns, gte, inArray, lte, sql } from 'drizzle-orm'

import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoryRefundTotal, MonthlyRefundTotal, RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleRefundMapper } from '@infra/database/drizzle/mappers/drizzle-refund-mapper'
import { refunds, transactions } from '@infra/database/drizzle/schemas'

const refundedAmount = sql<number>`coalesce(sum(${refunds.amount}), 0)::bigint`.mapWith(Number)

const refundMonth = sql<LocalDate>`to_char(${refunds.date}, 'YYYY-MM-01')`.mapWith((text: string) => LocalDate.parse(text))

@Injectable()
export class DrizzleRefundsRepository extends RefundsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(refund: Refund): Promise<void> {
    await this.txHost.tx.insert(refunds).values(DrizzleRefundMapper.toPersistence(refund))
  }

  async deleteManyByTransactionId(transactionId: string): Promise<void> {
    await this.txHost.tx.delete(refunds).where(eq(refunds.transactionId, transactionId))
  }

  async findManyByTransactionId(transactionId: string): Promise<Refund[]> {
    const records = await this.txHost.tx
      .select()
      .from(refunds)
      .where(eq(refunds.transactionId, transactionId))
      .orderBy(asc(refunds.date), asc(refunds.createdAt), asc(refunds.id))

    return records.map(record => DrizzleRefundMapper.toDomain(record))
  }

  async findManyByAccountIdAndDateRange(accountId: string, from: LocalDate, to: LocalDate): Promise<Refund[]> {
    const records = await this.txHost.tx
      .select(getTableColumns(refunds))
      .from(refunds)
      .innerJoin(transactions, eq(transactions.id, refunds.transactionId))
      .where(and(eq(transactions.accountId, accountId), gte(refunds.date, from.toString()), lte(refunds.date, to.toString())))
      .orderBy(asc(refunds.date), asc(refunds.createdAt), asc(refunds.id))

    return records.map(record => DrizzleRefundMapper.toDomain(record))
  }

  async sumAmountsByTransactionId(transactionId: string): Promise<Money> {
    const [totals] = await this.txHost.tx.select({ refunded: refundedAmount }).from(refunds).where(eq(refunds.transactionId, transactionId))

    return Money.fromCents(totals.refunded)
  }

  async sumAmountsByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<Money> {
    const [totals] = await this.txHost.tx
      .select({ refunded: refundedAmount })
      .from(refunds)
      .where(and(eq(refunds.ownerId, ownerId), gte(refunds.date, from.toString()), lte(refunds.date, to.toString())))

    return Money.fromCents(totals.refunded)
  }

  async sumAmountsPerMonthByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<MonthlyRefundTotal[]> {
    const records = await this.txHost.tx
      .select({ month: refundMonth, refunded: refundedAmount })
      .from(refunds)
      .where(and(eq(refunds.ownerId, ownerId), gte(refunds.date, from.toString()), lte(refunds.date, to.toString())))
      .groupBy(refundMonth)

    return records.map(({ month, refunded }) => ({ month, refunded: Money.fromCents(refunded) }))
  }

  async sumAmountsPerCategoryByOwnerId(ownerId: string, from: LocalDate, to: LocalDate): Promise<CategoryRefundTotal[]> {
    const records = await this.txHost.tx
      .select({ categoryId: sql<string>`${transactions.categoryId}`, refunded: refundedAmount })
      .from(refunds)
      .innerJoin(transactions, eq(transactions.id, refunds.transactionId))
      .where(and(eq(refunds.ownerId, ownerId), gte(refunds.date, from.toString()), lte(refunds.date, to.toString())))
      .groupBy(transactions.categoryId)

    return records.map(({ categoryId, refunded }) => ({ categoryId, refunded: Money.fromCents(refunded) }))
  }

  async sumAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    const [totals] = await this.txHost.tx
      .select({ refunded: refundedAmount })
      .from(refunds)
      .innerJoin(transactions, eq(transactions.id, refunds.transactionId))
      .where(inArray(transactions.accountId, accountIds))

    return Money.fromCents(totals.refunded)
  }
}
