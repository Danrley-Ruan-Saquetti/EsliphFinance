import { beforeEach, describe, expect, it } from 'vitest'

import { InvalidRefreshTokenError } from '@domain/user/application/use-cases/errors/invalid-refresh-token-error'
import { RefreshSessionUseCase } from '@domain/user/application/use-cases/refresh-session'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { RefreshSessionController } from '@infra/http/controllers/refresh-session.controller'
import { makeRefreshToken } from '@tests/factories/make-refresh-token'
import { makeTokenPairIssuer } from '@tests/factories/make-token-pair-issuer'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

let usersRepository: InMemoryUsersRepository
let refreshTokensRepository: InMemoryRefreshTokensRepository
let sut: RefreshSessionController

describe('RefreshSessionController', () => {
  beforeEach(() => {
    const clock = new FakeClock(new Date('2026-12-15T12:00:00Z'))

    usersRepository = new InMemoryUsersRepository()
    refreshTokensRepository = new InMemoryRefreshTokensRepository()
    sut = new RefreshSessionController(
      new RefreshSessionUseCase(
        refreshTokensRepository,
        usersRepository,
        new FakeRefreshTokenGenerator(),
        makeTokenPairIssuer(refreshTokensRepository, clock),
        clock,
      ),
    )
  })

  it('deve responder o novo par de tokens (RN-0006)', async () => {
    const user = makeUser()

    await usersRepository.create(user)
    await refreshTokensRepository.create(makeRefreshToken({ userId: user.id, tokenHash: 'sessao-hashed' }))

    const response = await sut.handle({ refreshToken: 'sessao' })

    expect(response).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
  })

  it('deve lançar o erro do caso de uso quando o token é inválido', async () => {
    await expect(sut.handle({ refreshToken: 'desconhecido' })).rejects.toBeInstanceOf(InvalidRefreshTokenError)
  })
})
