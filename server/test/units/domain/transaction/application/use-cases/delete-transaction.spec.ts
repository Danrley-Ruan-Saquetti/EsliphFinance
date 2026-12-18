import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteTransactionUseCase } from '@domain/transaction/application/use-cases/delete-transaction'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeTransaction } from '@tests/factories/make-transaction'

const ownerId = new UniqueEntityID('owner-a')

let transactionsRepository: InMemoryTransactionsRepository
let sut: DeleteTransactionUseCase

describe('Excluir transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    sut = new DeleteTransactionUseCase(transactionsRepository)

    await transactionsRepository.create(makeTransaction({ ownerId }, new UniqueEntityID('transaction-1')))
    await transactionsRepository.create(makeTransaction({ ownerId }, new UniqueEntityID('transaction-2')))
  })

  it('deve excluir definitivamente a transação do usuário, mantendo as demais (RN-0101, RN-0010)', async () => {
    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items).toHaveLength(1)
    expect(transactionsRepository.items[0].id.toString()).toBe('transaction-2')
  })

  it('deve responder ResourceNotFoundError quando a transação não existe', async () => {
    const result = await sut.execute({ transactionId: 'missing-transaction', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a transação de outro usuário, sem excluí-la (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(2)
  })
})
