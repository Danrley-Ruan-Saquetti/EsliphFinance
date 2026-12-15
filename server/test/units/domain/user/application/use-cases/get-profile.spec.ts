import { beforeEach, describe, expect, it } from 'vitest'

import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetProfileUseCase } from '@domain/user/application/use-cases/get-profile'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeUser } from '@tests/factories/make-user'

let usersRepository: InMemoryUsersRepository
let sut: GetProfileUseCase

describe('Consultar perfil', () => {
  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository()
    sut = new GetProfileUseCase(usersRepository)
  })

  it('deve devolver o próprio usuário (RN-0011)', async () => {
    const user = makeUser()

    await usersRepository.create(user)
    await usersRepository.create(makeUser({ email: 'bia@example.com' }))

    const result = await sut.execute({ userId: user.id.toString() })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.user.equals(user)).toBe(true)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ userId: 'desconhecido' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    const user = makeUser({ deletedAt: new Date('2026-12-01T00:00:00Z') })

    await usersRepository.create(user)

    const result = await sut.execute({ userId: user.id.toString() })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
