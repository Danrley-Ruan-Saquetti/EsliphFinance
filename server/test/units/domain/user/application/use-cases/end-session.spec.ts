import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { EndSessionUseCase } from '@domain/user/application/use-cases/end-session'
import { InvalidRefreshTokenError } from '@domain/user/application/use-cases/errors/invalid-refresh-token-error'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { makeRefreshToken } from '@tests/factories/make-refresh-token'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

const USER_ID = new UniqueEntityID('user-1')

let refreshTokensRepository: InMemoryRefreshTokensRepository
let sut: EndSessionUseCase

describe('Encerrar sessão', () => {
  beforeEach(async () => {
    refreshTokensRepository = new InMemoryRefreshTokensRepository()
    sut = new EndSessionUseCase(refreshTokensRepository, new FakeRefreshTokenGenerator())

    await refreshTokensRepository.create(makeRefreshToken({ userId: USER_ID, tokenHash: 'celular-hashed' }))
    await refreshTokensRepository.create(makeRefreshToken({ userId: USER_ID, tokenHash: 'notebook-hashed' }))
  })

  it('deve invalidar o token de renovação da sessão encerrada e manter o das outras (RN-0008)', async () => {
    const result = await sut.execute({ refreshToken: 'celular', userId: 'user-1' })

    expect(result.isRight()).toBe(true)
    expect(refreshTokensRepository.items.map(refreshToken => refreshToken.tokenHash)).toEqual(['notebook-hashed'])
  })

  it('deve recusar com InvalidRefreshTokenError quando o token não existe', async () => {
    const result = await sut.execute({ refreshToken: 'desconhecido', userId: 'user-1' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidRefreshTokenError)
    }
  })

  it('deve recusar com InvalidRefreshTokenError e não mexer no token de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ refreshToken: 'celular', userId: 'user-2' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(InvalidRefreshTokenError)
    }
    expect(refreshTokensRepository.items).toHaveLength(2)
  })
})
