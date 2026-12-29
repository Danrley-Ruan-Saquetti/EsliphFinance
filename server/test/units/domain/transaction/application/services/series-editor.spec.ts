import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { EditSeriesRequest, SeriesEditor } from '@domain/transaction/application/services/series-editor'
import { TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { IncompatibleDebitCardError } from '@domain/transaction/application/use-cases/errors/incompatible-debit-card-error'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'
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
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const categoryId = new UniqueEntityID('category-1')
const NEW_AMOUNT = Money.fromCents(2500)

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let invoicesRepository: InMemoryInvoicesRepository
let refundsRepository: InMemoryRefundsRepository
let debitCardsRepository: InMemoryDebitCardsRepository
let sut: SeriesEditor

describe('SeriesEditor', () => {
  beforeEach(async () => {
    const accountsRepository = new InMemoryAccountsRepository()
    const categoriesRepository = new InMemoryCategoriesRepository()

    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    debitCardsRepository = new InMemoryDebitCardsRepository()

    const transactionEditor = new TransactionEditor(
      accountsRepository,
      categoriesRepository,
      debitCardsRepository,
      new InMemoryUsersRepository(),
      new FakeClock(new Date('2026-12-17T15:00:00Z')),
      invoicesRepository,
      refundsRepository,
      new InMemoryTagsRepository(),
    )

    sut = new SeriesEditor(transactionsRepository, recurrencesRepository, accountsRepository, transactionEditor)

    await accountsRepository.create(makeAccount({ ownerId }, accountId))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-2')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Expense }, categoryId))
  })

  function amounts(): number[] {
    return transactionsRepository.items.map(({ amount }) => amount.amountInCents)
  }

  describe('parcelas', () => {
    beforeEach(async () => {
      const recurrence = Recurrence.create({ ownerId, type: RecurrenceType.Installments, installmentCount: 3 }, new UniqueEntityID('recurrence-1'))

      await recurrencesRepository.create(recurrence)

      for (const { installment, amount, date } of recurrence.planInstallments(Money.fromCents(10000), LocalDate.parse('2026-12-10'))) {
        const status = installment.number === 1 ? TransactionStatus.Settled : TransactionStatus.Planned

        await transactionsRepository.create(
          makeTransaction({ ownerId, accountId, categoryId, installment, amount, date, status }, new UniqueEntityID(`installment-${installment.number}`)),
        )
      }
    })

    function request(override: Partial<EditSeriesRequest> = {}): EditSeriesRequest {
      return {
        recurrenceId: 'recurrence-1',
        ownerId: 'owner-a',
        target: { transactionId: 'installment-2' },
        scope: RecurrenceEditScope.All,
        changes: { amount: NEW_AMOUNT },
        ...override,
      }
    }

    it('deve aplicar o valor informado a cada parcela da série inteira, inclusive a "Efetivada" (RN-0066, RN-0201)', async () => {
      const result = await sut.edit(request())

      expect(result.isRight()).toBe(true)
      expect(amounts()).toEqual([2500, 2500, 2500])
      expect(transactionsRepository.items.map(({ status }) => status)).toEqual(['settled', 'planned', 'planned'])
    })

    it('deve alterar esta e as futuras parcelas, sem mexer nas anteriores (RN-0066, RN-0201)', async () => {
      await sut.edit(request({ scope: RecurrenceEditScope.ThisAndFuture }))

      expect(amounts()).toEqual([3334, 2500, 2500])
    })

    it('não deve sobrescrever a parcela editada individualmente (RN-0067)', async () => {
      transactionsRepository.items[2].markAsException()

      await sut.edit(request())

      expect(amounts()).toEqual([2500, 2500, 3333])
    })

    it('deve alterar a própria exceção de que a edição parte, que continua exceção (RN-0066, RN-0067)', async () => {
      transactionsRepository.items[1].markAsException()

      await sut.edit(request())

      expect(amounts()).toEqual([2500, 2500, 2500])
      expect(transactionsRepository.items.map(({ isException }) => isException)).toEqual([false, true, false])
    })

    it('não deve alterar nenhuma parcela quando uma delas tem estornos acima do novo valor (RN-0192, RNF-0008)', async () => {
      await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('installment-1'), amount: Money.fromCents(3000) }))

      const result = await sut.edit(request())

      expect(result.isLeft()).toBe(true)
      if (result.isLeft()) {
        expect(result.value).toBeInstanceOf(RefundsExceedTransactionAmountError)
      }
      expect(amounts()).toEqual([3334, 3333, 3333])
    })

    it('deve abrir a fatura de cada parcela levada para a conta de cartão (RN-0053, RN-0066)', async () => {
      await sut.edit(request({ scope: RecurrenceEditScope.ThisAndFuture, changes: { accountId: 'credit-card' } }))

      expect(invoicesRepository.items.map(({ period }) => period.closingDate.toString())).toEqual(['2027-02-03', '2027-03-03'])
    })

    it('deve devolver ResourceNotFoundError quando a parcela foi excluída antes da trava', async () => {
      const result = await sut.edit(request({ target: { transactionId: 'installment-9' } }))

      expect(result.isLeft()).toBe(true)
      if (result.isLeft()) {
        expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      }
    })
  })

  describe('repetição "Padrão"', () => {
    const until = LocalDate.parse('2027-04-30')

    beforeEach(async () => {
      const recurrence = makeStandardRecurrence(
        { ownerId, accountId, categoryId, amount: Money.fromCents(1000), startDate: LocalDate.parse('2026-12-10') },
        new UniqueEntityID('recurrence-1'),
      )

      await recurrencesRepository.create(recurrence)
      await transactionsRepository.create(
        makeTransaction({ ownerId, accountId, categoryId, amount: Money.fromCents(1000), recurrenceId: recurrence.id }, new UniqueEntityID('marked')),
      )
    })

    function request(date: string, scope: EditSeriesRequest['scope'], changes: EditSeriesRequest['changes'] = { amount: NEW_AMOUNT }): EditSeriesRequest {
      return { recurrenceId: 'recurrence-1', ownerId: 'owner-a', target: { occurrenceDate: LocalDate.parse(date) }, scope, changes }
    }

    function calculated(): [string, number][] {
      return recurrencesRepository.items
        .flatMap(recurrence => recurrence.listOccurrences({ to: until }))
        .map(({ date, amount }): [string, number] => [date.toString(), amount.amountInCents])
        .sort(([a], [b]) => a.localeCompare(b))
    }

    async function saveOccurrence(date: string, isException: boolean): Promise<Transaction> {
      const [recurrence] = recurrencesRepository.items
      const occurrence = recurrence.findOccurrence(LocalDate.parse(date))!

      recurrence.markAsSaved(occurrence)

      if (isException) {
        occurrence.markAsException()
      }

      await transactionsRepository.create(occurrence)

      return occurrence
    }

    it('deve alterar a série inteira, com a transação marcada (RN-0066)', async () => {
      await sut.edit(request('2027-02-10', RecurrenceEditScope.All))

      expect(amounts()).toEqual([2500])
      expect(recurrencesRepository.items).toHaveLength(1)
      expect(calculated()).toEqual([
        ['2027-01-10', 2500],
        ['2027-02-10', 2500],
        ['2027-03-10', 2500],
        ['2027-04-10', 2500],
      ])
    })

    it('deve alterar esta e as futuras, sem mexer na transação marcada nem nas ocorrências anteriores (RN-0066)', async () => {
      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture))

      expect(amounts()).toEqual([1000])
      expect(calculated()).toEqual([
        ['2027-01-10', 1000],
        ['2027-02-10', 2500],
        ['2027-03-10', 2500],
        ['2027-04-10', 2500],
      ])
    })

    it('deve alterar em "Todas" os trechos divididos antes, preservando o que não foi informado em cada um (RN-0066)', async () => {
      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture))
      await sut.edit(request('2027-03-10', RecurrenceEditScope.All, { description: 'Aluguel novo' }))

      const occurrences = recurrencesRepository.items.flatMap(recurrence => recurrence.listOccurrences({ to: until }))

      expect(new Set(occurrences.map(({ description }) => description))).toEqual(new Set(['Aluguel novo']))
      expect(transactionsRepository.items[0].description).toBe('Aluguel novo')
      expect(calculated().map(([, amount]) => amount)).toEqual([1000, 2500, 2500, 2500])
    })

    it('deve alcançar em "Esta e as futuras" os trechos seguintes, sem dividir na data em que um trecho já começa (RN-0066)', async () => {
      await sut.edit(request('2027-03-10', RecurrenceEditScope.ThisAndFuture))
      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture, { amount: Money.fromCents(3000) }))
      await sut.edit(request('2027-03-10', RecurrenceEditScope.ThisAndFuture, { amount: Money.fromCents(4000) }))

      expect(recurrencesRepository.items).toHaveLength(3)
      expect(calculated().map(([, amount]) => amount)).toEqual([1000, 3000, 4000, 4000])
    })

    it('não deve sobrescrever a exceção, que acompanha o trecho novo da série (RN-0067)', async () => {
      const exception = await saveOccurrence('2027-03-10', true)

      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture))

      const [, next] = recurrencesRepository.items

      expect(exception.amount.amountInCents).toBe(1000)
      expect(exception.recurrenceId?.equals(next.id)).toBe(true)
      expect(calculated()).toEqual([
        ['2027-01-10', 1000],
        ['2027-02-10', 2500],
        ['2027-04-10', 2500],
      ])
    })

    it('deve alterar a ocorrência gravada que não é exceção (RN-0066, RN-0067)', async () => {
      const saved = await saveOccurrence('2027-03-10', false)

      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture))

      expect(saved.amount.amountInCents).toBe(2500)
    })

    it('deve partir da data original da exceção movida para outra data (RN-0066, RN-0067)', async () => {
      const exception = await saveOccurrence('2027-02-10', true)
      const { destinationAccountId, debitCardId, type, amount, description } = exception

      exception.edit({ accountId, destinationAccountId, categoryId, debitCardId, type, amount, description, date: LocalDate.parse('2027-03-20') })

      const target = { transactionId: exception.id.toString() }
      const result = await sut.edit({ ...request('2027-02-10', RecurrenceEditScope.ThisAndFuture), target })

      expect(result.isRight()).toBe(true)
      if (result.isRight()) {
        expect(result.value).toEqual({ transaction: exception, isCalculatedOccurrence: false })
      }
      expect(exception.amount.amountInCents).toBe(2500)
      expect(exception.date.toString()).toBe('2027-03-20')
      expect(calculated()).toEqual([
        ['2027-01-10', 1000],
        ['2027-03-10', 2500],
        ['2027-04-10', 2500],
      ])
    })

    it('deve alterar a série inteira em "Esta e as futuras" a partir da transação marcada (RN-0059, RN-0066)', async () => {
      await sut.edit({ ...request('2026-12-10', RecurrenceEditScope.ThisAndFuture), target: { transactionId: 'marked' } })

      expect(amounts()).toEqual([2500])
      expect(recurrencesRepository.items).toHaveLength(1)
      expect(calculated().map(([, amount]) => amount)).toEqual([2500, 2500, 2500, 2500])
    })

    it('não deve reabrir a série encerrada ao editar a ocorrência gravada depois da data final (RN-0066, RN-0111)', async () => {
      const saved = await saveOccurrence('2027-03-10', true)

      recurrencesRepository.items[0].endOn(LocalDate.parse('2027-01-10'))

      await sut.edit({ ...request('2027-03-10', RecurrenceEditScope.ThisAndFuture), target: { transactionId: saved.id.toString() } })

      expect(saved.amount.amountInCents).toBe(2500)
      expect(recurrencesRepository.items).toHaveLength(1)
      expect(calculated()).toEqual([['2027-01-10', 1000]])
    })

    it('não deve recusar a edição por causa do trecho que não tem mais ocorrências (RN-0066, RN-0102)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-2') }, new UniqueEntityID('debit-card-2')))
      await transactionsRepository.delete(transactionsRepository.items[0])
      await sut.edit(request('2027-01-10', RecurrenceEditScope.ThisAndFuture, { accountId: 'account-2' }))

      const result = await sut.edit(request('2027-02-10', RecurrenceEditScope.All, { debitCardId: 'debit-card-2' }))

      expect(result.isRight()).toBe(true)
      expect(recurrencesRepository.items.map(({ series }) => series?.template.debitCardId?.toString())).toEqual([undefined, 'debit-card-2'])
    })

    it('deve recusar a edição incompatível com um trecho que ainda tem ocorrências, sem alterar nenhum (RN-0066, RN-0102, RNF-0008)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-2') }, new UniqueEntityID('debit-card-2')))
      await transactionsRepository.delete(transactionsRepository.items[0])
      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture, { accountId: 'account-2' }))

      const result = await sut.edit(request('2027-02-10', RecurrenceEditScope.All, { debitCardId: 'debit-card-2' }))

      expect(result.isLeft()).toBe(true)
      if (result.isLeft()) {
        expect(result.value).toBeInstanceOf(IncompatibleDebitCardError)
      }
      expect(recurrencesRepository.items.map(({ series }) => series?.template.debitCardId)).toEqual([null, null])
    })

    it('deve encerrar só o trecho da conta quando as futuras foram levadas para outra (RN-0110, RN-0111)', async () => {
      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture, { accountId: 'credit-card' }))

      await recurrencesRepository.endAllStandardByAccountId('credit-card', LocalDate.parse('2026-12-17'))

      expect(calculated()).toEqual([['2027-01-10', 1000]])
    })

    it('não deve abrir fatura para as ocorrências calculadas levadas para a conta de cartão (RN-0063, DA-0020)', async () => {
      await sut.edit(request('2027-02-10', RecurrenceEditScope.ThisAndFuture, { accountId: 'credit-card' }))

      expect(invoicesRepository.items).toHaveLength(0)
    })
  })
})
