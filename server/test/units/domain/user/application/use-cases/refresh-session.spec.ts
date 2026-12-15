import { beforeEach, describe, expect, it } from 'vitest'

import { InvalidRefreshTokenError } from '@domain/user/application/use-cases/errors/invalid-refresh-token-error'
import { RefreshSessionUseCase } from '@domain/user/application/use-cases/refresh-session'
import { User } from '@domain/user/enterprise/entities/user'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeRefreshToken } from '@tests/factories/make-refresh-token'
import { makeTokenPairIssuer } from '@tests/factories/make-token-pair-issuer'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

const NOW = new Date('2026-12-15T12:00:00Z')
const EXPIRES_AT = new Date('2027-01-14T12:00:00Z')

let usersRepository: InMemoryUsersRepository
let refreshTokensRepository: InMemoryRefreshTokensRepository
let clock: FakeClock
let user: User
let sut: RefreshSessionUseCase

describe('Renovar sessão', () => {
  beforeEach(async () => {
    usersRepository = new InMemoryUsersRepository()
    refreshTokensRepository = new InMemoryRefreshTokensRepository()
    clock = new FakeClock(NOW)
    sut = new RefreshSessionUseCase(
      refreshTokensRepository,
      usersRepository,
      new FakeRefreshTokenGenerator(),
      makeTokenPairIssuer(refreshTokensRepository, clock),
      clock,
    )

    user = makeUser()
    await usersRepository.create(user)
    await refreshTokensRepository.create(makeRefreshToken({ userId: user.id, tokenHash: 'sessao-antiga-hashed', expiresAt: EXPIRES_AT }))
  })

  it('deve emitir um novo par sem pedir credenciais com um token de renovação válido (RN-0006)', async () => {
    const result = await sut.execute({ refreshToken: 'sessao-antiga' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
    }
  })

  it('deve invalidar o token usado e guardar o novo token de renovação (RN-0007)', async () => {
    await sut.execute({ refreshToken: 'sessao-antiga' })

    expect(refreshTokensRepository.items).toHaveLength(1)
    expect(refreshTokensRepository.items[0].tokenHash).toBe('refresh-token-1-hashed')
    expect(refreshTokensRepository.items[0].userId.equals(user.id)).toBe(true)
  })

  it('deve recusar com InvalidRefreshTokenError quando o mesmo token é usado pela segunda vez (RN-0007)', async () => {
    await sut.execute({ refreshToken: 'sessao-antiga' })

    const result = await sut.execute({ refreshToken: 'sessao-antiga' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidRefreshTokenError)
    }
  })

  it('deve recusar com InvalidRefreshTokenError quando o token não existe', async () => {
    const result = await sut.execute({ refreshToken: 'desconhecido' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidRefreshTokenError)
    }
  })

  it('deve recusar com InvalidRefreshTokenError quando o token venceu (RN-0006)', async () => {
    clock.setNow(EXPIRES_AT)

    const result = await sut.execute({ refreshToken: 'sessao-antiga' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidRefreshTokenError)
    }
    expect(refreshTokensRepository.items).toHaveLength(0)
  })

  it('deve recusar com InvalidRefreshTokenError quando o usuário foi excluído (RN-0013)', async () => {
    const deletedUser = makeUser({ email: 'excluida@example.com', deletedAt: new Date('2026-12-01T00:00:00Z') })

    await usersRepository.create(deletedUser)
    await refreshTokensRepository.create(makeRefreshToken({ userId: deletedUser.id, tokenHash: 'sessao-excluida-hashed', expiresAt: EXPIRES_AT }))

    const result = await sut.execute({ refreshToken: 'sessao-excluida' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidRefreshTokenError)
    }
  })
})
