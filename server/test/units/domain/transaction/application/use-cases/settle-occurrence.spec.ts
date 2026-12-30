import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { SettleOccurrenceRequest, SettleOccurrenceUseCase } from '@domain/transaction/application/use-cases/settle-occurrence'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeCreditCardAccount } from '@tests/factories/make-account'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const JANUARY_10 = LocalDate.parse('2027-01-10')
const FEBRUARY_10 = LocalDate.parse('2027-02-10')
const MARCH_10 = LocalDate.parse('2027-03-10')

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let accountsRepository: InMemoryAccountsRepository
let invoicesRepository: InMemoryInvoicesRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let sut: SettleOccurrenceUseCase

describe('Efetivar ocorrência', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    accountsRepository = new InMemoryAccountsRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(new Date('2027-02-10T15:00:00Z'))
    unitOfWork = new RecordingUnitOfWork()

    sut = new SettleOccurrenceUseCase(
      { transactionsRepository, recurrencesRepository, accountsRepository, invoicesRepository },
      usersRepository,
      clock,
      unitOfWork,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))
    await addSeries('recurrence-1', 'account-1')
  })

  async function addSeries(id: string, accountId: string): Promise<void> {
    await recurrencesRepository.create(
      makeStandardRecurrence(
        {
          ownerId,
          accountId: new UniqueEntityID(accountId),
          startDate: LocalDate.parse('2026-12-10'),
          amount: Money.fromCents(1000),
          tagIds: [new UniqueEntityID('tag-1')],
        },
        new UniqueEntityID(id),
      ),
    )
  }

  function request(override: Partial<SettleOccurrenceRequest> = {}): SettleOccurrenceRequest {
    return { recurrenceId: 'recurrence-1', occurrenceDate: JANUARY_10, ownerId: OWNER_ID, ...override }
  }

  function calculatedDates(): string[] {
    return recurrencesRepository.items[0].listOccurrences({ to: MARCH_10 }).map(({ date }) => date.toString())
  }

  it('deve gravar a ocorrência como "Efetivada", com os dados da série, que deixa de calculá-la (RN-0063, RN-0086)', async () => {
    const result = await sut.execute(request())

    const [stored] = transactionsRepository.items

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.transaction.id.equals(stored.id)).toBe(true)
    }
    expect(transactionsRepository.items).toHaveLength(1)
    expect(stored.status).toBe(TransactionStatus.Settled)
    expect(stored.date.toString()).toBe('2027-01-10')
    expect(stored.amount.amountInCents).toBe(1000)
    expect(stored.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
    expect(stored.recurrenceId?.toString()).toBe('recurrence-1')
    expect(calculatedDates()).toEqual(['2027-02-10', '2027-03-10'])
    expect(unitOfWork.runs).toBe(1)
  })

  it('deve aplicar a data informada só à ocorrência, mantendo a data original e as datas da série (RN-0088)', async () => {
    const result = await sut.execute(request({ date: LocalDate.parse('2027-01-13') }))

    const [stored] = transactionsRepository.items

    expect(result.isRight()).toBe(true)
    expect(stored.date.toString()).toBe('2027-01-13')
    expect(stored.occurrenceDate?.toString()).toBe('2027-01-10')
    expect(calculatedDates()).toEqual(['2027-02-10', '2027-03-10'])
  })

  it('deve efetivar sem tornar a ocorrência uma exceção da série (RN-0067)', async () => {
    await sut.execute(request())

    expect(transactionsRepository.items[0].isException).toBe(false)
  })

  it('deve efetivar a ocorrência de hoje sem data informada (RN-0131)', async () => {
    const result = await sut.execute(request({ occurrenceDate: FEBRUARY_10 }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[0].date.toString()).toBe('2027-02-10')
  })

  it('deve efetivar a ocorrência futura quando a data informada não é futura (RN-0088, RN-0131)', async () => {
    const result = await sut.execute(request({ occurrenceDate: MARCH_10, date: FEBRUARY_10 }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[0].date.toString()).toBe('2027-02-10')
    expect(calculatedDates()).toEqual(['2027-01-10', '2027-02-10'])
  })

  it.each([
    { scenario: 'a ocorrência é futura e nenhuma data é informada', override: { occurrenceDate: MARCH_10 } },
    { scenario: 'a data informada é futura', override: { date: LocalDate.parse('2027-02-11') } },
  ])('deve recusar a efetivação e não gravar nada quando $scenario (RN-0131)', async ({ override }) => {
    const result = await sut.execute(request(override))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SettledTransactionWithFutureDateError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
    expect(calculatedDates()).toEqual(['2027-01-10', '2027-02-10', '2027-03-10'])
  })

  it('deve considerar a data atual no fuso do usuário, e não em UTC (RN-0129, RN-0131)', async () => {
    clock.setNow(new Date('2027-02-10T01:30:00Z'))

    const result = await sut.execute(request({ occurrenceDate: FEBRUARY_10 }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SettledTransactionWithFutureDateError)
    }
  })

  it('deve abrir a Fatura da data informada quando a Conta é de cartão (RN-0053, RN-0088)', async () => {
    await addSeries('card-recurrence', 'credit-card')
    await sut.execute(request({ recurrenceId: 'card-recurrence', date: LocalDate.parse('2027-02-05') }))

    expect(invoicesRepository.items).toHaveLength(1)
    expect(invoicesRepository.items[0].period.start.toString()).toBe('2027-02-04')
  })

  it('deve responder ResourceNotFoundError e não gravar de novo quando a ocorrência já foi efetivada (RN-0063, RN-0086)', async () => {
    await sut.execute(request())

    const result = await sut.execute(request())

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(1)
  })

  it.each([
    { scenario: 'a repetição não existe', override: { recurrenceId: 'missing' } },
    { scenario: 'a série não gera a data', override: { occurrenceDate: LocalDate.parse('2027-01-11') } },
    { scenario: 'a repetição é de outro usuário (RN-0010, RN-0011)', override: { ownerId: 'owner-b' } },
  ])('deve responder ResourceNotFoundError quando $scenario', async ({ override }) => {
    const result = await sut.execute(request(override))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando o usuário foi excluído (RN-0012)', async () => {
    usersRepository.items[0] = makeUser({ deletedAt: new Date('2027-01-01T12:00:00Z') }, ownerId)

    const result = await sut.execute(request())

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })
})
