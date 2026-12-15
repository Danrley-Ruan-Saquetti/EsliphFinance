import { beforeEach, describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { TimeZone } from '@core/value-objects/time-zone'
import { UpdateProfileUseCase } from '@domain/user/application/use-cases/update-profile'
import { User } from '@domain/user/enterprise/entities/user'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

let usersRepository: InMemoryUsersRepository
let user: User
let sut: UpdateProfileUseCase

describe('Atualizar perfil', () => {
  beforeEach(async () => {
    usersRepository = new InMemoryUsersRepository()
    sut = new UpdateProfileUseCase(usersRepository)

    user = makeUser({ name: 'Ana', timeZone: TimeZone.create('America/Sao_Paulo') })
    await usersRepository.create(user)
  })

  it('deve trocar o nome e o fuso horário do próprio usuário (RN-0001)', async () => {
    const result = await sut.execute({ userId: user.id.toString(), name: 'Ana Souza', timeZone: TimeZone.create('UTC') })

    expect(result.isRight()).toBe(true)
    expect(usersRepository.items[0].name).toBe('Ana Souza')
    expect(usersRepository.items[0].timeZone.id).toBe('UTC')
  })

  it('deve manter o que não foi informado', async () => {
    await sut.execute({ userId: user.id.toString(), createPastTransactionsAsPlanned: true })

    expect(usersRepository.items[0].name).toBe('Ana')
    expect(usersRepository.items[0].timeZone.id).toBe('America/Sao_Paulo')
  })

  it('deve ligar a preferência de criar como Prevista (RN-0130)', async () => {
    await sut.execute({ userId: user.id.toString(), createPastTransactionsAsPlanned: true })

    expect(usersRepository.items[0].createPastTransactionsAsPlanned).toBe(true)
  })

  it('deve desligar a preferência e voltar ao comportamento da RN-0049 (RN-0130)', async () => {
    user.setCreatePastTransactionsAsPlanned(true)

    await sut.execute({ userId: user.id.toString(), createPastTransactionsAsPlanned: false })

    expect(usersRepository.items[0].createPastTransactionsAsPlanned).toBe(false)
  })

  it('deve mudar a data atual usada pelas regras quando o fuso muda (RN-0129)', async () => {
    const clock = new FakeClock(new Date('2026-12-04T01:30:00Z'))
    const todayBefore = clock.today(user.timeZone)

    await sut.execute({ userId: user.id.toString(), timeZone: TimeZone.create('UTC') })

    expect(todayBefore.toString()).toBe('2026-12-03')
    expect(clock.today(usersRepository.items[0].timeZone).toString()).toBe('2026-12-04')
  })

  it('deve lançar InvariantError quando o nome novo é vazio (RN-0001)', async () => {
    await expect(sut.execute({ userId: user.id.toString(), name: '  ' })).rejects.toThrow(InvariantError)
  })

  it('deve responder ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    const deletedUser = makeUser({ email: 'excluida@example.com', deletedAt: new Date('2026-12-01T00:00:00Z') })

    await usersRepository.create(deletedUser)

    const result = await sut.execute({ userId: deletedUser.id.toString(), name: 'Outra' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve alterar só o usuário do token e não os outros (RN-0010, RN-0011)', async () => {
    await usersRepository.create(makeUser({ email: 'bia@example.com', name: 'Bia' }))

    await sut.execute({ userId: user.id.toString(), name: 'Ana Souza' })

    expect(usersRepository.items[1].name).toBe('Bia')
  })
})
