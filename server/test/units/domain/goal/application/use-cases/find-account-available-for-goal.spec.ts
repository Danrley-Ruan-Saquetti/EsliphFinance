import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { AccountAlreadyHasGoalError } from '@domain/goal/application/use-cases/errors/account-already-has-goal-error'
import { findAccountAvailableForGoal } from '@domain/goal/application/use-cases/find-account-available-for-goal'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeGoal } from '@tests/factories/make-goal'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const accountId = new UniqueEntityID('account-1')

let accountsRepository: InMemoryAccountsRepository
let goalsRepository: InMemoryGoalsRepository

describe('findAccountAvailableForGoal', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    goalsRepository = new InMemoryGoalsRepository()

    await accountsRepository.create(makeAccount({ ownerId }, accountId))
  })

  it('deve devolver a conta "Padrão" do usuário que não tem meta (RN-0125, RN-0126)', async () => {
    await goalsRepository.create(makeGoal({ ownerId, accountId: new UniqueEntityID('account-2') }))

    const result = await findAccountAvailableForGoal(accountsRepository, goalsRepository, 'account-1', OWNER_ID)

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.id.toString()).toBe('account-1')
    }
  })

  it('deve recusar a conta de grupo "Cartão de Crédito" (RN-0125)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('card-account')))

    const result = await findAccountAvailableForGoal(accountsRepository, goalsRepository, 'card-account', OWNER_ID)

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
  })

  it('deve recusar a conta que já é a conta vinculada de uma meta (RN-0126)', async () => {
    await goalsRepository.create(makeGoal({ ownerId, accountId }))

    const result = await findAccountAvailableForGoal(accountsRepository, goalsRepository, 'account-1', OWNER_ID)

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(AccountAlreadyHasGoalError)
  })

  it('deve responder como inexistente a conta de outro usuário, mesmo com meta (RN-0010, RN-0011)', async () => {
    await goalsRepository.create(makeGoal({ ownerId, accountId }))

    const result = await findAccountAvailableForGoal(accountsRepository, goalsRepository, 'account-1', 'owner-b')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await findAccountAvailableForGoal(accountsRepository, goalsRepository, 'conta-inexistente', OWNER_ID)

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
