import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, gt, gte, inArray, isNull, lte, or, SQL } from 'drizzle-orm'

import { LocalDate } from '@core/value-objects/local-date'
import { RecurrencesRepository, StandardRecurrencesFilter } from '@domain/transaction/application/repositories/recurrences-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleRecurrenceMapper } from '@infra/database/drizzle/mappers/drizzle-recurrence-mapper'
import { recurrences, recurrenceTags } from '@infra/database/drizzle/schemas'

function involvesAccount(accountId: string): SQL | undefined {
  return or(eq(recurrences.accountId, accountId), eq(recurrences.destinationAccountId, accountId))
}

@Injectable()
export class DrizzleRecurrencesRepository extends RecurrencesRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(recurrence: Recurrence): Promise<void> {
    const tagRecords = DrizzleRecurrenceMapper.toTagsPersistence(recurrence)

    await this.txHost.tx.insert(recurrences).values(DrizzleRecurrenceMapper.toPersistence(recurrence))

    if (tagRecords.length > 0) {
      await this.txHost.tx.insert(recurrenceTags).values(tagRecords)
    }
  }

  async delete(recurrence: Recurrence): Promise<void> {
    const recurrenceId = recurrence.id.toString()

    await this.txHost.tx.delete(recurrenceTags).where(eq(recurrenceTags.recurrenceId, recurrenceId))
    await this.txHost.tx.delete(recurrences).where(eq(recurrences.id, recurrenceId))
  }

  async findManyStandard({ ownerId, from, to, accountId }: StandardRecurrencesFilter): Promise<Recurrence[]> {
    const records = await this.txHost.tx
      .select()
      .from(recurrences)
      .where(
        and(
          eq(recurrences.ownerId, ownerId),
          eq(recurrences.type, 'standard'),
          lte(recurrences.startDate, to.toString()),
          from === undefined ? undefined : or(isNull(recurrences.endDate), gte(recurrences.endDate, from.toString())),
          accountId === undefined ? undefined : involvesAccount(accountId),
        ),
      )

    return this.toDomainWithTags(records)
  }

  async findManyStandardByAccountId(accountId: string): Promise<Recurrence[]> {
    const records = await this.txHost.tx
      .select()
      .from(recurrences)
      .where(and(eq(recurrences.type, 'standard'), involvesAccount(accountId)))

    return this.toDomainWithTags(records)
  }

  async findManyStandardByCategoryId(categoryId: string): Promise<Recurrence[]> {
    const records = await this.txHost.tx
      .select()
      .from(recurrences)
      .where(and(eq(recurrences.type, 'standard'), eq(recurrences.categoryId, categoryId)))

    return this.toDomainWithTags(records)
  }

  async existsByDebitCardId(debitCardId: string): Promise<boolean> {
    const records = await this.txHost.tx.select({ id: recurrences.id }).from(recurrences).where(eq(recurrences.debitCardId, debitCardId)).limit(1)

    return records.length > 0
  }

  async endAllStandardByAccountId(accountId: string, date: LocalDate): Promise<void> {
    const isStillActive = or(isNull(recurrences.endDate), gt(recurrences.endDate, date.toString()))

    await this.txHost.tx
      .update(recurrences)
      .set({ endDate: date.toString() })
      .where(and(eq(recurrences.type, 'standard'), involvesAccount(accountId), isStillActive))
  }

  async removeTagFromAll(tagId: string): Promise<void> {
    await this.txHost.tx.delete(recurrenceTags).where(eq(recurrenceTags.tagId, tagId))
  }

  private async toDomainWithTags(records: (typeof recurrences.$inferSelect)[]): Promise<Recurrence[]> {
    const tagIdsByRecurrenceId = await this.findTagIdsByRecurrenceIds(records.map(record => record.id))

    return records.map(record => DrizzleRecurrenceMapper.toDomain(record, tagIdsByRecurrenceId.get(record.id)))
  }

  private async findTagIdsByRecurrenceIds(recurrenceIds: string[]): Promise<Map<string, string[]>> {
    const tagIdsByRecurrenceId = new Map<string, string[]>()

    if (recurrenceIds.length === 0) {
      return tagIdsByRecurrenceId
    }

    const records = await this.txHost.tx
      .select()
      .from(recurrenceTags)
      .where(inArray(recurrenceTags.recurrenceId, recurrenceIds))
      .orderBy(asc(recurrenceTags.tagId))

    for (const { recurrenceId, tagId } of records) {
      tagIdsByRecurrenceId.set(recurrenceId, [...(tagIdsByRecurrenceId.get(recurrenceId) ?? []), tagId])
    }

    return tagIdsByRecurrenceId
  }
}
