import { LocalDate } from '@core/value-objects/local-date'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export type SeriesTarget = { transactionId: string } | { occurrenceDate: LocalDate }

export function findSeriesTarget(target: SeriesTarget, segments: Recurrence[], saved: Transaction[]): Transaction | undefined {
  return 'transactionId' in target
    ? saved.find(({ id }) => id.toString() === target.transactionId)
    : findCalculatedOccurrence(segments, target.occurrenceDate)
}

export function findCalculatedOccurrence(segments: Recurrence[], date: LocalDate): Transaction | undefined {
  return segments.map(segment => segment.findOccurrence(date)).find(occurrence => occurrence !== null)
}
