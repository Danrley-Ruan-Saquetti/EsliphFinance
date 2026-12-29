import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { Money } from '@core/value-objects/money'
import { CreateGoalUseCase } from '@domain/goal/application/use-cases/create-goal'
import { DeleteGoalUseCase } from '@domain/goal/application/use-cases/delete-goal'
import { EditGoalUseCase } from '@domain/goal/application/use-cases/edit-goal'
import { GetGoalUseCase } from '@domain/goal/application/use-cases/get-goal'
import { ListGoalsUseCase } from '@domain/goal/application/use-cases/list-goals'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { GoalController } from '@infra/http/controllers/goal.controller'
import { makeAccount } from '@tests/factories/make-account'
import { makeGoal } from '@tests/factories/make-goal'
import { makeGoalProgressCalculator } from '@tests/factories/make-goal-progress-calculator'

const ownerId = new UniqueEntityID('owner-a')

let goalsRepository: InMemoryGoalsRepository
let sut: GoalController

describe('GoalController', () => {
  beforeEach(async () => {
    const accountsRepository = new InMemoryAccountsRepository()
    const goalProgressCalculator = makeGoalProgressCalculator(accountsRepository)

    goalsRepository = new InMemoryGoalsRepository()
    sut = new GoalController(
      new CreateGoalUseCase(goalsRepository, accountsRepository, goalProgressCalculator),
      new ListGoalsUseCase(goalsRepository, goalProgressCalculator),
      new GetGoalUseCase(goalsRepository, goalProgressCalculator),
      new EditGoalUseCase(goalsRepository, accountsRepository, goalProgressCalculator),
      new DeleteGoalUseCase(goalsRepository),
    )

    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(1000) }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-2')))
    await goalsRepository.create(
      makeGoal({ ownerId, accountId: new UniqueEntityID('account-1'), targetAmount: Money.fromCents(4000) }, new UniqueEntityID('goal-1')),
    )
  })

  describe('create', () => {
    it('deve responder a meta cadastrada para o usuário do token (RN-0010, RN-0073)', async () => {
      const response = await sut.create({ accountId: 'account-2', name: 'Casa', targetAmount: Money.fromCents(500) }, { id: 'owner-a' })

      expect(response.goal).toMatchObject({ accountId: 'account-2', name: 'Casa', targetAmount: { amountInCents: 500 }, targetDate: null })
      expect(goalsRepository.items[1].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      const response = sut.create({ accountId: 'account-2', name: 'Casa', targetAmount: Money.fromCents(500) }, { id: 'owner-b' })

      await expect(response).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('list', () => {
    it('deve responder só as metas do usuário do token, com o progresso (RN-0010, RN-0074)', async () => {
      const ownResponse = await sut.list({ id: 'owner-a' })
      const otherResponse = await sut.list({ id: 'owner-b' })

      expect(ownResponse.goals).toHaveLength(1)
      expect(ownResponse.goals[0]).toMatchObject({ id: 'goal-1', progress: { balance: { amountInCents: 1000 }, percentage: 25 } })

      expect(otherResponse.goals).toEqual([])
    })
  })

  describe('get', () => {
    it('deve responder a meta com o progresso (RN-0074)', async () => {
      const response = await sut.get('goal-1', { id: 'owner-a' })

      expect(response.goal).toMatchObject({ id: 'goal-1', progress: { percentage: 25 } })
    })

    it('deve lançar o erro do caso de uso quando a meta é de outro usuário (RN-0011)', async () => {
      await expect(sut.get('goal-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('edit', () => {
    it('deve responder a meta alterada (RF-0011)', async () => {
      const response = await sut.edit('goal-1', { name: 'Casa' }, { id: 'owner-a' })

      expect(response.goal).toMatchObject({ id: 'goal-1', name: 'Casa' })
    })

    it('deve lançar o erro do caso de uso quando a meta é de outro usuário (RN-0011)', async () => {
      await expect(sut.edit('goal-1', {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    it('deve excluir a meta do usuário do token (RF-0011)', async () => {
      await sut.delete('goal-1', { id: 'owner-a' })

      expect(goalsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando a meta é de outro usuário (RN-0011)', async () => {
      await expect(sut.delete('goal-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
