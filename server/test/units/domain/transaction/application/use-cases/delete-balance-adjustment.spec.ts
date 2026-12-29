import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { Money } from '@core/value-objects/money'
import { DeleteBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/delete-balance-adjustment'
import { InMemoryBalanceAdjustmentsRepository } from '@infra/database/in-memory/in-memory-balance-adjustments-repository'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'

const OWNER_ID = 'owner-a'
const ADJUSTMENT_ID = 'adjustment-1'
const ownerId = new UniqueEntityID(OWNER_ID)
const accountId = new UniqueEntityID('account-1')

let balanceAdjustmentsRepository: InMemoryBalanceAdjustmentsRepository
let sut: DeleteBalanceAdjustmentUseCase

describe('Excluir ajuste de saldo', () => {
  beforeEach(async () => {
    balanceAdjustmentsRepository = new InMemoryBalanceAdjustmentsRepository()
    sut = new DeleteBalanceAdjustmentUseCase(balanceAdjustmentsRepository)

    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId, amount: Money.fromCents(2500) }, new UniqueEntityID(ADJUSTMENT_ID)))
  })

  it('deve excluir só o ajuste informado e recalcular a soma que compõe o saldo (RN-0194, RN-0021)', async () => {
    await balanceAdjustmentsRepository.create(makeBalanceAdjustment({ ownerId, accountId, amount: Money.fromCents(-300) }))

    const result = await sut.execute({ balanceAdjustmentId: ADJUSTMENT_ID, ownerId: OWNER_ID })

    const adjusted = await balanceAdjustmentsRepository.sumAmountsByAccountIds(['account-1'])

    expect(result.isRight()).toBe(true)
    expect(adjusted.amountInCents).toBe(-300)
  })

  it('deve responder ResourceNotFoundError quando o ajuste não existe', async () => {
    const result = await sut.execute({ balanceAdjustmentId: 'unknown', ownerId: OWNER_ID })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente o ajuste de outro usuário, sem excluí-lo (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ balanceAdjustmentId: ADJUSTMENT_ID, ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(balanceAdjustmentsRepository.items).toHaveLength(1)
  })
})
