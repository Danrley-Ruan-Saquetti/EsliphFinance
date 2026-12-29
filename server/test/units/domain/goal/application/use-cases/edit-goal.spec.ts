import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { EditGoalUseCase } from '@domain/goal/application/use-cases/edit-goal'
import { AccountAlreadyHasGoalError } from '@domain/goal/application/use-cases/errors/account-already-has-goal-error'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryGoalsRepository } from '@infra/database/in-memory/in-memory-goals-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeGoal } from '@tests/factories/make-goal'
import { makeGoalProgressCalculator } from '@tests/factories/make-goal-progress-calculator'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let goalsRepository: InMemoryGoalsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: EditGoalUseCase

describe('Editar meta', () => {
  beforeEach(async () => {
    goalsRepository = new InMemoryGoalsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new EditGoalUseCase(goalsRepository, accountsRepository, makeGoalProgressCalculator(accountsRepository))

    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(10000) }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(50000) }, new UniqueEntityID('account-2')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('card-account')))
    await goalsRepository.create(
      makeGoal(
        {
          ownerId,
          accountId: new UniqueEntityID('account-1'),
          name: 'Viagem',
          targetAmount: Money.fromCents(100000),
          targetDate: LocalDate.parse('2027-07-01'),
        },
        new UniqueEntityID('goal-1'),
      ),
    )
  })

  it('deve alterar o nome, o valor alvo e a data alvo e manter a conta vinculada (RF-0011, RN-0073)', async () => {
    const result = await sut.execute({
      goalId: 'goal-1',
      ownerId: OWNER_ID,
      name: 'Casa',
      targetAmount: Money.fromCents(20000),
      targetDate: LocalDate.parse('2028-01-01'),
    })

    expect(result.isRight()).toBe(true)
    expect(goalsRepository.items[0].name).toBe('Casa')
    expect(goalsRepository.items[0].targetAmount.amountInCents).toBe(20000)
    expect(goalsRepository.items[0].targetDate?.toString()).toBe('2028-01-01')
    expect(goalsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve manter os dados que não foram informados (RN-0073)', async () => {
    await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID })

    expect(goalsRepository.items[0].name).toBe('Viagem')
    expect(goalsRepository.items[0].targetAmount.amountInCents).toBe(100000)
    expect(goalsRepository.items[0].targetDate?.toString()).toBe('2027-07-01')
  })

  it('deve remover a data alvo quando ela é informada como nula (RN-0073)', async () => {
    await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID, targetDate: null })

    expect(goalsRepository.items[0].targetDate).toBeNull()
  })

  it('deve recalcular o progresso com o valor alvo novo (RN-0074)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID, targetAmount: Money.fromCents(20000) })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.progress.percentage).toBe(50)
    }
  })

  it('deve vincular outra conta "Padrão" sem meta e medir o progresso pelo saldo dela (RN-0074, RN-0125, RN-0126)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID, accountId: 'account-2' })

    expect(goalsRepository.items[0].accountId.toString()).toBe('account-2')
    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.progress.balance.amountInCents).toBe(50000)
    }
  })

  it('deve aceitar informar a própria conta vinculada, que não é uma segunda meta (RN-0126)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID, accountId: 'account-1', name: 'Casa' })

    expect(result.isRight()).toBe(true)
    expect(goalsRepository.items[0].name).toBe('Casa')
  })

  it('deve recusar a conta que já tem outra meta e não alterar a meta (RN-0126)', async () => {
    await goalsRepository.create(makeGoal({ ownerId, accountId: new UniqueEntityID('account-2') }))

    const result = await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID, accountId: 'account-2', name: 'Casa' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(AccountAlreadyHasGoalError)
    expect(goalsRepository.items[0].accountId.toString()).toBe('account-1')
    expect(goalsRepository.items[0].name).toBe('Viagem')
  })

  it('deve recusar a conta de grupo "Cartão de Crédito" e não alterar a meta (RN-0125)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID, accountId: 'card-account' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(goalsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve responder como inexistente a conta de outro usuário ao vinculá-la (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b') }, new UniqueEntityID('other-account')))

    const result = await sut.execute({ goalId: 'goal-1', ownerId: OWNER_ID, accountId: 'other-account' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(goalsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve responder como inexistente a meta de outro usuário e não alterá-la (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ goalId: 'goal-1', ownerId: 'owner-b', name: 'Casa' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(goalsRepository.items[0].name).toBe('Viagem')
  })

  it('deve responder ResourceNotFoundError quando a meta não existe', async () => {
    const result = await sut.execute({ goalId: 'meta-inexistente', ownerId: OWNER_ID })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
