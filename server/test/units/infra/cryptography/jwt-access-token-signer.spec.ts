import { JwtService } from '@nestjs/jwt'
import { beforeEach, describe, expect, it } from 'vitest'

import { JwtAccessTokenSigner } from '@infra/cryptography/jwt-access-token-signer'

const SECRET = 'esliph-finance-test-secret-key-with-32-chars'

let jwtService: JwtService
let sut: JwtAccessTokenSigner

describe('JwtAccessTokenSigner', () => {
  beforeEach(() => {
    jwtService = new JwtService({ secret: SECRET, signOptions: { algorithm: 'HS256' } })
    sut = new JwtAccessTokenSigner(jwtService)
  })

  it('deve assinar um JWT com o usuário no sub e o vencimento informado (RNF-0005, RN-0005)', async () => {
    const token = await sut.sign({ userId: 'user-1', issuedAt: new Date('2026-12-15T12:00:00Z'), expiresAt: new Date('2026-12-15T12:15:00Z') })

    const payload = jwtService.decode<{ sub: string; iat: number; exp: number }>(token)

    expect(payload).toEqual({ sub: 'user-1', iat: 1797336000, exp: 1797336900 })
  })

  it('deve gerar um token recusado depois do vencimento (RN-0005)', async () => {
    const token = await sut.sign({ userId: 'user-1', issuedAt: new Date('2026-12-15T12:00:00Z'), expiresAt: new Date('2026-12-15T12:15:00Z') })

    const verification = jwtService.verifyAsync(token, { clockTimestamp: 1797336900 })

    await expect(verification).rejects.toThrow('jwt expired')
  })
})
