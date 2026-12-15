import { beforeEach, describe, expect, it } from 'vitest'

import { CryptoRefreshTokenGenerator } from '@infra/cryptography/crypto-refresh-token-generator'

let sut: CryptoRefreshTokenGenerator

describe('CryptoRefreshTokenGenerator', () => {
  beforeEach(() => {
    sut = new CryptoRefreshTokenGenerator()
  })

  it('deve gerar 32 bytes aleatórios em base64url', () => {
    const token = sut.generate()

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(sut.generate()).not.toBe(token)
  })

  it('deve guardar o SHA-256 do token, e não o token', () => {
    const hash = sut.hash('token')

    expect(hash).toBe('3c469e9d6c5875d37a43f353d4f88e61fcf812c66eee3457465a40b0da4153e0')
  })
})
