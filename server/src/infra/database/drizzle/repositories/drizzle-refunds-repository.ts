import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { eq, sql } from 'drizzle-orm'

import { Money } from '@core/value-objects/money'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleRefundMapper } from '@infra/database/drizzle/mappers/drizzle-refund-mapper'
import { refunds, transactions } from '@infra/database/drizzle/schemas'

const refundedAmount = sql<number>`coalesce(sum(${refunds.amount}), 0)::bigint`.mapWith(Number)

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

  async sumAmountsByTransactionId(transactionId: string): Promise<Money> {
    const [totals] = await this.txHost.tx.select({ refunded: refundedAmount }).from(refunds).where(eq(refunds.transactionId, transactionId))

    return Money.fromCents(totals.refunded)
  }

  async sumAmountsByAccountId(accountId: string): Promise<Money> {
    const [totals] = await this.txHost.tx
      .select({ refunded: refundedAmount })
      .from(refunds)
      .innerJoin(transactions, eq(transactions.id, refunds.transactionId))
      .where(eq(transactions.accountId, accountId))

    return Money.fromCents(totals.refunded)
  }
}
