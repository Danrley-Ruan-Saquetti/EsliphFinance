import { LocalDate } from '@core/value-objects/local-date'
import { TimeZone } from '@core/value-objects/time-zone'

export abstract class Clock {
  abstract now(): Date

  today(timeZone: TimeZone): LocalDate {
    return timeZone.localDateAt(this.now())
  }
}
