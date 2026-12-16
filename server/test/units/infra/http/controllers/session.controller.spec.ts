import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { EndSessionUseCase } from '@domain/user/application/use-cases/end-session'
import { InvalidCredentialsError } from '@domain/user/application/use-cases/errors/invalid-credentials-error'
import { InvalidRefreshTokenError } from '@domain/user/application/use-cases/errors/invalid-refresh-token-error'
import { RefreshSessionUseCase } from '@domain/user/application/use-cases/refresh-session'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { SessionController } from '@infra/http/controllers/session.controller'
import { makeRefreshToken } from '@tests/factories/make-refresh-token'
import { makeTokenPairIssuer } from '@tests/factories/make-token-pair-issuer'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { FakeHasher } from '@tests/fakes/fake-hasher'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

let usersRepository: InMemoryUsersRepository
let refreshTokensRepository: InMemoryRefreshTokensRepository
let sut: SessionController

describe('SessionController', () => {
  beforeEach(() => {
    const clock = new FakeClock(new Date('2026-12-15T12:00:00Z'))
    const refreshTokenGenerator = new FakeRefreshTokenGenerator()

    usersRepository = new InMemoryUsersRepository()
    refreshTokensRepository = new InMemoryRefreshTokensRepository()

    const tokenPairIssuer = makeTokenPairIssuer(refreshTokensRepository, clock)

    sut = new SessionController(
      new AuthenticateUserUseCase(usersRepository, new FakeHasher(), tokenPairIssuer),
      new RefreshSessionUseCase(refreshTokensRepository, usersRepository, refreshTokenGenerator, tokenPairIssuer, clock),
      new EndSessionUseCase(refreshTokensRepository, refreshTokenGenerator),
    )
  })

  describe('authenticate', () => {
    beforeEach(async () => {
      await usersRepository.create(makeUser({ email: 'ana@example.com', passwordHash: await new FakeHasher().hash('12345678') }))
    })

    it('deve responder o par de tokens (RN-0004)', async () => {
      const response = await sut.authenticate({ email: 'ana@example.com', password: '12345678' })

      expect(response).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
    })

    it('deve lançar o erro do caso de uso quando as credenciais são inválidas', async () => {
      await expect(sut.authenticate({ email: 'ana@example.com', password: 'senha-errada' })).rejects.toBeInstanceOf(InvalidCredentialsError)
    })
  })

  describe('refresh', () => {
    it('deve responder o novo par de tokens (RN-0006)', async () => {
      const user = makeUser()

      await usersRepository.create(user)
      await refreshTokensRepository.create(makeRefreshToken({ userId: user.id, tokenHash: 'sessao-hashed' }))

      const response = await sut.refresh({ refreshToken: 'sessao' })

      expect(response).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
    })

    it('deve lançar o erro do caso de uso quando o token é inválido', async () => {
      await expect(sut.refresh({ refreshToken: 'desconhecido' })).rejects.toBeInstanceOf(InvalidRefreshTokenError)
    })
  })

  describe('end', () => {
    beforeEach(async () => {
      await refreshTokensRepository.create(makeRefreshToken({ userId: new UniqueEntityID('user-1'), tokenHash: 'sessao-hashed' }))
    })

    it('deve encerrar a sessão do usuário do token de acesso (RN-0008)', async () => {
      await sut.end({ refreshToken: 'sessao' }, { id: 'user-1' })

      expect(refreshTokensRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando o token é de outro usuário (RN-0011)', async () => {
      await expect(sut.end({ refreshToken: 'sessao' }, { id: 'user-2' })).rejects.toBeInstanceOf(InvalidRefreshTokenError)
    })
  })
})
