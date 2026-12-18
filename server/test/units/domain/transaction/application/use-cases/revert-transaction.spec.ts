import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { RevertTransactionUseCase } from '@domain/transaction/application/use-cases/revert-transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeTransaction } from '@tests/factories/make-transaction'

const ownerId = new UniqueEntityID('owner-a')

let transactionsRepository: InMemoryTransactionsRepository
let sut: RevertTransactionUseCase

describe('Reverter transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    sut = new RevertTransactionUseCase(transactionsRepository)

    await transactionsRepository.create(
      makeTransaction({ ownerId, date: LocalDate.parse('2026-12-10'), status: TransactionStatus.Settled }, new UniqueEntityID('transaction-1')),
    )
  })

  function storedTransaction() {
    return transactionsRepository.items[0]
  }

  it('deve reverter a transação "Efetivada" para "Prevista", mantendo a data (RN-0087)', async () => {
    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.transaction.status).toBe(TransactionStatus.Planned)
    }
    expect(storedTransaction().status).toBe(TransactionStatus.Planned)
    expect(storedTransaction().date.toString()).toBe('2026-12-10')
  })

  it('deve recusar a reversão da transação já "Prevista" (RN-0087)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, status: TransactionStatus.Planned }, new UniqueEntityID('planned-1')))

    const result = await sut.execute({ transactionId: 'planned-1', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionStatusConflictError)
    }
    expect(transactionsRepository.items[1].status).toBe(TransactionStatus.Planned)
  })

  it('deve responder ResourceNotFoundError quando a transação não existe', async () => {
    const result = await sut.execute({ transactionId: 'missing-transaction', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando a transação é de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(storedTransaction().status).toBe(TransactionStatus.Settled)
  })
})
