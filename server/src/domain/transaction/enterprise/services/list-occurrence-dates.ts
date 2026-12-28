import { LocalDate } from '@core/value-objects/local-date'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'

export interface ListOccurrenceDatesInput {
  startDate: LocalDate
  frequency: RecurrenceFrequency
  endDate: LocalDate | null
  from: LocalDate
  to: LocalDate
}

interface OccurrenceSeries {
  stepsUntil: (startDate: LocalDate, date: LocalDate) => number
  dateAt: (startDate: LocalDate, step: number) => LocalDate
  includes: (date: LocalDate) => boolean
}

const DAYS_IN_WEEK = 7

const SERIES_BY_FREQUENCY: Record<RecurrenceFrequency, OccurrenceSeries> = {
  [RecurrenceFrequency.Daily]: everyDays(1),
  [RecurrenceFrequency.Weekdays]: { ...everyDays(1), includes: date => !date.isWeekend() },
  [RecurrenceFrequency.Weekends]: { ...everyDays(1), includes: date => date.isWeekend() },
  [RecurrenceFrequency.Weekly]: everyDays(DAYS_IN_WEEK),
  [RecurrenceFrequency.EveryTwoWeeks]: everyDays(2 * DAYS_IN_WEEK),
  [RecurrenceFrequency.EveryFourWeeks]: everyDays(4 * DAYS_IN_WEEK),
  [RecurrenceFrequency.Monthly]: everyMonths(1),
  [RecurrenceFrequency.EndOfMonth]: { ...everyMonths(1), dateAt: (startDate, step) => startDate.addMonths(step).endOfMonth() },
  [RecurrenceFrequency.EveryTwoMonths]: everyMonths(2),
  [RecurrenceFrequency.EveryThreeMonths]: everyMonths(3),
  [RecurrenceFrequency.EveryFourMonths]: everyMonths(4),
  [RecurrenceFrequency.EverySixMonths]: everyMonths(6),
  [RecurrenceFrequency.Yearly]: everyMonths(LocalDate.MONTHS_IN_YEAR),
}

export function listOccurrenceDates({ startDate, frequency, endDate, from, to }: ListOccurrenceDatesInput): LocalDate[] {
  const firstDate = from.isBefore(startDate) ? startDate : from
  const lastDate = endDate !== null && endDate.isBefore(to) ? endDate : to

  if (firstDate.isAfter(lastDate)) {
    return []
  }

  const series = SERIES_BY_FREQUENCY[frequency]
  const firstStep = series.stepsUntil(startDate, firstDate)
  const lastStep = series.stepsUntil(startDate, lastDate)

  const dates: LocalDate[] = []

  for (let step = firstStep; step <= lastStep; step++) {
    const date = series.dateAt(startDate, step)
    const isInsideInterval = !date.isBefore(firstDate) && !date.isAfter(lastDate)

    if (isInsideInterval && series.includes(date)) {
      dates.push(date)
    }
  }

  return dates
}

export function isOccurrenceDate(date: LocalDate, frequency: RecurrenceFrequency): boolean {
  return listOccurrenceDates({ startDate: date, frequency, endDate: null, from: date, to: date }).length > 0
}

function everyDays(interval: number): OccurrenceSeries {
  return {
    stepsUntil: (startDate, date) => Math.floor(startDate.daysUntil(date) / interval),
    dateAt: (startDate, step) => startDate.addDays(step * interval),
    includes: () => true,
  }
}

function everyMonths(interval: number): OccurrenceSeries {
  return {
    stepsUntil: (startDate, date) => Math.floor(startDate.calendarMonthsUntil(date) / interval),
    dateAt: (startDate, step) => startDate.addMonths(step * interval),
    includes: () => true,
  }
}
