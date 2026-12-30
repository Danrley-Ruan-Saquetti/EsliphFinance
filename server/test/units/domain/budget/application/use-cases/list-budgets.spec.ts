import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { ListBudgetsUseCase } from '@domain/budget/application/use-cases/list-budgets'
import { MonthlyBudget } from '@domain/budget/application/use-cases/monthly-budget'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeBudget } from '@tests/factories/make-budget'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const MID_JUNE = new Date('2026-06-15T15:00:00Z')

let budgetsRepository: InMemoryBudgetsRepository
let sut: ListBudgetsUseCase

describe('Listar orçamentos', () => {
  beforeEach(async () => {
    const usersRepository = new InMemoryUsersRepository()

    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new ListBudgetsUseCase(budgetsRepository, usersRepository, new FakeClock(MID_JUNE))

    await usersRepository.create(makeUser({}, ownerId))
    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-c')))
    await budgetsRepository.create(
      makeBudget({ ownerId, startMonth: LocalDate.parse('2026-05-01'), createdAt: new Date('2026-02-02T00:00:00Z') }, new UniqueEntityID('from-may')),
    )
    await budgetsRepository.create(
      makeBudget({ ownerId, startMonth: LocalDate.parse('2026-03-01'), createdAt: new Date('2026-02-01T00:00:00Z') }, new UniqueEntityID('from-march')),
    )
    await budgetsRepository.create(makeBudget({ ownerId: new UniqueEntityID('owner-b') }, new UniqueEntityID('other-owner')))
  })

  async function list(ownerId: string, month?: string): Promise<MonthlyBudget[]> {
    const result = await sut.execute({ ownerId, month: month === undefined ? undefined : LocalDate.parse(month) })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value.budgets
  }

  async function listIds(month?: string): Promise<string[]> {
    const budgets = await list(OWNER_ID, month)

    return budgets.map(({ budget }) => budget.id.toString())
  }

  it('deve listar todos os orçamentos do próprio usuário por ordem de criação quando o mês não é informado (RN-0010)', async () => {
    expect(await listIds()).toEqual(['from-march', 'from-may'])
  })

  it('não deve trazer o orçamento no mês anterior ao de início (RN-0119, RN-0120)', async () => {
    expect(await listIds('2026-02-28')).toEqual([])
    expect(await listIds('2026-04-30')).toEqual(['from-march'])
  })

  it('deve trazer o orçamento no mês de início e em cada mês seguinte (RN-0119, RN-0120)', async () => {
    expect(await listIds('2026-03-01')).toEqual(['from-march'])
    expect(await listIds('2026-05-01')).toEqual(['from-march', 'from-may'])
    expect(await listIds('2030-12-01')).toEqual(['from-march', 'from-may'])
  })

  it('deve devolver a lista vazia quando o usuário não tem orçamentos', async () => {
    expect(await list('owner-c')).toEqual([])
  })

  it('deve devolver cada orçamento no mês consultado (RN-0119)', async () => {
    const budgets = await list(OWNER_ID, '2026-05-20')

    expect(budgets.map(({ month }) => month.toString())).toEqual(['2026-05-01', '2026-05-01'])
  })

  it('deve devolver cada orçamento no mês corrente, ou no de início do que não começou, quando o mês não é informado (RN-0120)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId, startMonth: LocalDate.parse('2026-09-01'), createdAt: new Date('2026-02-03T00:00:00Z') }))

    const budgets = await list(OWNER_ID)

    expect(budgets.map(({ month }) => month.toString())).toEqual(['2026-06-01', '2026-06-01', '2026-09-01'])
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ ownerId: 'usuario-inexistente' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
