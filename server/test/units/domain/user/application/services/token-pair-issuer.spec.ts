import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { TokenPairIssuer } from '@domain/user/application/services/token-pair-issuer'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { FakeAccessTokenSigner } from '@tests/fakes/fake-access-token-signer'
import { FakeClock } from '@tests/fakes/fake-clock'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

const NOW = new Date('2026-12-15T12:00:00Z')
const USER_ID = new UniqueEntityID('user-1')

let refreshTokensRepository: InMemoryRefreshTokensRepository
let accessTokenSigner: FakeAccessTokenSigner
let sut: TokenPairIssuer

describe('TokenPairIssuer', () => {
  beforeEach(() => {
    refreshTokensRepository = new InMemoryRefreshTokensRepository()
    accessTokenSigner = new FakeAccessTokenSigner()
    sut = new TokenPairIssuer(refreshTokensRepository, accessTokenSigner, new FakeRefreshTokenGenerator(), new FakeClock(NOW), {
      accessTokenSeconds: 900,
      refreshTokenSeconds: 2592000,
    })
  })

  it('deve devolver o token de acesso e o token de renovação (RN-0004)', async () => {
    const pair = await sut.issueFor(USER_ID)

    expect(pair).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
  })

  it('deve assinar o token de acesso para o usuário com o prazo curto (RN-0005)', async () => {
    await sut.issueFor(USER_ID)

    expect(accessTokenSigner.signed[0]).toEqual({ userId: 'user-1', issuedAt: NOW, expiresAt: new Date('2026-12-15T12:15:00Z') })
  })

  it('deve guardar só o hash do token de renovação, com prazo maior que o do token de acesso (RN-0006)', async () => {
    await sut.issueFor(USER_ID)

    expect(refreshTokensRepository.items).toHaveLength(1)
    expect(refreshTokensRepository.items[0].tokenHash).toBe('refresh-token-1-hashed')
    expect(refreshTokensRepository.items[0].userId.equals(USER_ID)).toBe(true)
    expect(refreshTokensRepository.items[0].expiresAt).toEqual(new Date('2027-01-14T12:00:00Z'))
  })
})
