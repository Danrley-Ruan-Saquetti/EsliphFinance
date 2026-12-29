import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RecurrenceStartOutsideFrequencyError } from '@domain/transaction/application/use-cases/errors/recurrence-start-outside-frequency-error'
import { OccurrenceTemplate, PlannedInstallment, Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { isOccurrenceDate } from '@domain/transaction/enterprise/services/list-occurrence-dates'

export type RecurrenceRequest =
  | { type: RecurrenceType.Installments; installmentCount: number }
  | { type: RecurrenceType.Standard; frequency: RecurrenceFrequency; endDate?: LocalDate }

interface MarkedTransaction {
  ownerId: UniqueEntityID
  date: LocalDate
  template: OccurrenceTemplate
}

type PlannedEntry = PlannedInstallment | Pick<TransactionProps, 'amount' | 'date' | 'recurrenceId'>

export function validateRecurrenceStart(request: RecurrenceRequest | undefined, date: LocalDate): RecurrenceStartOutsideFrequencyError | null {
  if (request?.type !== RecurrenceType.Standard || isOccurrenceDate(date, request.frequency)) {
    return null
  }

  return new RecurrenceStartOutsideFrequencyError()
}

export function createRecurrence(request: RecurrenceRequest, { ownerId, date, template }: MarkedTransaction): Recurrence {
  if (request.type === RecurrenceType.Installments) {
    return Recurrence.create({ ...request, ownerId })
  }

  const { type, frequency, endDate = null } = request

  if (endDate?.isBefore(date)) {
    throw new InvariantError('A data final da repetição não pode ser anterior à data da transação')
  }

  return Recurrence.create({ ownerId, type, installmentCount: null, series: { startDate: date, frequency, endDate, effectiveFrom: null, savedDates: [], template } })
}

export function planEntries(recurrence: Recurrence | null, amount: Money, date: LocalDate): PlannedEntry[] {
  if (recurrence?.type === RecurrenceType.Installments) {
    return recurrence.planInstallments(amount, date)
  }

  return [{ amount, date, recurrenceId: recurrence?.id ?? null }]
}
