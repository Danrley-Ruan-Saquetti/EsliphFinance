import { beforeEach, describe, expect, it } from 'vitest'

import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { InvalidCredentialsError } from '@domain/user/application/use-cases/errors/invalid-credentials-error'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { AuthenticateUserController } from '@infra/http/controllers/authenticate-user.controller'
import { makeUser } from '@tests/factories/make-user'
import { FakeAccessTokenSigner } from '@tests/fakes/fake-access-token-signer'
import { FakeClock } from '@tests/fakes/fake-clock'
import { FakeHasher } from '@tests/fakes/fake-hasher'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

let usersRepository: InMemoryUsersRepository
let sut: AuthenticateUserController

describe('AuthenticateUserController', () => {
  beforeEach(async () => {
    usersRepository = new InMemoryUsersRepository()
    sut = new AuthenticateUserController(
      new AuthenticateUserUseCase(
        usersRepository,
        new InMemoryRefreshTokensRepository(),
        new FakeHasher(),
        new FakeAccessTokenSigner(),
        new FakeRefreshTokenGenerator(),
        new FakeClock(new Date('2026-12-15T12:00:00Z')),
        { accessTokenSeconds: 900, refreshTokenSeconds: 2592000 },
      ),
    )

    await usersRepository.create(makeUser({ email: 'ana@example.com', passwordHash: await new FakeHasher().hash('12345678') }))
  })

  it('deve responder o par de tokens (RN-0004)', async () => {
    const response = await sut.handle({ email: 'ana@example.com', password: '12345678' })

    expect(response).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
  })

  it('deve lançar o erro do caso de uso quando as credenciais são inválidas', async () => {
    await expect(sut.handle({ email: 'ana@example.com', password: 'senha-errada' })).rejects.toBeInstanceOf(InvalidCredentialsError)
  })
})
