import { beforeEach, describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { TimeZone } from '@core/value-objects/time-zone'
import { EmailAlreadyInUseError } from '@domain/user/application/use-cases/errors/email-already-in-use-error'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeUser } from '@tests/factories/make-user'
import { FakeHasher } from '@tests/fakes/fake-hasher'

let usersRepository: InMemoryUsersRepository
let hasher: FakeHasher
let sut: RegisterUserUseCase

describe('Cadastrar usuário', () => {
  beforeEach(() => {
    usersRepository = new InMemoryUsersRepository()
    hasher = new FakeHasher()
    sut = new RegisterUserUseCase(usersRepository, hasher)
  })

  it('deve cadastrar o usuário com nome, e-mail, senha e fuso horário (RN-0001)', async () => {
    const result = await sut.execute({ name: 'Ana', email: 'ana@example.com', password: '12345678', timeZone: TimeZone.create('UTC') })

    expect(result.isRight()).toBe(true)
    expect(usersRepository.items).toHaveLength(1)
    expect(usersRepository.items[0].name).toBe('Ana')
    expect(usersRepository.items[0].email).toBe('ana@example.com')
    expect(usersRepository.items[0].timeZone.id).toBe('UTC')
  })

  it('deve usar o fuso America/Sao_Paulo quando o fuso não é informado (RN-0001)', async () => {
    await sut.execute({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    expect(usersRepository.items[0].timeZone.id).toBe('America/Sao_Paulo')
  })

  it('deve guardar o hash da senha e nunca a senha em claro (RNF-0006)', async () => {
    await sut.execute({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    expect(usersRepository.items[0].passwordHash).not.toBe('12345678')
    expect(await hasher.compare('12345678', usersRepository.items[0].passwordHash)).toBe(true)
  })

  it('deve recusar com EmailAlreadyInUseError quando o e-mail já está cadastrado (RN-0002)', async () => {
    await usersRepository.create(makeUser({ email: 'ana@example.com' }))

    const result = await sut.execute({ name: 'Outra Ana', email: 'ana@example.com', password: '12345678' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(EmailAlreadyInUseError)
    }
    expect(usersRepository.items).toHaveLength(1)
  })

  it('deve recusar com EmailAlreadyInUseError quando o e-mail difere só nas maiúsculas (RN-0002, RN-0177)', async () => {
    await usersRepository.create(makeUser({ email: 'ana@example.com' }))

    const result = await sut.execute({ name: 'Ana', email: 'Ana@Example.com', password: '12345678' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(EmailAlreadyInUseError)
    }
  })

  it('deve recusar com EmailAlreadyInUseError quando o e-mail é de um usuário excluído (RN-0014)', async () => {
    await usersRepository.create(makeUser({ email: 'ana@example.com', deletedAt: new Date('2026-12-01T12:00:00Z') }))

    const result = await sut.execute({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(EmailAlreadyInUseError)
    }
  })

  it('deve lançar InvariantError quando a senha tem 7 caracteres (RN-0003)', async () => {
    await expect(sut.execute({ name: 'Ana', email: 'ana@example.com', password: '1234567' })).rejects.toThrow(InvariantError)

    expect(usersRepository.items).toHaveLength(0)
  })

  it('deve aceitar a senha com 8 caracteres (RN-0003)', async () => {
    const result = await sut.execute({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    expect(result.isRight()).toBe(true)
  })
})
