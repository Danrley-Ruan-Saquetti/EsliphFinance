import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteTransactionUseCase } from '@domain/transaction/application/use-cases/delete-transaction'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'

const ownerId = new UniqueEntityID('owner-a')

let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let sut: DeleteTransactionUseCase

describe('Excluir transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    sut = new DeleteTransactionUseCase(transactionsRepository, refundsRepository, new InMemoryUnitOfWork())

    await transactionsRepository.create(makeTransaction({ ownerId }, new UniqueEntityID('transaction-1')))
    await transactionsRepository.create(makeTransaction({ ownerId }, new UniqueEntityID('transaction-2')))
  })

  it('deve excluir definitivamente a transação do usuário, mantendo as demais (RN-0101, RN-0010)', async () => {
    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items).toHaveLength(1)
    expect(transactionsRepository.items[0].id.toString()).toBe('transaction-2')
  })

  it('deve remover os estornos da transação excluída, mantendo os das demais (RN-0101)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1') }))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1') }))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-2') }, new UniqueEntityID('refund-kept')))

    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(refundsRepository.items).toHaveLength(1)
    expect(refundsRepository.items[0].id.toString()).toBe('refund-kept')
  })

  it('deve responder ResourceNotFoundError quando a transação não existe', async () => {
    const result = await sut.execute({ transactionId: 'missing-transaction', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a transação de outro usuário, sem excluí-la nem os seus estornos (RN-0010, RN-0011)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1') }))

    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(transactionsRepository.items).toHaveLength(2)
    expect(refundsRepository.items).toHaveLength(1)
  })
})
