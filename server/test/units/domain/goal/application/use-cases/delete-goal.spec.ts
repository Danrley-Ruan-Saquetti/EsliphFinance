import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteGoalUseCase } from '@domain/goal/application/use-cases/delete-goal'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { makeGoal } from '@tests/factories/make-goal'

const ownerId = new UniqueEntityID('owner-a')

let goalsRepository: InMemoryGoalsRepository
let sut: DeleteGoalUseCase

describe('Excluir meta', () => {
  beforeEach(async () => {
    goalsRepository = new InMemoryGoalsRepository()
    sut = new DeleteGoalUseCase(goalsRepository)

    await goalsRepository.create(makeGoal({ ownerId }, new UniqueEntityID('goal-1')))
    await goalsRepository.create(makeGoal({ ownerId }, new UniqueEntityID('goal-2')))
  })

  it('deve excluir só a meta informada e liberar a conta vinculada para outra meta (RN-0116, RN-0126)', async () => {
    const accountId = goalsRepository.items[0].accountId.toString()

    const result = await sut.execute({ goalId: 'goal-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(goalsRepository.items.map(goal => goal.id.toString())).toEqual(['goal-2'])
    expect(await goalsRepository.findByAccountId(accountId)).toBeNull()
  })

  it('deve responder como inexistente a meta de outro usuário e não excluí-la (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(goalsRepository.items).toHaveLength(2)
  })

  it('deve responder ResourceNotFoundError quando a meta não existe', async () => {
    const result = await sut.execute({ goalId: 'meta-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
