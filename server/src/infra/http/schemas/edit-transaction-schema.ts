import { z } from 'zod'

import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'
import { tagIdsSchema } from '@infra/http/schemas/tag-ids-schema'
import { transactionTypeSchema } from '@infra/http/schemas/transaction-type-schema'

const SCOPES = Object.values(RecurrenceEditScope).join(', ')

export const editTransactionBodySchema = z.object({
  accountId: z.uuid('A conta deve ser um identificador válido').optional(),
  destinationAccountId: z.uuid('A conta de destino deve ser um identificador válido').optional(),
  categoryId: z.uuid('A categoria deve ser um identificador válido').optional(),
  debitCardId: z.uuid('O cartão de débito deve ser um identificador válido').nullable().optional(),
  type: transactionTypeSchema.optional(),
  amount: moneySchema.optional(),
  description: z.string().trim().min(1, 'A descrição não pode ser vazia').nullable().optional(),
  date: localDateSchema.optional(),
  tagIds: tagIdsSchema.optional(),
  scope: z.enum(RecurrenceEditScope, `O escopo da edição deve ser um destes: ${SCOPES}`).optional(),
})

export type EditTransactionBody = z.infer<typeof editTransactionBodySchema>
