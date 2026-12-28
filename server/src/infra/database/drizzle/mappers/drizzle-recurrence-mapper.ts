import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { OccurrenceTemplate, Recurrence, RecurrenceSeries } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { recurrences, recurrenceTags } from '@infra/database/drizzle/schemas'

export type RecurrenceRecord = typeof recurrences.$inferSelect

export class DrizzleRecurrenceMapper {
  static toDomain(record: RecurrenceRecord, tagIds: string[] = []): Recurrence {
    return Recurrence.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        type: record.type as RecurrenceType,
        installmentCount: record.installmentCount,
        series: DrizzleRecurrenceMapper.toSeries(record, tagIds),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  private static toSeries(record: RecurrenceRecord, tagIds: string[]): RecurrenceSeries | null {
    const { frequency, startDate, endDate } = record
    const template = DrizzleRecurrenceMapper.toTemplate(record, tagIds)

    if (frequency === null || startDate === null || template === null) {
      return null
    }

    return {
      startDate: LocalDate.parse(startDate),
      frequency: frequency as RecurrenceFrequency,
      endDate: endDate === null ? null : LocalDate.parse(endDate),
      template,
    }
  }

  private static toTemplate(record: RecurrenceRecord, tagIds: string[]): OccurrenceTemplate | null {
    const { accountId, destinationAccountId, categoryId, debitCardId, transactionType, amount, description } = record

    if (accountId === null || transactionType === null || amount === null) {
      return null
    }

    return {
      accountId: new UniqueEntityID(accountId),
      destinationAccountId: destinationAccountId === null ? null : new UniqueEntityID(destinationAccountId),
      categoryId: categoryId === null ? null : new UniqueEntityID(categoryId),
      debitCardId: debitCardId === null ? null : new UniqueEntityID(debitCardId),
      type: transactionType as TransactionType,
      amount: Money.fromCents(amount),
      description,
      tagIds: tagIds.map(tagId => new UniqueEntityID(tagId)),
    }
  }

  static toPersistence(recurrence: Recurrence): typeof recurrences.$inferInsert {
    const { series } = recurrence

    return {
      id: recurrence.id.toString(),
      ownerId: recurrence.ownerId.toString(),
      type: recurrence.type,
      installmentCount: recurrence.installmentCount,
      ...(series && DrizzleRecurrenceMapper.seriesToPersistence(series)),
      createdAt: recurrence.createdAt,
    }
  }

  private static seriesToPersistence({ startDate, frequency, endDate, template }: RecurrenceSeries): Partial<typeof recurrences.$inferInsert> {
    return {
      frequency,
      startDate: startDate.toString(),
      endDate: endDate?.toString() ?? null,
      accountId: template.accountId.toString(),
      destinationAccountId: template.destinationAccountId?.toString() ?? null,
      categoryId: template.categoryId?.toString() ?? null,
      debitCardId: template.debitCardId?.toString() ?? null,
      transactionType: template.type,
      amount: template.amount.amountInCents,
      description: template.description,
    }
  }

  static toTagsPersistence({ id, series }: Recurrence): (typeof recurrenceTags.$inferInsert)[] {
    const tagIds = new Set(series?.template.tagIds.map(tagId => tagId.toString()))

    return [...tagIds].map(tagId => ({ recurrenceId: id.toString(), tagId }))
  }
}
