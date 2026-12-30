import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, gt, gte, inArray, isNull, lte, or, SQL } from 'drizzle-orm'

import { LocalDate } from '@core/value-objects/local-date'
import { RecurrencesRepository, StandardRecurrencesFilter } from '@domain/transaction/application/repositories/recurrences-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleRecurrenceMapper } from '@infra/database/drizzle/mappers/drizzle-recurrence-mapper'
import { recurrenceSavedDates, recurrences, recurrenceTags } from '@infra/database/drizzle/schemas'

function involvesAccount(accountId: string): SQL | undefined {
  return or(eq(recurrences.accountId, accountId), eq(recurrences.destinationAccountId, accountId))
}

function belongsToOrigin(originId: string): SQL | undefined {
  return or(eq(recurrences.id, originId), eq(recurrences.originId, originId))
}

@Injectable()
export class DrizzleRecurrencesRepository extends RecurrencesRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(recurrence: Recurrence): Promise<void> {
    await this.txHost.tx.insert(recurrences).values(DrizzleRecurrenceMapper.toPersistence(recurrence))
    await this.insertDetails(recurrence)
  }

  async save(recurrence: Recurrence): Promise<void> {
    const recurrenceId = recurrence.id.toString()

    await this.txHost.tx.update(recurrences).set(DrizzleRecurrenceMapper.toPersistence(recurrence)).where(eq(recurrences.id, recurrenceId))
    await this.deleteDetails(recurrenceId)
    await this.insertDetails(recurrence)
  }

  async delete(recurrence: Recurrence): Promise<void> {
    const recurrenceId = recurrence.id.toString()

    await this.deleteDetails(recurrenceId)
    await this.txHost.tx.delete(recurrences).where(eq(recurrences.id, recurrenceId))
  }

  async findById(id: string): Promise<Recurrence | null> {
    const records = await this.txHost.tx.select().from(recurrences).where(eq(recurrences.id, id))
    const [recurrence] = await this.toDomainWithDetails(records)

    return recurrence ?? null
  }

  async findManyByOriginId(originId: string): Promise<Recurrence[]> {
    return this.toDomainWithDetails(await this.txHost.tx.select().from(recurrences).where(belongsToOrigin(originId)))
  }

  async findManyByOriginIdForUpdate(originId: string): Promise<Recurrence[]> {
    const records = await this.txHost.tx.select().from(recurrences).where(belongsToOrigin(originId)).orderBy(asc(recurrences.id)).for('update')

    return this.toDomainWithDetails(records)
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

    return this.toDomainWithDetails(records)
  }

  async findManyStandardByAccountId(accountId: string): Promise<Recurrence[]> {
    const records = await this.txHost.tx
      .select()
      .from(recurrences)
      .where(and(eq(recurrences.type, 'standard'), involvesAccount(accountId)))

    return this.toDomainWithDetails(records)
  }

  async findManyStandardByCategoryId(categoryId: string): Promise<Recurrence[]> {
    const records = await this.txHost.tx
      .select()
      .from(recurrences)
      .where(and(eq(recurrences.type, 'standard'), eq(recurrences.categoryId, categoryId)))

    return this.toDomainWithDetails(records)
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

  private async insertDetails(recurrence: Recurrence): Promise<void> {
    const tagRecords = DrizzleRecurrenceMapper.toTagsPersistence(recurrence)
    const savedDateRecords = DrizzleRecurrenceMapper.toSavedDatesPersistence(recurrence)

    if (tagRecords.length > 0) {
      await this.txHost.tx.insert(recurrenceTags).values(tagRecords)
    }

    if (savedDateRecords.length > 0) {
      await this.txHost.tx.insert(recurrenceSavedDates).values(savedDateRecords)
    }
  }

  private async deleteDetails(recurrenceId: string): Promise<void> {
    await this.txHost.tx.delete(recurrenceTags).where(eq(recurrenceTags.recurrenceId, recurrenceId))
    await this.txHost.tx.delete(recurrenceSavedDates).where(eq(recurrenceSavedDates.recurrenceId, recurrenceId))
  }

  private async toDomainWithDetails(records: (typeof recurrences.$inferSelect)[]): Promise<Recurrence[]> {
    const recurrenceIds = records.map(record => record.id)
    const tagIdsByRecurrenceId = await this.findTagIdsByRecurrenceIds(recurrenceIds)
    const savedDatesByRecurrenceId = await this.findSavedDatesByRecurrenceIds(recurrenceIds)

    return records.map(record => DrizzleRecurrenceMapper.toDomain(record, tagIdsByRecurrenceId.get(record.id), savedDatesByRecurrenceId.get(record.id)))
  }

  private async findSavedDatesByRecurrenceIds(recurrenceIds: string[]): Promise<Map<string, string[]>> {
    const savedDatesByRecurrenceId = new Map<string, string[]>()

    if (recurrenceIds.length === 0) {
      return savedDatesByRecurrenceId
    }

    const records = await this.txHost.tx.select().from(recurrenceSavedDates).where(inArray(recurrenceSavedDates.recurrenceId, recurrenceIds))

    for (const { recurrenceId, date } of records) {
      const savedDates = savedDatesByRecurrenceId.get(recurrenceId) ?? []

      savedDates.push(date)
      savedDatesByRecurrenceId.set(recurrenceId, savedDates)
    }

    return savedDatesByRecurrenceId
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
