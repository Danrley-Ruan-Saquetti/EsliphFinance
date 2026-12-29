import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { TimeZone } from '@core/value-objects/time-zone'
import { findToday } from '@domain/budget/application/use-cases/find-today'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const clock = new FakeClock(new Date('2026-07-01T02:00:00Z'))

describe('findToday', () => {
  it.each([
    ['America/Sao_Paulo', '2026-06-30'],
    ['Asia/Tokyo', '2026-07-01'],
  ])('deve devolver a data atual no fuso %s do usuário (RN-0129)', async (timeZone, today) => {
    const usersRepository = new InMemoryUsersRepository()

    await usersRepository.create(makeUser({ timeZone: TimeZone.create(timeZone) }, new UniqueEntityID('owner-a')))

    const result = await findToday(usersRepository, clock, 'owner-a')

    expect(result.isRight()).toBe(true)
    expect(result.value.toString()).toBe(today)
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe ou foi excluído', async () => {
    const usersRepository = new InMemoryUsersRepository()

    await usersRepository.create(makeUser({ deletedAt: new Date('2026-06-01T00:00:00Z') }, new UniqueEntityID('deleted-owner')))

    const missingResult = await findToday(usersRepository, clock, 'usuario-inexistente')
    const deletedResult = await findToday(usersRepository, clock, 'deleted-owner')

    expect(missingResult.value).toBeInstanceOf(ResourceNotFoundError)
    expect(deletedResult.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
