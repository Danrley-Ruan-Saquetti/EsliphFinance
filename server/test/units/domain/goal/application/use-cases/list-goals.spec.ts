import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { ListGoalsUseCase } from '@domain/goal/application/use-cases/list-goals'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeGoal } from '@tests/factories/make-goal'
import { makeGoalProgressCalculator } from '@tests/factories/make-goal-progress-calculator'

const ownerId = new UniqueEntityID('owner-a')

let goalsRepository: InMemoryGoalsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: ListGoalsUseCase

describe('Listar metas', () => {
  beforeEach(() => {
    goalsRepository = new InMemoryGoalsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new ListGoalsUseCase(goalsRepository, makeGoalProgressCalculator(accountsRepository))
  })

  async function addGoal(name: string, balanceInCents: number, createdAt: string, goalOwnerId = ownerId): Promise<void> {
    const account = makeAccount({ ownerId: goalOwnerId, initialBalance: Money.fromCents(balanceInCents) })

    await accountsRepository.create(account)
    await goalsRepository.create(makeGoal({ ownerId: goalOwnerId, accountId: account.id, name, createdAt: new Date(createdAt) }))
  }

  it('deve listar as metas por ordem de criação, cada uma com o progresso da sua conta (RN-0074)', async () => {
    await addGoal('Casa', 50000, '2026-12-11T12:00:00Z')
    await addGoal('Viagem', 10000, '2026-12-10T12:00:00Z')

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.goals.map(({ goal, progress }) => [goal.name, progress.percentage])).toEqual([
      ['Viagem', 10],
      ['Casa', 50],
    ])
  })

  it('deve deixar de fora as metas de outro usuário (RN-0010, RN-0011)', async () => {
    await addGoal('Viagem', 10000, '2026-12-10T12:00:00Z')
    await addGoal('Alheia', 10000, '2026-12-10T12:00:00Z', new UniqueEntityID('owner-b'))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.goals.map(({ goal }) => goal.name)).toEqual(['Viagem'])
  })

  it('deve devolver a lista vazia quando o usuário não tem metas', async () => {
    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.goals).toEqual([])
  })
})
