import { z } from 'zod'

export const listSelectionQuerySchema = z.object({
  selectable: z
    .enum(['true', 'false'], 'O filtro de seleção deve ser "true" ou "false"')
    .default('false')
    .transform(value => value === 'true'),
})

export type ListSelectionQuery = z.infer<typeof listSelectionQuerySchema>
