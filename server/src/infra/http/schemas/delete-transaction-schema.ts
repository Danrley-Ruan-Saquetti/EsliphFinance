import { z } from 'zod'

import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'

const SCOPES = Object.values(RecurrenceEditScope).join(', ')

export const deleteTransactionQuerySchema = z.object({
  scope: z.enum(RecurrenceEditScope, `O escopo da exclusão deve ser um destes: ${SCOPES}`).optional(),
})

export type DeleteTransactionQuery = z.infer<typeof deleteTransactionQuerySchema>
