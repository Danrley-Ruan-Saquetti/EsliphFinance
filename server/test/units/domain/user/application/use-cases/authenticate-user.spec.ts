import { beforeEach, describe, expect, it } from 'vitest'

import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { InvalidCredentialsError } from '@domain/user/application/use-cases/errors/invalid-credentials-error'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeUser } from '@tests/factories/make-user'
import { FakeAccessTokenSigner } from '@tests/fakes/fake-access-token-signer'
import { FakeClock } from '@tests/fakes/fake-clock'
import { FakeHasher } from '@tests/fakes/fake-hasher'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

const NOW = new Date('2026-12-15T12:00:00Z')
const ACCESS_TOKEN_SECONDS = 900
const REFRESH_TOKEN_SECONDS = 2592000

let usersRepository: InMemoryUsersRepository
let refreshTokensRepository: InMemoryRefreshTokensRepository
let accessTokenSigner: FakeAccessTokenSigner
let sut: AuthenticateUserUseCase

describe('Autenticar usuário', () => {
  beforeEach(async () => {
    usersRepository = new InMemoryUsersRepository()
    refreshTokensRepository = new InMemoryRefreshTokensRepository()
    accessTokenSigner = new FakeAccessTokenSigner()
    sut = new AuthenticateUserUseCase(
      usersRepository,
      refreshTokensRepository,
      new FakeHasher(),
      accessTokenSigner,
      new FakeRefreshTokenGenerator(),
      new FakeClock(NOW),
      { accessTokenSeconds: ACCESS_TOKEN_SECONDS, refreshTokenSeconds: REFRESH_TOKEN_SECONDS },
    )

    await usersRepository.create(makeUser({ email: 'ana@example.com', passwordHash: await new FakeHasher().hash('12345678') }))
  })

  it('deve emitir o token de acesso e o token de renovação com e-mail e senha corretos (RN-0004)', async () => {
    const result = await sut.execute({ email: 'ana@example.com', password: '12345678' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value).toEqual({ accessToken: 'access-token-1', refreshToken: 'refresh-token-1' })
    }
  })

  it('deve assinar o token de acesso para o usuário com o prazo curto (RN-0005)', async () => {
    await sut.execute({ email: 'ana@example.com', password: '12345678' })

    expect(accessTokenSigner.signed[0]).toEqual({
      userId: usersRepository.items[0].id.toString(),
      issuedAt: NOW,
      expiresAt: new Date('2026-12-15T12:15:00Z'),
    })
  })

  it('deve guardar só o hash do token de renovação, com prazo maior que o do token de acesso (RN-0006)', async () => {
    await sut.execute({ email: 'ana@example.com', password: '12345678' })

    expect(refreshTokensRepository.items).toHaveLength(1)
    expect(refreshTokensRepository.items[0].tokenHash).toBe('refresh-token-1-hashed')
    expect(refreshTokensRepository.items[0].userId.equals(usersRepository.items[0].id)).toBe(true)
    expect(refreshTokensRepository.items[0].expiresAt).toEqual(new Date('2027-01-14T12:00:00Z'))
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
