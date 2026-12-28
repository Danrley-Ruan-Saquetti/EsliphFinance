import { z } from 'zod'

import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'

export const MAX_INSTALLMENTS_PER_REQUEST = 480

export const recurrenceSchema = z.object(
  {
    type: z.literal(RecurrenceType.Installments, 'O tipo da repetição deve ser "installments"'),
    installmentCount: z
      .int('A quantidade de parcelas deve ser um número inteiro')
      .min(Recurrence.MIN_INSTALLMENTS, `A quantidade de parcelas deve ser no mínimo ${Recurrence.MIN_INSTALLMENTS}`)
      .max(MAX_INSTALLMENTS_PER_REQUEST, `A quantidade de parcelas deve ser no máximo ${MAX_INSTALLMENTS_PER_REQUEST}`),
  },
  'A repetição deve informar o tipo e a quantidade de parcelas',
)
