import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { ChangeBudgetLimitUseCase } from '@domain/budget/application/use-cases/change-budget-limit'
import { InMemoryBudgetsRepository } from '@infra/database/in-memory/in-memory-budgets-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeBudget } from '@tests/factories/make-budget'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const MID_JUNE = new Date('2026-06-15T15:00:00Z')
const JULY_IN_UTC_AND_JUNE_IN_SAO_PAULO = new Date('2026-07-01T02:00:00Z')

let budgetsRepository: InMemoryBudgetsRepository
let clock: FakeClock
let sut: ChangeBudgetLimitUseCase

describe('Alterar o valor limite do orçamento', () => {
  beforeEach(async () => {
    const usersRepository = new InMemoryUsersRepository()

    budgetsRepository = new InMemoryBudgetsRepository()
    clock = new FakeClock(MID_JUNE)
    sut = new ChangeBudgetLimitUseCase(budgetsRepository, usersRepository, clock, new InMemoryUnitOfWork())

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await usersRepository.create(makeUser({}, new UniqueEntityID('owner-b')))
    await budgetsRepository.create(
      makeBudget({ ownerId, startMonth: LocalDate.parse('2026-03-01'), initialLimitAmount: Money.fromCents(80000) }, new UniqueEntityID('budget-1')),
    )
  })

  function changeTo(amountInCents: number, budgetId = 'budget-1', requesterId = OWNER_ID) {
    return sut.execute({ budgetId, ownerId: requesterId, limitAmount: Money.fromCents(amountInCents) })
  }

  function savedLimitIn(month: string, index = 0): number {
    return budgetsRepository.items[index].limitAmountIn(LocalDate.parse(month)).amountInCents
  }

  it('deve valer do mês corrente em diante e preservar os meses anteriores (RN-0121)', async () => {
    const result = await changeTo(50000)

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.month.toString()).toBe('2026-06-01')
    }

    expect(savedLimitIn('2026-05-01')).toBe(80000)
    expect(savedLimitIn('2026-06-01')).toBe(50000)
    expect(savedLimitIn('2026-07-01')).toBe(50000)
  })

  it('deve usar o mês corrente no fuso do usuário (RN-0121, RN-0129)', async () => {
    clock.setNow(JULY_IN_UTC_AND_JUNE_IN_SAO_PAULO)

    await changeTo(50000)

    expect(savedLimitIn('2026-05-01')).toBe(80000)
    expect(savedLimitIn('2026-06-01')).toBe(50000)
  })

  it('deve chegar ao mesmo resultado quando a alteração é repetida (RN-0121)', async () => {
    await changeTo(50000)
    await changeTo(50000)

    expect(budgetsRepository.items[0].limitChanges).toHaveLength(1)
    expect(savedLimitIn('2026-05-01')).toBe(80000)
    expect(savedLimitIn('2026-06-01')).toBe(50000)
  })

  it('deve preservar o valor da alteração anterior nos meses em que ela valeu (RN-0121)', async () => {
    await changeTo(50000)

    clock.setNow(new Date('2026-08-15T15:00:00Z'))

    await changeTo(60000)

    expect(savedLimitIn('2026-05-01')).toBe(80000)
    expect(savedLimitIn('2026-07-01')).toBe(50000)
    expect(savedLimitIn('2026-08-01')).toBe(60000)
  })

  it('deve valer desde o mês de início no orçamento que ainda não começou (RN-0120, RN-0121)', async () => {
    await budgetsRepository.create(makeBudget({ ownerId, startMonth: LocalDate.parse('2026-09-01') }, new UniqueEntityID('future')))

    const result = await changeTo(50000, 'future')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.month.toString()).toBe('2026-09-01')
    }

    expect(savedLimitIn('2026-09-01', 1)).toBe(50000)
  })

  it('não deve alterar o mês que possui valor limite específico (RN-0219)', async () => {
    budgetsRepository.items[0].changeLimitAmountOnlyIn(LocalDate.parse('2026-12-01'), Money.fromCents(120000))

    await changeTo(50000)

    expect(savedLimitIn('2026-11-01')).toBe(50000)
    expect(savedLimitIn('2026-12-01')).toBe(120000)
  })

  it('deve lançar InvariantError quando o valor limite não é maior que zero', async () => {
    await expect(changeTo(0)).rejects.toBeInstanceOf(InvariantError)
    expect(savedLimitIn('2026-06-01')).toBe(80000)
  })

  it('deve responder como inexistente o orçamento de outro usuário e não alterá-lo (RN-0010, RN-0011)', async () => {
    const result = await changeTo(50000, 'budget-1', 'owner-b')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(savedLimitIn('2026-06-01')).toBe(80000)
  })

  it('deve responder ResourceNotFoundError quando o orçamento ou o usuário não existe', async () => {
    const missingBudgetResult = await changeTo(50000, 'orcamento-inexistente')
    const missingUserResult = await changeTo(50000, 'budget-1', 'usuario-inexistente')

    expect(missingBudgetResult.value).toBeInstanceOf(ResourceNotFoundError)
    expect(missingUserResult.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
