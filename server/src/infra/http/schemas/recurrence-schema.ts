import { z } from 'zod'

import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'

export const MAX_INSTALLMENTS_PER_REQUEST = 480

const FREQUENCIES = Object.values(RecurrenceFrequency).join(', ')

const installmentsSchema = z.object({
  type: z.literal(RecurrenceType.Installments),
  installmentCount: z
    .int('A quantidade de parcelas deve ser um número inteiro')
    .min(Recurrence.MIN_INSTALLMENTS, `A quantidade de parcelas deve ser no mínimo ${Recurrence.MIN_INSTALLMENTS}`)
    .max(MAX_INSTALLMENTS_PER_REQUEST, `A quantidade de parcelas deve ser no máximo ${MAX_INSTALLMENTS_PER_REQUEST}`),
})

const standardSchema = z.object({
  type: z.literal(RecurrenceType.Standard),
  frequency: z.enum(RecurrenceFrequency, `A frequência da repetição deve ser uma destas: ${FREQUENCIES}`),
  endDate: localDateSchema.optional(),
})

export const recurrenceSchema = z.discriminatedUnion('type', [installmentsSchema, standardSchema], {
  error: issue =>
    issue.code === 'invalid_union' ? 'O tipo da repetição deve ser "standard" ou "installments"' : 'A repetição deve informar o tipo e os dados dele',
})
