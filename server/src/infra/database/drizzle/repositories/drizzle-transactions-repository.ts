import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, eq, inArray, sql } from 'drizzle-orm'

import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountTransactionTotals, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleTransactionMapper } from '@infra/database/drizzle/mappers/drizzle-transaction-mapper'
import { transactions } from '@infra/database/drizzle/schemas'

const signedAmount = sql`case when ${transactions.type} = 'income' then ${transactions.amount} else -${transactions.amount} end`

@Injectable()
export class DrizzleTransactionsRepository extends TransactionsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(transaction: Transaction): Promise<void> {
    await this.txHost.tx.insert(transactions).values(DrizzleTransactionMapper.toPersistence(transaction))
  }

  async findById(id: string): Promise<Transaction | null> {
    const [record] = await this.txHost.tx.select().from(transactions).where(eq(transactions.id, id))

    return record ? DrizzleTransactionMapper.toDomain(record) : null
  }

  async sumSignedAmountsByAccountId(accountId: string, plannedUntil: LocalDate): Promise<AccountTransactionTotals> {
    const [totals] = await this.txHost.tx
      .select({
        settled: sql<number>`coalesce(sum(${signedAmount}) filter (where ${transactions.status} = 'settled'), 0)::bigint`.mapWith(Number),
        plannedUntil: sql<number>`coalesce(sum(${signedAmount}) filter (where ${transactions.status} = 'planned' and ${transactions.date} <= ${plannedUntil.toString()}), 0)::bigint`.mapWith(Number),
      })
      .from(transactions)
      .where(and(eq(transactions.accountId, accountId), inArray(transactions.type, ['income', 'expense'])))

    return { settled: Money.fromCents(totals.settled), plannedUntil: Money.fromCents(totals.plannedUntil) }
  }
}
