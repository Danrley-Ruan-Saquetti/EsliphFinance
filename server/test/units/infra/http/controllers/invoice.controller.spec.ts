import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { GetInvoiceUseCase } from '@domain/invoice/application/use-cases/get-invoice'
import { ListInvoicesUseCase } from '@domain/invoice/application/use-cases/list-invoices'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { InvoiceController } from '@infra/http/controllers/invoice.controller'
import { makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const transactionId = new UniqueEntityID('transaction-1')

let sut: InvoiceController

describe('InvoiceController', () => {
  beforeEach(async () => {
    const invoicesRepository = new InMemoryInvoicesRepository()
    const transactionsRepository = new InMemoryTransactionsRepository()
    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    const invoiceTotalsRepository = new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository)
    const invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    const accountsRepository = new InMemoryAccountsRepository()
    const usersRepository = new InMemoryUsersRepository()
    const clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))
    const recurrencesRepository = new InMemoryRecurrencesRepository()

    sut = new InvoiceController(
      new ListInvoicesUseCase(
        invoicesRepository,
        invoiceTotalsRepository,
        accountsRepository,
        usersRepository,
        clock,
        invoicePaymentsRepository,
        recurrencesRepository,
      ),
      new GetInvoiceUseCase(
        invoicesRepository,
        invoiceTotalsRepository,
        transactionsRepository,
        refundsRepository,
        usersRepository,
        clock,
        invoicePaymentsRepository,
        recurrencesRepository,
      ),
    )

    await usersRepository.create(makeUser({}, ownerId))
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, accountId))
    await invoicesRepository.create(makeInvoice({ ownerId, accountId }, new UniqueEntityID('invoice-1')))
    await transactionsRepository.create(
      makeTransaction({ ownerId, accountId, amount: Money.fromCents(10000), date: LocalDate.parse('2026-12-01') }, transactionId),
    )
    await refundsRepository.create(
      makeRefund({ ownerId, transactionId, amount: Money.fromCents(3000), date: LocalDate.parse('2026-12-02') }, new UniqueEntityID('refund-1')),
    )
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId, creditCardAccountId: accountId }, new UniqueEntityID('payment-1')))
  })

  describe('list', () => {
    it('deve responder as Faturas da Conta do usuário do token (RN-0054)', async () => {
      const response = await sut.list({ accountId: 'account-1' }, { id: 'owner-a' })

      expect(response.invoices).toHaveLength(1)
      expect(response.invoices[0]).toMatchObject({ id: 'invoice-1', totalAmount: { amountInCents: 7000 }, status: 'partially_paid' })
    })

    it('deve lançar o erro do caso de uso quando a Conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.list({ accountId: 'account-1' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('get', () => {
    it('deve responder a Fatura com as transações, os estornos e os pagamentos dela (RN-0054, RN-0056, RN-0058)', async () => {
      const response = await sut.get('invoice-1', { id: 'owner-a' })

      expect(response.invoice).toMatchObject({ id: 'invoice-1', totalAmount: { amountInCents: 7000 } })
      expect(response.transactions.map(transaction => transaction.id)).toEqual(['transaction-1'])
      expect(response.refunds.map(refund => refund.id)).toEqual(['refund-1'])
      expect(response.payments.map(payment => payment.id)).toEqual(['payment-1'])
    })

    it('deve lançar o erro do caso de uso quando a Fatura é de outro usuário (RN-0011)', async () => {
      await expect(sut.get('invoice-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
