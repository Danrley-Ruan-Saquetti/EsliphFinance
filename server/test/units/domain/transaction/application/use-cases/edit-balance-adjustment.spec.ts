import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { EditBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/edit-balance-adjustment'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'

const OWNER_ID = 'owner-a'
const ADJUSTMENT_ID = 'adjustment-1'

let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let sut: EditBalanceAdjustmentUseCase

describe('Editar ajuste de saldo', () => {
  beforeEach(async () => {
    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    sut = new EditBalanceAdjustmentUseCase(balanceAdjustmentsRepository)

    await balanceAdjustmentsRepository.create(
      makeBalanceAdjustment(
        {
          ownerId: new UniqueEntityID(OWNER_ID),
          accountId: new UniqueEntityID('account-1'),
          amount: Money.fromCents(2500),
          date: LocalDate.parse('2026-12-12'),
        },
        new UniqueEntityID(ADJUSTMENT_ID),
      ),
    )
  })

  it('deve alterar o valor e recalcular a soma que compõe o saldo, mantendo a data (RN-0194, RN-0021)', async () => {
    const result = await sut.execute({ balanceAdjustmentId: ADJUSTMENT_ID, ownerId: OWNER_ID, amount: Money.fromCents(-800) })

    const adjusted = await balanceAdjustmentsRepository.sumAmountsByAccountIds(['account-1'])

    expect(result.isRight()).toBe(true)
    expect(adjusted.amountInCents).toBe(-800)
    expect(balanceAdjustmentsRepository.items[0].date.toString()).toBe('2026-12-12')
  })

  it('deve alterar a data, mantendo o valor (RN-0194)', async () => {
    const result = await sut.execute({ balanceAdjustmentId: ADJUSTMENT_ID, ownerId: OWNER_ID, date: LocalDate.parse('2026-11-30') })

    expect(result.isRight()).toBe(true)
    expect(balanceAdjustmentsRepository.items[0].date.toString()).toBe('2026-11-30')
    expect(balanceAdjustmentsRepository.items[0].amount.amountInCents).toBe(2500)
  })

  it('deve manter o ajuste como está quando nenhum campo é informado', async () => {
    const result = await sut.execute({ balanceAdjustmentId: ADJUSTMENT_ID, ownerId: OWNER_ID })

    expect(result.isRight()).toBe(true)
    expect(balanceAdjustmentsRepository.items[0].amount.amountInCents).toBe(2500)
    expect(balanceAdjustmentsRepository.items[0].date.toString()).toBe('2026-12-12')
  })

  it('deve responder ResourceNotFoundError quando o ajuste não existe', async () => {
    const result = await sut.execute({ balanceAdjustmentId: 'unknown', ownerId: OWNER_ID, amount: Money.fromCents(1) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente o ajuste de outro usuário, sem alterá-lo (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ balanceAdjustmentId: ADJUSTMENT_ID, ownerId: 'owner-b', amount: Money.fromCents(1) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(balanceAdjustmentsRepository.items[0].amount.amountInCents).toBe(2500)
  })
})
