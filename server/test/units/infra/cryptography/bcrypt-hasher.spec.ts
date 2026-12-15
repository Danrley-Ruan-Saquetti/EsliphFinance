import { beforeEach, describe, expect, it } from 'vitest'

import { BcryptHasher } from '@infra/cryptography/bcrypt-hasher'

let sut: BcryptHasher

describe('BcryptHasher', () => {
  beforeEach(() => {
    sut = new BcryptHasher()
  })

  it('deve gerar um hash que não contém a senha e que verifica a senha original (RNF-0006)', async () => {
    const hash = await sut.hash('senha-forte')

    expect(hash).not.toContain('senha-forte')
    expect(await sut.compare('senha-forte', hash)).toBe(true)
  })

  it('deve recusar uma senha diferente da original (RNF-0006)', async () => {
    const hash = await sut.hash('senha-forte')

    const matches = await sut.compare('senha-errada', hash)

    expect(matches).toBe(false)
  })
})
