import { describe, expect, it } from 'vitest'

import { riskyActionBodySchema } from '@infra/http/schemas/risky-action-body-schema'

describe('riskyActionBodySchema', () => {
  it('deve repassar a confirmação informada (RN-0114)', () => {
    const confirmed = riskyActionBodySchema.parse({ confirmed: true })
    const notConfirmed = riskyActionBodySchema.parse({ confirmed: false })

    expect(confirmed).toEqual({ confirmed: true })
    expect(notConfirmed).toEqual({ confirmed: false })
  })

  it('deve tratar como não confirmada a requisição sem corpo ou sem o campo (RN-0114)', () => {
    const withoutBody = riskyActionBodySchema.parse(undefined)
    const withoutField = riskyActionBodySchema.parse({})

    expect(withoutBody).toEqual({ confirmed: false })
    expect(withoutField).toEqual({ confirmed: false })
  })

  it.each(['true', 1, null])('deve recusar a confirmação que não é booleana: %j (RN-0114)', confirmed => {
    const result = riskyActionBodySchema.safeParse({ confirmed })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('A confirmação deve ser verdadeiro ou falso')
    }
  })
})
