import { LocalDate } from '@core/value-objects/local-date'

const YEAR_AND_MONTH_LENGTH = 'AAAA-MM'.length

export class MonthPresenter {
  static toHTTP(month: LocalDate): string {
    return month.toString().slice(0, YEAR_AND_MONTH_LENGTH)
  }
}
