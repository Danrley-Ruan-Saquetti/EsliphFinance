import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { RevertTransactionUseCase } from '@domain/transaction/application/use-cases/revert-transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const ownerId = new UniqueEntityID('owner-a')

let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let unitOfWork: RecordingUnitOfWork
let sut: RevertTransactionUseCase

describe('Reverter transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    unitOfWork = new RecordingUnitOfWork()
    sut = new RevertTransactionUseCase(transactionsRepository, refundsRepository, unitOfWork)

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

  it('deve reverter dentro da UnitOfWork e manter as tags da transação (RN-0037, RN-0087)', async () => {
    storedTransaction().replaceTags([new UniqueEntityID('tag-1')])

    await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-a' })

    expect(unitOfWork.runs).toBe(1)
    expect(storedTransaction().tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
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

  it('deve recusar a reversão da transação que possui estornos, mantendo-a "Efetivada" (RN-0190)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1') }))

    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionStatusConflictError)
    }
    expect(storedTransaction().status).toBe(TransactionStatus.Settled)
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
