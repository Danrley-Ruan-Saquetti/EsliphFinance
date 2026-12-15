import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { EndSessionUseCase } from '@domain/user/application/use-cases/end-session'
import { InvalidRefreshTokenError } from '@domain/user/application/use-cases/errors/invalid-refresh-token-error'
import { InMemoryRefreshTokensRepository } from '@infra/database/in-memory/in-memory-refresh-tokens-repository'
import { EndSessionController } from '@infra/http/controllers/end-session.controller'
import { makeRefreshToken } from '@tests/factories/make-refresh-token'
import { FakeRefreshTokenGenerator } from '@tests/fakes/fake-refresh-token-generator'

let refreshTokensRepository: InMemoryRefreshTokensRepository
let sut: EndSessionController

describe('EndSessionController', () => {
  beforeEach(async () => {
    refreshTokensRepository = new InMemoryRefreshTokensRepository()
    sut = new EndSessionController(new EndSessionUseCase(refreshTokensRepository, new FakeRefreshTokenGenerator()))

    await refreshTokensRepository.create(makeRefreshToken({ userId: new UniqueEntityID('user-1'), tokenHash: 'sessao-hashed' }))
  })

  it('deve encerrar a sessão do usuário do token de acesso (RN-0008)', async () => {
    await sut.handle({ refreshToken: 'sessao' }, { id: 'user-1' })

    expect(refreshTokensRepository.items).toHaveLength(0)
  })

  it('deve lançar o erro do caso de uso quando o token é de outro usuário (RN-0011)', async () => {
    await expect(sut.handle({ refreshToken: 'sessao' }, { id: 'user-2' })).rejects.toBeInstanceOf(InvalidRefreshTokenError)
  })
})
