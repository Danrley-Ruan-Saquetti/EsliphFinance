import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { DeleteInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/delete-invoice-payment'
import { EditInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/edit-invoice-payment'
import { RegisterInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/register-invoice-payment'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { InvoicePaymentController } from '@infra/http/controllers/invoice-payment.controller'
import { makeAccount } from '@tests/factories/make-account'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const body = { accountId: 'checking', amount: Money.fromCents(6000), date: LocalDate.parse('2026-12-12') }

let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let sut: InvoicePaymentController

describe('InvoicePaymentController', () => {
  beforeEach(async () => {
    const invoicesRepository = new InMemoryInvoicesRepository()
    const accountsRepository = new InMemoryAccountsRepository()
    const usersRepository = new InMemoryUsersRepository()
    const clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))

    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    sut = new InvoicePaymentController(
      new RegisterInvoicePaymentUseCase(invoicesRepository, invoicePaymentsRepository, accountsRepository, usersRepository, clock, new InMemoryUnitOfWork()),
      new EditInvoicePaymentUseCase(invoicePaymentsRepository, accountsRepository, usersRepository, clock),
      new DeleteInvoicePaymentUseCase(invoicePaymentsRepository),
    )

    await usersRepository.create(makeUser({}, ownerId))
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('checking')))
    await invoicesRepository.create(makeInvoice({ ownerId }, new UniqueEntityID('invoice-1')))
    await invoicePaymentsRepository.create(makeInvoicePayment({ ownerId }, new UniqueEntityID('payment-1')))
  })

  describe('register', () => {
    it('deve responder o pagamento registrado para o usuário do token (RN-0010, RN-0056)', async () => {
      const response = await sut.register('invoice-1', body, { id: 'owner-a' })

      expect(response.payment).toMatchObject({ accountId: 'checking', amount: { amountInCents: 6000 }, date: '2026-12-12' })
      expect(invoicePaymentsRepository.items[1].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a Fatura é de outro usuário (RN-0011)', async () => {
      await expect(sut.register('invoice-1', body, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('edit', () => {
    it('deve responder o pagamento alterado (RN-0195)', async () => {
      const response = await sut.edit('payment-1', { amount: Money.fromCents(250) }, { id: 'owner-a' })

      expect(response.payment).toMatchObject({ id: 'payment-1', amount: { amountInCents: 250 } })
    })

    it('deve lançar o erro do caso de uso quando o pagamento é de outro usuário (RN-0011)', async () => {
      await expect(sut.edit('payment-1', {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    it('deve excluir o pagamento (RN-0195)', async () => {
      await sut.delete('payment-1', { id: 'owner-a' })

      expect(invoicePaymentsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando o pagamento é de outro usuário (RN-0011)', async () => {
      await expect(sut.delete('payment-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
