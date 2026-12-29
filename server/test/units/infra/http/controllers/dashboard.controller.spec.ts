import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { GetMonthlyTotalsUseCase } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { DashboardController } from '@infra/http/controllers/dashboard.controller'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')

let sut: DashboardController

describe('DashboardController', () => {
  beforeEach(async () => {
    const transactionsRepository = new InMemoryTransactionsRepository()
    const usersRepository = new InMemoryUsersRepository()

    sut = new DashboardController(
      new GetMonthlyTotalsUseCase(
        transactionsRepository,
        new InMemoryRefundsRepository(transactionsRepository),
        new InMemoryRecurrencesRepository(),
        usersRepository,
        new FakeClock(new Date('2026-12-17T15:00:00Z')),
      ),
    )

    await usersRepository.create(makeUser({}, ownerId))
    await transactionsRepository.create(makeTransaction({ ownerId, amount: Money.fromCents(4590), date: LocalDate.parse('2026-11-10') }))
  })

  describe('monthlyTotals', () => {
    it('deve responder os totais do mês selecionado do usuário do token (RN-0010, RN-0142)', async () => {
      const response = await sut.monthlyTotals({ month: LocalDate.parse('2026-11-01') }, { id: 'owner-a' })

      expect(response.monthlyTotals).toMatchObject({ month: '2026-11', expenses: { settled: { amountInCents: 4590 } } })
    })

    it('deve lançar o erro do caso de uso quando o usuário não existe', async () => {
      await expect(sut.monthlyTotals({}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
