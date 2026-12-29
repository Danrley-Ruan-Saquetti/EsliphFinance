import { describe, expect, it } from 'vitest'

import { listSelectionQuerySchema } from '@infra/http/schemas/list-selection-query-schema'

describe('listSelectionQuerySchema', () => {
  it('deve converter o texto da query em booleano', () => {
    const selectable = listSelectionQuerySchema.parse({ selectable: 'true' })
    const everything = listSelectionQuerySchema.parse({ selectable: 'false' })

    expect(selectable).toEqual({ selectable: true })
    expect(everything).toEqual({ selectable: false })
  })

  it('deve pedir a listagem completa quando o filtro é omitido', () => {
    const query = listSelectionQuerySchema.parse({})

    expect(query).toEqual({ selectable: false })
  })

  it.each(['', '1', 'TRUE', ['true', 'false']])('deve recusar o filtro diferente de "true" e "false": %j', selectable => {
    const result = listSelectionQuerySchema.safeParse({ selectable })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('O filtro de seleção deve ser "true" ou "false"')
    }
  })
})
