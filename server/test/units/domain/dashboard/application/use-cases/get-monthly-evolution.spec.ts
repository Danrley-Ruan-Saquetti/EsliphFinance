import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { GetMonthlyEvolutionUseCase } from '@domain/dashboard/application/use-cases/get-monthly-evolution'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const JANUARY_IN_UTC_DECEMBER_IN_SAO_PAULO = new Date('2027-01-01T02:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let usersRepository: InMemoryUsersRepository
let sut: GetMonthlyEvolutionUseCase

describe('Consultar evolução mensal', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    recurrencesRepository = new InMemoryRecurrencesRepository()
    usersRepository = new InMemoryUsersRepository()
    const clock = new FakeClock(JANUARY_IN_UTC_DECEMBER_IN_SAO_PAULO)

    sut = new GetMonthlyEvolutionUseCase(transactionsRepository, refundsRepository, recurrencesRepository, usersRepository, clock)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
  })

  async function addTransaction(type: TransactionType, status: TransactionStatus, amountInCents: number, date: string): Promise<void> {
    await transactionsRepository.create(makeTransaction({ ownerId, type, status, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date) }))
  }

  async function evolutionInCents() {
    const result = await sut.execute({ ownerId: OWNER_ID })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value.map(({ month, income, expenses }) => [
      month.toString(),
      income.settled.amountInCents,
      income.planned.amountInCents,
      expenses.settled.amountInCents,
      expenses.planned.amountInCents,
    ])
  }

  it('deve listar zerados o mês corrente no fuso do usuário e os 5 anteriores (RN-0129, RN-0144, RN-0210)', async () => {
    const evolution = await evolutionInCents()

    expect(evolution).toEqual([
      ['2026-07-01', 0, 0, 0, 0],
      ['2026-08-01', 0, 0, 0, 0],
      ['2026-09-01', 0, 0, 0, 0],
      ['2026-10-01', 0, 0, 0, 0],
      ['2026-11-01', 0, 0, 0, 0],
      ['2026-12-01', 0, 0, 0, 0],
    ])
  })

  it('deve somar cada lançamento no mês da data dele, do primeiro dia da janela ao último (RN-0142, RN-0210)', async () => {
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 1, '2026-06-30')
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 20, '2026-07-01')
    await addTransaction(TransactionType.Income, TransactionStatus.Settled, 300, '2026-11-30')
    await addTransaction(TransactionType.Income, TransactionStatus.Planned, 4000, '2026-12-31')
    await addTransaction(TransactionType.Expense, TransactionStatus.Planned, 50000, '2027-01-01')

    const evolution = await evolutionInCents()

    expect(evolution).toEqual([
      ['2026-07-01', 0, 0, 20, 0],
      ['2026-08-01', 0, 0, 0, 0],
      ['2026-09-01', 0, 0, 0, 0],
      ['2026-10-01', 0, 0, 0, 0],
      ['2026-11-01', 300, 0, 0, 0],
      ['2026-12-01', 0, 4000, 0, 0],
    ])
  })

  it('deve abater o estorno das despesas do mês da data dele (RN-0099)', async () => {
    await addTransaction(TransactionType.Expense, TransactionStatus.Settled, 5000, '2026-11-10')
    await refundsRepository.create(makeRefund({ ownerId, amount: Money.fromCents(700), date: LocalDate.parse('2026-12-02') }))

    const evolution = await evolutionInCents()

    expect(evolution.slice(4)).toEqual([
      ['2026-11-01', 0, 0, 5000, 0],
      ['2026-12-01', 0, 0, -700, 0],
    ])
  })

  it('deve somar ao previsto de cada mês as ocorrências não gravadas (RN-0204)', async () => {
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, type: TransactionType.Expense, amount: Money.fromCents(1000), startDate: LocalDate.parse('2026-10-05') }),
    )

    const evolution = await evolutionInCents()

    expect(evolution.map(totals => totals[4])).toEqual([0, 0, 0, 0, 1000, 1000])
  })

  it('deve ignorar os lançamentos de outro usuário (RN-0010, RN-0011)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: otherOwnerId, date: LocalDate.parse('2026-12-10') }))
    await refundsRepository.create(makeRefund({ ownerId: otherOwnerId, date: LocalDate.parse('2026-12-10') }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId: otherOwnerId, startDate: LocalDate.parse('2026-11-10') }))

    const evolution = await evolutionInCents()

    expect(evolution.flatMap(totals => totals.slice(1)).every(amount => amount === 0)).toBe(true)
  })

  it('deve retornar ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
