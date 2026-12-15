import { Module } from '@nestjs/common'

import { Clock } from '@core/clock'
import { SystemClock } from '@infra/clock/system-clock'

@Module({
  providers: [{ provide: Clock, useClass: SystemClock }],
  exports: [Clock],
})
export class ClockModule {}
