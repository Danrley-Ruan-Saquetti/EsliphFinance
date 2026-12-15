import { beforeEach, describe, expect, it } from 'vitest'

import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetProfileUseCase } from '@domain/user/application/use-cases/get-profile'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { GetProfileController } from '@infra/http/controllers/get-profile.controller'
import { makeUser } from '@tests/factories/make-user'

let usersRepository: InMemoryUsersRepository
let sut: GetProfileController

describe('GetProfileController', () => {
  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository()
    sut = new GetProfileController(new GetProfileUseCase(usersRepository))
  })

  it('deve responder o perfil sem a senha nem o hash (RNF-0006)', async () => {
    const user = makeUser({ passwordHash: 'hash-secreto' })

    await usersRepository.create(user)

    const response = await sut.handle({ id: user.id.toString() })

    expect(response.user.id).toBe(user.id.toString())
    expect(JSON.stringify(response)).not.toContain('hash-secreto')
  })

  it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
    await expect(sut.handle({ id: 'desconhecido' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
