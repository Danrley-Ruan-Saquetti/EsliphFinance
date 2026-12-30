import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { ArchivedCategoryError } from '@domain/category/application/use-cases/errors/archived-category-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { SeriesEditor } from '@domain/transaction/application/services/series-editor'
import { TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { EditOccurrenceRequest, EditOccurrenceUseCase } from '@domain/transaction/application/use-cases/edit-occurrence'
import { SeriesDateChangeNotAllowedError } from '@domain/transaction/application/use-cases/errors/series-date-change-not-allowed-error'
import { findTransactionEntries } from '@domain/transaction/application/use-cases/find-transaction-entries'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeCategory } from '@tests/factories/make-category'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction } from '@tests/factories/make-transaction'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const START_DATE = LocalDate.parse('2026-12-10')
const FEBRUARY_10 = LocalDate.parse('2027-02-10')
const ARCHIVED_AT = new Date('2026-12-15T12:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let accountsRepository: InMemoryAccountsRepository
let categoriesRepository: InMemoryCategoriesRepository
let debitCardsRepository: InMemoryDebitCardsRepository
let invoicesRepository: InMemoryInvoicesRepository
let unitOfWork: RecordingUnitOfWork
let recurrence: Recurrence
let sut: EditOccurrenceUseCase

describe('Editar ocorrência', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    accountsRepository = new InMemoryAccountsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    debitCardsRepository = new InMemoryDebitCardsRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    unitOfWork = new RecordingUnitOfWork()

    const transactionEditor = new TransactionEditor(
      accountsRepository,
      categoriesRepository,
      debitCardsRepository,
      new InMemoryUsersRepository(),
      new FakeClock(new Date('2026-12-17T15:00:00Z')),
      invoicesRepository,
      new InMemoryRefundsRepository(transactionsRepository),
      new InMemoryTagsRepository(),
    )

    sut = new EditOccurrenceUseCase(
      { transactionsRepository, recurrencesRepository, accountsRepository, invoicesRepository },
      transactionEditor,
      new SeriesEditor(transactionsRepository, recurrencesRepository, accountsRepository, transactionEditor),
      unitOfWork,
    )

    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Expense, archivedAt: ARCHIVED_AT }, new UniqueEntityID('category-1')))
    await categoriesRepository.create(
      makeCategory({ ownerId, name: 'Antiga', nature: CategoryNature.Expense, archivedAt: ARCHIVED_AT }, new UniqueEntityID('archived-category')),
    )
    await debitCardsRepository.create(
      makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-1'), archivedAt: ARCHIVED_AT }, new UniqueEntityID('debit-card-1')),
    )

    recurrence = await addSeries({ accountId: new UniqueEntityID('account-1'), debitCardId: new UniqueEntityID('debit-card-1') }, 'recurrence-1')
  })

  async function addSeries(override: Parameters<typeof makeStandardRecurrence>[0], id: string): Promise<Recurrence> {
    const series = makeStandardRecurrence(
      { ownerId, startDate: START_DATE, categoryId: new UniqueEntityID('category-1'), amount: Money.fromCents(1000), ...override },
      new UniqueEntityID(id),
    )

    await recurrencesRepository.create(series)
    await transactionsRepository.create(makeTransaction({ ownerId, date: START_DATE, recurrenceId: series.id }, new UniqueEntityID(`marked-${id}`)))

    return series
  }

  function request(override: Partial<EditOccurrenceRequest> = {}): EditOccurrenceRequest {
    return { recurrenceId: 'recurrence-1', occurrenceDate: FEBRUARY_10, ownerId: OWNER_ID, amount: Money.fromCents(2500), ...override }
  }

  async function listedAmounts(): Promise<[string, number][]> {
    const filter = { ownerId: OWNER_ID, from: LocalDate.parse('2027-01-01'), to: LocalDate.parse('2027-03-31') }
    const entries = await findTransactionEntries(transactionsRepository, recurrencesRepository, filter)

    return entries.map(({ transaction }) => [transaction.date.toString(), transaction.amount.amountInCents])
  }

  it('deve gravar só a ocorrência editada, "Prevista" e como exceção, sem escopo informado (RN-0063, RN-0066, RN-0067, RN-0204)', async () => {
    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.isCalculatedOccurrence).toBe(false)
      expect(transactionsRepository.items[1]).toBe(result.value.transaction)
    }
    expect(transactionsRepository.items).toHaveLength(2)
    expect(transactionsRepository.items[1]).toMatchObject({ status: TransactionStatus.Planned, isException: true, occurrenceDate: FEBRUARY_10 })
    expect(transactionsRepository.items[1].recurrenceId?.toString()).toBe('recurrence-1')
    expect(unitOfWork.runs).toBe(1)
  })

  it('deve listar a ocorrência gravada no lugar da calculada, sem repeti-la (RN-0063)', async () => {
    await sut.execute(request())

    expect(await listedAmounts()).toEqual([
      ['2027-01-10', 1000],
      ['2027-02-10', 2500],
      ['2027-03-10', 1000],
    ])
  })

  it('deve levar a ocorrência para a data informada, sem recalcular a data original (RN-0063)', async () => {
    await sut.execute(request({ date: LocalDate.parse('2027-02-15') }))

    expect(await listedAmounts()).toEqual([
      ['2027-01-10', 1000],
      ['2027-02-15', 2500],
      ['2027-03-10', 1000],
    ])
  })

  it('não deve voltar a calcular a ocorrência gravada que foi excluída (RN-0063, RN-0101)', async () => {
    await sut.execute(request())
    await transactionsRepository.delete(transactionsRepository.items[1])

    expect(await listedAmounts()).toEqual([
      ['2027-01-10', 1000],
      ['2027-03-10', 1000],
    ])
  })

  it('deve gravar a ocorrência com a categoria e o cartão de débito arquivados que a repetição já usava (RN-0216)', async () => {
    const result = await sut.execute(request({ categoryId: 'category-1', debitCardId: 'debit-card-1' }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].categoryId?.toString()).toBe('category-1')
    expect(transactionsRepository.items[1].debitCardId?.toString()).toBe('debit-card-1')
  })

  it('deve recusar a troca para outra categoria arquivada, sem gravar a ocorrência (RN-0188, RN-0216)', async () => {
    const result = await sut.execute(request({ categoryId: 'archived-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedCategoryError)
    }
    expect(transactionsRepository.items).toHaveLength(1)
    expect(recurrence.findOccurrence(FEBRUARY_10)).not.toBeNull()
  })

  it('deve recusar o valor zero sem gravar a ocorrência (RN-0041)', async () => {
    await expect(sut.execute(request({ amount: Money.zero() }))).rejects.toBeInstanceOf(InvariantError)

    expect(transactionsRepository.items).toHaveLength(1)
    expect(recurrence.findOccurrence(FEBRUARY_10)).not.toBeNull()
  })

  it('deve abrir a fatura da ocorrência gravada na conta de cartão (RN-0053, RN-0063)', async () => {
    await addSeries({ accountId: new UniqueEntityID('credit-card') }, 'recurrence-2')

    await sut.execute(request({ recurrenceId: 'recurrence-2' }))

    expect(invoicesRepository.items).toHaveLength(1)
    expect(invoicesRepository.items[0].period.closingDate.toString()).toBe('2027-03-03')
  })

  it('deve alterar esta e as futuras sem gravar nenhuma ocorrência e devolver a calculada (RN-0063, RN-0066)', async () => {
    const result = await sut.execute(request({ scope: RecurrenceEditScope.ThisAndFuture }))

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.isCalculatedOccurrence).toBe(true)
      expect(result.value.transaction.amount.amountInCents).toBe(2500)
    }
    expect(transactionsRepository.items).toHaveLength(1)
    expect(await listedAmounts()).toEqual([
      ['2027-01-10', 1000],
      ['2027-02-10', 2500],
      ['2027-03-10', 2500],
    ])
  })

  it.each([RecurrenceEditScope.ThisAndFuture, RecurrenceEditScope.All])('deve recusar a data no escopo "%s", de forma provisória (DA-0040)', async scope => {
    const result = await sut.execute(request({ scope, date: LocalDate.parse('2027-02-15') }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SeriesDateChangeNotAllowedError)
    }
  })

  it.each(Object.values(RecurrenceEditScope))('deve devolver ResourceNotFoundError para a repetição de outro usuário no escopo "%s" (RN-0010, RN-0011)', async scope => {
    const result = await sut.execute(request({ ownerId: 'owner-b', scope }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(await listedAmounts()).toEqual([
      ['2027-01-10', 1000],
      ['2027-02-10', 1000],
      ['2027-03-10', 1000],
    ])
  })

  it.each([
    ['que a frequência não gera', '2027-02-11'],
    ['da transação marcada', '2026-12-10'],
  ])('deve devolver ResourceNotFoundError para a data %s (RN-0061, RN-0063)', async (_, date) => {
    const result = await sut.execute(request({ occurrenceDate: LocalDate.parse(date) }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve devolver ResourceNotFoundError para a ocorrência já gravada, que é editada pelo próprio id (RN-0063)', async () => {
    await sut.execute(request())

    const result = await sut.execute(request({ amount: Money.fromCents(9900) }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(2)
  })
})
