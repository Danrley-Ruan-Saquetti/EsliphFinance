import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { ListTransactionsRequest, ListTransactionsUseCase } from '@domain/transaction/application/use-cases/list-transactions'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'

const ownerA = new UniqueEntityID('owner-a')
const ownerB = new UniqueEntityID('owner-b')
const accountA1 = new UniqueEntityID('account-a1')
const accountA2 = new UniqueEntityID('account-a2')
const accountB1 = new UniqueEntityID('account-b1')
const december = { from: LocalDate.parse('2026-12-01'), to: LocalDate.parse('2026-12-31') }

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let accountsRepository: InMemoryAccountsRepository
let sut: ListTransactionsUseCase

describe('Listar transações', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new ListTransactionsUseCase(transactionsRepository, accountsRepository, recurrencesRepository)

    await accountsRepository.create(makeAccount({ ownerId: ownerA }, accountA1))
    await accountsRepository.create(makeAccount({ ownerId: ownerA }, accountA2))
    await accountsRepository.create(makeAccount({ ownerId: ownerB }, accountB1))
  })

  it('deve listar só as transações do usuário, sem as de outro usuário (RN-0010, RN-0011)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, description: 'Minha' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerB, accountId: accountB1, description: 'Alheia' }))

    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.entries.map(({ transaction }) => transaction.description)).toEqual(['Minha'])
  })

  it('deve listar só as transações com data dentro do intervalo, incluindo os dois extremos', async () => {
    for (const date of ['2026-11-30', '2026-12-01', '2026-12-15', '2026-12-31', '2027-01-01']) {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse(date), description: date }))
    }

    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.entries.map(({ transaction }) => transaction.description)).toEqual(['2026-12-01', '2026-12-15', '2026-12-31'])
  })

  it('deve listar as transações da conta arquivada (RN-0025)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, description: 'Antiga' }))

    accountsRepository.items[0].archive(new Date('2026-12-20T12:00:00Z'))

    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a1', ...december })

    expect(result.isRight() && result.value.entries.map(({ transaction }) => transaction.description)).toEqual(['Antiga'])
  })

  it('deve ordenar pela data, depois pela criação e depois pelo id', async () => {
    const createdAt = new Date('2026-12-17T10:00:00Z')

    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-20'), description: 'Dia 20' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-05'), description: 'Dia 5, depois', createdAt: new Date('2026-12-17T11:00:00Z') }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-05'), description: 'Dia 5, id b', createdAt }, new UniqueEntityID('id-b')))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-05'), description: 'Dia 5, id a', createdAt }, new UniqueEntityID('id-a')))

    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.entries.map(({ transaction }) => transaction.description)).toEqual(['Dia 5, id a', 'Dia 5, id b', 'Dia 5, depois', 'Dia 20'])
  })

  it('deve filtrar pela conta informada', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, description: 'Conta 1' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA2, description: 'Conta 2' }))

    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a2', ...december })

    expect(result.isRight() && result.value.entries.map(({ transaction }) => transaction.description)).toEqual(['Conta 2'])
  })

  it('deve listar a transferência no filtro pela conta de origem e pela conta de destino (RN-0044)', async () => {
    await transactionsRepository.create(makeTransfer({ ownerId: ownerA, accountId: accountA1, destinationAccountId: accountA2, description: 'Reserva' }))

    const byOrigin = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a1', ...december })
    const byDestination = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a2', ...december })

    expect(byOrigin.isRight() && byOrigin.value.entries.map(({ transaction }) => transaction.description)).toEqual(['Reserva'])
    expect(byDestination.isRight() && byDestination.value.entries.map(({ transaction }) => transaction.description)).toEqual(['Reserva'])
  })

  it('deve aplicar o filtro pela conta junto com o intervalo de datas', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA2, date: LocalDate.parse('2026-12-10'), description: 'No intervalo' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA2, date: LocalDate.parse('2027-01-10'), description: 'Fora do intervalo' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-10'), description: 'Outra conta' }))

    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a2', ...december })

    expect(result.isRight() && result.value.entries.map(({ transaction }) => transaction.description)).toEqual(['No intervalo'])
  })

  it('deve recusar com "não encontrada" o filtro pela conta de outro usuário (RN-0011)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerB, accountId: accountB1 }))

    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'account-b1', ...december })

    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve recusar com "não encontrada" o filtro por conta inexistente', async () => {
    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'missing-account', ...december })

    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  describe('com ocorrências calculadas', () => {
    async function listDescriptions(request: Partial<ListTransactionsRequest> = {}): Promise<(string | null)[]> {
      const result = await sut.execute({ ownerId: 'owner-a', ...december, ...request })

      if (result.isLeft()) {
        throw result.value
      }

      return result.value.entries.map(({ transaction }) => transaction.description)
    }

    it('deve juntar as ocorrências do intervalo, "Previstas" e marcadas como calculadas, às transações gravadas (RN-0063, RN-0204)', async () => {
      const recurrence = makeStandardRecurrence({ ownerId: ownerA, accountId: accountA1, startDate: LocalDate.parse('2026-12-01'), frequency: RecurrenceFrequency.EveryTwoWeeks })

      await recurrencesRepository.create(recurrence)
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-01'), recurrenceId: recurrence.id }))
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-20') }))

      const result = await sut.execute({ ownerId: 'owner-a', ...december })

      expect(result.isRight()).toBe(true)
      if (result.isRight()) {
        expect(result.value.entries.map(({ transaction, isCalculatedOccurrence }) => [transaction.date.toString(), transaction.status, isCalculatedOccurrence])).toEqual([
          ['2026-12-01', TransactionStatus.Settled, false],
          ['2026-12-15', TransactionStatus.Planned, true],
          ['2026-12-20', TransactionStatus.Settled, false],
          ['2026-12-29', TransactionStatus.Planned, true],
        ])
      }
    })

    it('deve listar dez anos à frente sem gravar nada (RN-0063)', async () => {
      await recurrencesRepository.create(makeStandardRecurrence({ ownerId: ownerA, accountId: accountA1 }))

      const descriptions = await listDescriptions({ to: LocalDate.parse('2036-12-31') })

      expect(descriptions).toHaveLength(120)
      expect(transactionsRepository.items).toHaveLength(0)
    })

    it('deve manter a mesma ordem entre chamadas quando a data e a criação empatam', async () => {
      const createdAt = new Date('2026-12-01T10:00:00Z')
      const tied = { ownerId: ownerA, accountId: accountA1, createdAt }
      const series = { ...tied, startDate: LocalDate.parse('2026-11-10') }

      await recurrencesRepository.create(makeStandardRecurrence({ ...series, description: 'Série c' }, new UniqueEntityID('id-c')))
      await recurrencesRepository.create(makeStandardRecurrence({ ...series, description: 'Série a' }, new UniqueEntityID('id-a')))
      await transactionsRepository.create(makeTransaction({ ...tied, date: LocalDate.parse('2026-12-10'), description: 'Gravada b' }, new UniqueEntityID('id-b')))

      const first = await listDescriptions()
      const second = await listDescriptions()

      expect(first).toEqual(['Série a', 'Gravada b', 'Série c'])
      expect(second).toEqual(first)
    })

    it('deve listar só as ocorrências das repetições do usuário (RN-0010, RN-0011)', async () => {
      const startDate = LocalDate.parse('2026-11-10')

      await recurrencesRepository.create(makeStandardRecurrence({ ownerId: ownerA, accountId: accountA1, startDate, description: 'Minha' }))
      await recurrencesRepository.create(makeStandardRecurrence({ ownerId: ownerB, accountId: accountB1, startDate, description: 'Alheia' }))

      expect(await listDescriptions()).toEqual(['Minha'])
    })

    it('deve filtrar as ocorrências pela conta, com a transferência nas duas pontas (RN-0044)', async () => {
      const series = { ownerId: ownerA, startDate: LocalDate.parse('2026-11-10') }

      await recurrencesRepository.create(makeStandardRecurrence({ ...series, accountId: accountA1, description: 'Aluguel', createdAt: new Date('2026-11-01T10:00:00Z') }))
      await recurrencesRepository.create(
        makeStandardRecurrence({
          ...series,
          type: TransactionType.Transfer,
          categoryId: null,
          accountId: accountA1,
          destinationAccountId: accountA2,
          description: 'Reserva',
          createdAt: new Date('2026-11-02T10:00:00Z'),
        }),
      )

      expect(await listDescriptions({ accountId: 'account-a1' })).toEqual(['Aluguel', 'Reserva'])
      expect(await listDescriptions({ accountId: 'account-a2' })).toEqual(['Reserva'])
    })

    it('deve deixar fora a série que começa depois ou termina antes do intervalo (RN-0062)', async () => {
      await recurrencesRepository.create(makeStandardRecurrence({ ownerId: ownerA, accountId: accountA1, startDate: LocalDate.parse('2027-01-01') }))
      await recurrencesRepository.create(
        makeStandardRecurrence({ ownerId: ownerA, accountId: accountA1, startDate: LocalDate.parse('2026-01-10'), endDate: LocalDate.parse('2026-11-30') }),
      )

      expect(await listDescriptions()).toEqual([])
    })
  })

  it('deve responder a lista vazia quando não há transação no intervalo', async () => {
    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.entries).toEqual([])
  })
})
