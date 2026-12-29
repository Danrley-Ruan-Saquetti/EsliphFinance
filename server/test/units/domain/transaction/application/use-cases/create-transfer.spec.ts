import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { ArchivedAccountError } from '@domain/account/application/use-cases/errors/archived-account-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { CreateTransferRequest, CreateTransferUseCase } from '@domain/transaction/application/use-cases/create-transfer'
import { RecurrenceStartOutsideFrequencyError } from '@domain/transaction/application/use-cases/errors/recurrence-start-outside-frequency-error'
import { TransferSameAccountError } from '@domain/transaction/application/use-cases/errors/transfer-same-account-error'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeTag } from '@tests/factories/make-tag'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')
const END_OF_MONTH = LocalDate.parse('2026-12-31')

class FailingTransactionsRepository extends InMemoryTransactionsRepository {
  create(_transaction: Transaction): Promise<void> {
    return Promise.reject(new Error('falha simulada na gravação'))
  }
}

let transactionsRepository: InMemoryTransactionsRepository
let accountsRepository: InMemoryAccountsRepository
let usersRepository: InMemoryUsersRepository
let tagsRepository: InMemoryTagsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let sut: CreateTransferUseCase

describe('Criar transferência', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    usersRepository = new InMemoryUsersRepository()
    tagsRepository = new InMemoryTagsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    unitOfWork = new RecordingUnitOfWork()
    sut = new CreateTransferUseCase(transactionsRepository, accountsRepository, usersRepository, clock, unitOfWork, tagsRepository, recurrencesRepository)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId, initialBalance: Money.fromCents(100000) }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId, name: 'Poupança', initialBalance: Money.fromCents(50000) }, new UniqueEntityID('account-2')))
    await tagsRepository.create(makeTag({ ownerId, name: 'Reserva' }, new UniqueEntityID('tag-1')))
    await tagsRepository.create(makeTag({ ownerId: otherOwnerId, name: 'Alheia' }, new UniqueEntityID('other-tag')))
  })

  function request(override: Partial<CreateTransferRequest> = {}): CreateTransferRequest {
    return {
      ownerId: OWNER_ID,
      accountId: 'account-1',
      destinationAccountId: 'account-2',
      amount: Money.fromCents(30000),
      description: 'Reserva',
      date: LocalDate.parse('2026-12-10'),
      ...override,
    }
  }

  async function settledSum(accountId: string): Promise<number> {
    const totals = await transactionsRepository.sumSignedAmountsByAccountId(accountId, END_OF_MONTH)

    return totals.settled.amountInCents
  }

  it('deve criar a transferência com a conta de origem, a conta de destino e sem categoria (RN-0039, RN-0043, RN-0044)', async () => {
    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items).toHaveLength(1)
    expect(transactionsRepository.items[0].type).toBe(TransactionType.Transfer)
    expect(transactionsRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
    expect(transactionsRepository.items[0].accountId.toString()).toBe('account-1')
    expect(transactionsRepository.items[0].destinationAccountId?.toString()).toBe('account-2')
    expect(transactionsRepository.items[0].categoryId).toBeNull()
    expect(transactionsRepository.items[0].debitCardId).toBeNull()
    expect(transactionsRepository.items[0].amount.amountInCents).toBe(30000)
    expect(transactionsRepository.items[0].description).toBe('Reserva')
  })

  it.each([
    ['origem', 0],
    ['destino', 1],
  ])('deve recusar a conta arquivada na %s, sem criar a transferência (RN-0188)', async (_, index) => {
    accountsRepository.items[index].archive(new Date('2026-12-01T12:00:00Z'))

    const result = await sut.execute(request())

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedAccountError)
    }

    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve criar a transferência sem descrição (RN-0040)', async () => {
    await sut.execute(request({ description: undefined }))

    expect(transactionsRepository.items[0].description).toBeNull()
  })

  it('deve definir a origem "Manual" (RN-0155, RN-0156)', async () => {
    await sut.execute(request())

    expect(transactionsRepository.items[0].origin).toBe(TransactionOrigin.Manual)
  })

  it('deve debitar a origem e creditar o destino pelo mesmo valor, sem mudar a soma dos saldos, quando "Efetivada" (RN-0021, RN-0044)', async () => {
    await sut.execute(request())

    const origin = await settledSum('account-1')
    const destination = await settledSum('account-2')

    expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Settled)
    expect(origin).toBe(-30000)
    expect(destination).toBe(30000)
    expect(origin + destination).toBe(0)
  })

  it('deve criar como "Prevista" a transferência com data futura (RN-0049, RN-0131)', async () => {
    await sut.execute(request({ date: LocalDate.parse('2026-12-18') }))

    expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Planned)
  })

  it('deve criar como "Prevista" a transferência passada quando o usuário prefere (RN-0130)', async () => {
    usersRepository.items[0].setCreatePastTransactionsAsPlanned(true)

    await sut.execute(request())

    expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Planned)
  })

  it('deve recusar a transferência em que a origem é o destino, sem persistir (RN-0046)', async () => {
    const result = await sut.execute(request({ destinationAccountId: 'account-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransferSameAccountError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it.each([
    ['de origem', { accountId: 'credit-card-account' }],
    ['de destino', { destinationAccountId: 'credit-card-account' }],
  ])('deve recusar a conta %s de grupo "Cartão de Crédito", sem persistir (RN-0045)', async (_, override) => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card-account')))

    const result = await sut.execute(request(override))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it.each([
    ['de origem', { accountId: 'foreign-account' }],
    ['de destino', { destinationAccountId: 'foreign-account' }],
  ])('deve responder como inexistente a conta %s de outro usuário (RN-0010, RN-0011)', async (_, override) => {
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('foreign-account')))

    const result = await sut.execute(request(override))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando a conta de destino não existe', async () => {
    const result = await sut.execute(request({ destinationAccountId: 'missing-account' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute(request({ ownerId: 'missing-user' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it.each([0, -1])('deve recusar o valor %i sem persistir a transferência (RN-0041)', async amountInCents => {
    await expect(sut.execute(request({ amount: Money.fromCents(amountInCents) }))).rejects.toThrow(InvariantError)
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve gravar a transferência dentro da UnitOfWork (RNF-0008)', async () => {
    await sut.execute(request())

    expect(unitOfWork.runs).toBe(1)
  })

  it('não deve alterar o saldo de nenhuma das contas quando a gravação falha (RNF-0008)', async () => {
    transactionsRepository = new FailingTransactionsRepository()
    sut = new CreateTransferUseCase(transactionsRepository, accountsRepository, usersRepository, clock, unitOfWork, tagsRepository, recurrencesRepository)

    await expect(sut.execute(request())).rejects.toThrow('falha simulada na gravação')
    expect(await settledSum('account-1')).toBe(0)
    expect(await settledSum('account-2')).toBe(0)
  })

  it('deve gravar a transferência com tags (RN-0037)', async () => {
    await sut.execute(request({ tagIds: ['tag-1'] }))

    expect(transactionsRepository.items[0].tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
  })

  it('deve responder como inexistente a tag de outro usuário e não gravar a transferência (RN-0010, RN-0011)', async () => {
    const result = await sut.execute(request({ tagIds: ['other-tag'] }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve gravar só a transferência marcada e a série "Padrão" com as duas contas (RN-0059, RN-0060, RN-0063)', async () => {
    const recurrence = { type: RecurrenceType.Standard, frequency: RecurrenceFrequency.Monthly } as const

    const result = await sut.execute(request({ tagIds: ['tag-1'], recurrence }))

    expect(result.isRight() && result.value.installments).toEqual([])
    expect(transactionsRepository.items).toHaveLength(1)
    expect(transactionsRepository.items[0].recurrenceId).toEqual(recurrencesRepository.items[0].id)

    const [occurrence] = recurrencesRepository.items[0].listOccurrences({ to: LocalDate.parse('2027-01-31') })

    expect(occurrence.type).toBe(TransactionType.Transfer)
    expect(occurrence.accountId.toString()).toBe('account-1')
    expect(occurrence.destinationAccountId?.toString()).toBe('account-2')
    expect(occurrence.categoryId).toBeNull()
    expect(occurrence.date.toString()).toBe('2027-01-10')
    expect(occurrence.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
  })

  it('deve recusar, de forma provisória, a data que não pertence à frequência e não gravar nada (DA-0014)', async () => {
    const recurrence = { type: RecurrenceType.Standard, frequency: RecurrenceFrequency.EndOfMonth } as const

    const result = await sut.execute(request({ recurrence }))

    expect(result.value).toBeInstanceOf(RecurrenceStartOutsideFrequencyError)
    expect(transactionsRepository.items).toHaveLength(0)
    expect(recurrencesRepository.items).toHaveLength(0)
  })

  it('deve gerar as parcelas da transferência com as duas contas, a data e a situação de cada uma (RN-0059, RN-0064, RN-0065, RN-0197, RN-0049)', async () => {
    const recurrence = { type: RecurrenceType.Installments, installmentCount: 3 } as const

    const result = await sut.execute(request({ amount: Money.fromCents(10000), recurrence }))

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.installments).toEqual(transactionsRepository.items)
    }

    expect(recurrencesRepository.items).toHaveLength(1)
    expect(unitOfWork.runs).toBe(1)

    expect(
      transactionsRepository.items.map(transaction => [
        transaction.destinationAccountId?.toString(),
        transaction.installment?.number,
        transaction.amount.amountInCents,
        transaction.date.toString(),
        transaction.status,
      ]),
    ).toEqual([
      ['account-2', 1, 3334, '2026-12-10', TransactionStatus.Settled],
      ['account-2', 2, 3333, '2027-01-10', TransactionStatus.Planned],
      ['account-2', 3, 3333, '2027-02-10', TransactionStatus.Planned],
    ])
  })
})
