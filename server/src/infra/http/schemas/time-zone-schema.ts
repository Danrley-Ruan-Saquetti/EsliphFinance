import { z } from 'zod'

import { TimeZone } from '@core/value-objects/time-zone'

const INVALID_TIME_ZONE_MESSAGE = 'O fuso horário deve ser um identificador IANA válido'

export const timeZoneSchema = z
  .string(INVALID_TIME_ZONE_MESSAGE)
  .refine(TimeZone.isValid, INVALID_TIME_ZONE_MESSAGE)
  .transform(id => TimeZone.create(id))
