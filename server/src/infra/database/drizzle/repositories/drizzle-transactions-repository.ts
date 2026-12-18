import { Injectable } from '@nestjs/common'
import { and, asc, eq, gte, lte } from 'drizzle-orm'

import { TransactionsListFilter, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleTransactionMapper } from '@infra/database/drizzle/mappers/drizzle-transaction-mapper'
import { transactions } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleTransactionsRepository extends TransactionsRepository {
  constructor(private readonly drizzle: DrizzleService) {
    super()
  }

  async create(transaction: Transaction): Promise<void> {
    await this.drizzle.db.insert(transactions).values(DrizzleTransactionMapper.toPersistence(transaction))
  }

  async findById(id: string): Promise<Transaction | null> {
    const [record] = await this.drizzle.db.select().from(transactions).where(eq(transactions.id, id))

    return record ? DrizzleTransactionMapper.toDomain(record) : null
  }

  async findMany({ ownerId, from, to, accountId }: TransactionsListFilter): Promise<Transaction[]> {
    const records = await this.drizzle.db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.ownerId, ownerId),
          gte(transactions.date, from.toString()),
          lte(transactions.date, to.toString()),
          accountId === undefined ? undefined : eq(transactions.accountId, accountId),
        ),
      )
      .orderBy(asc(transactions.date), asc(transactions.createdAt), asc(transactions.id))

    return records.map(record => DrizzleTransactionMapper.toDomain(record))
  }
}
