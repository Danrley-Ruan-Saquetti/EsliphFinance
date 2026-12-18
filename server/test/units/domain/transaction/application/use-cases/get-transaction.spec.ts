import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetTransactionUseCase } from '@domain/transaction/application/use-cases/get-transaction'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeTransaction } from '@tests/factories/make-transaction'

let transactionsRepository: InMemoryTransactionsRepository
let sut: GetTransactionUseCase

describe('Consultar transação', () => {
  beforeEach(() => {
    transactionsRepository = new InMemoryTransactionsRepository()
    sut = new GetTransactionUseCase(transactionsRepository)
  })

  it('deve devolver a transação do próprio usuário (RN-0010)', async () => {
    const transaction = makeTransaction({ ownerId: new UniqueEntityID('owner-a') })

    await transactionsRepository.create(transaction)

    const result = await sut.execute({ transactionId: transaction.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(result.value).toEqual({ transaction })
  })

  it('deve responder ResourceNotFoundError quando a transação não existe', async () => {
    const result = await sut.execute({ transactionId: new UniqueEntityID().toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a transação de outro usuário (RN-0010, RN-0011)', async () => {
    const transaction = makeTransaction({ ownerId: new UniqueEntityID('owner-b') })

    await transactionsRepository.create(transaction)

    const result = await sut.execute({ transactionId: transaction.id.toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
