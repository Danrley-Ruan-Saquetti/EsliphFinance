import { beforeEach, describe, expect, it } from 'vitest'

import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { InvalidCredentialsError } from '@domain/user/application/use-cases/errors/invalid-credentials-error'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeTokenPairIssuer } from '@tests/factories/make-token-pair-issuer'
import { makeUser } from '@tests/factories/make-user'
import { FakeHasher } from '@tests/fakes/fake-hasher'

let usersRepository: InMemoryUsersRepository
let refreshTokensRepository: InMemoryRefreshTokensRepository
let sut: AuthenticateUserUseCase

describe('Autenticar usuário', () => {
  beforeEach(async () => {
    usersRepository = new InMemoryUsersRepository()
    refreshTokensRepository = new InMemoryRefreshTokensRepository()
    sut = new AuthenticateUserUseCase(usersRepository, new FakeHasher(), makeTokenPairIssuer(refreshTokensRepository))

    await usersRepository.create(makeUser({ email: 'ana@example.com', passwordHash: await new FakeHasher().hash('12345678') }))
  })

  it('deve emitir o par de tokens do usuário com e-mail e senha corretos (RN-0004)', async () => {
    const result = await sut.execute({ email: 'ana@example.com', password: '12345678' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
    }
    expect(refreshTokensRepository.items[0].userId.equals(usersRepository.items[0].id)).toBe(true)
  })

  it('deve autenticar com o e-mail em outra combinação de maiúsculas (RN-0177)', async () => {
    const result = await sut.execute({ email: 'Ana@Example.com', password: '12345678' })

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar com InvalidCredentialsError quando o e-mail não existe', async () => {
    const result = await sut.execute({ email: 'bia@example.com', password: '12345678' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidCredentialsError)
    }
  })

  it('deve recusar com InvalidCredentialsError quando a senha está errada', async () => {
    const result = await sut.execute({ email: 'ana@example.com', password: 'senha-errada' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidCredentialsError)
    }
    expect(refreshTokensRepository.items).toHaveLength(0)
  })

  it('deve recusar com InvalidCredentialsError quando o usuário foi excluído (RN-0013)', async () => {
    await usersRepository.create(
      makeUser({ email: 'excluida@example.com', passwordHash: await new FakeHasher().hash('12345678'), deletedAt: new Date('2026-12-01T00:00:00Z') }),
    )

    const result = await sut.execute({ email: 'excluida@example.com', password: '12345678' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidCredentialsError)
    }
    expect(refreshTokensRepository.items).toHaveLength(0)
  })
})
