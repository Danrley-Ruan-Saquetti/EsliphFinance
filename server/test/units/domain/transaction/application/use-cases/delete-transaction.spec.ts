import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { DeleteTransactionUseCase } from '@domain/transaction/application/use-cases/delete-transaction'
import { IncompatibleTransactionFieldError } from '@domain/transaction/application/use-cases/errors/incompatible-transaction-field-error'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'

const ownerId = new UniqueEntityID('owner-a')

let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let sut: DeleteTransactionUseCase

describe('Excluir transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    recurrencesRepository = new InMemoryRecurrencesRepository()

    const seriesRemover = new SeriesRemover(transactionsRepository, recurrencesRepository, refundsRepository, new InMemoryAccountsRepository())

    sut = new DeleteTransactionUseCase(transactionsRepository, refundsRepository, seriesRemover, new InMemoryUnitOfWork())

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

  it('deve responder IncompatibleTransactionFieldError quando o escopo da série vem na transação que não se repete (RN-0066)', async () => {
    const result = await sut.execute({ transactionId: 'transaction-1', ownerId: 'owner-a', scope: RecurrenceEditScope.All })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleTransactionFieldError)
    }

    expect(transactionsRepository.items).toHaveLength(2)
  })

  describe('na série', () => {
    const occurrenceDate = LocalDate.parse('2027-01-10')

    beforeEach(async () => {
      const recurrenceId = new UniqueEntityID('recurrence-1')

      await recurrencesRepository.create(makeStandardRecurrence({ ownerId, savedDates: [occurrenceDate] }, recurrenceId))
      await transactionsRepository.create(makeTransaction({ ownerId, recurrenceId }, new UniqueEntityID('marked')))
      await transactionsRepository.create(makeTransaction({ ownerId, recurrenceId, occurrenceDate, date: occurrenceDate }, new UniqueEntityID('january')))
    })

    function calculatedDates(): string[] {
      const until = LocalDate.parse('2027-03-31')

      return recurrencesRepository.items.flatMap(recurrence => recurrence.listOccurrences({ to: until })).map(({ date }) => date.toString())
    }

    it('deve excluir somente a ocorrência gravada, e a série continua gerando as demais (RN-0066)', async () => {
      await sut.execute({ transactionId: 'january', ownerId: 'owner-a', scope: RecurrenceEditScope.OnlyThis })

      expect(transactionsRepository.items.map(({ id }) => id.toString())).toEqual(['transaction-1', 'transaction-2', 'marked'])
      expect(calculatedDates()).toEqual(['2027-02-10', '2027-03-10'])
    })

    it('deve excluir esta e as futuras a partir da ocorrência gravada (RN-0066)', async () => {
      await sut.execute({ transactionId: 'january', ownerId: 'owner-a', scope: RecurrenceEditScope.ThisAndFuture })

      expect(transactionsRepository.items.map(({ id }) => id.toString())).toEqual(['transaction-1', 'transaction-2', 'marked'])
      expect(calculatedDates()).toEqual([])
    })

    it('deve excluir a série inteira com o escopo "Todas" (RN-0066, RN-0101)', async () => {
      await sut.execute({ transactionId: 'january', ownerId: 'owner-a', scope: RecurrenceEditScope.All })

      expect(transactionsRepository.items.map(({ id }) => id.toString())).toEqual(['transaction-1', 'transaction-2'])
      expect(recurrencesRepository.items).toHaveLength(0)
    })

    it('deve responder como inexistente a transação de outro usuário, sem excluir a série (RN-0010, RN-0011)', async () => {
      const result = await sut.execute({ transactionId: 'january', ownerId: 'owner-b', scope: RecurrenceEditScope.All })

      expect(result.isLeft()).toBe(true)
      if (result.isLeft()) {
        expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      }

      expect(transactionsRepository.items).toHaveLength(4)
      expect(recurrencesRepository.items).toHaveLength(1)
    })
  })
})
