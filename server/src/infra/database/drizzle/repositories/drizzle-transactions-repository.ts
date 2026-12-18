import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, gte, lte } from 'drizzle-orm'

import { TransactionsListFilter, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleTransactionMapper } from '@infra/database/drizzle/mappers/drizzle-transaction-mapper'
import { transactions } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleTransactionsRepository extends TransactionsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(transaction: Transaction): Promise<void> {
    await this.txHost.tx.insert(transactions).values(DrizzleTransactionMapper.toPersistence(transaction))
  }

  async save(transaction: Transaction): Promise<void> {
    await this.txHost.tx
      .update(transactions)
      .set(DrizzleTransactionMapper.toPersistence(transaction))
      .where(eq(transactions.id, transaction.id.toString()))
  }

  async delete(transaction: Transaction): Promise<void> {
    await this.txHost.tx.delete(transactions).where(eq(transactions.id, transaction.id.toString()))
  }

  async findById(id: string): Promise<Transaction | null> {
    const [record] = await this.txHost.tx.select().from(transactions).where(eq(transactions.id, id))

    return record ? DrizzleTransactionMapper.toDomain(record) : null
  }

  async findMany({ ownerId, from, to, accountId }: TransactionsListFilter): Promise<Transaction[]> {
    const records = await this.txHost.tx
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
