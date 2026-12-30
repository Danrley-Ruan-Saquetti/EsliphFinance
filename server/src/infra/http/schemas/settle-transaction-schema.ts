import { z } from 'zod'

import { localDateSchema } from '@infra/http/schemas/local-date-schema'

export const settleTransactionBodySchema = z
  .object({
    date: localDateSchema.optional(),
  })
  .default({})

export type SettleTransactionBody = z.infer<typeof settleTransactionBodySchema>
