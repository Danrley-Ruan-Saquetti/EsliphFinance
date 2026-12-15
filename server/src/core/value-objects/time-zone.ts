import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { ValueObject } from '@core/value-objects/value-object'

export interface TimeZoneProps {
  id: string
}

export class TimeZone extends ValueObject<TimeZoneProps> {
  static readonly IANA_NAME_FORMAT = /^[A-Za-z][A-Za-z0-9_+\-/]*$/

  private readonly calendarFormat: Intl.DateTimeFormat

  private constructor(props: TimeZoneProps, calendarFormat: Intl.DateTimeFormat) {
    super(props)
    this.calendarFormat = calendarFormat
  }

  static create(id: string): TimeZone {
    const calendarFormat = TimeZone.calendarFormatFor(id)

    if (calendarFormat === undefined) {
      throw new InvariantError('O fuso horário deve ser um identificador IANA válido')
    }

    return new TimeZone({ id: calendarFormat.resolvedOptions().timeZone }, calendarFormat)
  }

  static isValid(id: string): boolean {
    return TimeZone.calendarFormatFor(id) !== undefined
  }

  private static calendarFormatFor(id: string): Intl.DateTimeFormat | undefined {
    if (!TimeZone.IANA_NAME_FORMAT.test(id)) {
      return undefined
    }

    try {
      return new Intl.DateTimeFormat('en-US', { timeZone: id, year: 'numeric', month: 'numeric', day: 'numeric' })
    } catch {
      return undefined
    }
  }

  get id(): string {
    return this.props.id
  }

  localDateAt(instant: Date): LocalDate {
    const parts = this.calendarFormat.formatToParts(instant)
    const partValue = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === type)?.value)

    return LocalDate.create({ year: partValue('year'), month: partValue('month'), day: partValue('day') })
  }

  toString(): string {
    return this.id
  }
}
