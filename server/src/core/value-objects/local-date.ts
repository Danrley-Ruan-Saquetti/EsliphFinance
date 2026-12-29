import { InvariantError } from '@core/errors/invariant-error'
import { ValueObject } from '@core/value-objects/value-object'

export interface LocalDateProps {
  year: number
  month: number
  day: number
}

export class LocalDate extends ValueObject<LocalDateProps> {
  static readonly ISO_FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/
  static readonly MIN_YEAR = 1
  static readonly MAX_YEAR = 9999
  static readonly MONTHS_IN_YEAR = 12
  private static readonly MILLISECONDS_IN_DAY = 86_400_000
  private static readonly SUNDAY = 0
  private static readonly SATURDAY = 6

  static parse(text: string): LocalDate {
    const props = LocalDate.propsFromText(text)

    if (props === undefined) {
      throw new InvariantError('A data deve existir no calendário e estar no formato AAAA-MM-DD, sem horário')
    }

    return new LocalDate(props)
  }

  static isValid(text: string): boolean {
    return LocalDate.propsFromText(text) !== undefined
  }

  static create(props: LocalDateProps): LocalDate {
    if (!LocalDate.isCalendarDate(props)) {
      throw new InvariantError('A data deve existir no calendário')
    }

    return new LocalDate({ year: props.year, month: props.month, day: props.day })
  }

  private static propsFromText(text: string): LocalDateProps | undefined {
    const match = LocalDate.ISO_FORMAT.exec(text)

    if (match === null) {
      return undefined
    }

    const props = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) }

    return LocalDate.isCalendarDate(props) ? props : undefined
  }

  private static isCalendarDate({ year, month, day }: LocalDateProps): boolean {
    if (!Number.isInteger(year) || year < LocalDate.MIN_YEAR || year > LocalDate.MAX_YEAR) {
      return false
    }
    if (!Number.isInteger(month) || month < 1 || month > LocalDate.MONTHS_IN_YEAR) {
      return false
    }

    return Number.isInteger(day) && day >= 1 && day <= LocalDate.daysInMonth(year, month)
  }

  private static daysInMonth(year: number, month: number): number {
    return LocalDate.toUtcDate(year, month + 1, 0).getUTCDate()
  }

  private static toUtcDate(year: number, month: number, day: number): Date {
    const date = new Date(0)

    date.setUTCFullYear(year, month - 1, day)

    return date
  }

  get year(): number {
    return this.props.year
  }

  get month(): number {
    return this.props.month
  }

  get day(): number {
    return this.props.day
  }

  addDays(days: number): LocalDate {
    if (!Number.isInteger(days)) {
      throw new InvariantError('A quantidade de dias deve ser um número inteiro')
    }

    const date = LocalDate.toUtcDate(this.year, this.month, this.day + days)

    return LocalDate.create({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() })
  }

  addMonths(months: number): LocalDate {
    if (!Number.isInteger(months)) {
      throw new InvariantError('A quantidade de meses deve ser um número inteiro')
    }

    const monthIndex = this.year * LocalDate.MONTHS_IN_YEAR + this.month - 1 + months
    const year = Math.floor(monthIndex / LocalDate.MONTHS_IN_YEAR)
    const month = monthIndex - year * LocalDate.MONTHS_IN_YEAR + 1

    return LocalDate.create({ year, month, day: Math.min(this.day, LocalDate.daysInMonth(year, month)) })
  }

  startOfMonth(): LocalDate {
    return LocalDate.create({ year: this.year, month: this.month, day: 1 })
  }

  endOfMonth(): LocalDate {
    return LocalDate.create({ year: this.year, month: this.month, day: LocalDate.daysInMonth(this.year, this.month) })
  }

  daysUntil(other: LocalDate): number {
    return (other.toUtcTime() - this.toUtcTime()) / LocalDate.MILLISECONDS_IN_DAY
  }

  calendarMonthsUntil(other: LocalDate): number {
    return (other.year - this.year) * LocalDate.MONTHS_IN_YEAR + other.month - this.month
  }

  isWeekend(): boolean {
    const weekday = LocalDate.toUtcDate(this.year, this.month, this.day).getUTCDay()

    return weekday === LocalDate.SATURDAY || weekday === LocalDate.SUNDAY
  }

  isBefore(other: LocalDate): boolean {
    return this.ordinal() < other.ordinal()
  }

  isAfter(other: LocalDate): boolean {
    return this.ordinal() > other.ordinal()
  }

  toString(): string {
    const year = this.year.toString().padStart(4, '0')
    const month = this.month.toString().padStart(2, '0')
    const day = this.day.toString().padStart(2, '0')

    return `${year}-${month}-${day}`
  }

  private toUtcTime(): number {
    return LocalDate.toUtcDate(this.year, this.month, this.day).getTime()
  }

  private ordinal(): number {
    return this.year * 10_000 + this.month * 100 + this.day
  }
}
