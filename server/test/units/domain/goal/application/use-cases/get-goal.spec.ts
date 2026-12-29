import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { Money } from '@core/value-objects/money'
import { GetGoalUseCase } from '@domain/goal/application/use-cases/get-goal'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeGoal } from '@tests/factories/make-goal'
import { makeGoalProgressCalculator } from '@tests/factories/make-goal-progress-calculator'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')

let sut: GetGoalUseCase

describe('Consultar meta', () => {
  beforeEach(async () => {
    const goalsRepository = new InMemoryGoalsRepository()
    const accountsRepository = new InMemoryAccountsRepository()

    sut = new GetGoalUseCase(goalsRepository, makeGoalProgressCalculator(accountsRepository))

    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(30000) }, accountId))
    await goalsRepository.create(makeGoal({ ownerId, accountId, targetAmount: Money.fromCents(120000) }, new UniqueEntityID('goal-1')))
  })

  it('deve devolver a meta do próprio usuário com o progresso (RN-0010, RN-0074)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.goal.id.toString()).toBe('goal-1')
      expect(result.value.progress.balance.amountInCents).toBe(30000)
      expect(result.value.progress.percentage).toBe(25)
    }
  })

  it('deve responder como inexistente a meta de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando a meta não existe', async () => {
    const result = await sut.execute({ goalId: 'meta-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
