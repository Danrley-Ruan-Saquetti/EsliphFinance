import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { TimeZone } from '@core/value-objects/time-zone'
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { SettleTransactionRequest, SettleTransactionUseCase } from '@domain/transaction/application/use-cases/settle-transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let usersRepository: InMemoryUsersRepository
let accountsRepository: InMemoryAccountsRepository
let invoicesRepository: InMemoryInvoicesRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let sut: SettleTransactionUseCase

describe('Efetivar transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    usersRepository = new InMemoryUsersRepository()
    accountsRepository = new InMemoryAccountsRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    unitOfWork = new RecordingUnitOfWork()
    sut = new SettleTransactionUseCase(transactionsRepository, usersRepository, clock, unitOfWork, accountsRepository, invoicesRepository)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await transactionsRepository.create(
      makeTransaction({ ownerId, date: LocalDate.parse('2026-12-10'), status: TransactionStatus.Planned }, new UniqueEntityID('transaction-1')),
    )
  })

  function request(override: Partial<SettleTransactionRequest> = {}): SettleTransactionRequest {
    return { transactionId: 'transaction-1', ownerId: OWNER_ID, ...override }
  }

  function storedTransaction() {
    return transactionsRepository.items[0]
  }

  it('deve efetivar a transação "Prevista", mantendo a data quando nenhuma é informada (RN-0086)', async () => {
    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.transaction.status).toBe(TransactionStatus.Settled)
    }
    expect(storedTransaction().status).toBe(TransactionStatus.Settled)
    expect(storedTransaction().date.toString()).toBe('2026-12-10')
  })

  it('deve efetivar dentro da UnitOfWork e manter as tags da transação (RN-0037, RN-0086)', async () => {
    storedTransaction().replaceTags([new UniqueEntityID('tag-1')])

    await sut.execute(request())

    expect(unitOfWork.runs).toBe(1)
    expect(storedTransaction().tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
  })

  it('deve atualizar a data da transação com a data informada na efetivação (RN-0088)', async () => {
    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-12') }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().date.toString()).toBe('2026-12-12')
    expect(storedTransaction().status).toBe(TransactionStatus.Settled)
  })

  it('deve abrir a Fatura da data informada quando a Conta é de cartão (RN-0053, RN-0088, RN-0093)', async () => {
    const accountId = new UniqueEntityID('credit-card')

    await accountsRepository.create(makeCreditCardAccount({ ownerId }, accountId))
    await invoicesRepository.create(makeInvoice({ ownerId, accountId }))
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId, date: LocalDate.parse('2026-12-03'), status: TransactionStatus.Planned }, new UniqueEntityID('card-transaction')),
    )

    const result = await sut.execute(request({ transactionId: 'card-transaction', date: LocalDate.parse('2026-12-04') }))

    expect(result.isRight()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(2)
    expect(invoicesRepository.items[1].period.start.toString()).toBe('2026-12-04')
  })

  it('deve aceitar a data de hoje na efetivação (RN-0088, RN-0131)', async () => {
    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-17') }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().date.toString()).toBe('2026-12-17')
  })

  it('deve recusar a efetivação da transação já "Efetivada" (RN-0086)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, status: TransactionStatus.Settled }, new UniqueEntityID('settled-1')))

    const result = await sut.execute(request({ transactionId: 'settled-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionStatusConflictError)
    }
    expect(transactionsRepository.items[1].status).toBe(TransactionStatus.Settled)
  })

  it('deve recusar a data futura informada na efetivação (RN-0131)', async () => {
    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-18') }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SettledTransactionWithFutureDateError)
    }
    expect(storedTransaction().status).toBe(TransactionStatus.Planned)
    expect(storedTransaction().date.toString()).toBe('2026-12-10')
  })

  it('deve recusar a efetivação sem data da transação "Prevista" com data futura (RN-0131)', async () => {
    await transactionsRepository.create(
      makeTransaction({ ownerId, date: LocalDate.parse('2027-01-05'), status: TransactionStatus.Planned }, new UniqueEntityID('future-1')),
    )

    const result = await sut.execute(request({ transactionId: 'future-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SettledTransactionWithFutureDateError)
    }
    expect(transactionsRepository.items[1].status).toBe(TransactionStatus.Planned)
  })

  it('deve considerar a data atual no fuso do usuário, e não em UTC (RN-0129, RN-0131)', async () => {
    clock.setNow(new Date('2026-12-18T01:30:00Z'))

    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-18') }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SettledTransactionWithFutureDateError)
    }
  })

  it('deve responder ResourceNotFoundError quando a transação não existe', async () => {
    const result = await sut.execute(request({ transactionId: 'missing-transaction' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando a transação é de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute(request({ ownerId: 'owner-b' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(storedTransaction().status).toBe(TransactionStatus.Planned)
  })

  it('deve responder ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    usersRepository.items[0] = makeUser({ deletedAt: new Date('2026-12-01T12:00:00Z') }, ownerId)

    const result = await sut.execute(request())

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(storedTransaction().status).toBe(TransactionStatus.Planned)
  })
})
