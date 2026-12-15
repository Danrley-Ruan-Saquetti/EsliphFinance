import { beforeEach, describe, expect, it } from 'vitest'

import { EmailAlreadyInUseError } from '@domain/user/application/use-cases/errors/email-already-in-use-error'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { RegisterUserController } from '@infra/http/controllers/register-user.controller'
import { makeUser } from '@tests/factories/make-user'
import { FakeHasher } from '@tests/fakes/fake-hasher'

let usersRepository: InMemoryUsersRepository
let sut: RegisterUserController

describe('RegisterUserController', () => {
  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository()
    sut = new RegisterUserController(new RegisterUserUseCase(usersRepository, new FakeHasher()))
  })

  it('deve responder o usuário cadastrado sem a senha (RNF-0006)', async () => {
    const response = await sut.handle({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    expect(response.user.email).toBe('ana@example.com')
    expect(JSON.stringify(response)).not.toContain('12345678')
  })

  it('deve lançar o erro do caso de uso quando o e-mail já está em uso (RN-0002)', async () => {
    await usersRepository.create(makeUser({ email: 'ana@example.com' }))

    await expect(sut.handle({ name: 'Ana', email: 'ana@example.com', password: '12345678' })).rejects.toBeInstanceOf(EmailAlreadyInUseError)
  })
})
