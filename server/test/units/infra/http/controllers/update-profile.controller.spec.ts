import { beforeEach, describe, expect, it } from 'vitest'

import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UpdateProfileUseCase } from '@domain/user/application/use-cases/update-profile'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { UpdateProfileController } from '@infra/http/controllers/update-profile.controller'
import { makeUser } from '@tests/factories/make-user'

let usersRepository: InMemoryUsersRepository
let sut: UpdateProfileController

describe('UpdateProfileController', () => {
  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository()
    sut = new UpdateProfileController(new UpdateProfileUseCase(usersRepository))
  })

  it('deve responder o perfil atualizado do usuário do token (RN-0011)', async () => {
    const user = makeUser()

    await usersRepository.create(user)

    const response = await sut.handle({ name: 'Ana Souza' }, { id: user.id.toString() })

    expect(response.user.name).toBe('Ana Souza')
  })

  it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
    await expect(sut.handle({ name: 'Ana' }, { id: 'desconhecido' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
