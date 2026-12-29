import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { ListBudgetsUseCase } from '@domain/budget/application/use-cases/list-budgets'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { makeBudget } from '@tests/factories/make-budget'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let budgetsRepository: InMemoryBudgetsRepository
let sut: ListBudgetsUseCase

describe('Listar orçamentos', () => {
  beforeEach(async () => {
    budgetsRepository = new InMemoryBudgetsRepository()
    sut = new ListBudgetsUseCase(budgetsRepository)

    await budgetsRepository.create(
      makeBudget({ ownerId, startMonth: LocalDate.parse('2026-05-01'), createdAt: new Date('2026-02-02T00:00:00Z') }, new UniqueEntityID('from-may')),
    )
    await budgetsRepository.create(
      makeBudget({ ownerId, startMonth: LocalDate.parse('2026-03-01'), createdAt: new Date('2026-02-01T00:00:00Z') }, new UniqueEntityID('from-march')),
    )
    await budgetsRepository.create(makeBudget({ ownerId: new UniqueEntityID('owner-b') }, new UniqueEntityID('other-owner')))
  })

  async function listIds(month?: string): Promise<string[]> {
    const result = await sut.execute({ ownerId: OWNER_ID, month: month === undefined ? undefined : LocalDate.parse(month) })

    return result.value.budgets.map(budget => budget.id.toString())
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
    const result = await sut.execute({ ownerId: 'owner-c' })

    expect(result.value.budgets).toEqual([])
  })
})
