import { z } from 'zod'

import { LocalDate } from '@core/value-objects/local-date'

const INVALID_LOCAL_DATE_MESSAGE = 'A data deve existir no calendário e estar no formato AAAA-MM-DD, sem horário'

export const localDateSchema = z
  .string(INVALID_LOCAL_DATE_MESSAGE)
  .refine(LocalDate.isValid, { error: INVALID_LOCAL_DATE_MESSAGE, abort: true })
  .transform(text => LocalDate.parse(text))
