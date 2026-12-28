import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { ValueObject } from '@core/value-objects/value-object'

export interface InvoicePeriodProps {
  start: LocalDate
  closingDate: LocalDate
}

export class InvoicePeriod extends ValueObject<InvoicePeriodProps> {
  static create(props: InvoicePeriodProps): InvoicePeriod {
    if (props.start.isAfter(props.closingDate)) {
      throw new InvariantError('O início do período da fatura não pode ser posterior à data de fechamento')
    }

    return new InvoicePeriod(props)
  }

  static containing(date: LocalDate, closingDay: number): InvoicePeriod {
    const closingInMonth = InvoicePeriod.dayInMonthOf(date, closingDay)
    const closingDate = date.isAfter(closingInMonth) ? InvoicePeriod.dayInMonthOf(InvoicePeriod.firstDayOf(date).addMonths(1), closingDay) : closingInMonth
    const previousClosingDate = InvoicePeriod.dayInMonthOf(InvoicePeriod.firstDayOf(closingDate).addMonths(-1), closingDay)

    return InvoicePeriod.create({ start: previousClosingDate.addDays(1), closingDate })
  }

  static dayInMonthOf(reference: LocalDate, day: number): LocalDate {
    return LocalDate.create({ year: reference.year, month: reference.month, day: Math.min(day, reference.endOfMonth().day) })
  }

  private static firstDayOf(date: LocalDate): LocalDate {
    return LocalDate.create({ year: date.year, month: date.month, day: 1 })
  }

  get start(): LocalDate {
    return this.props.start
  }

  get closingDate(): LocalDate {
    return this.props.closingDate
  }

  get middleDate(): LocalDate {
    const { start, closingDate } = this.props

    return start.addDays(Math.floor(start.daysUntil(closingDate) / 2))
  }

  contains(date: LocalDate): boolean {
    return !date.isBefore(this.props.start) && !date.isAfter(this.props.closingDate)
  }

  dueDateFor(dueDay: number): LocalDate {
    const dueInClosingMonth = InvoicePeriod.dayInMonthOf(this.props.closingDate, dueDay)

    if (dueInClosingMonth.isAfter(this.props.closingDate)) {
      return dueInClosingMonth
    }

    return InvoicePeriod.dayInMonthOf(InvoicePeriod.firstDayOf(this.props.closingDate).addMonths(1), dueDay)
  }

  clampedBetween(previousClosingDate: LocalDate | null, nextStart: LocalDate | null): InvoicePeriod {
    const start = previousClosingDate !== null && !previousClosingDate.isBefore(this.props.start) ? previousClosingDate.addDays(1) : this.props.start
    const closingDate = nextStart !== null && !nextStart.isAfter(this.props.closingDate) ? nextStart.addDays(-1) : this.props.closingDate

    return InvoicePeriod.create({ start, closingDate })
  }
}
