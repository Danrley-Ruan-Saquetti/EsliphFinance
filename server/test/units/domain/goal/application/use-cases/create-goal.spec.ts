import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { CreateGoalRequest, CreateGoalUseCase } from '@domain/goal/application/use-cases/create-goal'
import { AccountAlreadyHasGoalError } from '@domain/goal/application/use-cases/errors/account-already-has-goal-error'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeGoal } from '@tests/factories/make-goal'
import { makeGoalProgressCalculator } from '@tests/factories/make-goal-progress-calculator'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const accountId = new UniqueEntityID('account-1')

let goalsRepository: InMemoryGoalsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: CreateGoalUseCase

describe('Cadastrar meta', () => {
  beforeEach(async () => {
    goalsRepository = new InMemoryGoalsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new CreateGoalUseCase(goalsRepository, accountsRepository, makeGoalProgressCalculator(accountsRepository))

    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(50000) }, accountId))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('card-account')))
  })

  function request(override: Partial<CreateGoalRequest> = {}): CreateGoalRequest {
    return { ownerId: OWNER_ID, accountId: 'account-1', name: 'Viagem', targetAmount: Money.fromCents(200000), ...override }
  }

  it('deve cadastrar a meta com nome, valor alvo, data alvo e conta vinculada para o próprio usuário (RN-0010, RN-0073)', async () => {
    const result = await sut.execute(request({ targetDate: LocalDate.parse('2027-07-01') }))

    expect(result.isRight()).toBe(true)
    expect(goalsRepository.items).toHaveLength(1)
    expect(goalsRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
    expect(goalsRepository.items[0].accountId.toString()).toBe('account-1')
    expect(goalsRepository.items[0].name).toBe('Viagem')
    expect(goalsRepository.items[0].targetAmount.amountInCents).toBe(200000)
    expect(goalsRepository.items[0].targetDate?.toString()).toBe('2027-07-01')
  })

  it('deve cadastrar a meta sem data alvo (RN-0073)', async () => {
    await sut.execute(request())

    expect(goalsRepository.items[0].targetDate).toBeNull()
  })

  it('deve devolver o progresso com o saldo atual da conta vinculada (RN-0074)', async () => {
    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.progress.balance.amountInCents).toBe(50000)
      expect(result.value.progress.percentage).toBe(25)
    }
  })

  it('deve recusar a conta vinculada de grupo "Cartão de Crédito" (RN-0125)', async () => {
    const result = await sut.execute(request({ accountId: 'card-account' }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(goalsRepository.items).toHaveLength(0)
  })

  it('deve recusar a segunda meta na mesma conta (RN-0126)', async () => {
    await goalsRepository.create(makeGoal({ ownerId, accountId }))

    const result = await sut.execute(request({ name: 'Casa' }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(AccountAlreadyHasGoalError)
    expect(goalsRepository.items).toHaveLength(1)
  })

  it('deve responder como inexistente a conta vinculada de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute(request({ ownerId: 'owner-b' }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(goalsRepository.items).toHaveLength(0)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0073)', async () => {
    await expect(sut.execute(request({ name: ' ' }))).rejects.toThrow(InvariantError)
    expect(goalsRepository.items).toHaveLength(0)
  })
})
