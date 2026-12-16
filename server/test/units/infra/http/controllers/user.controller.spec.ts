import { beforeEach, describe, expect, it } from 'vitest'

import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { EmailAlreadyInUseError } from '@domain/user/application/use-cases/errors/email-already-in-use-error'
import { GetProfileUseCase } from '@domain/user/application/use-cases/get-profile'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { UpdateProfileUseCase } from '@domain/user/application/use-cases/update-profile'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { UserController } from '@infra/http/controllers/user.controller'
import { makeUser } from '@tests/factories/make-user'
import { FakeHasher } from '@tests/fakes/fake-hasher'

let usersRepository: InMemoryUsersRepository
let sut: UserController

describe('UserController', () => {
  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository()
    sut = new UserController(
      new RegisterUserUseCase(usersRepository, new FakeHasher()),
      new GetProfileUseCase(usersRepository),
      new UpdateProfileUseCase(usersRepository),
    )
  })

  describe('register', () => {
    it('deve responder o usuário cadastrado sem a senha (RNF-0006)', async () => {
      const response = await sut.register({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

      expect(response.user.email).toBe('ana@example.com')
      expect(JSON.stringify(response)).not.toContain('12345678')
    })

    it('deve lançar o erro do caso de uso quando o e-mail já está em uso (RN-0002)', async () => {
      await usersRepository.create(makeUser({ email: 'ana@example.com' }))

      await expect(sut.register({ name: 'Ana', email: 'ana@example.com', password: '12345678' })).rejects.toBeInstanceOf(EmailAlreadyInUseError)
    })
  })

  describe('getMe', () => {
    it('deve responder o perfil sem a senha nem o hash (RNF-0006)', async () => {
      const user = makeUser({ passwordHash: 'hash-secreto' })

      await usersRepository.create(user)

      const response = await sut.getMe({ id: user.id.toString() })

      expect(response.user.id).toBe(user.id.toString())
      expect(JSON.stringify(response)).not.toContain('hash-secreto')
    })

    it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
      await expect(sut.getMe({ id: 'desconhecido' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('updateMe', () => {
    it('deve responder o perfil atualizado do usuário do token (RN-0011)', async () => {
      const user = makeUser()

      await usersRepository.create(user)

      const response = await sut.updateMe({ name: 'Ana Souza' }, { id: user.id.toString() })

      expect(response.user.name).toBe('Ana Souza')
    })

    it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
      await expect(sut.updateMe({ name: 'Ana' }, { id: 'desconhecido' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
