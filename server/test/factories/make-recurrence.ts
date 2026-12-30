import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { OccurrenceTemplate, Recurrence, RecurrenceProps, RecurrenceSeries } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

type StandardRecurrenceOverride = Partial<Pick<RecurrenceProps, 'ownerId' | 'createdAt'>> & Partial<Omit<RecurrenceSeries, 'template'>> & Partial<OccurrenceTemplate>

export function makeStandardRecurrence(override: StandardRecurrenceOverride = {}, id?: UniqueEntityID): Recurrence {
  const { ownerId = new UniqueEntityID(), createdAt, startDate, frequency, endDate, effectiveFrom, savedDates, ...template } = override

  return Recurrence.create(
    {
      ownerId,
      type: RecurrenceType.Standard,
      installmentCount: null,
      series: {
        startDate: startDate ?? LocalDate.parse('2026-12-10'),
        frequency: frequency ?? RecurrenceFrequency.Monthly,
        endDate: endDate ?? null,
        effectiveFrom: effectiveFrom ?? null,
        savedDates: savedDates ?? [],
        template: {
          accountId: new UniqueEntityID(),
          destinationAccountId: null,
          categoryId: new UniqueEntityID(),
          debitCardId: null,
          type: TransactionType.Expense,
          amount: Money.fromCents(4590),
          description: 'Aluguel',
          tagIds: [],
          ...template,
        },
      },
      createdAt,
    },
    id,
  )
}
