import { z } from 'zod'

import { LocalDate } from '@core/value-objects/local-date'

const INVALID_MONTH_MESSAGE = 'O mês deve existir no calendário e estar no formato AAAA-MM'

export const monthSchema = z
  .string(INVALID_MONTH_MESSAGE)
  .refine(text => LocalDate.isValid(firstDayOf(text)), { error: INVALID_MONTH_MESSAGE, abort: true })
  .transform(text => LocalDate.parse(firstDayOf(text)))

function firstDayOf(month: string): string {
  return `${month}-01`
}
