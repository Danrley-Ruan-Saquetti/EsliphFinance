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
  datesPerWeek?: number
}

interface OccurrenceSpan {
  firstDate: LocalDate
  lastDate: LocalDate
}

const DAYS_IN_WEEK = 7

const SERIES_BY_FREQUENCY: Record<RecurrenceFrequency, OccurrenceSeries> = {
  [RecurrenceFrequency.Daily]: everyDays(1),
  [RecurrenceFrequency.Weekdays]: { ...everyDays(1), includes: date => !date.isWeekend(), datesPerWeek: 5 },
  [RecurrenceFrequency.Weekends]: { ...everyDays(1), includes: date => date.isWeekend(), datesPerWeek: 2 },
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

export function listOccurrenceDates(input: ListOccurrenceDatesInput): LocalDate[] {
  const { startDate, frequency } = input
  const { firstDate, lastDate } = spanOf(input)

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

export function countOccurrenceDates(input: ListOccurrenceDatesInput): number {
  const { startDate, frequency } = input
  const span = spanOf(input)

  if (span.firstDate.isAfter(span.lastDate)) {
    return 0
  }

  const series = SERIES_BY_FREQUENCY[frequency]

  return series.datesPerWeek === undefined ? countSteps(series, startDate, span) : countWeekDates(series, series.datesPerWeek, span)
}

export function isOccurrenceDate(date: LocalDate, frequency: RecurrenceFrequency): boolean {
  return listOccurrenceDates({ startDate: date, frequency, endDate: null, from: date, to: date }).length > 0
}

function spanOf({ startDate, endDate, from, to }: ListOccurrenceDatesInput): OccurrenceSpan {
  return {
    firstDate: from.isBefore(startDate) ? startDate : from,
    lastDate: endDate !== null && endDate.isBefore(to) ? endDate : to,
  }
}

function countSteps(series: OccurrenceSeries, startDate: LocalDate, { firstDate, lastDate }: OccurrenceSpan): number {
  const firstStep = series.stepsUntil(startDate, firstDate)
  const lastStep = series.stepsUntil(startDate, lastDate)
  const stepsBefore = series.dateAt(startDate, firstStep).isBefore(firstDate) ? 1 : 0
  const stepsAfter = series.dateAt(startDate, lastStep).isAfter(lastDate) ? 1 : 0

  return lastStep - firstStep + 1 - stepsBefore - stepsAfter
}

function countWeekDates(series: OccurrenceSeries, datesPerWeek: number, { firstDate, lastDate }: OccurrenceSpan): number {
  const dayCount = firstDate.daysUntil(lastDate) + 1
  const remainingDays = dayCount % DAYS_IN_WEEK
  const fullWeeks = (dayCount - remainingDays) / DAYS_IN_WEEK
  const remainingDates = Array.from({ length: remainingDays }, (_, index) => firstDate.addDays(index)).filter(date => series.includes(date))

  return fullWeeks * datesPerWeek + remainingDates.length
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
