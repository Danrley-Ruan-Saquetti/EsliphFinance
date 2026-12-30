import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RemoveSeriesRequest, SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'

const ownerId = new UniqueEntityID('owner-a')
const recurrenceId = new UniqueEntityID('recurrence-1')

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let refundsRepository: InMemoryRefundsRepository
let sut: SeriesRemover

describe('SeriesRemover', () => {
  beforeEach(() => {
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    sut = new SeriesRemover(transactionsRepository, recurrencesRepository, refundsRepository, new InMemoryAccountsRepository())
  })

  function savedIds(): string[] {
    return transactionsRepository.items.map(({ id }) => id.toString())
  }

  describe('parcelas', () => {
    beforeEach(async () => {
      const recurrence = Recurrence.create({ ownerId, type: RecurrenceType.Installments, installmentCount: 3 }, recurrenceId)

      await recurrencesRepository.create(recurrence)

      for (const { installment, amount, date } of recurrence.planInstallments(Money.fromCents(10000), LocalDate.parse('2026-12-10'))) {
        const id = new UniqueEntityID(`installment-${installment.number}`)

        await transactionsRepository.create(makeTransaction({ ownerId, installment, amount, date }, id))
        await refundsRepository.create(makeRefund({ ownerId, transactionId: id }))
      }
    })

    function request(override: Partial<RemoveSeriesRequest> = {}): RemoveSeriesRequest {
      return { recurrenceId: 'recurrence-1', ownerId: 'owner-a', target: { transactionId: 'installment-2' }, scope: RecurrenceEditScope.All, ...override }
    }

    it('deve excluir a repetição e todas as parcelas, com os estornos delas (RN-0066, RN-0101)', async () => {
      const result = await sut.remove(request())

      expect(result.isRight()).toBe(true)
      expect(savedIds()).toEqual([])
      expect(refundsRepository.items).toEqual([])
      expect(recurrencesRepository.items).toEqual([])
    })

    it('deve excluir esta e as futuras, preservando as anteriores com o número, o total e os estornos (RN-0064, RN-0066, RN-0101)', async () => {
      await sut.remove(request({ scope: RecurrenceEditScope.ThisAndFuture }))

      expect(savedIds()).toEqual(['installment-1'])
      expect(transactionsRepository.items[0].installment).toMatchObject({ number: 1, total: 3 })
      expect(refundsRepository.items.map(({ transactionId }) => transactionId.toString())).toEqual(['installment-1'])
      expect(recurrencesRepository.items).toHaveLength(1)
    })

    it('deve excluir também a repetição quando esta e as futuras são todas as parcelas (RN-0066)', async () => {
      await sut.remove(request({ target: { transactionId: 'installment-1' }, scope: RecurrenceEditScope.ThisAndFuture }))

      expect(savedIds()).toEqual([])
      expect(recurrencesRepository.items).toEqual([])
    })

    it('não deve excluir nada quando a repetição é de outro usuário (RN-0010, RN-0011)', async () => {
      const result = await sut.remove(request({ ownerId: 'owner-b' }))

      expect(result.isLeft()).toBe(true)
      if (result.isLeft()) {
        expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      }

      expect(savedIds()).toHaveLength(3)
      expect(recurrencesRepository.items).toHaveLength(1)
    })
  })

  describe('padrão', () => {
    const until = LocalDate.parse('2027-05-31')
    const february = LocalDate.parse('2027-02-10')
    const march = LocalDate.parse('2027-03-10')

    beforeEach(async () => {
      await recurrencesRepository.create(makeStandardRecurrence({ ownerId, savedDates: [march] }, recurrenceId))
      await transactionsRepository.create(makeTransaction({ ownerId, recurrenceId }, new UniqueEntityID('marked')))
      await transactionsRepository.create(
        makeTransaction({ ownerId, recurrenceId, date: LocalDate.parse('2027-01-20'), occurrenceDate: march, isException: true }, new UniqueEntityID('march')),
      )
      await transactionsRepository.create(makeTransaction({ ownerId }, new UniqueEntityID('unrelated')))
    })

    function request(override: Partial<RemoveSeriesRequest> = {}): RemoveSeriesRequest {
      return { recurrenceId: 'recurrence-1', ownerId: 'owner-a', target: { occurrenceDate: february }, scope: RecurrenceEditScope.All, ...override }
    }

    function calculatedDates(): string[] {
      return recurrencesRepository.items.flatMap(recurrence => recurrence.listOccurrences({ to: until })).map(({ date }) => date.toString())
    }

    async function splitAtFebruary(): Promise<void> {
      const next = recurrencesRepository.items[0].splitAt(february)

      await recurrencesRepository.create(next)

      transactionsRepository.items[1].moveToRecurrence(next.id)
    }

    it('deve excluir a série e todas as ocorrências gravadas, mantendo as outras transações (RN-0066, RN-0101)', async () => {
      const result = await sut.remove(request())

      expect(result.isRight()).toBe(true)
      expect(savedIds()).toEqual(['unrelated'])
      expect(recurrencesRepository.items).toEqual([])
    })

    it('deve encerrar a série antes da ocorrência e preservar as anteriores (RN-0066)', async () => {
      await sut.remove(request({ scope: RecurrenceEditScope.ThisAndFuture }))

      expect(savedIds()).toEqual(['marked', 'unrelated'])
      expect(calculatedDates()).toEqual(['2027-01-10'])
      expect(recurrencesRepository.items[0].series?.endDate?.toString()).toBe('2027-01-10')
    })

    it('deve partir da data original da ocorrência gravada, e não da data editada (RN-0066)', async () => {
      await sut.remove(request({ target: { transactionId: 'march' }, scope: RecurrenceEditScope.ThisAndFuture }))

      expect(savedIds()).toEqual(['marked', 'unrelated'])
      expect(calculatedDates()).toEqual(['2027-01-10', '2027-02-10'])
    })

    it('deve excluir a série inteira quando esta e as futuras partem da transação marcada (RN-0066)', async () => {
      await sut.remove(request({ target: { transactionId: 'marked' }, scope: RecurrenceEditScope.ThisAndFuture }))

      expect(savedIds()).toEqual(['unrelated'])
      expect(recurrencesRepository.items).toEqual([])
    })

    it('deve excluir todos os trechos da série dividida (RN-0066)', async () => {
      await splitAtFebruary()

      await sut.remove(request())

      expect(savedIds()).toEqual(['unrelated'])
      expect(recurrencesRepository.items).toEqual([])
    })

    it('deve excluir o trecho que começa na ocorrência e manter o anterior como estava (RN-0066)', async () => {
      await splitAtFebruary()

      await sut.remove(request({ scope: RecurrenceEditScope.ThisAndFuture }))

      expect(savedIds()).toEqual(['marked', 'unrelated'])
      expect(recurrencesRepository.items.map(({ id }) => id.toString())).toEqual(['recurrence-1'])
      expect(calculatedDates()).toEqual(['2027-01-10'])
    })

    it('deve encerrar o trecho da ocorrência e excluir os seguintes (RN-0066)', async () => {
      await splitAtFebruary()

      await sut.remove(request({ target: { occurrenceDate: LocalDate.parse('2027-01-10') }, scope: RecurrenceEditScope.ThisAndFuture }))

      expect(savedIds()).toEqual(['marked', 'unrelated'])
      expect(recurrencesRepository.items).toHaveLength(1)
      expect(calculatedDates()).toEqual([])
    })

    it('deve responder ResourceNotFoundError quando a série não calcula a data, sem excluir nada (RN-0063)', async () => {
      const result = await sut.remove(request({ target: { occurrenceDate: march } }))

      expect(result.isLeft()).toBe(true)
      if (result.isLeft()) {
        expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      }

      expect(savedIds()).toHaveLength(3)
    })
  })
})
