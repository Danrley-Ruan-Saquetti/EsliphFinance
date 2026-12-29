import { z } from 'zod'

export const riskyActionBodySchema = z
  .object({
    confirmed: z.boolean('A confirmação deve ser verdadeiro ou falso').default(false),
  })
  .prefault({})

export type RiskyActionBody = z.infer<typeof riskyActionBodySchema>
