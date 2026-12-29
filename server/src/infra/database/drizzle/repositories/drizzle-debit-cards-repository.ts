import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, sql } from 'drizzle-orm'

import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleDebitCardMapper } from '@infra/database/drizzle/mappers/drizzle-debit-card-mapper'
import { debitCards } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleDebitCardsRepository extends DebitCardsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(debitCard: DebitCard): Promise<void> {
    await this.txHost.tx.insert(debitCards).values(DrizzleDebitCardMapper.toPersistence(debitCard))
  }

  async save(debitCard: DebitCard): Promise<void> {
    await this.txHost.tx.update(debitCards).set(DrizzleDebitCardMapper.toPersistence(debitCard)).where(eq(debitCards.id, debitCard.id.toString()))
  }

  async delete(debitCard: DebitCard): Promise<void> {
    await this.txHost.tx.delete(debitCards).where(eq(debitCards.id, debitCard.id.toString()))
  }

  async findById(id: string): Promise<DebitCard | null> {
    const [record] = await this.txHost.tx.select().from(debitCards).where(eq(debitCards.id, id))

    return record ? DrizzleDebitCardMapper.toDomain(record) : null
  }

  async findByOwnerIdAndName(ownerId: string, name: string): Promise<DebitCard | null> {
    const [record] = await this.txHost.tx
      .select()
      .from(debitCards)
      .where(and(eq(debitCards.ownerId, ownerId), eq(sql`lower(${debitCards.name})`, sql`lower(${name})`)))

    return record ? DrizzleDebitCardMapper.toDomain(record) : null
  }

  async existsByAccountId(accountId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: debitCards.id }).from(debitCards).where(eq(debitCards.accountId, accountId)).limit(1)

    return records.length > 0
  }

  async findManyByOwnerId(ownerId: string): Promise<DebitCard[]> {
    const records = await this.txHost.tx
      .select()
      .from(debitCards)
      .where(eq(debitCards.ownerId, ownerId))
      .orderBy(asc(debitCards.createdAt), asc(debitCards.id))

    return records.map(record => DrizzleDebitCardMapper.toDomain(record))
  }
}
