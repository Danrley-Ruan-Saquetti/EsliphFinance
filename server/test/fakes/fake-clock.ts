import { Clock } from '@core/clock'

export class FakeClock extends Clock {
  private instant: Date

  constructor(instant: Date) {
    super()
    this.instant = new Date(instant.getTime())
  }

  now(): Date {
    return new Date(this.instant.getTime())
  }

  setNow(instant: Date): void {
    this.instant = new Date(instant.getTime())
  }
}
